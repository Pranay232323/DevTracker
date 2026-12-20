const express = require("express");
const { body, param } = require("express-validator");
const {
  createProject,
  deleteProject,
  getProjects,
  updateProject,
} = require("../controllers/projectsController");
const validateRequest = require("../middleware/validateRequest");

const router = express.Router();

router.get("/", getProjects);

router.post(
  "/",
  body("name").trim().notEmpty().withMessage("Project name is required").isLength({ max: 80 }),
  body("key")
    .trim()
    .toUpperCase()
    .matches(/^[A-Z][A-Z0-9]{1,5}$/)
    .withMessage("Project key must be 2–6 uppercase letters/numbers starting with a letter"),
  body("description").optional().trim().isLength({ max: 400 }),
  body("color").optional().trim().matches(/^#[0-9a-fA-F]{6}$/).withMessage("Invalid hex color"),
  validateRequest,
  createProject,
);

router.patch(
  "/:id",
  param("id").isMongoId().withMessage("Invalid project ID"),
  body("name").optional().trim().notEmpty().isLength({ max: 80 }),
  body("description").optional().trim().isLength({ max: 400 }),
  body("color").optional().trim().matches(/^#[0-9a-fA-F]{6}$/),
  validateRequest,
  updateProject,
);

router.delete("/:id", param("id").isMongoId().withMessage("Invalid project ID"), validateRequest, deleteProject);

module.exports = router;
