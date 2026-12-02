import mongoose from "mongoose";

const serviceSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    category: {
      type: String,
      trim: true,
      maxlength: 80,
      default: "Additional service",
    },
    status: {
      type: String,
      enum: ["under_construction"],
      default: "under_construction",
      required: true,
      index: true,
    },
  },
  { timestamps: true },
);

export default mongoose.models.Service ||
  mongoose.model("Service", serviceSchema);
