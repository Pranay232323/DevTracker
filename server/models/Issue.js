const mongoose = require("mongoose");

const commentSchema = new mongoose.Schema(
  {
    author: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
      default: "Team Member",
    },
    text: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

const activitySchema = new mongoose.Schema(
  {
    actor: {
      type: String,
      trim: true,
      maxlength: 60,
      default: "Team Member",
    },
    action: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

const prLinkSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    url: {
      type: String,
      required: true,
      trim: true,
      maxlength: 400,
    },
    status: {
      type: String,
      enum: ["Open", "Merged", "Closed"],
      default: "Open",
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

const issueSchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      default: null,
      index: true,
    },
    sprint: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Sprint",
      default: null,
      index: true,
    },
    issueKey: {
      type: String,
      trim: true,
      uppercase: true,
      default: "",
      index: true,
    },
    estimate: {
      type: Number,
      default: null,
      min: 0,
      max: 100,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 5000,
    },
    type: {
      type: String,
      enum: ["Bug", "Feature", "Task", "Improvement"],
      default: "Bug",
    },
    priority: {
      type: String,
      enum: ["Low", "Medium", "High"],
      default: "Medium",
    },
    status: {
      type: String,
      enum: ["Open", "In Progress", "Resolved"],
      default: "Open",
    },
    assignee: {
      type: String,
      trim: true,
      maxlength: 60,
      default: "",
    },
    reporter: {
      type: String,
      trim: true,
      maxlength: 60,
      default: "",
    },
    environment: {
      type: String,
      enum: ["", "Production", "Staging", "Development", "Local"],
      default: "",
    },
    stepsToReproduce: {
      type: String,
      trim: true,
      maxlength: 3000,
      default: "",
    },
    labels: {
      type: [
        {
          type: String,
          trim: true,
          lowercase: true,
          maxlength: 24,
        },
      ],
      default: [],
      validate: {
        validator: (items) => items.length <= 8,
        message: "An issue can have at most 8 labels",
      },
    },
    dueDate: {
      type: Date,
      default: null,
    },
    comments: {
      type: [commentSchema],
      default: [],
    },
    activity: {
      type: [activitySchema],
      default: [],
    },
    prLinks: {
      type: [prLinkSchema],
      default: [],
    },
    attachmentCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true },
);

issueSchema.index({ status: 1, priority: 1, updatedAt: -1 });
issueSchema.index({ project: 1, status: 1, updatedAt: -1 });
issueSchema.index({ sprint: 1, status: 1 });

module.exports = mongoose.model("Issue", issueSchema);
