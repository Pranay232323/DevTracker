const jwt = require("jsonwebtoken");
const User = require("../models/User");
const AppError = require("../utils/AppError");

function getJwtSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET must be set in production");
  }
  return "devtrack-local-dev-secret-change-me";
}

function signToken(userId) {
  return jwt.sign({ sub: userId }, getJwtSecret(), { expiresIn: "7d" });
}

async function resolveUserFromHeader(req) {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) return null;
  const token = header.slice(7).trim();
  if (!token) return null;

  try {
    const decoded = jwt.verify(token, getJwtSecret());
    const user = await User.findById(decoded.sub);
    return user || null;
  } catch {
    return null;
  }
}

async function optionalAuth(req, _res, next) {
  try {
    req.user = await resolveUserFromHeader(req);
    next();
  } catch (error) {
    next(error);
  }
}

async function requireAuth(req, _res, next) {
  try {
    const user = await resolveUserFromHeader(req);
    if (!user) {
      return next(new AppError("Authentication required. Please sign in.", 401));
    }
    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError("Authentication required", 401));
    }
    if (!roles.includes(req.user.role)) {
      return next(new AppError(`This action requires one of these roles: ${roles.join(", ")}`, 403));
    }
    next();
  };
}

module.exports = { getJwtSecret, signToken, optionalAuth, requireAuth, requireRole };
