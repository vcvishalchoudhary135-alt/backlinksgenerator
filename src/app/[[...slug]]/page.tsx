import type { Metadata } from "next";
import SiteApp from "../routes";

const seo: Record<string, { title: string; description: string; noIndex?: boolean }> = {
  "/": { title: "Generate 100 Free Discovery Backlinks", description: "Generate up to 100 public discovery backlinks without signing up. Watch every destination load and export transparent results." },
  "/platform": { title: "Backlink Discovery Platform", description: "Explore URL validation, visible generation, live activity, run controls, and backlink reporting." },
  "/solutions": { title: "Backlink Discovery Solutions", description: "Discovery workflows for website launches, content updates, YouTube videos, and agency reporting." },
  "/resources": { title: "SEO Discovery Resources", description: "Practical guides for public lookup backlinks, transparent generation, and responsible SEO." },
  "/company": { title: "About LinkPulse", description: "Learn why LinkPulse is built around visible automation, honest claims, and clear controls." },
  "/about": { title: "About LinkPulse", description: "Learn why LinkPulse is built around visible automation, honest claims, and clear controls." },
  "/faq": { title: "Help Center and FAQ", description: "Answers about backlink runs, plans, YouTube mode, exports, privacy, and billing." },
  "/contact": { title: "Contact", description: "Contact LinkPulse for product questions, billing support, refunds, and feedback." },
  "/privacy": { title: "Privacy Policy", description: "How LinkPulse processes account information, guest data, and run records." },
  "/terms": { title: "Terms of Service", description: "LinkPulse terms for responsible use, subscriptions, and service availability." },
  "/refund-policy": { title: "7-Day Refund Policy", description: "LinkPulse refund eligibility, cancellation guidance, and request instructions." },
  "/pricing": { title: "Pricing", description: "Compare LinkPulse Free, Pro Monthly, and Pro Yearly plans." },
  "/login": { title: "Sign In or Create an Account", description: "Sign in to access Pro generation, subscriptions, and run history.", noIndex: true },
  "/generator": { title: "Free Backlink Generator", description: "Generate up to 100 free public discovery backlinks with visible loading and CSV exports." },
  "/history": { title: "Backlink Run History", description: "Review completed Pro backlink runs and prior reports.", noIndex: true },
  "/account": { title: "Account and Subscription", description: "Manage your LinkPulse account and subscription.", noIndex: true },
  "/admin": { title: "Administration", description: "Manage LinkPulse templates and product activity.", noIndex: true },
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug?: string[] }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const path = slug?.length ? `/${slug.join("/")}` : "/";
  const page = seo[path] ?? { title: "Page Not Found", description: "The requested LinkPulse page could not be found.", noIndex: true };
  return {
    title: page.title,
    description: page.description,
    alternates: { canonical: path },
    openGraph: { title: page.title, description: page.description, url: path },
    robots: page.noIndex ? { index: false, follow: false } : { index: true, follow: true },
  };
}

export default function Page() {
  return <SiteApp />;
}
