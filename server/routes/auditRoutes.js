const express = require("express");
const { query } = require("express-validator");
const { getAuditLogs } = require("../controllers/auditController");
const { requireAuth, requireRole } = require("../middleware/auth");
const validateRequest = require("../middleware/validateRequest");

const router = express.Router();

router.get(
  "/",
  requireAuth,
  requireRole("Admin"),
  query("targetType").optional().isIn(["user", "invite", "project", "issue", "sprint", "integration"]),
  query("limit").optional().isInt({ min: 1, max: 200 }),
  validateRequest,
  getAuditLogs,
);

module.exports = router;
