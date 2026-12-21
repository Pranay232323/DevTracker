const express = require("express");
const { body, param, query } = require("express-validator");
const {
  addComment,
  addPrLink,
  bulkUpdateIssues,
  createIssue,
  deleteAttachment,
  deleteComment,
  deleteIssue,
  deletePrLink,
  downloadAttachment,
  getIssue,
  getIssues,
  getIssueStats,
  listAttachments,
  updateIssue,
  uploadAttachment,
} = require("../controllers/issuesController");
const validateRequest = require("../middleware/validateRequest");

const router = express.Router();
const priorities = ["Low", "Medium", "High"];
const statuses = ["Open", "In Progress", "Resolved"];
const types = ["Bug", "Feature", "Task", "Improvement"];
const environments = ["", "Production", "Staging", "Development", "Local"];
const sortOptions = ["updated", "newest", "oldest", "priority", "dueDate"];
const allowedFields = [
  "project",
  "sprint",
  "estimate",
  "title",
  "description",
  "type",
  "priority",
  "status",
  "assignee",
  "reporter",
  "environment",
  "stepsToReproduce",
  "labels",
  "dueDate",
  "actor",
];

const validId = param("id").isMongoId().withMessage("Invalid issue ID");
const validCommentId = param("commentId").isMongoId().withMessage("Invalid comment ID");
const validSprint = body("sprint")
  .optional({ nullable: true })
  .custom((value) => {
    if (value === null || value === "") return true;
    return /^[a-f\d]{24}$/i.test(String(value));
  })
  .withMessage("Invalid sprint ID");
const validEstimate = body("estimate")
  .optional({ nullable: true })
  .custom((value) => {
    if (value === null || value === "") return true;
    const num = Number(value);
    return Number.isFinite(num) && num >= 0 && num <= 100;
  })
  .withMessage("Estimate must be between 0 and 100");
const validProject = body("project")
  .optional({ nullable: true })
  .custom((value) => {
    if (value === null || value === "") return true;
    return /^[a-f\d]{24}$/i.test(String(value));
  })
  .withMessage("Invalid project ID");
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
const validType = body("type")
  .optional()
  .isIn(types)
  .withMessage("Type must be Bug, Feature, Task, or Improvement");
const validPriority = body("priority")
  .optional()
  .isIn(priorities)
  .withMessage("Priority must be Low, Medium, or High");
const validStatus = body("status")
  .optional()
  .isIn(statuses)
  .withMessage("Status must be Open, In Progress, or Resolved");
const validEnvironment = body("environment")
  .optional()
  .isIn(environments)
  .withMessage("Environment must be Production, Staging, Development, Local, or empty");
const validAssignee = body("assignee")
  .optional()
  .isString()
  .trim()
  .isLength({ max: 60 })
  .withMessage("Assignee must be 60 characters or fewer");
const validReporter = body("reporter")
  .optional()
  .isString()
  .trim()
  .isLength({ max: 60 })
  .withMessage("Reporter must be 60 characters or fewer");
const validActor = body("actor")
  .optional()
  .isString()
  .trim()
  .isLength({ max: 60 })
  .withMessage("Actor must be 60 characters or fewer");
const validSteps = body("stepsToReproduce")
  .optional()
  .isString()
  .trim()
  .isLength({ max: 3000 })
  .withMessage("Steps to reproduce must be 3000 characters or fewer");
const validLabels = body("labels")
  .optional()
  .isArray({ max: 8 })
  .withMessage("Labels must be an array of up to 8 items");
const validDueDate = body("dueDate")
  .optional({ nullable: true })
  .custom((value) => {
    if (value === null || value === "") return true;
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      throw new Error("Due date must be a valid date");
    }
    return true;
  });

router.get("/stats", query("project").optional().isMongoId(), validateRequest, getIssueStats);

router.post(
  "/bulk",
  body("ids").isArray({ min: 1, max: 100 }).withMessage("Select at least one issue"),
  body("ids.*").isMongoId().withMessage("Invalid issue ID in selection"),
  body("action").isIn(["status", "priority", "assignee", "delete"]).withMessage("Invalid bulk action"),
  body("value").custom((value, { req }) => {
    if (req.body.action === "status" && !statuses.includes(value)) {
      throw new Error("Bulk status value must be Open, In Progress, or Resolved");
    }
    if (req.body.action === "priority" && !priorities.includes(value)) {
      throw new Error("Bulk priority value must be Low, Medium, or High");
    }
    if (req.body.action === "assignee" && typeof value !== "string") {
      throw new Error("Bulk assignee value must be a string");
    }
    if (req.body.action === "assignee" && value.length > 60) {
      throw new Error("Assignee must be 60 characters or fewer");
    }
    return true;
  }),
  body("actor").optional().isString().trim().isLength({ max: 60 }),
  validateRequest,
  bulkUpdateIssues,
);

router.get(
  "/",
  query("project").optional().isMongoId().withMessage("Invalid project filter"),
  query("sprint").optional().isString().isLength({ max: 40 }),
  query("page").optional().isInt({ min: 1 }),
  query("limit").optional().isInt({ min: 1, max: 100 }),
  query("status").optional().isIn(statuses).withMessage("Invalid status filter"),
  query("priority").optional().isIn(priorities).withMessage("Invalid priority filter"),
  query("type").optional().isIn(types).withMessage("Invalid type filter"),
  query("assignee").optional().isString().isLength({ max: 60 }),
  query("label").optional().isString().isLength({ max: 24 }),
  query("sort").optional().isIn(sortOptions).withMessage("Invalid sort option"),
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
  validProject,
  validSprint,
  validEstimate,
  validTitle,
  validDescription,
  validType,
  validPriority,
  validStatus,
  validEnvironment,
  validAssignee,
  validReporter,
  validActor,
  validSteps,
  validLabels,
  validDueDate,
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
  validProject,
  validSprint,
  validEstimate,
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
  validType,
  validPriority,
  validStatus,
  validEnvironment,
  validAssignee,
  validReporter,
  validActor,
  validSteps,
  validLabels,
  validDueDate,
  validateRequest,
  updateIssue,
);

router.delete("/:id", validId, validateRequest, deleteIssue);

router.post(
  "/:id/comments",
  validId,
  body("author")
    .optional()
    .isString()
    .trim()
    .isLength({ max: 60 })
    .withMessage("Author must be 60 characters or fewer"),
  body("text")
    .isString()
    .trim()
    .notEmpty()
    .withMessage("Comment text is required")
    .bail()
    .isLength({ max: 2000 })
    .withMessage("Comment must be 2000 characters or fewer"),
  validateRequest,
  addComment,
);

router.delete("/:id/comments/:commentId", validId, validCommentId, validateRequest, deleteComment);

router.get("/:id/attachments", validId, validateRequest, listAttachments);
router.post(
  "/:id/attachments",
  validId,
  body("filename").trim().notEmpty().withMessage("Filename is required").isLength({ max: 120 }),
  body("mimeType").trim().notEmpty().withMessage("MIME type is required"),
  body("data").isString().notEmpty().withMessage("Attachment data is required"),
  validateRequest,
  uploadAttachment,
);
router.get(
  "/:id/attachments/:attachmentId",
  validId,
  param("attachmentId").isMongoId().withMessage("Invalid attachment ID"),
  validateRequest,
  downloadAttachment,
);
router.delete(
  "/:id/attachments/:attachmentId",
  validId,
  param("attachmentId").isMongoId().withMessage("Invalid attachment ID"),
  validateRequest,
  deleteAttachment,
);

router.post(
  "/:id/pr-links",
  validId,
  body("title").trim().notEmpty().withMessage("PR title is required").isLength({ max: 120 }),
  body("url").trim().isURL({ protocols: ["http", "https"], require_protocol: true }).withMessage("Valid http(s) URL is required"),
  body("status").optional().isIn(["Open", "Merged", "Closed"]),
  validateRequest,
  addPrLink,
);
router.delete(
  "/:id/pr-links/:linkId",
  validId,
  param("linkId").isMongoId().withMessage("Invalid PR link ID"),
  validateRequest,
  deletePrLink,
);

module.exports = router;
