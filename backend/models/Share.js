import mongoose from "mongoose";

const SharedFileItemSchema = new mongoose.Schema(
  {
    fileId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    filename: {
      type: String,
      required: true,
      trim: true,
    },
    contentType: {
      type: String,
      default: "application/octet-stream",
    },
    size: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false }
);

const ShareSchema = new mongoose.Schema(
  {
    shareId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    files: {
      type: [SharedFileItemSchema],
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: "At least one file is required.",
      },
    },
    totalSize: {
      type: Number,
      required: true,
      min: 0,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
    maxDownloads: {
      type: Number,
      default: null,
      min: 1,
    },
    downloadCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    passwordHash: {
      type: String,
      default: null,
      select: false,
    },
    passwordProtected: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

const Share = mongoose.models.Share || mongoose.model("Share", ShareSchema);

export default Share;
