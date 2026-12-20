const express = require("express");
const { body, param, query } = require("express-validator");
const {
  createIssue,
  deleteIssue,
  getIssue,
  getIssues,
  updateIssue,
} = require("../controllers/issuesController");
const validateRequest = require("../middleware/validateRequest");

const router = express.Router();
const priorities = ["Low", "Medium", "High"];
const statuses = ["Open", "In Progress", "Resolved"];
const allowedFields = ["title", "description", "priority", "status"];

const validId = param("id").isMongoId().withMessage("Invalid issue ID");
const validTitle = body("title")
  .trim()
  .notEmpty()
  .withMessage("Title is required")
  .bail()
  .isLength({ max: 120 })
  .withMessage("Title must be 120 characters or fewer");
const validDescription = body("description")
  .trim()
  .notEmpty()
  .withMessage("Description is required")
  .bail()
  .isLength({ max: 5000 })
  .withMessage("Description must be 5000 characters or fewer");
const validPriority = body("priority")
  .optional()
  .isIn(priorities)
  .withMessage("Priority must be Low, Medium, or High");
const validStatus = body("status")
  .optional()
  .isIn(statuses)
  .withMessage("Status must be Open, In Progress, or Resolved");

router.get(
  "/",
  query("status").optional().isIn(statuses).withMessage("Invalid status filter"),
  query("priority").optional().isIn(priorities).withMessage("Invalid priority filter"),
  query("search")
    .optional()
    .isString()
    .isLength({ max: 100 })
    .withMessage("Search must be 100 characters or fewer"),
  validateRequest,
  getIssues,
);
router.get("/:id", validId, validateRequest, getIssue);
router.post(
  "/",
  body().custom((value) => {
    if (!value || Array.isArray(value) || typeof value !== "object") {
      throw new Error("Request body must be an object");
    }
    if (Object.keys(value).some((key) => !allowedFields.includes(key))) {
      throw new Error("Request contains unsupported fields");
    }
    return true;
  }),
  validTitle,
  validDescription,
  validPriority,
  validStatus,
  validateRequest,
  createIssue,
);
router.patch(
  "/:id",
  validId,
  body().custom((value) => {
    if (!value || Array.isArray(value) || typeof value !== "object") {
      throw new Error("Request body must be an object");
    }
    const keys = Object.keys(value);
    if (!keys.length) throw new Error("At least one field is required");
    if (keys.some((key) => !allowedFields.includes(key))) {
      throw new Error("Request contains unsupported fields");
    }
    return true;
  }),
  body("title")
    .optional()
    .trim()
    .notEmpty()
    .withMessage("Title cannot be empty")
    .bail()
    .isLength({ max: 120 })
    .withMessage("Title must be 120 characters or fewer"),
  body("description")
    .optional()
    .trim()
    .notEmpty()
    .withMessage("Description cannot be empty")
    .bail()
    .isLength({ max: 5000 })
    .withMessage("Description must be 5000 characters or fewer"),
  validPriority,
  validStatus,
  validateRequest,
  updateIssue,
);
router.delete("/:id", validId, validateRequest, deleteIssue);

module.exports = router;
