import mongoose from "mongoose";

const constructionProjectSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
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
      maxlength: 5000,
    },
    projectType: {
      type: String,
      required: true,
      enum: [
        "Building Construction",
        "Renovation",
        "Exterior Works",
        "Interior Fit-out",
        "Infrastructure",
        "Other",
      ],
    },
    state: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    city: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    address: {
      type: String,
      trim: true,
      maxlength: 250,
      default: "",
    },
    projectStatus: {
      type: String,
      enum: ["planning", "in_progress", "completed"],
      default: "in_progress",
      required: true,
    },
    area: {
      type: String,
      trim: true,
      maxlength: 100,
      default: "",
    },
    highlights: {
      type: [String],
      default: [],
    },
    images: {
      type: [String],
      default: [],
    },
    imagePublicIds: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: ["draft", "published"],
      default: "draft",
      required: true,
      index: true,
    },
  },
  { timestamps: true },
);

constructionProjectSchema.index({
  status: 1,
  projectStatus: 1,
  state: 1,
});

export default mongoose.models.ConstructionProject ||
  mongoose.model("ConstructionProject", constructionProjectSchema);
