import type { APIRoute } from "astro";
import { db } from "../../../lib/db";
import { toolExecutions } from "../../../lib/schema";
import crypto from "crypto";
import { getToolBySlug } from "../../../lib/data";

export const prerender = false;

export const POST: APIRoute = async (context) => {
  try {
    const { request, clientAddress } = context;
    const body = await request.json();
    const { toolSlug } = body;

    if (typeof toolSlug !== "string" || toolSlug.length > 128 || !await getToolBySlug(toolSlug)) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    // Generate stable visitor ID by hashing client IP + User-Agent (GDPR/privacy-safe)
    const clientIp = clientAddress || "unknown";
    const userAgent = request.headers.get("user-agent") || "";
    const visitorId = crypto
      .createHash("sha256")
      .update(`${clientIp}-${userAgent}`)
      .digest("hex");

    if (db) {
      await db.insert(toolExecutions).values({
        toolSlug,
        visitorId,
      });
    }

    return new Response(
      JSON.stringify({ success: true, visitorId }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("API log-run error:", error);
    return new Response(
      JSON.stringify({ error: "Internal Server Error" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};
