import type { Metadata } from "next";
import { notFound } from "next/navigation";
import SiteApp from "../routes";
import { FREE_LINKS, LIBRARY_LABEL, PLANS, TIERS, PRICE_MONTHLY, SITE_NAME, SITE_URL, SOCIAL_PROFILES, SUPPORT_EMAIL, SUPPORT_PHONE } from "../../lib/site";

type PageSeo = { title: string; description: string; crumb?: string; noIndex?: boolean };

const seo: Record<string, PageSeo> = {
  "/": { title: "Free Backlink Generator – 1 Lakh+ Backlinks in One Click", description: `Free backlink generator: submit your URL to ${LIBRARY_LABEL} public lookup and search pages in one click. ${FREE_LINKS} free backlinks every day, with a live log and CSV report.` },
  "/generator": { title: "Online Backlink Maker – Start a One-Click Backlink Run", crumb: "Generator", description: `Paste your URL and run a one-click backlink submission: 3 free links every day, up to ${LIBRARY_LABEL} on ${PLANS.pro.name}. Pause, resume, follow every link in a live log and export a report.` },
  "/pricing": { title: `Backlink Generator Pricing – Free, ${PLANS.lite.name}, ${PLANS.mid.name} & ${PLANS.pro.name} from ₹${PRICE_MONTHLY}`, crumb: "Pricing", description: `Start with 3 free backlinks every day. ${PLANS.lite.name} (₹${PLANS.lite.monthly}/${PLANS.lite.days} days) gives up to ${PLANS.lite.linksLabel} links per run, ${PLANS.mid.name} (₹${PLANS.mid.monthly}/${PLANS.mid.days} days) up to ${PLANS.mid.linksLabel}, and ${PLANS.pro.name} (₹${PLANS.pro.monthly}/${PLANS.pro.days} days) the full ${LIBRARY_LABEL} library. All add YouTube backlinks, unlimited runs and weekly runs.` },
  "/platform": { title: "How the One-Click Backlink Generator Works – Features", crumb: "Platform", description: `How Backlink Generator submits one URL to ${LIBRARY_LABEL} public lookup and search pages: ranked sources, live log, pause and resume, saved sites, weekly runs and CSV reports.` },
  "/solutions": { title: "Backlinks for New Websites, Agencies & YouTube in One Click", crumb: "Solutions", description: "One-click discovery backlink workflows for new website launches, content updates, YouTube videos and agencies that report to clients." },
  "/company": { title: "About Backlink Generator – One Click Instead of Manual Work", crumb: "About", description: "Why we built a one-click backlink tool instead of a manual backlink service, why we show every link it loads, and why we never promise rankings." },
  "/faq": { title: "Backlink Generator FAQ – Plans, Safety & One-Click Runs", crumb: "FAQ", description: "Is a one-click backlink tool safe? How is it different from a backlink service? Answers about runs, paid plans, YouTube mode, exports and refunds." },
  "/contact": { title: `Contact ${SITE_NAME} – Support & Billing Help`, crumb: "Contact", description: `Contact Backlink Generator by email or phone (${SUPPORT_PHONE}) for product questions, billing support, refunds and feedback.` },
  "/privacy": { title: `Privacy Policy | ${SITE_NAME}`, crumb: "Privacy Policy", description: "How Backlink Generator processes account information, anonymous guest device IDs, run records and payment information." },
  "/terms": { title: `Terms of Service | ${SITE_NAME}`, crumb: "Terms of Service", description: "Backlink Generator terms for permitted use, paid plans, availability and backlink ranking expectations." },
  "/refund-policy": { title: `7-Day Refund Policy | ${SITE_NAME}`, crumb: "Refund Policy", description: "Backlink Generator refund eligibility for first-time paid plan payments and how to request a refund." },
  "/shipping-policy": { title: `Shipping Policy | ${SITE_NAME}`, crumb: "Shipping Policy", description: "Backlink Generator is an online service: paid plans are switched on in your account after payment, with nothing to ship and no delivery charges." },
  "/disclaimer": { title: `Disclaimer | ${SITE_NAME}`, crumb: "Disclaimer", description: "What Backlink Generator results mean: no guaranteed rankings, scores are estimates, and other websites are outside our control." },
  "/cookie-policy": { title: `Cookie Policy | ${SITE_NAME}`, crumb: "Cookie Policy", description: "Which cookies and browser storage Backlink Generator uses, what they are for, and how to change your choice." },
  "/login": { title: `Sign In or Create an Account | ${SITE_NAME}`, description: "Sign in to run the generator, manage your plan, saved sites and run history.", noIndex: true },
  "/dashboard": { title: `Dashboard | ${SITE_NAME}`, description: "Your links, runs, saved sites and plan at a glance.", noIndex: true },
  "/history": { title: `Backlink Run History | ${SITE_NAME}`, description: "Your runs, links added and links left, with resume for unfinished runs.", noIndex: true },
  "/account": { title: `Account and Subscription | ${SITE_NAME}`, description: "Manage your Backlink Generator account and plan.", noIndex: true },
  "/analytics": { title: `Analytics | ${SITE_NAME}`, description: "Your links, runs and site growth over time.", noIndex: true },
  "/referrals": { title: `Refer & earn | ${SITE_NAME}`, description: "Invite friends to Backlink Generator and earn free months of Starter.", noIndex: true },
  "/support": { title: `Support | ${SITE_NAME}`, description: "Your questions, bug reports and feature ideas, with our replies.", noIndex: true },
  "/sites": { title: `My Sites | ${SITE_NAME}`, description: "Your saved sites, with links added, growth, SEO score and weekly runs.", noIndex: true },
};

const shareImage = { url: "/opengraph-image", width: 1200, height: 630, alt: `${SITE_NAME} – 1 lakh+ backlinks in one click, start free with 100` };

// Pre-render every known page so they are served as static HTML. Anything else is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return [{ slug: [] }, ...Object.keys(seo).filter(path => path !== "/").map(path => ({ slug: path.slice(1).split("/") }))];
}

async function resolvePath(params: Promise<{ slug?: string[] }>) {
  const { slug } = await params;
  const path = slug?.length ? `/${slug.join("/")}` : "/";
  const page = seo[path];
  if (!page) notFound();
  return { path, page };
}

export async function generateMetadata({ params }: { params: Promise<{ slug?: string[] }> }): Promise<Metadata> {
  const { path, page } = await resolvePath(params);
  return {
    title: { absolute: page.title },
    description: page.description,
    alternates: { canonical: path },
    openGraph: { type: "website", siteName: SITE_NAME, locale: "en_IN", title: page.title, description: page.description, url: path, images: [shareImage] },
    twitter: { card: "summary_large_image", title: page.title, description: page.description, images: [shareImage.url] },
    robots: page.noIndex ? { index: false, follow: false } : { index: true, follow: true },
  };
}

const organization = {
  "@type": "Organization",
  "@id": `${SITE_URL}/#organization`,
  name: SITE_NAME,
  url: SITE_URL,
  logo: `${SITE_URL}/icon.png`,
  // sameAs is omitted entirely while SOCIAL_PROFILES is empty: an empty array is a weaker
  // entity signal than no property, and a wrong URL is worse than both.
  ...(SOCIAL_PROFILES.length ? { sameAs: SOCIAL_PROFILES } : {}),
  email: SUPPORT_EMAIL,
  telephone: SUPPORT_PHONE,
  contactPoint: { "@type": "ContactPoint", contactType: "customer support", email: SUPPORT_EMAIL, telephone: SUPPORT_PHONE, areaServed: "IN", availableLanguage: ["en"] },
};

function structuredData(path: string, page: PageSeo) {
  const url = path === "/" ? SITE_URL : `${SITE_URL}${path}`;
  if (path === "/") {
    return {
      "@context": "https://schema.org",
      "@graph": [
        organization,
        { "@type": "WebSite", "@id": `${SITE_URL}/#website`, url: SITE_URL, name: SITE_NAME, inLanguage: "en-IN", publisher: { "@id": `${SITE_URL}/#organization` } },
        {
          "@type": "WebApplication",
          name: SITE_NAME,
          url: SITE_URL,
          description: page.description,
          applicationCategory: "BusinessApplication",
          operatingSystem: "Web browser",
          featureList: [
            `One-click submission to ${LIBRARY_LABEL} public lookup and search pages`,
            "3 free backlinks every day with a free account",
            "Live log of every link, with pause and resume",
            "Saved sites with weekly runs and growth charts",
            "YouTube video backlinks",
            "CSV and TXT export",
          ],
          publisher: { "@id": `${SITE_URL}/#organization` },
          offers: [
            { "@type": "Offer", name: "Free", price: "0", priceCurrency: "INR" },
            ...TIERS.map(tier => ({ "@type": "Offer", name: `${PLANS[tier].name} (${PLANS[tier].days} days)`, price: String(PLANS[tier].monthly), priceCurrency: "INR" })),
            ...TIERS.filter(tier => PLANS[tier].yearly !== null).map(tier => ({ "@type": "Offer", name: `${PLANS[tier].name} (1 year)`, price: String(PLANS[tier].yearly), priceCurrency: "INR" })),
          ],
        },
      ],
    };
  }
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: page.crumb, item: url },
    ],
  };
}

export default async function Page({ params }: { params: Promise<{ slug?: string[] }> }) {
  const { path, page } = await resolvePath(params);
  const jsonLd = page.noIndex || (path !== "/" && !page.crumb) ? null : structuredData(path, page);
  return (
    <>
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />}
      <SiteApp />
    </>
  );
}
