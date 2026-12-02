import { randomBytes } from "node:crypto";
import {
  getAdminFromCookies,
  isSameOriginRequest,
} from "../../../../lib/adminAuth.js";
import {
  deletePropertyImage,
  uploadConstructionProjectImage,
} from "../../../../lib/cloudinary.js";
import { connectDB } from "../../../../lib/db.js";
import {
  collectPropertyImageUrls,
  MAX_PROPERTY_IMAGES,
  readPropertyImage,
} from "../../../../lib/propertyImages.js";
import ConstructionProject from "../../../../models/ConstructionProject.js";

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

function makeSlug(title) {
  const base = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);

  return `${base || "construction-project"}-${randomBytes(4).toString("hex")}`;
}

export async function POST({ request, cookies }) {
  if (!(await getAdminFromCookies(cookies))) {
    return json({ message: "Admin authentication required." }, 401);
  }

  if (!isSameOriginRequest(request)) {
    return json({ message: "Invalid request origin." }, 403);
  }

  let form;
  try {
    form = await request.formData();
  } catch {
    return json({ message: "Invalid project submission." }, 400);
  }

  const title = clean(form.get("title"), 160);
  const description = clean(form.get("description"), 5000);
  const projectType = clean(form.get("projectType"), 40);
  const state = clean(form.get("state"), 80);
  const city = clean(form.get("city"), 100);
  const address = clean(form.get("address"), 250);
  const area = clean(form.get("area"), 100);
  const projectStatus = clean(form.get("projectStatus"), 20);
  const targetStatus = clean(form.get("status"), 20);

  if (!title || !description || !projectType || !state || !city) {
    return json(
      {
        message:
          "Please provide a title, description, project type, state, and city.",
      },
      400,
    );
  }

  if (!allowedProjectTypes.has(projectType)) {
    return json({ message: "Invalid construction project type." }, 400);
  }

  if (!allowedProjectStatuses.has(projectStatus)) {
    return json({ message: "Invalid construction project stage." }, 400);
  }

  if (targetStatus && !["draft", "published"].includes(targetStatus)) {
    return json({ message: "Invalid publication status." }, 400);
  }

  const rawHighlights = clean(form.get("highlights"), 1000);
  const highlights = rawHighlights
    ? rawHighlights
        .split(",")
        .map((item) => clean(item, 100))
        .filter(Boolean)
        .slice(0, 10)
    : [];
  const imageFiles = form
    .getAll("images")
    .filter((item) => item instanceof File && item.size > 0);

  let imageUrls;
  try {
    imageUrls = collectPropertyImageUrls(
      clean(form.get("imageUrls"), 12000)
        .split(/\r?\n/)
        .map((url) => url.trim())
        .filter(Boolean),
    );
  } catch (error) {
    return json({ message: error.message }, 400);
  }

  if (imageFiles.length + imageUrls.length > MAX_PROPERTY_IMAGES) {
    return json(
      {
        message: `You can add a maximum of ${MAX_PROPERTY_IMAGES} images in total.`,
      },
      400,
    );
  }

  const uploadedImages = [];

  try {
    await connectDB();

    for (const file of imageFiles) {
      const buffer = await readPropertyImage(file);
      uploadedImages.push(await uploadConstructionProjectImage(buffer));
    }

    const project = await ConstructionProject.create({
      title,
      slug: makeSlug(title),
      description,
      projectType,
      state,
      city,
      address,
      area,
      projectStatus,
      highlights,
      images: [...uploadedImages.map((image) => image.url), ...imageUrls],
      imagePublicIds: uploadedImages.map((image) => image.publicId),
      status: targetStatus || "draft",
    });

    return json(
      {
        success: true,
        message:
          project.status === "published"
            ? "Construction project published successfully."
            : "Construction project saved as a draft.",
        project: {
          id: project._id.toString(),
          title: project.title,
          slug: project.slug,
          status: project.status,
        },
      },
      201,
    );
  } catch (error) {
    await Promise.allSettled(
      uploadedImages.map((image) => deletePropertyImage(image.publicId)),
    );
    console.error("Admin construction project creation failed:", error);

    const validationError =
      error instanceof Error &&
      (error.message.startsWith("Images ") ||
        error.message.startsWith("Each image ") ||
        error.message.startsWith("The uploaded file "));

    return json(
      {
        message: validationError
          ? error.message
          : "Could not create the construction project. Please try again.",
      },
      validationError ? 400 : 500,
    );
  }
}
