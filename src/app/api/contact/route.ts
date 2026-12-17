import { track } from "../../../lib/server/activity";
import { fail, HttpError } from "../../../lib/server/supabase-admin";
import { mailConfigured, sendMail } from "../../../lib/server/mail";
import { contactEmail } from "../../../lib/server/email-templates";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const field = (key: string, max: number) => String(body[key] ?? "").trim().slice(0, max);
    const firstName = field("firstName", 80);
    const lastName = field("lastName", 80);
    const email = field("email", 200);
    const topic = field("topic", 80) || "Product question";
    const message = field("message", 5000);
    if (!firstName || !message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new HttpError(400, "Please fill in your name, a valid email, and a message.");
    }
    if (!mailConfigured()) throw new HttpError(503, "Contact form is not configured yet. Please email us directly.");
    await sendMail({
      to: process.env.CONTACT_TO || process.env.MAIL_FROM_ADDRESS || "",
      replyTo: email,
      subject: `[Backlink Generator] ${topic} — ${firstName} ${lastName}`.trim(),
      ...contactEmail({ name: `${firstName} ${lastName}`.trim(), email, topic, message }),
    });
    await track("support", null, `Contact form: ${topic}`, { request });
    return Response.json({ ok: true });
  } catch (cause) {
    return fail(cause);
  }
}
