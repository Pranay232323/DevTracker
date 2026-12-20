const mongoose = require("mongoose");

const projectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      minlength: 2,
      maxlength: 6,
      match: /^[A-Z][A-Z0-9]{1,5}$/,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 400,
      default: "",
    },
    color: {
      type: String,
      default: "#6256cf",
    },
    nextIssueNumber: {
      type: Number,
      default: 1,
      min: 1,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    members: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
  },
  { timestamps: true },
);

module.exports = mongoose.model("Project", projectSchema);
