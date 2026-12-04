"use client";

import { useEffect, useState } from "react";
import Script from "next/script";
import { CONSENT_EVENT, getConsent } from "./consent-banner";

// Google Analytics loads only after the visitor accepts analytics cookies. If they change their
// mind later, the ga-disable flag stops it straight away.
export default function Analytics({ id }: { id: string }) {
  const [allowed, setAllowed] = useState(false);
  useEffect(() => {
    const update = () => {
      const yes = !!getConsent()?.analytics;
      (window as unknown as Record<string, unknown>)[`ga-disable-${id}`] = !yes;
      if (yes) setAllowed(true);
    };
    update();
    window.addEventListener(CONSENT_EVENT, update);
    return () => window.removeEventListener(CONSENT_EVENT, update);
  }, [id]);
  if (!allowed) return null;
  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${id}`} strategy="afterInteractive" />
      <Script id="ga4" strategy="afterInteractive">
        {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${id}');`}
      </Script>
    </>
  );
}
