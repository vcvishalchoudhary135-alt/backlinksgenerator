import type { Metadata } from "next";
import Link from "next/link";
import { MarketingShell } from "./routes";

export const metadata: Metadata = {
  title: "Page Not Found",
};

export default function NotFound() {
  return (
    <MarketingShell>
      <div className="not-found">
        <div className="container">
          <h1>That page has gone off-link</h1>
          <p>The address may have changed, or it may have a typo. These pages are a good place to pick up again.</p>
          <div className="inner-hero-actions">
            <Link className="button button-primary button-large" href="/">Go to the home page</Link>
            <Link className="button button-secondary button-large" href="/free-seo-tools">See free SEO tools</Link>
          </div>
        </div>
      </div>
    </MarketingShell>
  );
}
