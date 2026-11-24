"use client";

import { useEffect, useState } from "react";
import NextLink from "next/link";
import { usePathname } from "next/navigation";

// Privacy choices for optional tracking. Essential cookies (sign-in, the anonymous device ID
// behind free-use limits) are always on and need no consent. The optional ones are off until
// the visitor says yes. Nothing optional loads today; a future analytics or recording script
// must read getConsent() and listen for CONSENT_EVENT before it starts.
export type Consent = { analytics: boolean; recordings: boolean; at: string };

const STORAGE_KEY = "lp-consent";
export const CONSENT_EVENT = "lp-consent-change";

export function getConsent(): Consent | null {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    return value && typeof value.analytics === "boolean" ? value : null;
  } catch { return null; }
}

function saveConsent(analytics: boolean, recordings: boolean) {
  const value: Consent = { analytics, recordings, at: new Date().toISOString() };
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(value)); } catch { /* Storage can be blocked. */ }
  window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: value }));
}

export default function ConsentBanner() {
  const pathname = usePathname();
  // "banner": first visit, no choice yet. "popup": preferences open. "closed": choice saved.
  const [view, setView] = useState<"loading" | "banner" | "popup" | "closed">("loading");
  const [analytics, setAnalytics] = useState(false);
  const [recordings, setRecordings] = useState(false);

  useEffect(() => {
    const saved = getConsent();
    if (saved) { setAnalytics(saved.analytics); setRecordings(saved.recordings); }
    setView(saved ? "closed" : "banner");
  }, []);

  useEffect(() => {
    if (view !== "popup") return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setView(getConsent() ? "closed" : "banner"); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [view]);

  if (view === "loading" || pathname?.startsWith("/admin")) return null;

  const choose = (nextAnalytics: boolean, nextRecordings: boolean) => {
    setAnalytics(nextAnalytics); setRecordings(nextRecordings);
    saveConsent(nextAnalytics, nextRecordings);
    setView("closed");
  };

  if (view === "closed") {
    // The small reopen button is for public pages only; the dashboard stays uncluttered.
    if (/^\/(dashboard|generator|sites|history|analytics|account|tools)(\/|$)/.test(pathname ?? "")) return null;
    return <button type="button" className="consent-reopen" onClick={() => setView("popup")} aria-label="Privacy settings">Privacy</button>;
  }

  if (view === "banner") {
    return (
      <section className="consent-banner" role="region" aria-label="Privacy choices">
        <div className="consent-banner-text">
          <strong>Your privacy, your choice</strong>
          <p>
            We use essential cookies to keep you signed in and to apply free-use limits. With your permission, we&apos;d also like to
            measure how the site is used so we can improve it. We never sell your data or record what you type.{" "}
            <NextLink href="/privacy">Read our privacy policy</NextLink>
          </p>
        </div>
        <div className="consent-banner-actions">
          <button type="button" className="button button-ghost" onClick={() => setView("popup")}>Preferences</button>
          <button type="button" className="button button-secondary" onClick={() => choose(false, false)}>Reject optional</button>
          <button type="button" className="button button-primary" onClick={() => choose(true, true)}>Accept all</button>
        </div>
      </section>
    );
  }

  return (
    // Full page: solid background, centred content, a close button in the corner.
    <div className="consent-popup-backdrop" role="presentation">
      <button type="button" className="consent-close" onClick={() => setView(getConsent() ? "closed" : "banner")} aria-label="Close privacy preferences">×</button>
      <section className="consent-popup" role="dialog" aria-modal="true" aria-labelledby="consent-title">
        <h2 id="consent-title">Privacy preferences</h2>
        <p>Choose which optional cookies we may use. You can change this any time from the Privacy button.</p>
        <div className="consent-option">
          <div><strong>Essential</strong><small>Sign-in and free-use limits. The site can&apos;t work without them.</small></div>
          <span className="consent-always">Always on</span>
        </div>
        <label className="consent-option">
          <div><strong>Analytics</strong><small>Which pages and features are used, so we can improve them.</small></div>
          <input type="checkbox" checked={analytics} onChange={event => setAnalytics(event.target.checked)} />
        </label>
        <label className="consent-option">
          <div><strong>Session recordings</strong><small>Anonymous replays of clicks and scrolling. Anything you type is hidden.</small></div>
          <input type="checkbox" checked={recordings} onChange={event => setRecordings(event.target.checked)} />
        </label>
        <div className="consent-popup-actions">
          <NextLink href="/privacy" onClick={() => setView(getConsent() ? "closed" : "banner")}>Privacy policy</NextLink>
          <button type="button" className="button button-secondary" onClick={() => choose(false, false)}>Reject optional</button>
          <button type="button" className="button button-primary" onClick={() => choose(analytics, recordings)}>Save choices</button>
        </div>
      </section>
    </div>
  );
}
