const User = require("../models/User");
const AppError = require("../utils/AppError");
const { signToken } = require("../middleware/auth");

const AVATAR_COLORS = ["#6256cf", "#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899"];

function pickColor(seed) {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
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

async function register(req, res) {
  const { name, email, password, title } = req.body;
  const normalizedEmail = email.trim().toLowerCase();

  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new AppError("An account with that email already exists", 409);
  }

  const userCount = await User.countDocuments();
  const role = userCount === 0 ? "Admin" : "Member";

  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    password,
    role,
    title: (title || "Developer").trim().slice(0, 60),
    avatarColor: pickColor(normalizedEmail),
  });

  const token = signToken(user._id);
  res.status(201).json({ token, user: sanitizeUser(user) });
}

async function login(req, res) {
  const { email, password } = req.body;
  const normalizedEmail = email.trim().toLowerCase();

  const user = await User.findOne({ email: normalizedEmail }).select("+password");
  if (!user || !(await user.comparePassword(password))) {
    throw new AppError("Invalid email or password", 401);
  }

  const token = signToken(user._id);
  res.json({ token, user: sanitizeUser(user) });
}

async function getMe(req, res) {
  res.json({ user: sanitizeUser(req.user) });
}

async function listTeam(_req, res) {
  const users = await User.find({}).sort({ name: 1 });
  res.json({ users: users.map(sanitizeUser) });
}

async function updateUserRole(req, res) {
  const { role } = req.body;
  const user = await User.findByIdAndUpdate(
    req.params.id,
    { role },
    { new: true, runValidators: true },
  );
  if (!user) throw new AppError("User not found", 404);
  res.json({ user: sanitizeUser(user) });
}

module.exports = { register, login, getMe, listTeam, updateUserRole };
