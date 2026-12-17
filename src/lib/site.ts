// Canonical site identity, shared by metadata, robots, sitemap, structured data, and page copy.
// Must match the primary domain at the host (Vercel redirects the bare domain to www).
export const SITE_URL = "https://www.backlinkgenerator.in";
export const SITE_NAME = "Backlink Generator";
export const SUPPORT_EMAIL = "vdvishalwebdev@gmail.com";
export const BILLING_EMAIL = "vdvishalwebdev@gmail.com";
export const SUPPORT_PHONE = "+91 98055 59015";
export const SUPPORT_PHONE_HREF = "tel:+919805559015";
// Google Partners badge in the logo. The owner confirmed Google Partners status (2026-11-30).
// Paste the public Partner profile link here so the badge links to it, as Google's badge rules
// expect; while empty, the badge shows without a link.
export const GOOGLE_PARTNER_URL = "";

// Chrome Web Store link for the extension. Paste it here after publishing; while empty, the
// /chrome-extension page says "Coming soon" instead of "Add to Chrome".
export const CHROME_EXTENSION_URL = "";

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

// Size of the full link library, as shown in copy. Keep it true to the active
// template count in lp_templates; raise it only after new links are imported.
export const LIBRARY_LABEL = "1 lakh+";

// Paid plans: one-time passes. The "monthly" choice lasts `days` (7 for Starter, 30 for the others);
// "yearly" lasts 365 days (Pro and Max: priced as 10 months, "2 months free"). Prices shown on the site; the charged amounts come from
// RZP_PRICE_<TIER>_MONTHLY / RZP_PRICE_<TIER>_YEARLY (in paise), which default to these values.
// links: links per run (null = the whole library). The keys are stored in the database.
export type Tier = "lite" | "mid" | "pro";
export const TIERS: Tier[] = ["lite", "mid", "pro"];
export const PLANS: Record<Tier, { name: string; short: string; links: number | null; linksLabel: string; days: number; monthly: number; yearly: number | null }> = {
  lite: { name: "Starter", short: "STARTER", links: 10_000, linksLabel: "10,000", days: 7, monthly: 99, yearly: null },
  mid: { name: "Pro", short: "PRO", links: 30_000, linksLabel: "30,000", days: 30, monthly: 499, yearly: 4990 },
  pro: { name: "Max", short: "MAX", links: null, linksLabel: LIBRARY_LABEL, days: 30, monthly: 999, yearly: 9990 },
};
// What a buyer can choose. Monthly is selected first (the cheaper first purchase); yearly is one click away.
export type BillingPeriod = "monthly" | "yearly";
export const DEFAULT_PERIOD: BillingPeriod = "monthly";
export const YEARLY_SAVING = "2 months free";
// Starter has no yearly pass (yearly: null), so it keeps its 7-day price whichever length is picked.
export const passPeriod = (tier: Tier, period: BillingPeriod): BillingPeriod => (PLANS[tier].yearly === null ? "monthly" : period);
export const periodPrice = (tier: Tier, period: BillingPeriod) => (period === "yearly" ? PLANS[tier].yearly : null) ?? PLANS[tier].monthly;
export const periodDays = (tier: Tier, period: BillingPeriod) => (passPeriod(tier, period) === "yearly" ? 365 : PLANS[tier].days);
// "7 days" / "30 days" / "1 year", and "/ 30 days" style suffixes.
export const periodLength = (tier: Tier, period: BillingPeriod) => (passPeriod(tier, period) === "yearly" ? "1 year" : `${PLANS[tier].days} days`);
// What a pass costs per day, e.g. "14.14".
export const perDay = (tier: Tier, period: BillingPeriod) => (periodPrice(tier, period) / periodDays(tier, period)).toFixed(2);
// "200% more links than Starter": links per run against the next plan down.
// The full library counts as 1 lakh links (LIBRARY_LABEL).
export const moreLinks = (tier: Tier) => {
  const lower = TIERS[TIERS.indexOf(tier) - 1];
  if (!lower) return "";
  const links = (t: Tier) => PLANS[t].links ?? 100_000;
  return `${Math.floor((links(tier) / links(lower) - 1) * 100)}% more links than ${PLANS[lower].name}`;
};
export const isTier = (value: unknown): value is Tier => value === "lite" || value === "mid" || value === "pro";
// Profiles and payments from before the tier column count as the top plan.
export const toTier = (value: unknown): Tier => (isTier(value) ? value : "pro");
// Free accounts: one run of this many links every day (see src/lib/server/tool-quota.ts).
export const FREE_LINKS = 3;
// Length of a "monthly" payment row. New Starter passes are stored as "trial" (7 days) instead, so
// 30-day passes of that plan bought earlier keep their length (see src/lib/server/razorpay.ts).
export const PLAN_DAYS = 30;
// Who runs the site, shown on pricing and checkout. The block stays hidden until name is set.
// Replace with a real name, role and photo when available; never a made-up person.
export const FOUNDER: { name: string; role: string; city: string; photo: string | null } = { name: "the Backlink Generator team", role: "", city: "", photo: null };
// "From ₹X" entry price, used by marketing copy and structured data.
export const PRICE_MONTHLY = PLANS.lite.monthly;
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
  "/website-indexing-tool",
  "/chrome-extension",
  "/submit-website-to-search-engines",
  "/backlinks-for-new-website",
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
  "/shipping-policy",
  "/disclaimer",
  "/cookie-policy",
];
