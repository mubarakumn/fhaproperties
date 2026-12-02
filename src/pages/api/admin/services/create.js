import { randomBytes } from "node:crypto";
import { getAdminFromCookies, isSameOriginRequest } from "../../../../lib/adminAuth.js";
import { connectDB } from "../../../../lib/db.js";
import Service from "../../../../models/Service.js";

export const prerender = false;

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

  return `${base || "fha-service"}-${randomBytes(4).toString("hex")}`;
}

export async function POST({ request, cookies }) {
  if (!(await getAdminFromCookies(cookies))) {
    return json({ message: "Admin authentication required." }, 401);
  }

  if (!isSameOriginRequest(request)) {
    return json({ message: "Invalid request origin." }, 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ message: "Invalid service submission." }, 400);
  }

  const title = clean(body?.title, 120);
  const description = clean(body?.description, 2000);
  const category = clean(body?.category, 80) || "Additional service";

  if (!title || !description) {
    return json(
      { message: "Please provide a service name and description." },
      400,
    );
  }

  try {
    await connectDB();
    const service = await Service.create({
      title,
      slug: makeSlug(title),
      description,
      category,
      status: "under_construction",
    });

    return json(
      {
        success: true,
        message: "Service added and marked as under construction.",
        service: {
          id: service._id.toString(),
          title: service.title,
          status: service.status,
        },
      },
      201,
    );
  } catch (error) {
    console.error("Admin service creation failed:", error);
    return json({ message: "Could not add the service. Please try again." }, 500);
  }
}
