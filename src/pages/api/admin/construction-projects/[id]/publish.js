import mongoose from "mongoose";
import {
  getAdminFromCookies,
  isSameOriginRequest,
} from "../../../../../lib/adminAuth.js";
import { connectDB } from "../../../../../lib/db.js";
import ConstructionProject from "../../../../../models/ConstructionProject.js";

export const prerender = false;

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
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

  try {
    await connectDB();
    const project = await ConstructionProject.findOneAndUpdate(
      { _id: params.id, status: "draft" },
      { $set: { status: "published" } },
      { new: true, runValidators: true },
    ).lean();

    if (!project) {
      return json(
        { message: "Draft not found. Only construction project drafts can be published." },
        404,
      );
    }

    return json({
      success: true,
      message: "Construction project published.",
      project: { id: project._id.toString(), slug: project.slug },
    });
  } catch (error) {
    console.error("Construction project publishing failed:", error);
    return json(
      { message: "Could not publish the construction project. Please try again." },
      500,
    );
  }
}
