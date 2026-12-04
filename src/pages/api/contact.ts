import type { APIRoute } from "astro";
import { db } from "../../lib/db";
import { contactSubmissions } from "../../lib/schema";

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  let body: Record<string, unknown>;
  try {
    const parsed = await request.json();
    body = parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return Response.json({ error: "Invalid submission." }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!name || name.length > 120 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !message || message.length > 5000) {
    return Response.json({ error: "Enter a name, valid email and a message of up to 5,000 characters." }, { status: 400 });
  }
  if (!db) {
    return Response.json({ error: "The contact form is temporarily unavailable." }, { status: 503 });
  }

  try {
    await db.insert(contactSubmissions).values({ name, email, message });
    return Response.json({ success: true });
  } catch {
    console.error("Contact submission could not be saved.");
    return Response.json({ error: "Could not send your message. Please try again later." }, { status: 500 });
  }
};
