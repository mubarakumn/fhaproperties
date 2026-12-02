import mongoose from "mongoose";
import {
  getAdminFromCookies,
  isSameOriginRequest,
} from "../../../../../lib/adminAuth.js";
import { deletePropertyImage } from "../../../../../lib/cloudinary.js";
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

    const project = await ConstructionProject.findOne({
      _id: params.id,
      status: { $in: ["draft", "published"] },
    }).lean();

    if (!project) {
      return json(
        { message: "Construction project not found or is no longer available for removal." },
        404,
      );
    }

    const cleanupResults = await Promise.allSettled(
      (project.imagePublicIds || []).map((publicId) =>
        deletePropertyImage(publicId),
      ),
    );
    const cleanupErrors = cleanupResults.filter(
      (result) => result.status === "rejected",
    );

    if (cleanupErrors.length) {
      console.error(
        "Failed to clean up construction project images:",
        cleanupErrors.map((result) => result.reason),
      );
      return json(
        { message: "Could not delete the project's photos. Please try again." },
        502,
      );
    }

    const deletedProject = await ConstructionProject.findOneAndDelete({
      _id: project._id,
      status: project.status,
    });

    if (!deletedProject) {
      return json(
        { message: "This project changed while being removed. Please reload and try again." },
        409,
      );
    }

    return json({
      success: true,
      message: "Construction project removed.",
    });
  } catch (error) {
    console.error("Construction project draft deletion failed:", error);
    return json(
      { message: "Could not remove the construction project. Please try again." },
      500,
    );
  }
}
