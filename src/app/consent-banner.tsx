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
const OPEN_EVENT = "lp-consent-open";

// "Cookie settings" in the footer (and on the cookie policy) reopens the card on its settings view.
export const openCookieSettings = () => window.dispatchEvent(new Event(OPEN_EVENT));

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

// A small card in the bottom-left corner. First visit: a short note with Accept all, Reject all
// and Cookie settings. Settings open inside the same card. The page behind is dimmed and blurred.
export default function ConsentBanner() {
  const pathname = usePathname();
  // "card": first visit, no choice yet. "settings": choices open. "closed": choice saved.
  // The card is in the server HTML from the start; CSS shows it before JavaScript runs only on
  // first visits (the "lp-ask" class set in layout.tsx). `ready` marks when this code has taken over.
  const [view, setView] = useState<"card" | "settings" | "closed">("card");
  const [ready, setReady] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [recordings, setRecordings] = useState(false);

  useEffect(() => {
    const saved = getConsent();
    if (saved) { setAnalytics(saved.analytics); setRecordings(saved.recordings); }
    setView(saved ? "closed" : "card");
    setReady(true);
    const open = () => setView("settings");
    window.addEventListener(OPEN_EVENT, open);
    return () => window.removeEventListener(OPEN_EVENT, open);
  }, []);

  useEffect(() => {
    if (view !== "settings") return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setView(getConsent() ? "closed" : "card"); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [view]);

  if (view === "closed" || pathname?.startsWith("/admin")) return null;

  const choose = (nextAnalytics: boolean, nextRecordings: boolean) => {
    try { document.documentElement.classList.remove("lp-ask"); } catch { /* Not critical. */ }
    setAnalytics(nextAnalytics); setRecordings(nextRecordings);
    saveConsent(nextAnalytics, nextRecordings);
    setView("closed");
  };
  const reopened = view === "settings" && !!getConsent();

  return (
    <>
    {/* Dims and blurs the page until a choice is made, like OrderBlocks. */}
    <div aria-hidden className="consent-backdrop" data-ready={ready || undefined} />
    <section className="consent-banner" data-ready={ready || undefined} role="dialog" aria-modal="true" aria-label="Cookie choices" aria-live="polite">
      {view === "settings" ? (
        <>
          <p className="consent-text">
            Change your cookie preferences for each category. To find out more, read our{" "}
            <NextLink href="/cookie-policy">Cookie policy</NextLink>.
          </p>
          <div className="consent-options">
            <div className="consent-option">
              <div><strong>Essential cookies</strong><small>Keep you signed in and apply free-use limits. The site can&apos;t work without them.</small></div>
              <span className="consent-always">Always on</span>
            </div>
            <label className="consent-option">
              <div><strong>Analytics cookies</strong><small>Show us which pages and features are used, so we can improve them.</small></div>
              <span className="consent-on"><input type="checkbox" checked={analytics} onChange={event => setAnalytics(event.target.checked)} /> On</span>
            </label>
            <label className="consent-option">
              <div><strong>Session recordings</strong><small>Anonymous replays of clicks and scrolling. Anything you type is hidden. Not used today.</small></div>
              <span className="consent-on"><input type="checkbox" checked={recordings} onChange={event => setRecordings(event.target.checked)} /> On</span>
            </label>
          </div>
          <div className="consent-actions end">
            <button type="button" className="consent-btn" onClick={() => choose(true, true)}>Accept all</button>
            <button type="button" className="consent-btn" onClick={() => choose(false, false)}>Reject all</button>
            <button type="button" className="consent-btn primary" onClick={() => choose(analytics, recordings)}>Save choices</button>
            <button type="button" className="consent-link" onClick={() => setView(reopened ? "closed" : "card")}>{reopened ? "Close" : "Back"}</button>
          </div>
        </>
      ) : (
        <>
          <p className="consent-title">We care about your privacy</p>
          <p className="consent-text">
            We use cookies needed for the site to work and, with your permission, cookies that show us how the site is used.
            We never sell your data. Read our <NextLink href="/cookie-policy">Cookie policy</NextLink>.
          </p>
          <div className="consent-actions">
            <button type="button" className="consent-btn" onClick={() => choose(true, true)}>Accept all</button>
            <button type="button" className="consent-btn" onClick={() => choose(false, false)}>Reject all</button>
            <button type="button" className="consent-link" onClick={() => setView("settings")}>Cookie settings</button>
          </div>
        </>
      )}
    </section>
    </>
  );
}
