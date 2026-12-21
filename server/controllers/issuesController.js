const Issue = require("../models/Issue");
const Project = require("../models/Project");
const Notification = require("../models/Notification");
const Attachment = require("../models/Attachment");
const User = require("../models/User");
const AppError = require("../utils/AppError");
const { emitWebhookEvent, recordAudit } = require("../utils/audit");

const ALLOWED_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "text/plain",
  "application/json",
];
const MAX_ATTACHMENT_BYTES = 2 * 1024 * 1024;

const PRIORITY_RANK = { High: 3, Medium: 2, Low: 1 };

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function assertCanWrite(req) {
  if (req.user && req.user.role === "Viewer") {
    throw new AppError("Viewers have read-only access and cannot modify issues", 403);
  }
}

function getActorName(req, fallback = "Team Member") {
  if (req.user && req.user.name) return req.user.name;
  return (fallback || "Team Member").trim().slice(0, 60) || "Team Member";
}

function normalizeLabels(labels) {
  if (!Array.isArray(labels)) return [];
  const unique = new Set();
  for (const raw of labels) {
    if (typeof raw !== "string") continue;
    const cleaned = raw.trim().toLowerCase().slice(0, 24);
    if (cleaned) unique.add(cleaned);
    if (unique.size >= 8) break;
  }
  return Array.from(unique);
}

function buildUpdatePayload(body) {
  const payload = {};
  const directFields = [
    "title",
    "description",
    "type",
    "priority",
    "status",
    "assignee",
    "reporter",
    "environment",
    "stepsToReproduce",
  ];

  for (const field of directFields) {
    if (Object.prototype.hasOwnProperty.call(body, field)) {
      payload[field] = body[field];
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, "project")) {
    payload.project = body.project || null;
  }

  if (Object.prototype.hasOwnProperty.call(body, "sprint")) {
    payload.sprint = body.sprint || null;
  }

  if (Object.prototype.hasOwnProperty.call(body, "estimate")) {
    payload.estimate = body.estimate === null || body.estimate === "" ? null : Number(body.estimate);
  }

  if (Object.prototype.hasOwnProperty.call(body, "labels")) {
    payload.labels = normalizeLabels(body.labels);
  }

  if (Object.prototype.hasOwnProperty.call(body, "dueDate")) {
    payload.dueDate = body.dueDate ? new Date(body.dueDate) : null;
  }

  return payload;
}

async function emitNotification({ recipient, actor, issue, message }) {
  if (!recipient || !recipient.trim() || recipient.trim().toLowerCase() === actor.trim().toLowerCase()) {
    return;
  }
  try {
    await Notification.create({
      recipient: recipient.trim(),
      actor,
      issue: issue._id,
      issueKey: issue.issueKey || `#${String(issue._id).slice(-6).toUpperCase()}`,
      issueTitle: issue.title,
      message,
    });
  } catch (err) {
    console.error("Failed to create notification:", err.message);
  }
}

function buildActivityEntries(existing, updates, actor) {
  const entries = [];
  const who = actor && actor.trim() ? actor.trim().slice(0, 60) : "Team Member";

  if (updates.status && updates.status !== existing.status) {
    entries.push({ actor: who, action: `changed status from ${existing.status} to ${updates.status}` });
  }
  if (updates.priority && updates.priority !== existing.priority) {
    entries.push({ actor: who, action: `changed priority from ${existing.priority} to ${updates.priority}` });
  }
  if (updates.type && updates.type !== existing.type) {
    entries.push({ actor: who, action: `changed type from ${existing.type || "Bug"} to ${updates.type}` });
  }
  if (Object.prototype.hasOwnProperty.call(updates, "assignee") && updates.assignee !== (existing.assignee || "")) {
    const label = updates.assignee ? updates.assignee : "Unassigned";
    entries.push({ actor: who, action: `assigned issue to ${label}` });
  }
  if (Object.prototype.hasOwnProperty.call(updates, "dueDate")) {
    const prev = existing.dueDate ? new Date(existing.dueDate).toISOString().slice(0, 10) : "";
    const next = updates.dueDate ? new Date(updates.dueDate).toISOString().slice(0, 10) : "";
    if (prev !== next) {
      entries.push({ actor: who, action: next ? `set due date to ${next}` : "cleared the due date" });
    }
  }
  if (updates.title && updates.title !== existing.title) {
    entries.push({ actor: who, action: "updated the title" });
  }
  if (
    (updates.description && updates.description !== existing.description) ||
    (Object.prototype.hasOwnProperty.call(updates, "stepsToReproduce") &&
      updates.stepsToReproduce !== (existing.stepsToReproduce || ""))
  ) {
    entries.push({ actor: who, action: "updated issue details" });
  }

  return entries;
}

async function allocateIssueKey(projectId) {
  if (!projectId) return "";
  const project = await Project.findByIdAndUpdate(
    projectId,
    { $inc: { nextIssueNumber: 1 } },
    { new: false },
  );
  if (!project) throw new AppError("Selected project not found", 404);
  const seq = project.nextIssueNumber || 1;
  return `${project.key}-${seq}`;
}

async function getIssues(req, res) {
  const { status, priority, type, assignee, label, project, sprint, search, sort, page, limit } = req.query;
  const filter = {};

  if (project) filter.project = project;
  if (sprint === "__backlog__") {
    filter.sprint = null;
  } else if (sprint) {
    filter.sprint = sprint;
  }
  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (type) filter.type = type;
  if (assignee === "__unassigned__") {
    filter.$or = [{ assignee: "" }, { assignee: { $exists: false } }];
  } else if (assignee) {
    filter.assignee = assignee;
  }
  if (label) {
    filter.labels = label.trim().toLowerCase();
  }
  if (search && search.trim()) {
    const pattern = { $regex: escapeRegex(search.trim()), $options: "i" };
    const searchClause = [
      { issueKey: pattern },
      { title: pattern },
      { description: pattern },
      { assignee: pattern },
      { reporter: pattern },
      { labels: pattern },
    ];
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, { $or: searchClause }];
      delete filter.$or;
    } else {
      filter.$or = searchClause;
    }
  }

  const sortMap = {
    updated: { updatedAt: -1 },
    newest: { createdAt: -1 },
    oldest: { createdAt: 1 },
    dueDate: { dueDate: 1, updatedAt: -1 },
  };

  let queryBuilder = Issue.find(filter)
    .populate("project", "name key color")
    .populate("sprint", "name status")
    .sort(sortMap[sort] || { updatedAt: -1 });

  let pagination = null;
  if (page || limit) {
    const pageNum = Math.max(Number(page) || 1, 1);
    const limitNum = Math.min(Math.max(Number(limit) || 25, 1), 100);
    const total = await Issue.countDocuments(filter);
    queryBuilder = queryBuilder.skip((pageNum - 1) * limitNum).limit(limitNum);
    pagination = {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.max(Math.ceil(total / limitNum), 1),
    };
  }

  let issues = await queryBuilder;

  if (sort === "priority") {
    issues = issues.sort(
      (a, b) => (PRIORITY_RANK[b.priority] || 0) - (PRIORITY_RANK[a.priority] || 0) || b.updatedAt - a.updatedAt,
    );
  }

  res.json(pagination ? { issues, pagination } : { issues });
}

async function getIssueStats(req, res) {
  const now = new Date();
  const filter = req.query.project ? { project: req.query.project } : {};
  const issues = await Issue.find(filter, "status priority type assignee dueDate updatedAt");

  const stats = {
    total: issues.length,
    open: 0,
    inProgress: 0,
    resolved: 0,
    highPriorityOpen: 0,
    overdue: 0,
    byPriority: { High: 0, Medium: 0, Low: 0 },
    byType: { Bug: 0, Feature: 0, Task: 0, Improvement: 0 },
  };

  for (const issue of issues) {
    if (issue.status === "Open") stats.open += 1;
    else if (issue.status === "In Progress") stats.inProgress += 1;
    else if (issue.status === "Resolved") stats.resolved += 1;

    if (stats.byPriority[issue.priority] !== undefined) stats.byPriority[issue.priority] += 1;
    const typeKey = issue.type || "Bug";
    if (stats.byType[typeKey] !== undefined) stats.byType[typeKey] += 1;

    if (issue.status !== "Resolved") {
      if (issue.priority === "High") stats.highPriorityOpen += 1;
      if (issue.dueDate && new Date(issue.dueDate) < now) stats.overdue += 1;
    }
  }

  res.json({ stats });
}

async function getIssue(req, res) {
  const issue = await Issue.findById(req.params.id)
    .populate("project", "name key color")
    .populate("sprint", "name status");
  if (!issue) throw new AppError("Issue not found", 404);
  res.json({ issue });
}

async function createIssue(req, res) {
  assertCanWrite(req);
  const payload = buildUpdatePayload(req.body);
  const actor = getActorName(req, req.body.actor || payload.reporter);
  if (!payload.reporter) payload.reporter = actor;

  if (payload.project) {
    payload.issueKey = await allocateIssueKey(payload.project);
  }

  payload.activity = [
    {
      actor,
      action: `created this ${(payload.type || "Bug").toLowerCase()} with ${payload.priority || "Medium"} priority`,
    },
  ];

  const created = await Issue.create(payload);
  const issue = await Issue.findById(created._id)
    .populate("project", "name key color")
    .populate("sprint", "name status");

  if (issue.assignee) {
    await emitNotification({
      recipient: issue.assignee,
      actor,
      issue,
      message: `${actor} assigned you to ${issue.issueKey || "a new issue"}: ${issue.title}`,
    });
  }

  if (issue.priority === "High") {
    emitWebhookEvent({
      event: "issue.high_priority_created",
      text: `High-priority ${issue.type}: ${issue.issueKey || ""} ${issue.title} (by ${actor})`,
      payload: { issueId: issue._id, issueKey: issue.issueKey, priority: issue.priority },
    });
  }

  res.status(201).json({ issue });
}

async function updateIssue(req, res) {
  assertCanWrite(req);
  const existing = await Issue.findById(req.params.id);
  if (!existing) throw new AppError("Issue not found", 404);

  const prevAssignee = existing.assignee || "";
  const prevStatus = existing.status;

  const updates = buildUpdatePayload(req.body);
  const actor = getActorName(req, req.body.actor);

  if (
    Object.prototype.hasOwnProperty.call(updates, "project") &&
    String(updates.project || "") !== String(existing.project || "") &&
    updates.project
  ) {
    updates.issueKey = await allocateIssueKey(updates.project);
  }

  const entries = buildActivityEntries(existing, updates, actor);

  Object.assign(existing, updates);
  if (entries.length) {
    existing.activity.push(...entries);
  }

  await existing.save();
  const issue = await Issue.findById(existing._id).populate("project", "name key color");

  if (issue.assignee && issue.assignee !== prevAssignee) {
    await emitNotification({
      recipient: issue.assignee,
      actor,
      issue,
      message: `${actor} assigned you to ${issue.issueKey || "an issue"}: ${issue.title}`,
    });
  }
  if (issue.status !== prevStatus && issue.reporter) {
    await emitNotification({
      recipient: issue.reporter,
      actor,
      issue,
      message: `${actor} moved "${issue.title}" to ${issue.status}`,
    });
  }

  res.json({ issue });
}

async function bulkUpdateIssues(req, res) {
  assertCanWrite(req);
  const { ids, action, value } = req.body;
  const actor = getActorName(req, req.body.actor);

  if (action === "delete") {
    const result = await Issue.deleteMany({ _id: { $in: ids } });
    await Attachment.deleteMany({ issue: { $in: ids } });
    await Notification.deleteMany({ issue: { $in: ids } });
    await recordAudit({
      actor,
      actorId: req.user?._id || null,
      action: "issue.bulk_deleted",
      targetType: "issue",
      summary: `Bulk-deleted ${result.deletedCount} issue(s)`,
    });
    return res.json({ deletedCount: result.deletedCount });
  }

  const updates = {};
  let activityText = "";
  if (action === "status") {
    updates.status = value;
    activityText = `bulk-changed status to ${value}`;
  } else if (action === "priority") {
    updates.priority = value;
    activityText = `bulk-changed priority to ${value}`;
  } else if (action === "assignee") {
    updates.assignee = value || "";
    activityText = `bulk-assigned to ${value || "Unassigned"}`;
  } else {
    throw new AppError("Unsupported bulk action", 400);
  }

  await Issue.updateMany(
    { _id: { $in: ids } },
    {
      $set: updates,
      $push: { activity: { actor, action: activityText } },
    },
    { runValidators: true },
  );

  const updated = await Issue.find({ _id: { $in: ids } }).populate("project", "name key color");
  res.json({ issues: updated });
}

async function deleteIssue(req, res) {
  assertCanWrite(req);
  const issue = await Issue.findByIdAndDelete(req.params.id);
  if (!issue) throw new AppError("Issue not found", 404);
  await Promise.all([
    Notification.deleteMany({ issue: issue._id }),
    Attachment.deleteMany({ issue: issue._id }),
  ]);
  await recordAudit({
    actor: getActorName(req),
    actorId: req.user?._id || null,
    action: "issue.deleted",
    targetType: "issue",
    targetId: issue._id,
    summary: `Deleted issue ${issue.issueKey || ""} "${issue.title}"`,
  });
  res.status(204).end();
}

async function addComment(req, res) {
  assertCanWrite(req);
  const existing = await Issue.findById(req.params.id);
  if (!existing) throw new AppError("Issue not found", 404);

  const author = getActorName(req, req.body.author);
  const text = req.body.text.trim();

  existing.comments.push({ author, text });
  existing.activity.push({ actor: author, action: "added a comment" });

  await existing.save();
  const issue = await Issue.findById(existing._id)
    .populate("project", "name key color")
    .populate("sprint", "name status");

  const targets = new Set([issue.assignee, issue.reporter].filter(Boolean));
  const mentionMatches = text.match(/@([a-zA-Z0-9_.-]{2,40})/g) || [];
  if (mentionMatches.length > 0) {
    const names = mentionMatches.map((m) => m.slice(1).toLowerCase());
    const users = await User.find({}, "name");
    for (const u of users) {
      if (names.includes(u.name.toLowerCase())) {
        targets.add(u.name);
      }
    }
  }

  for (const target of targets) {
    const mentioned = mentionMatches.some((m) => m.slice(1).toLowerCase() === target.toLowerCase());
    await emitNotification({
      recipient: target,
      actor: author,
      issue,
      message: mentioned
        ? `${author} mentioned you on "${issue.title}"`
        : `${author} commented on "${issue.title}"`,
    });
  }

  res.status(201).json({ issue });
}

async function deleteComment(req, res) {
  assertCanWrite(req);
  const existing = await Issue.findById(req.params.id);
  if (!existing) throw new AppError("Issue not found", 404);

  const comment = existing.comments.id(req.params.commentId);
  if (!comment) throw new AppError("Comment not found", 404);

  comment.deleteOne();
  await existing.save();
  const issue = await Issue.findById(existing._id)
    .populate("project", "name key color")
    .populate("sprint", "name status");
  res.json({ issue });
}

async function listAttachments(req, res) {
  const attachments = await Attachment.find({ issue: req.params.id }).sort({ createdAt: -1 });
  res.json({ attachments });
}

async function uploadAttachment(req, res) {
  assertCanWrite(req);
  const issue = await Issue.findById(req.params.id);
  if (!issue) throw new AppError("Issue not found", 404);

  const { filename, mimeType, data } = req.body;
  if (!ALLOWED_MIME_TYPES.includes(mimeType)) {
    throw new AppError("Unsupported file type. Allowed: PNG, JPEG, WebP, GIF, TXT, JSON.", 400);
  }
  const cleanBase64 = String(data || "").replace(/^data:[^;]+;base64,/, "");
  const buffer = Buffer.from(cleanBase64, "base64");
  if (!buffer.length || buffer.length > MAX_ATTACHMENT_BYTES) {
    throw new AppError("Attachment must be between 1 byte and 2 MB.", 400);
  }

  // Verify magic bytes for image uploads to prevent MIME spoofing
  const isPng = buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const isJpeg = buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isGif = buffer.length >= 6 && ["GIF87a", "GIF89a"].includes(buffer.subarray(0, 6).toString("ascii"));
  const isWebp =
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP";

  if (
    (mimeType === "image/png" && !isPng) ||
    (mimeType === "image/jpeg" && !isJpeg) ||
    (mimeType === "image/gif" && !isGif) ||
    (mimeType === "image/webp" && !isWebp)
  ) {
    throw new AppError("File content does not match the declared image MIME type.", 400);
  }

  const safeFilename = filename.replace(/[\\/\0\r\n"]/g, "_").trim().slice(0, 120) || "attachment";
  const uploadedBy = getActorName(req, req.body.uploadedBy);
  const attachment = await Attachment.create({
    issue: issue._id,
    filename: safeFilename,
    mimeType,
    size: buffer.length,
    data: cleanBase64,
    uploadedBy,
  });

  issue.attachmentCount = await Attachment.countDocuments({ issue: issue._id });
  issue.activity.push({ actor: uploadedBy, action: `attached file "${attachment.filename}"` });
  await issue.save();

  res.status(201).json({
    attachment: {
      _id: attachment._id,
      issue: attachment.issue,
      filename: attachment.filename,
      mimeType: attachment.mimeType,
      size: attachment.size,
      uploadedBy: attachment.uploadedBy,
      createdAt: attachment.createdAt,
    },
  });
}

async function downloadAttachment(req, res) {
  const attachment = await Attachment.findOne({
    _id: req.params.attachmentId,
    issue: req.params.id,
  }).select("+data");
  if (!attachment) throw new AppError("Attachment not found", 404);

  const buffer = Buffer.from(attachment.data, "base64");
  res.setHeader("Content-Type", attachment.mimeType);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
  res.setHeader(
    "Content-Disposition",
    `${attachment.mimeType.startsWith("image/") ? "inline" : "attachment"}; filename="${attachment.filename.replace(/["\\\r\n]/g, "_")}"`,
  );
  res.send(buffer);
}

async function deleteAttachment(req, res) {
  assertCanWrite(req);
  const attachment = await Attachment.findOneAndDelete({
    _id: req.params.attachmentId,
    issue: req.params.id,
  });
  if (!attachment) throw new AppError("Attachment not found", 404);

  const count = await Attachment.countDocuments({ issue: req.params.id });
  await Issue.findByIdAndUpdate(req.params.id, { $set: { attachmentCount: count } });
  res.status(204).end();
}

async function addPrLink(req, res) {
  assertCanWrite(req);
  const issue = await Issue.findById(req.params.id);
  if (!issue) throw new AppError("Issue not found", 404);

  const actor = getActorName(req, req.body.actor);
  const url = req.body.url.trim();
  const title = req.body.title.trim().slice(0, 120);
  const status = req.body.status || "Open";

  issue.prLinks.push({ title, url, status });
  issue.activity.push({ actor, action: `linked PR "${title}"` });
  await issue.save();

  const populated = await Issue.findById(issue._id)
    .populate("project", "name key color")
    .populate("sprint", "name status");
  res.status(201).json({ issue: populated });
}

async function deletePrLink(req, res) {
  assertCanWrite(req);
  const issue = await Issue.findById(req.params.id);
  if (!issue) throw new AppError("Issue not found", 404);

  const link = issue.prLinks.id(req.params.linkId);
  if (!link) throw new AppError("PR link not found", 404);

  link.deleteOne();
  await issue.save();
  const populated = await Issue.findById(issue._id)
    .populate("project", "name key color")
    .populate("sprint", "name status");
  res.json({ issue: populated });
}

module.exports = {
  getIssues,
  getIssueStats,
  getIssue,
  createIssue,
  updateIssue,
  bulkUpdateIssues,
  deleteIssue,
  addComment,
  deleteComment,
  listAttachments,
  uploadAttachment,
  downloadAttachment,
  deleteAttachment,
  addPrLink,
  deletePrLink,
};
