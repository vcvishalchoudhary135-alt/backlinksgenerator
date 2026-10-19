// Generates the Supabase auth email templates into emails/supabase/.
// Run: node scripts/build-email-templates.mjs
// Paste each file into Supabase → Authentication → Email Templates.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const out = join(dirname(fileURLToPath(import.meta.url)), "..", "emails", "supabase");
mkdirSync(out, { recursive: true });

const BRAND = "#6047f5";

const layout = ({ preview, title, intro, body, footer }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${title}</title>
</head>
<body style="margin:0;padding:0;background:#f4f5fb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#17152b;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${preview}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f5fb;padding:32px 16px;">
  <tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;">
      <tr><td style="padding:0 4px 18px;font-size:18px;font-weight:700;letter-spacing:-.3px;color:#17152b;">
        <span style="display:inline-block;width:28px;height:28px;line-height:28px;text-align:center;border-radius:8px;background:${BRAND};color:#fff;font-size:15px;vertical-align:middle;">&#8734;</span>
        <span style="vertical-align:middle;margin-left:8px;">Backlink <span style="color:${BRAND};">Generator</span></span>
      </td></tr>
      <tr><td style="background:#ffffff;border:1px solid #e6e8f2;border-radius:16px;padding:36px 32px;">
        <h1 style="margin:0 0 12px;font-size:24px;line-height:1.25;letter-spacing:-.5px;">${title}</h1>
        <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#4b5266;">${intro}</p>
        ${body}
        <p style="margin:28px 0 0;font-size:13px;line-height:1.6;color:#8a90a6;">${footer}</p>
      </td></tr>
      <tr><td style="padding:20px 8px 0;text-align:center;font-size:12px;line-height:1.6;color:#8a90a6;">
        Sent by Backlink Generator &middot; <a href="{{ .SiteURL }}" style="color:#8a90a6;">{{ .SiteURL }}</a>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>
`;

const button = (label, url = "{{ .ConfirmationURL }}") => `<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="border-radius:10px;background:${BRAND};">
  <a href="${url}" style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:10px;">${label}</a>
</td></tr></table>
<p style="margin:18px 0 0;font-size:12px;line-height:1.6;color:#8a90a6;">Button not working? Copy and paste this link into your browser:<br><a href="${url}" style="color:${BRAND};word-break:break-all;">${url}</a></p>`;

const code = () => `<div style="margin:0 0 4px;padding:20px;text-align:center;background:#f4f5fb;border:1px solid #e6e8f2;border-radius:12px;font-size:34px;font-weight:700;letter-spacing:10px;font-family:'SFMono-Regular',Consolas,'Courier New',monospace;color:#17152b;">{{ .Token }}</div>`;

const orLink = (label) => `<p style="margin:22px 0 14px;font-size:13px;color:#8a90a6;">Or use the link instead:</p>${button(label)}`;

const ignore = "If you didn't request this, you can safely ignore this email.";

const templates = {
  "confirm-signup": {
    subject: "Confirm your Backlink Generator account",
    html: layout({
      preview: "Your confirmation code is {{ .Token }}",
      title: "Confirm your email",
      intro: "Welcome to Backlink Generator! Enter this code on the sign-in page, or tap the button to confirm your email address.",
      body: code() + orLink("Confirm my email"),
      footer: `The code expires in one hour. ${ignore}`,
    }),
  },
  "magic-link": {
    subject: "Your Backlink Generator sign-in code",
    html: layout({
      preview: "Your sign-in code is {{ .Token }}",
      title: "Your sign-in code",
      intro: "Enter this code on the sign-in page to log in as {{ .Email }}.",
      body: code() + orLink("Sign in instantly"),
      footer: `The code expires in one hour and works once. ${ignore}`,
    }),
  },
  invite: {
    subject: "You've been invited to Backlink Generator",
    html: layout({
      preview: "Accept your invitation to Backlink Generator",
      title: "You're invited",
      intro: "You've been invited to join Backlink Generator. Accept the invitation to create your account and start generating discovery links.",
      body: button("Accept invitation"),
      footer: "If you weren't expecting this invitation, you can ignore this email.",
    }),
  },
  recovery: {
    subject: "Reset your Backlink Generator password",
    html: layout({
      preview: "Reset your password",
      title: "Reset your password",
      intro: "We received a request to reset the password for {{ .Email }}. Tap the button below to choose a new one.",
      body: button("Reset password"),
      footer: "This link expires soon and can be used once. If you didn't ask for a reset, your password is unchanged and you can ignore this email.",
    }),
  },
  "email-change": {
    subject: "Confirm your new Backlink Generator email",
    html: layout({
      preview: "Confirm your new email address",
      title: "Confirm your new email",
      intro: "You asked to change your account email from {{ .Email }} to {{ .NewEmail }}. Confirm the change to finish.",
      body: button("Confirm new email"),
      footer: "If you didn't make this request, secure your account by resetting your password.",
    }),
  },
  reauthentication: {
    subject: "Your Backlink Generator verification code",
    html: layout({
      preview: "Your verification code is {{ .Token }}",
      title: "Confirm it's you",
      intro: "Enter this code to confirm a sensitive change on your account.",
      body: code(),
      footer: `The code expires shortly and works once. ${ignore}`,
    }),
  },
};

const rows = [];
for (const [name, { subject, html }] of Object.entries(templates)) {
  writeFileSync(join(out, `${name}.html`), html);
  rows.push(`| ${name}.html | ${subject} |`);
}
writeFileSync(join(out, "README.md"), `# Supabase auth email templates

Paste each file into **Supabase → Authentication → Email Templates**, with the matching subject.
Regenerate with \`node scripts/build-email-templates.mjs\`.

| Template file | Subject |
| --- | --- |
${rows.join("\n")}

Mapping to Supabase tabs: confirm-signup = "Confirm sign up", magic-link = "Magic link",
invite = "Invite user", recovery = "Reset password", email-change = "Change email address",
reauthentication = "Reauthentication".

The OTP login uses **Magic link** for existing users and **Confirm sign up** for new users, so
both templates show the 6-digit \`{{ .Token }}\` code as well as a link.
`);
console.log(`Wrote ${rows.length} templates to ${out}`);
