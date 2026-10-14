import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { ContactMessage } from "@/models/ContactMessage";
import { contactSchema } from "@/lib/validation";
import { rateLimit } from "@/lib/rate-limit";
import { diagnostic } from "@/lib/diagnostics";

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim().slice(0, 100) || "local";
  if (!rateLimit(`contact:${ip}`, 4, 60_000)) return NextResponse.json({ message: "Please wait before sending another message." }, { status: 429 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ message: "Please check the form fields." }, { status: 400 }); }
  const parsed = contactSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ message: "Please check the form fields." }, { status: 400 });
  try {
    if (!await connectDB()) throw new Error("unavailable");
    await ContactMessage.create(parsed.data);
    return NextResponse.json({ message: "Thank you. Your message has been received." });
  } catch { diagnostic("CONTACT_SAVE_FAILED"); return NextResponse.json({ message: "Your message could not be saved. Please try again shortly; your form has been kept." }, { status: 503 }); }
}
