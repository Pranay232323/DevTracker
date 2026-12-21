const Project = require("../models/Project");
const Issue = require("../models/Issue");
const AppError = require("../utils/AppError");
const { recordAudit } = require("../utils/audit");

function assertCanWrite(req) {
  if (req.user && req.user.role === "Viewer") {
    throw new AppError("Viewers have read-only access and cannot modify projects", 403);
  }
}

async function getProjects(_req, res) {
  const projects = await Project.find({}).sort({ createdAt: 1 });
  const counts = await Issue.aggregate([
    {
      $group: {
        _id: "$project",
        total: { $sum: 1 },
        open: { $sum: { $cond: [{ $ne: ["$status", "Resolved"] }, 1, 0] } },
      },
    },
  ]);

  const countMap = new Map(counts.map((c) => [String(c._id || ""), c]));
  const result = projects.map((project) => {
    const stat = countMap.get(String(project._id)) || { total: 0, open: 0 };
    return {
      ...project.toObject(),
      issueCount: stat.total,
      openCount: stat.open,
    };
  });

  res.json({ projects: result });
}

async function createProject(req, res) {
  assertCanWrite(req);
  const key = req.body.key.trim().toUpperCase();
  const existing = await Project.findOne({ key });
  if (existing) {
    throw new AppError(`Project key "${key}" is already in use`, 409);
  }

  const project = await Project.create({
    name: req.body.name.trim(),
    key,
    description: (req.body.description || "").trim(),
    color: req.body.color || "#6256cf",
    owner: req.user ? req.user._id : null,
    members: req.user ? [req.user._id] : [],
  });

  await recordAudit({
    actor: req.user?.name || "Team Member",
    actorId: req.user?._id || null,
    action: "project.created",
    targetType: "project",
    targetId: project._id,
    summary: `Created project ${project.key} — ${project.name}`,
  });

  res.status(201).json({
    project: { ...project.toObject(), issueCount: 0, openCount: 0 },
  });
}

async function updateProject(req, res) {
  assertCanWrite(req);
  const updates = {};
  for (const field of ["name", "description", "color"]) {
    if (Object.prototype.hasOwnProperty.call(req.body, field)) {
      updates[field] = req.body[field];
    }
  }
  const project = await Project.findByIdAndUpdate(req.params.id, updates, {
    new: true,
    runValidators: true,
  });
  if (!project) throw new AppError("Project not found", 404);
  res.json({ project });
}

async function deleteProject(req, res) {
  assertCanWrite(req);
  const project = await Project.findByIdAndDelete(req.params.id);
  if (!project) throw new AppError("Project not found", 404);
  await Issue.updateMany({ project: project._id }, { $set: { project: null } });
  await recordAudit({
    actor: req.user?.name || "Team Member",
    actorId: req.user?._id || null,
    action: "project.deleted",
    targetType: "project",
    targetId: project._id,
    summary: `Deleted project ${project.key} — ${project.name}`,
  });
  res.status(204).end();
}

module.exports = { getProjects, createProject, updateProject, deleteProject };
