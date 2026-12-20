const express = require("express");
const { body, param } = require("express-validator");
const { getMe, listTeam, login, register, updateUserRole } = require("../controllers/authController");
const { requireAuth, requireRole } = require("../middleware/auth");
const validateRequest = require("../middleware/validateRequest");

const router = express.Router();

router.post(
  "/register",
  body("name").trim().notEmpty().withMessage("Name is required").isLength({ max: 60 }),
  body("email").trim().isEmail().withMessage("Valid email is required").isLength({ max: 120 }),
  body("password").isLength({ min: 6 }).withMessage("Password must be at least 6 characters"),
  body("title").optional().trim().isLength({ max: 60 }),
  validateRequest,
  register,
);

router.post(
  "/login",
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
  body("role").isIn(["Admin", "Member", "Viewer"]).withMessage("Invalid role"),
  validateRequest,
  updateUserRole,
);

module.exports = router;
