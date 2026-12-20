const Issue = require("../models/Issue");
const AppError = require("../utils/AppError");

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function getIssues(req, res) {
  const { status, priority, search } = req.query;
  const filter = {};

  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (search) filter.title = { $regex: escapeRegex(search.trim()), $options: "i" };

  const issues = await Issue.find(filter).sort({ updatedAt: -1 });
  res.json({ issues });
}

async function getIssue(req, res) {
  const issue = await Issue.findById(req.params.id);
  if (!issue) throw new AppError("Issue not found", 404);
  res.json({ issue });
}

async function createIssue(req, res) {
  const issue = await Issue.create(req.body);
  res.status(201).json({ issue });
}

async function updateIssue(req, res) {
  const issue = await Issue.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!issue) throw new AppError("Issue not found", 404);
  res.json({ issue });
}

async function deleteIssue(req, res) {
  const issue = await Issue.findByIdAndDelete(req.params.id);
  if (!issue) throw new AppError("Issue not found", 404);
  res.status(204).end();
}

module.exports = { getIssues, getIssue, createIssue, updateIssue, deleteIssue };
