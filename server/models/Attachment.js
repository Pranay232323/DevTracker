const mongoose = require("mongoose");

const attachmentSchema = new mongoose.Schema(
  {
    issue: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Issue",
      required: true,
      index: true,
    },
    filename: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    mimeType: {
      type: String,
      required: true,
      enum: [
        "image/png",
        "image/jpeg",
        "image/webp",
        "image/gif",
        "text/plain",
        "application/json",
      ],
    },
    size: {
      type: Number,
      required: true,
      min: 1,
      max: 2 * 1024 * 1024,
    },
    data: {
      type: String,
      required: true,
      select: false,
    },
    uploadedBy: {
      type: String,
      trim: true,
      maxlength: 60,
      default: "Team Member",
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

module.exports = mongoose.model("Attachment", attachmentSchema);
