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

// Paid plans. Prices shown on the site; the charged amounts come from
// RZP_PRICE_<TIER>_<PERIOD> (in paise), which default to these values.
// links: links per run (null = the whole library).
export type Tier = "mid" | "pro";
// trial: a one-time, low-cost first purchase (TRIAL_DAYS of the plan), once per account.
export const PLANS: Record<Tier, { name: string; short: string; links: number | null; monthly: number; yearly: number; trial?: number }> = {
  mid: { name: "Mid Ranker", short: "MID", links: 50_000, monthly: 299, yearly: 1999, trial: 49 },
  pro: { name: "Pro Ranker", short: "PRO", links: null, monthly: 499, yearly: 2999 },
};
export const FREE_LINKS = 100;
export const TRIAL_DAYS = 7;
// Who runs the site, shown on pricing and checkout. The block stays hidden until name is set.
// Replace with a real name, role and photo when available; never a made-up person.
export const FOUNDER: { name: string; role: string; city: string; photo: string | null } = { name: "the Backlink Generator team", role: "", city: "United States", photo: null };
// Size of the full link library, as shown in copy. Keep it true to the active
// template count in lp_templates; raise it only after new links are imported.
export const LIBRARY_LABEL = "1 lakh+";
export const MID_LINKS_LABEL = "50,000";

// "From ₹X" entry prices, used by marketing copy and structured data.
export const PRICE_MONTHLY = PLANS.mid.monthly;
export const PRICE_YEARLY = PLANS.mid.yearly;
export const YEARLY_SAVING = PRICE_MONTHLY * 12 - PRICE_YEARLY;
// Regular monthly price, shown crossed out next to PRICE_MONTHLY during an offer.
// Only show a price the plan will really return to; null hides the strikethrough.
export const PRICE_MONTHLY_REGULAR: number | null = null;

// Bump this when the main pages change in a meaningful way; it feeds the sitemap lastmod.
export const SITE_LAST_UPDATED = "2026-11-02";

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
