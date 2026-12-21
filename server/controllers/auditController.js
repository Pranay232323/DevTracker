const AuditLog = require("../models/AuditLog");

async function getAuditLogs(req, res) {
  const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 200);
  const filter = {};
  if (req.query.targetType) filter.targetType = req.query.targetType;

  const logs = await AuditLog.find(filter).sort({ createdAt: -1 }).limit(limit);
  res.json({ logs });
}

module.exports = { getAuditLogs };
