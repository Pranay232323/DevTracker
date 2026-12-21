const Notification = require("../models/Notification");
const AppError = require("../utils/AppError");

async function getNotifications(req, res) {
  const recipient = (req.user && req.user.name) || (req.query.recipient || "").trim();
  if (!recipient) {
    return res.json({ notifications: [], unreadCount: 0 });
  }

  const notifications = await Notification.find({ recipient })
    .sort({ createdAt: -1 })
    .limit(30);
  const unreadCount = notifications.filter((n) => !n.read).length;

  res.json({ notifications, unreadCount });
}

async function markRead(req, res) {
  const notification = await Notification.findById(req.params.id);
  if (!notification) throw new AppError("Notification not found", 404);

  if (req.user && notification.recipient.toLowerCase() !== req.user.name.toLowerCase()) {
    throw new AppError("You cannot modify another user's notification", 403);
  }

  notification.read = true;
  await notification.save();
  res.json({ notification });
}

async function markAllRead(req, res) {
  const recipient = (req.user && req.user.name) || (req.body.recipient || "").trim();
  if (recipient) {
    await Notification.updateMany({ recipient, read: false }, { $set: { read: true } });
  }
  res.json({ ok: true });
}

module.exports = { getNotifications, markRead, markAllRead };
