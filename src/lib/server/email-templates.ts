const BRAND = "#6047f5";

export function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);
}

function layout({ preview, title, intro, body, footer }: { preview: string; title: string; intro: string; body: string; footer: string }) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(title)}</title></head>
<body style="margin:0;padding:0;background:#f4f5fb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#17152b;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f5fb;padding:32px 16px;"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;">
<tr><td style="padding:0 4px 18px;font-size:18px;font-weight:700;letter-spacing:-.3px;">Backlink <span style="color:${BRAND};">Generator</span></td></tr>
<tr><td style="background:#ffffff;border:1px solid #e6e8f2;border-radius:16px;padding:36px 32px;">
<h1 style="margin:0 0 12px;font-size:24px;line-height:1.25;letter-spacing:-.5px;">${escapeHtml(title)}</h1>
<p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#4b5266;">${intro}</p>
${body}
<p style="margin:28px 0 0;font-size:13px;line-height:1.6;color:#8a90a6;">${footer}</p>
</td></tr></table></td></tr></table></body></html>`;
}

function detailRows(rows: [string, string][]) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e6e8f2;border-radius:12px;">${rows
    .map(([label, value], index) => `<tr><td style="padding:12px 16px;font-size:13px;color:#8a90a6;${index ? "border-top:1px solid #e6e8f2;" : ""}">${escapeHtml(label)}</td><td align="right" style="padding:12px 16px;font-size:14px;font-weight:600;${index ? "border-top:1px solid #e6e8f2;" : ""}">${escapeHtml(value)}</td></tr>`)
    .join("")}</table>`;
}

export function receiptEmail(details: { plan: string; amount: string; currency: string; paymentId: string; proUntil: string }) {
  const html = layout({
    preview: `Thanks for upgrading to Backlink Generator ${details.plan}`,
    title: "Thanks for upgrading",
    intro: `Your payment went through and ${escapeHtml(details.plan)} is active on your account. Here's your receipt.`,
    body: detailRows([
      ["Plan", details.plan],
      ["Amount", `${details.amount} ${details.currency}`],
      ["Payment ID", details.paymentId],
      ["Access until", details.proUntil],
    ]),
    footer: "First-time payments can be refunded within 7 days. Passes do not renew automatically.",
  });
  const text = `Thanks for upgrading to Backlink Generator ${details.plan}!\n\nPlan: ${details.plan}\nAmount: ${details.amount} ${details.currency}\nPayment ID: ${details.paymentId}\nAccess until: ${details.proUntil}\n\nFirst-time payments can be refunded within 7 days.`;
  return { html, text };
}

// Sent after the weekly run of a saved site, from the admin's Pending runs.
export function weeklyProgressEmail(details: { host: string; linksAdded: number; linksTotal: number; runs: number; score: number | null; scoreChange: number | null; siteUrl: string }) {
  const n = (value: number) => value.toLocaleString("en-IN");
  const scoreText = details.score === null ? "Not checked" : `${details.score}/100${details.scoreChange ? ` (${details.scoreChange > 0 ? "+" : ""}${details.scoreChange})` : ""}`;
  const html = layout({
    preview: `${n(details.linksAdded)} new links for ${details.host} this week`,
    title: `Your weekly report for ${details.host}`,
    intro: `This week's run is done: <strong>${n(details.linksAdded)}</strong> new discovery links were sent for your site.`,
    body: `${detailRows([
      ["Links this week", n(details.linksAdded)],
      ["Total links so far", n(details.linksTotal)],
      ["Runs so far", n(details.runs)],
      ["SEO audit score", scoreText],
    ])}
<p style="margin:24px 0 0;"><a href="${escapeHtml(details.siteUrl)}" style="display:inline-block;background:${BRAND};color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:12px 20px;border-radius:10px;">See your site's growth</a></p>`,
    footer: "You get this email after each weekly run. Turn weekly runs off for a site from My sites in your dashboard.",
  });
  const text = `Your weekly report for ${details.host}\n\nLinks this week: ${n(details.linksAdded)}\nTotal links so far: ${n(details.linksTotal)}\nRuns so far: ${n(details.runs)}\nSEO audit score: ${scoreText}\n\nSee your site's growth: ${details.siteUrl}`;
  return { html, text };
}

export function contactEmail(details: { name: string; email: string; topic: string; message: string }) {
  const html = layout({
    preview: `${details.topic} from ${details.name}`,
    title: "New contact message",
    intro: "Someone sent a message through the contact form. Reply to this email to respond to them directly.",
    body: `${detailRows([["From", details.name], ["Email", details.email], ["Topic", details.topic]])}
<p style="margin:20px 0 0;padding:16px;background:#f4f5fb;border-radius:12px;font-size:14px;line-height:1.6;white-space:pre-wrap;">${escapeHtml(details.message)}</p>`,
    footer: "Sent from the Backlink Generator contact form.",
  });
  const text = `From: ${details.name} <${details.email}>\nTopic: ${details.topic}\n\n${details.message}`;
  return { html, text };
}
