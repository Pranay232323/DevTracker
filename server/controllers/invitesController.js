const crypto = require("crypto");
const Invite = require("../models/Invite");
const User = require("../models/User");
const AppError = require("../utils/AppError");
const { signToken } = require("../middleware/auth");
const { recordAudit } = require("../utils/audit");

const AVATAR_COLORS = ["#6256cf", "#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899"];

function pickColor(seed) {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

function hashToken(rawToken) {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

function sanitizeInvite(invite) {
  const now = new Date();
  let status = "pending";
  if (invite.acceptedAt) status = "accepted";
  else if (invite.revokedAt) status = "revoked";
  else if (invite.expiresAt < now) status = "expired";

  return {
    _id: invite._id,
    email: invite.email,
    role: invite.role,
    title: invite.title,
    invitedByName: invite.invitedByName,
    expiresAt: invite.expiresAt,
    acceptedAt: invite.acceptedAt,
    revokedAt: invite.revokedAt,
    createdAt: invite.createdAt,
    status,
  };
}

function sanitizeUser(user) {
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    title: user.title,
    avatarColor: user.avatarColor,
    createdAt: user.createdAt,
  };
}

async function listInvites(_req, res) {
  const invites = await Invite.find({}).sort({ createdAt: -1 }).limit(100);
  res.json({ invites: invites.map(sanitizeInvite) });
}

async function createInvite(req, res) {
  const email = req.body.email.trim().toLowerCase();
  const role = req.body.role || "Member";
  const title = (req.body.title || "Developer").trim().slice(0, 60);

  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw new AppError("A user with that email already has an account", 409);
  }

  // Revoke any previous pending invite for the same email
  await Invite.updateMany(
    { email, acceptedAt: null, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );

  const rawToken = crypto.randomBytes(24).toString("hex");
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  const invite = await Invite.create({
    email,
    role,
    title,
    tokenHash: hashToken(rawToken),
    invitedBy: req.user._id,
    invitedByName: req.user.name,
    expiresAt,
  });

  await recordAudit({
    actor: req.user.name,
    actorId: req.user._id,
    action: "invite.created",
    targetType: "invite",
    targetId: invite._id,
    summary: `Invited ${email} as ${role}`,
    metadata: { email, role, title },
  });

  const clientBase = (process.env.CLIENT_URL || "http://localhost:5173").replace(/\/$/, "");
  res.status(201).json({
    invite: sanitizeInvite(invite),
    inviteToken: rawToken,
    inviteUrl: `${clientBase}/?invite=${rawToken}`,
  });
}

async function revokeInvite(req, res) {
  const invite = await Invite.findById(req.params.id);
  if (!invite) throw new AppError("Invite not found", 404);
  if (invite.acceptedAt) throw new AppError("Cannot revoke an already accepted invite", 400);

  invite.revokedAt = new Date();
  await invite.save();

  await recordAudit({
    actor: req.user.name,
    actorId: req.user._id,
    action: "invite.revoked",
    targetType: "invite",
    targetId: invite._id,
    summary: `Revoked invite for ${invite.email}`,
  });

  res.json({ invite: sanitizeInvite(invite) });
}

async function acceptInvite(req, res) {
  const { token, name, password } = req.body;
  const tokenHash = hashToken(token.trim());

  const invite = await Invite.findOneAndUpdate(
    {
      tokenHash,
      acceptedAt: null,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    },
    { $set: { acceptedAt: new Date() } },
    { new: true },
  );

  if (!invite) {
    throw new AppError("Invalid, expired, revoked, or already used invite link", 400);
  }

  const existingUser = await User.findOne({ email: invite.email });
  if (existingUser) {
    await Invite.findByIdAndUpdate(invite._id, { $set: { acceptedAt: null } });
    throw new AppError("An account with that email already exists", 409);
  }

  let user;
  try {
    user = await User.create({
      name: name.trim(),
      email: invite.email,
      password,
      role: invite.role,
      title: invite.title || "Developer",
      avatarColor: pickColor(invite.email),
    });
  } catch (error) {
    await Invite.findByIdAndUpdate(invite._id, { $set: { acceptedAt: null } });
    throw error;
  }

  await recordAudit({
    actor: user.name,
    actorId: user._id,
    action: "invite.accepted",
    targetType: "user",
    targetId: user._id,
    summary: `${user.name} (${user.email}) joined as ${user.role} via invite`,
  });

  const jwtToken = signToken(user._id);
  res.status(201).json({ token: jwtToken, user: sanitizeUser(user) });
}

module.exports = { listInvites, createInvite, revokeInvite, acceptInvite };
