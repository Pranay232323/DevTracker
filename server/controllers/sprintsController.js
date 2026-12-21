const Sprint = require("../models/Sprint");
const Issue = require("../models/Issue");
const AppError = require("../utils/AppError");
const { recordAudit } = require("../utils/audit");

function assertCanWrite(req) {
  if (req.user && req.user.role === "Viewer") {
    throw new AppError("Viewers have read-only access and cannot modify sprints", 403);
  }
}

function getActor(req) {
  return (req.user && req.user.name) || req.body?.actor || "Team Member";
}

async function listSprints(req, res) {
  const filter = {};
  if (req.query.project) filter.project = req.query.project;
  if (req.query.status) filter.status = req.query.status;

  const sprints = await Sprint.find(filter)
    .populate("project", "name key color")
    .sort({ status: 1, createdAt: -1 });

  const stats = await Issue.aggregate([
    { $match: { sprint: { $ne: null } } },
    {
      $group: {
        _id: "$sprint",
        issueCount: { $sum: 1 },
        resolvedCount: { $sum: { $cond: [{ $eq: ["$status", "Resolved"] }, 1, 0] } },
        inProgressCount: { $sum: { $cond: [{ $eq: ["$status", "In Progress"] }, 1, 0] } },
        pointsTotal: { $sum: { $ifNull: ["$estimate", 0] } },
        pointsDone: {
          $sum: {
            $cond: [{ $eq: ["$status", "Resolved"] }, { $ifNull: ["$estimate", 0] }, 0],
          },
        },
      },
    },
  ]);

  const statMap = new Map(stats.map((s) => [String(s._id), s]));
  const result = sprints.map((sprint) => {
    const s = statMap.get(String(sprint._id)) || {
      issueCount: 0,
      resolvedCount: 0,
      inProgressCount: 0,
      pointsTotal: 0,
      pointsDone: 0,
    };
    return {
      ...sprint.toObject(),
      issueCount: s.issueCount,
      resolvedCount: s.resolvedCount,
      inProgressCount: s.inProgressCount,
      pointsTotal: s.pointsTotal,
      pointsDone: s.pointsDone,
    };
  });

  res.json({ sprints: result });
}

async function createSprint(req, res) {
  assertCanWrite(req);
  const actor = getActor(req);
  const sprint = await Sprint.create({
    name: req.body.name.trim(),
    project: req.body.project || null,
    goal: (req.body.goal || "").trim(),
    status: req.body.status || "Planned",
    startDate: req.body.startDate ? new Date(req.body.startDate) : null,
    endDate: req.body.endDate ? new Date(req.body.endDate) : null,
    createdBy: actor,
  });

  const populated = await Sprint.findById(sprint._id).populate("project", "name key color");
  await recordAudit({
    actor,
    actorId: req.user?._id || null,
    action: "sprint.created",
    targetType: "sprint",
    targetId: sprint._id,
    summary: `Created sprint "${sprint.name}"`,
  });

  res.status(201).json({
    sprint: {
      ...populated.toObject(),
      issueCount: 0,
      resolvedCount: 0,
      inProgressCount: 0,
      pointsTotal: 0,
      pointsDone: 0,
    },
  });
}

async function updateSprint(req, res) {
  assertCanWrite(req);
  const sprint = await Sprint.findById(req.params.id);
  if (!sprint) throw new AppError("Sprint not found", 404);

  const prevStatus = sprint.status;
  for (const field of ["name", "goal", "status"]) {
    if (Object.prototype.hasOwnProperty.call(req.body, field)) {
      sprint[field] = req.body[field];
    }
  }
  if (Object.prototype.hasOwnProperty.call(req.body, "project")) {
    sprint.project = req.body.project || null;
  }
  if (Object.prototype.hasOwnProperty.call(req.body, "startDate")) {
    sprint.startDate = req.body.startDate ? new Date(req.body.startDate) : null;
  }
  if (Object.prototype.hasOwnProperty.call(req.body, "endDate")) {
    sprint.endDate = req.body.endDate ? new Date(req.body.endDate) : null;
  }

  await sprint.save();

  if (req.body.status && req.body.status !== prevStatus) {
    await recordAudit({
      actor: getActor(req),
      actorId: req.user?._id || null,
      action: "sprint.status_changed",
      targetType: "sprint",
      targetId: sprint._id,
      summary: `Moved sprint "${sprint.name}" from ${prevStatus} to ${req.body.status}`,
    });
  }

  const populated = await Sprint.findById(sprint._id).populate("project", "name key color");
  res.json({ sprint: populated });
}

async function deleteSprint(req, res) {
  assertCanWrite(req);
  const sprint = await Sprint.findByIdAndDelete(req.params.id);
  if (!sprint) throw new AppError("Sprint not found", 404);

  await Issue.updateMany({ sprint: sprint._id }, { $set: { sprint: null } });
  await recordAudit({
    actor: getActor(req),
    actorId: req.user?._id || null,
    action: "sprint.deleted",
    targetType: "sprint",
    targetId: sprint._id,
    summary: `Deleted sprint "${sprint.name}"`,
  });

  res.status(204).end();
}

module.exports = { listSprints, createSprint, updateSprint, deleteSprint };
