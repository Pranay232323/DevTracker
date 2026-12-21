const AuditLog = require("../models/AuditLog");
const WorkspaceSettings = require("../models/WorkspaceSettings");
const { assertSafeWebhookUrl } = require("./urlSecurity");

async function recordAudit({ actor, actorId = null, action, targetType, targetId = "", summary, metadata = null }) {
  try {
    await AuditLog.create({
      actor: (actor || "System").trim().slice(0, 60),
      actorId,
      action,
      targetType,
      targetId: String(targetId || ""),
      summary: String(summary || "").slice(0, 300),
      metadata,
    });
  } catch (error) {
    console.error("Failed to record audit log:", error.message);
  }
}

async function emitWebhookEvent({ event, text, payload = {} }) {
  try {
    const settings = await WorkspaceSettings.findOne({ key: "default" });
    if (!settings || !settings.webhookEnabled || !settings.webhookUrl) return false;

    const urlCheck = await assertSafeWebhookUrl(settings.webhookUrl);
    if (!urlCheck.valid) {
      console.warn("Webhook delivery blocked by URL policy:", urlCheck.reason);
      return false;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      await fetch(urlCheck.url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        redirect: "error",
        body: JSON.stringify({
          text,
          event,
          workspace: settings.workspaceName,
          timestamp: new Date().toISOString(),
          ...payload,
        }),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
    return true;
  } catch (error) {
    console.error("Webhook delivery skipped:", error.message);
    return false;
  }
}

module.exports = { recordAudit, emitWebhookEvent };
