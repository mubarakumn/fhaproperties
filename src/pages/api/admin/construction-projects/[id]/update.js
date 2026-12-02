import mongoose from "mongoose";
import {
  getAdminFromCookies,
  isSameOriginRequest,
} from "../../../../../lib/adminAuth.js";
import { connectDB } from "../../../../../lib/db.js";
import ConstructionProject from "../../../../../models/ConstructionProject.js";

export const prerender = false;

const allowedProjectTypes = new Set([
  "Building Construction",
  "Renovation",
  "Exterior Works",
  "Interior Fit-out",
  "Infrastructure",
  "Other",
]);
const allowedProjectStatuses = new Set([
  "planning",
  "in_progress",
  "completed",
]);

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function clean(value, maxLength) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

export async function POST({ request, cookies, params }) {
  if (!(await getAdminFromCookies(cookies))) {
    return json({ message: "Admin authentication required." }, 401);
  }

  if (!isSameOriginRequest(request)) {
    return json({ message: "Invalid request origin." }, 403);
  }

  if (!mongoose.Types.ObjectId.isValid(params.id)) {
    return json({ message: "Invalid construction project." }, 400);
  }

  let form;
  try {
    form = await request.formData();
  } catch {
    return json({ message: "Invalid project update." }, 400);
  }

  const title = clean(form.get("title"), 160);
  const description = clean(form.get("description"), 5000);
  const projectType = clean(form.get("projectType"), 40);
  const state = clean(form.get("state"), 80);
  const city = clean(form.get("city"), 100);
  const address = clean(form.get("address"), 250);
  const area = clean(form.get("area"), 100);
  const projectStatus = clean(form.get("projectStatus"), 20);
  const rawHighlights = clean(form.get("highlights"), 1000);

  if (!title || !description || !projectType || !state || !city) {
    return json(
      { message: "Please provide a title, description, project type, state, and city." },
      400,
    );
  }

  if (!allowedProjectTypes.has(projectType)) {
    return json({ message: "Invalid construction project type." }, 400);
  }

  if (!allowedProjectStatuses.has(projectStatus)) {
    return json({ message: "Invalid construction project stage." }, 400);
  }

  const highlights = rawHighlights
    ? rawHighlights
        .split(",")
        .map((item) => clean(item, 100))
        .filter(Boolean)
        .slice(0, 10)
    : [];

  try {
    await connectDB();
    const project = await ConstructionProject.findOneAndUpdate(
      { _id: params.id, status: "draft" },
      {
        $set: {
          title,
          description,
          projectType,
          state,
          city,
          address,
          area,
          projectStatus,
          highlights,
        },
      },
      { new: true, runValidators: true },
    ).lean();

    if (!project) {
      return json(
        { message: "Draft not found. Only construction project drafts can be edited." },
        404,
      );
    }

    return json({
      success: true,
      message: "Construction project draft updated.",
      project: { id: project._id.toString(), title: project.title },
    });
  } catch (error) {
    console.error("Construction project draft update failed:", error);
    return json(
      { message: "Could not update the draft. Please try again." },
      500,
    );
  }
}
