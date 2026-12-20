const Issue = require("../models/Issue");
const Project = require("../models/Project");
const Notification = require("../models/Notification");
const AppError = require("../utils/AppError");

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
  const { status, priority, type, assignee, label, project, search, sort } = req.query;
  const filter = {};

  if (project) filter.project = project;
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

  let issues = await Issue.find(filter)
    .populate("project", "name key color")
    .sort(sortMap[sort] || { updatedAt: -1 });

  if (sort === "priority") {
    issues = issues.sort(
      (a, b) => (PRIORITY_RANK[b.priority] || 0) - (PRIORITY_RANK[a.priority] || 0) || b.updatedAt - a.updatedAt,
    );
  }

  res.json({ issues });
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
  const issue = await Issue.findById(req.params.id).populate("project", "name key color");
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
  const issue = await Issue.findById(created._id).populate("project", "name key color");

  if (issue.assignee) {
    await emitNotification({
      recipient: issue.assignee,
      actor,
      issue,
      message: `${actor} assigned you to ${issue.issueKey || "a new issue"}: ${issue.title}`,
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
    if (req.user && req.user.role === "Member") {
      // Allow members or restrict? Let members bulk-delete only if not Viewer; Admins always allowed
    }
    const result = await Issue.deleteMany({ _id: { $in: ids } });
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
  await Notification.deleteMany({ issue: issue._id });
  res.status(204).end();
}

async function addComment(req, res) {
  const existing = await Issue.findById(req.params.id);
  if (!existing) throw new AppError("Issue not found", 404);

  const author = getActorName(req, req.body.author);
  const text = req.body.text.trim();

  existing.comments.push({ author, text });
  existing.activity.push({ actor: author, action: "added a comment" });

  await existing.save();
  const issue = await Issue.findById(existing._id).populate("project", "name key color");

  const targets = new Set([issue.assignee, issue.reporter].filter(Boolean));
  for (const target of targets) {
    await emitNotification({
      recipient: target,
      actor: author,
      issue,
      message: `${author} commented on "${issue.title}"`,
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
  const issue = await Issue.findById(existing._id).populate("project", "name key color");
  res.json({ issue });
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
};
