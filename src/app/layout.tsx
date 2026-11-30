import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Inter } from "next/font/google";
import Script from "next/script";
import { SITE_NAME, SITE_URL } from "../lib/site";
import "../index.css";
import ConsentBanner from "./consent-banner";
import SupportWidget from "./support-widget";
import RefCapture from "./ref-capture";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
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
    <html lang="en-IN" className={inter.variable} suppressHydrationWarning>
      <body>
        {children}
        <ConsentBanner />
        <SupportWidget />
        <RefCapture />
        {gaId && (
          <>
            <Script src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`} strategy="afterInteractive" />
            <Script id="ga4" strategy="afterInteractive">
              {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${gaId}');`}
            </Script>
          </>
        )}
      </body>
    </html>
  );
}
