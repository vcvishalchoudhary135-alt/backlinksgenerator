import nodemailer from "nodemailer";
import type { Transporter } from "nodemailer";

let transporter: Transporter | null = null;

export function mailConfigured() {
  return !!(process.env.MAIL_HOST && process.env.MAIL_USERNAME && process.env.MAIL_PASSWORD);
}

function transport() {
  if (transporter) return transporter;
  const port = Number(process.env.MAIL_PORT || 587);
  const encryption = (process.env.MAIL_ENCRYPTION || "").toLowerCase();
  transporter = nodemailer.createTransport({
    host: process.env.MAIL_HOST,
    port,
    // Port 465 is implicit TLS; other ports upgrade with STARTTLS.
    secure: port === 465 || encryption === "ssl",
    auth: { user: process.env.MAIL_USERNAME, pass: process.env.MAIL_PASSWORD },
    tls: { rejectUnauthorized: process.env.SMTP_TLS_REJECT_UNAUTHORIZED !== "false" },
  });
  return transporter;
}

export async function sendMail(message: { to: string; subject: string; text: string; html?: string; replyTo?: string }) {
  if (!mailConfigured()) throw new Error("SMTP is not configured.");
  const name = (process.env.MAIL_FROM_NAME || "Backlink Generator").replace(/^"|"$/g, "");
  await transport().sendMail({
    from: `"${name}" <${process.env.MAIL_FROM_ADDRESS || process.env.MAIL_USERNAME}>`,
    ...message,
  });
}
