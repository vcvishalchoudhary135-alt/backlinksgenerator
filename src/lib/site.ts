// Canonical site identity, shared by metadata, robots, sitemap, structured data, and page copy.
// Must match the primary domain at the host (Vercel redirects the bare domain to www).
export const SITE_URL = "https://www.backlinkgenerator.in";
export const SITE_NAME = "Backlink Generator";
export const SUPPORT_EMAIL = "vdvishalwebdev@gmail.com";
export const BILLING_EMAIL = "vdvishalwebdev@gmail.com";
export const SUPPORT_PHONE = "+91 98055 59015";
export const SUPPORT_PHONE_HREF = "tel:+919805559015";

// Pro pass prices shown on the site; the charged amounts come from RZP_PRICE_* (in paise).
export const PRICE_MONTHLY = 199;
export const PRICE_YEARLY = 1499;
export const YEARLY_SAVING = PRICE_MONTHLY * 12 - PRICE_YEARLY;

// Bump this when the main pages change in a meaningful way; it feeds the sitemap lastmod.
export const SITE_LAST_UPDATED = "2026-10-19";

// Public, indexable pages. Keep in sync with the routes in src/app/routes.tsx.
export const INDEXABLE_PATHS = [
  "/",
  "/generator",
  "/pricing",
  "/platform",
  "/youtube-backlink-generator",
  "/solutions",
  "/blog",
  "/company",
  "/faq",
  "/contact",
  "/privacy",
  "/terms",
  "/refund-policy",
];
