import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Anek_Latin, Geist_Mono, Inter } from "next/font/google";
import { SITE_NAME, SITE_URL } from "../lib/site";
import "../index.css";
import ConsentBanner from "./consent-banner";
import SupportWidget from "./support-widget";
import RefCapture from "./ref-capture";
import Analytics from "./analytics";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
// Headings on the public pages and the payment popup.
const anek = Anek_Latin({ subsets: ["latin"], axes: ["wdth"], variable: "--font-anek", display: "swap" });
// Prices in the payment popup.
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap", preload: false });
const gaId = process.env.NEXT_PUBLIC_GA_ID;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  title: {
    default: `Free Backlink Generator – Create 100 Backlinks Instantly | ${SITE_NAME}`,
    template: `%s | ${SITE_NAME}`,
  },
  description: "Get 3 free backlinks every day with a free account, no credit card. See every link in a live log, then export a CSV report.",
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_IN",
  },
  twitter: {
    card: "summary_large_image",
  },
  verification: { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION },
};

export const viewport: Viewport = {
  themeColor: "#2f6fdb",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-IN" className={`${inter.variable} ${anek.variable} ${geistMono.variable}`} suppressHydrationWarning>
      <head>
        {/* Before any JavaScript loads: mark first visits (no cookie choice yet), so the cookie card
            and its blur, already in the page's HTML, show at once instead of after the app starts. */}
        <script dangerouslySetInnerHTML={{ __html: "try{if(!localStorage.getItem('lp-consent'))document.documentElement.classList.add('lp-ask')}catch(e){}" }} />
      </head>
      <body>
        {children}
        <ConsentBanner />
        <SupportWidget />
        <RefCapture />
        {gaId && <Analytics id={gaId} />}
      </body>
    </html>
  );
}
