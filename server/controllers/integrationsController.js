const crypto = require("crypto");
const WorkspaceSettings = require("../models/WorkspaceSettings");
const Issue = require("../models/Issue");
const AppError = require("../utils/AppError");
const { emitWebhookEvent, recordAudit } = require("../utils/audit");
const { isSafeHttpUrl, validateWebhookUrlSyntax } = require("../utils/urlSecurity");

async function getOrCreateSettings() {
  let settings = await WorkspaceSettings.findOne({ key: "default" });
  if (!settings) {
    settings = await WorkspaceSettings.create({ key: "default" });
  }
  return settings;
}

function sanitizeSettings(settings) {
  return {
    workspaceName: settings.workspaceName,
    webhookEnabled: settings.webhookEnabled,
    webhookUrl: settings.webhookUrl,
    githubAutoResolve: settings.githubAutoResolve,
    updatedAt: settings.updatedAt,
  };
}

async function getSettings(_req, res) {
  const settings = await getOrCreateSettings();
  res.json({ settings: sanitizeSettings(settings) });
}

async function updateSettings(req, res) {
  const settings = await getOrCreateSettings();
  if (Object.prototype.hasOwnProperty.call(req.body, "workspaceName")) {
    settings.workspaceName = req.body.workspaceName.trim() || "DevTrack Workspace";
  }
  if (Object.prototype.hasOwnProperty.call(req.body, "webhookEnabled")) {
    settings.webhookEnabled = Boolean(req.body.webhookEnabled);
  }
  if (Object.prototype.hasOwnProperty.call(req.body, "webhookUrl")) {
    const url = (req.body.webhookUrl || "").trim();
    if (url) {
      const check = validateWebhookUrlSyntax(url);
      if (!check.valid) {
        throw new AppError(check.reason, 400);
      }
      settings.webhookUrl = check.url;
    } else {
      settings.webhookUrl = "";
    }
  }
  if (Object.prototype.hasOwnProperty.call(req.body, "githubAutoResolve")) {
    settings.githubAutoResolve = Boolean(req.body.githubAutoResolve);
  }
  await settings.save();

  await recordAudit({
    actor: req.user.name,
    actorId: req.user._id,
    action: "integration.updated",
    targetType: "integration",
    targetId: settings._id,
    summary: `Updated workspace integration settings (webhook ${settings.webhookEnabled ? "enabled" : "disabled"})`,
  });

  res.json({ settings: sanitizeSettings(settings) });
}

async function testWebhook(req, res) {
  const settings = await getOrCreateSettings();
  if (!settings.webhookUrl) {
    throw new AppError("Save a valid HTTPS webhook URL first before sending a test event", 400);
  }
  const check = validateWebhookUrlSyntax(settings.webhookUrl);
  if (!check.valid) {
    throw new AppError(check.reason, 400);
  }
  const delivered = await emitWebhookEvent({
    event: "integration.test",
    text: `DevTrack test notification sent by ${req.user.name}`,
    payload: { actor: req.user.name },
  });
  res.json({ delivered });
}

function verifyGithubSignature(req) {
  const secret = process.env.GITHUB_WEBHOOK_SECRET;
  if (!secret) {
    return process.env.NODE_ENV !== "production";
  }
  const sig = req.headers["x-hub-signature-256"];
  if (!sig || !req.rawBody) return false;
  const expected = `sha256=${crypto.createHmac("sha256", secret).update(req.rawBody).digest("hex")}`;
  try {
    return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  } catch {
    return false;
  }
}

async function handleGithubWebhook(req, res) {
  if (!verifyGithubSignature(req)) {
    throw new AppError("Invalid GitHub webhook signature", 401);
  }

  const event = req.headers["x-github-event"] || req.body?.event || "pull_request";
  if (event !== "pull_request") {
    return res.json({ ignored: true, reason: `Unhandled event: ${event}` });
  }

  const pr = req.body?.pull_request;
  if (!pr || !pr.html_url || !pr.title || !isSafeHttpUrl(pr.html_url)) {
    return res.status(400).json({ status: "error", message: "Invalid pull_request payload" });
  }

  const textToScan = `${pr.title} ${pr.body || ""} ${pr.head?.ref || ""}`;
  const keyMatches = Array.from(new Set(textToScan.toUpperCase().match(/\b[A-Z][A-Z0-9]{1,5}-\d+\b/g) || []));
  if (!keyMatches.length) {
    return res.json({ updated: 0, matchedKeys: [] });
  }

  const settings = await getOrCreateSettings();
  const action = req.body?.action || "opened";
  const prStatus = pr.merged ? "Merged" : action === "closed" ? "Closed" : "Open";
  const issues = await Issue.find({ issueKey: { $in: keyMatches } });

  let updated = 0;
  for (const issue of issues) {
    const existingLink = issue.prLinks.find((l) => l.url === pr.html_url);
    if (existingLink) {
      existingLink.status = prStatus;
      existingLink.title = pr.title.slice(0, 120);
    } else {
      issue.prLinks.push({
        title: pr.title.slice(0, 120),
        url: pr.html_url.slice(0, 400),
        status: prStatus,
      });
    }

    if (settings.githubAutoResolve) {
      if (pr.merged && issue.status !== "Resolved") {
        issue.status = "Resolved";
        issue.activity.push({ actor: "GitHub", action: `auto-resolved via merged PR "${pr.title.slice(0, 80)}"` });
      } else if ((action === "opened" || action === "reopened") && issue.status === "Open") {
        issue.status = "In Progress";
        issue.activity.push({ actor: "GitHub", action: `moved to In Progress from PR "${pr.title.slice(0, 80)}"` });
      }
    }

    await issue.save();
    updated += 1;

    if (pr.merged) {
      emitWebhookEvent({
        event: "issue.auto_resolved",
        text: `${issue.issueKey} auto-resolved by merged PR: ${pr.title}`,
        payload: { issueKey: issue.issueKey, prUrl: pr.html_url },
      });
    }
  }

  res.json({ updated, matchedKeys: keyMatches });
}

module.exports = { getSettings, updateSettings, testWebhook, handleGithubWebhook };
