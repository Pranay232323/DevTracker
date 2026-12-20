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
  const notification = await Notification.findByIdAndUpdate(
    req.params.id,
    { read: true },
    { new: true },
  );
  if (!notification) throw new AppError("Notification not found", 404);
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
