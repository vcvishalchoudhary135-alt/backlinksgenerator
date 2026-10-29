// Canonical site identity, shared by metadata, robots, sitemap, structured data, and page copy.
// Must match the primary domain at the host (Vercel redirects the bare domain to www).
export const SITE_URL = "https://www.backlinkgenerator.in";
export const SITE_NAME = "Backlink Generator";
export const SUPPORT_EMAIL = "vdvishalwebdev@gmail.com";
export const BILLING_EMAIL = "vdvishalwebdev@gmail.com";
export const SUPPORT_PHONE = "+91 98055 59015";
export const SUPPORT_PHONE_HREF = "tel:+919805559015";

// Owned, verifiable profiles for the Organization `sameAs` entity links in structured data.
// AI search engines use these to tell this brand apart from the similarly-named
// backlinksgenerator.in and backlinkgenerator.io. Add a URL only once the profile exists
// and is controlled by us — pointing sameAs at a dead or unowned page is worse than omitting it.
export const SOCIAL_PROFILES: string[] = [
  // "https://www.linkedin.com/company/<handle>",
  // "https://www.youtube.com/@<handle>",
  // "https://github.com/<handle>",
  // "https://x.com/<handle>",
];

// Pro pass prices shown on the site; the charged amounts come from RZP_PRICE_* (in paise).
export const PRICE_MONTHLY = 199;
export const PRICE_YEARLY = 1499;
export const YEARLY_SAVING = PRICE_MONTHLY * 12 - PRICE_YEARLY;
// Launch offer: the regular Pro Monthly price, shown crossed out next to PRICE_MONTHLY.
// Only show a price Pro will really return to; set to null to hide the strikethrough.
export const PRICE_MONTHLY_REGULAR: number | null = 499;

// Bump this when the main pages change in a meaningful way; it feeds the sitemap lastmod.
export const SITE_LAST_UPDATED = "2026-10-25";

// Public, indexable pages. Keep in sync with the routes in src/app/routes.tsx.
export const INDEXABLE_PATHS = [
  "/",
  "/generator",
  "/pricing",
  "/platform",
  "/youtube-backlink-generator",
  "/free-seo-tools",
  "/website-audit",
  "/link-checker",
  "/domain-authority-checker",
  "/solutions",
  "/blog",
  "/company",
  "/faq",
  "/contact",
  "/privacy",
  "/terms",
  "/refund-policy",
];
