import type { Metadata } from "next";
import { notFound } from "next/navigation";
import SiteApp from "../routes";
import { PRICE_MONTHLY, PRICE_YEARLY, SITE_NAME, SITE_URL, SOCIAL_PROFILES, SUPPORT_EMAIL, SUPPORT_PHONE } from "../../lib/site";

type PageSeo = { title: string; description: string; crumb?: string; noIndex?: boolean };

const seo: Record<string, PageSeo> = {
  "/": { title: "Free Backlink Generator – Create 100 Backlinks Instantly", description: "Generate 100 free backlinks in minutes; your first run needs no signup. See every link in a live log, then export a CSV report. Honest, transparent, no ranking hype." },
  "/generator": { title: "Backlink Generator Tool – Run 100 Free Backlinks Online", crumb: "Generator", description: "Paste your URL and run up to 100 free discovery backlinks online. Choose speed and order, follow each link in a live log, then copy or download the results." },
  "/pricing": { title: `Backlink Generator Pricing – Free & Pro from ₹${PRICE_MONTHLY}`, crumb: "Pricing", description: `Start with one free run of 100 backlinks. Pro (₹${PRICE_MONTHLY}/month or ₹${PRICE_YEARLY}/year) unlocks 2,500+ backlink sources, YouTube backlinks, unlimited runs and run history.` },
  "/platform": { title: "How Our Backlink Generator Works – Features & Reports", crumb: "Platform", description: "See how the backlink generator validates your URL, loads each public lookup page visibly, gives you pause and stop controls, and exports CSV reports." },
  "/solutions": { title: "Backlinks for New Websites, Agencies & YouTube Videos", crumb: "Solutions", description: "Discovery backlink workflows for new website launches, content updates, YouTube videos and agency client reporting." },
  "/company": { title: "About Backlink Generator – A Transparent Backlink Tool", crumb: "About", description: "Why Backlink Generator shows every link it loads, makes no ranking promises, and keeps a genuinely useful free plan." },
  "/faq": { title: "Backlink Generator FAQ – Plans, Safety & Results", crumb: "FAQ", description: "Are free backlinks safe? Do they improve rankings? Answers about runs, Pro plans, YouTube mode, exports, privacy and refunds." },
  "/contact": { title: `Contact ${SITE_NAME} – Support & Billing Help`, crumb: "Contact", description: `Contact Backlink Generator by email or phone (${SUPPORT_PHONE}) for product questions, billing support, refunds and feedback.` },
  "/privacy": { title: `Privacy Policy | ${SITE_NAME}`, crumb: "Privacy Policy", description: "How Backlink Generator processes account information, anonymous guest device IDs, run records and payment information." },
  "/terms": { title: `Terms of Service | ${SITE_NAME}`, crumb: "Terms of Service", description: "Backlink Generator terms for permitted use, Pro passes, availability and backlink ranking expectations." },
  "/refund-policy": { title: `7-Day Refund Policy | ${SITE_NAME}`, crumb: "Refund Policy", description: "Backlink Generator refund eligibility for first-time Pro payments and how to request a refund." },
  "/login": { title: `Sign In or Create an Account | ${SITE_NAME}`, description: "Sign in to access Pro generation, Pro passes, and run history.", noIndex: true },
  "/history": { title: `Backlink Run History | ${SITE_NAME}`, description: "Review completed Pro backlink runs and prior reports.", noIndex: true },
  "/account": { title: `Account and Subscription | ${SITE_NAME}`, description: "Manage your Backlink Generator account and Pro pass.", noIndex: true },
};

const shareImage = { url: "/opengraph-image", width: 1200, height: 630, alt: `${SITE_NAME} – create 100 free discovery backlinks` };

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
          publisher: { "@id": `${SITE_URL}/#organization` },
          offers: [
            { "@type": "Offer", name: "Free", price: "0", priceCurrency: "INR" },
            { "@type": "Offer", name: "Pro Monthly (30 days)", price: String(PRICE_MONTHLY), priceCurrency: "INR" },
            { "@type": "Offer", name: "Pro Yearly (365 days)", price: String(PRICE_YEARLY), priceCurrency: "INR" },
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
