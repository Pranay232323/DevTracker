const express = require("express");
const { body, param, query } = require("express-validator");
const {
  createSprint,
  deleteSprint,
  listSprints,
  updateSprint,
} = require("../controllers/sprintsController");
const validateRequest = require("../middleware/validateRequest");

const router = express.Router();
const statuses = ["Planned", "Active", "Completed"];

router.get(
  "/",
  query("project").optional().isMongoId().withMessage("Invalid project ID"),
  query("status").optional().isIn(statuses).withMessage("Invalid sprint status"),
  validateRequest,
  listSprints,
);

router.post(
  "/",
  body("name").trim().notEmpty().withMessage("Sprint name is required").isLength({ max: 80 }),
  body("project").optional({ nullable: true }).custom((v) => !v || /^[a-f\d]{24}$/i.test(String(v))).withMessage("Invalid project ID"),
  body("goal").optional().trim().isLength({ max: 400 }),
  body("status").optional().isIn(statuses),
  body("startDate").optional({ nullable: true }).custom((v) => !v || !Number.isNaN(new Date(v).getTime())).withMessage("Invalid start date"),
  body("endDate").optional({ nullable: true }).custom((v) => !v || !Number.isNaN(new Date(v).getTime())).withMessage("Invalid end date"),
  validateRequest,
  createSprint,
);

router.patch(
  "/:id",
  param("id").isMongoId().withMessage("Invalid sprint ID"),
  body("name").optional().trim().notEmpty().isLength({ max: 80 }),
  body("project").optional({ nullable: true }).custom((v) => !v || /^[a-f\d]{24}$/i.test(String(v))).withMessage("Invalid project ID"),
  body("goal").optional().trim().isLength({ max: 400 }),
  body("status").optional().isIn(statuses),
  body("startDate").optional({ nullable: true }).custom((v) => !v || !Number.isNaN(new Date(v).getTime())).withMessage("Invalid start date"),
  body("endDate").optional({ nullable: true }).custom((v) => !v || !Number.isNaN(new Date(v).getTime())).withMessage("Invalid end date"),
  validateRequest,
  updateSprint,
);

router.delete(
  "/:id",
  param("id").isMongoId().withMessage("Invalid sprint ID"),
  validateRequest,
  deleteSprint,
);

module.exports = router;
