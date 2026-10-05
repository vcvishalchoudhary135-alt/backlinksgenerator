import type { Metadata } from "next";
import type { ReactNode } from "react";
import "../index.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://linkpulse.app"),
  title: {
    default: "LinkPulse – Transparent Backlink Discovery",
    template: "%s | LinkPulse",
  },
  description: "Generate public discovery backlinks with visible loading, live controls, and exportable results.",
  openGraph: {
    type: "website",
    siteName: "LinkPulse",
  },
  twitter: {
    card: "summary_large_image",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
