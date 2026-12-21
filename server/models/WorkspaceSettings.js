const mongoose = require("mongoose");

const workspaceSettingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: "default",
      unique: true,
    },
    workspaceName: {
      type: String,
      trim: true,
      maxlength: 80,
      default: "DevTrack Workspace",
    },
    webhookEnabled: {
      type: Boolean,
      default: false,
    },
    webhookUrl: {
      type: String,
      trim: true,
      maxlength: 400,
      default: "",
    },
    githubAutoResolve: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true },
);

module.exports = mongoose.model("WorkspaceSettings", workspaceSettingsSchema);
