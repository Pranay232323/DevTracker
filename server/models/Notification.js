const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    actor: {
      type: String,
      required: true,
      trim: true,
    },
    issue: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Issue",
      required: true,
    },
    issueKey: {
      type: String,
      default: "",
    },
    issueTitle: {
      type: String,
      default: "",
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 240,
    },
    read: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

notificationSchema.index({ recipient: 1, read: 1, createdAt: -1 });

module.exports = mongoose.model("Notification", notificationSchema);
