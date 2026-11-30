"use client";

import { useEffect } from "react";

// Remembers an invite code from any page's ?ref=CODE for 30 days, so it can be claimed once
// the visitor signs up (see AppShell in routes.tsx). Renders nothing.
export const REF_KEY = "lp-ref";
export default function RefCapture() {
  useEffect(() => {
    try {
      const code = new URLSearchParams(window.location.search).get("ref");
      if (code && /^[a-z0-9]{4,12}$/i.test(code) && !localStorage.getItem(REF_KEY)) {
        localStorage.setItem(REF_KEY, JSON.stringify({ code: code.toLowerCase(), at: Date.now() }));
      }
    } catch { /* Storage can be blocked. */ }
  }, []);
  return null;
}
