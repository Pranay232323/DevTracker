const express = require("express");
const { body } = require("express-validator");
const {
  getSettings,
  handleGithubWebhook,
  testWebhook,
  updateSettings,
} = require("../controllers/integrationsController");
const { requireAuth, requireRole } = require("../middleware/auth");
const validateRequest = require("../middleware/validateRequest");

const router = express.Router();

router.get("/settings", requireAuth, requireRole("Admin"), getSettings);
router.patch(
  "/settings",
  requireAuth,
  requireRole("Admin"),
  body("workspaceName").optional().trim().isLength({ max: 80 }),
  body("webhookEnabled").optional().isBoolean(),
  body("webhookUrl").optional().trim().isLength({ max: 400 }),
  body("githubAutoResolve").optional().isBoolean(),
  validateRequest,
  updateSettings,
);
router.post("/test-webhook", requireAuth, requireRole("Admin"), testWebhook);
router.post("/github", handleGithubWebhook);

module.exports = router;
