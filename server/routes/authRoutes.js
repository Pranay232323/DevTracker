const express = require("express");
const { body, param } = require("express-validator");
const { getMe, listTeam, login, register, updateUserRole } = require("../controllers/authController");
const { acceptInvite, createInvite, listInvites, revokeInvite } = require("../controllers/invitesController");
const { requireAuth, requireRole } = require("../middleware/auth");
const createRateLimiter = require("../middleware/rateLimit");
const validateRequest = require("../middleware/validateRequest");

const router = express.Router();
const authLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 100 });

router.post(
  "/register",
  authLimiter,
  body("name").trim().notEmpty().withMessage("Name is required").isLength({ max: 60 }),
  body("email").trim().isEmail().withMessage("Valid email is required").isLength({ max: 120 }),
  body("password").isLength({ min: 6 }).withMessage("Password must be at least 6 characters"),
  body("title").optional().trim().isLength({ max: 60 }),
  body("role").not().exists().withMessage("Role cannot be set during registration"),
  validateRequest,
  register,
);

router.post(
  "/login",
  authLimiter,
  body("email").trim().isEmail().withMessage("Valid email is required"),
  body("password").notEmpty().withMessage("Password is required"),
  validateRequest,
  login,
);

router.get("/me", requireAuth, getMe);
router.get("/team", listTeam);
router.patch(
  "/team/:id/role",
  requireAuth,
  requireRole("Admin"),
  param("id").isMongoId().withMessage("Invalid user ID"),
  body().custom((value) => {
    if (!value || Array.isArray(value) || typeof value !== "object") {
      throw new Error("Request body must be an object");
    }
    if (Object.keys(value).some((key) => key !== "role")) {
      throw new Error("Only the role field can be updated on this endpoint");
    }
    return true;
  }),
  body("role").isIn(["Admin", "Member", "Viewer"]).withMessage("Role must be Admin, Member, or Viewer"),
  validateRequest,
  updateUserRole,
);

router.get("/invites", requireAuth, requireRole("Admin"), listInvites);
router.post(
  "/invites",
  requireAuth,
  requireRole("Admin"),
  body("email").trim().isEmail().withMessage("Valid email is required").isLength({ max: 120 }),
  body("role").optional().isIn(["Admin", "Member", "Viewer"]).withMessage("Role must be Admin, Member, or Viewer"),
  body("title").optional().trim().isLength({ max: 60 }),
  validateRequest,
  createInvite,
);
router.delete(
  "/invites/:id",
  requireAuth,
  requireRole("Admin"),
  param("id").isMongoId().withMessage("Invalid invite ID"),
  validateRequest,
  revokeInvite,
);
router.post(
  "/accept-invite",
  authLimiter,
  body("token").trim().notEmpty().withMessage("Invite token is required"),
  body("name").trim().notEmpty().withMessage("Name is required").isLength({ max: 60 }),
  body("password").isLength({ min: 6 }).withMessage("Password must be at least 6 characters"),
  validateRequest,
  acceptInvite,
);

module.exports = router;
