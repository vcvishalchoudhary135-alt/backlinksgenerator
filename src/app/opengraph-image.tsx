import { ImageResponse } from "next/og";
import BrandMark from "../lib/brand-mark";

export const alt = "Backlink Generator – 1 lakh+ backlinks in one click, start free with 100";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "linear-gradient(135deg, #ffffff 0%, #edf4ff 100%)", color: "#111827", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 40, fontWeight: 800 }}>
          <div style={{ width: 72, height: 72, display: "flex" }}><BrandMark scale={1.15} /></div>
          <span>Backlink <span style={{ color: "#2f6fdb", marginLeft: 12 }}>Generator</span></span>
        </div>
        <div style={{ marginTop: 48, fontSize: 72, fontWeight: 800, lineHeight: 1.1, maxWidth: 950 }}>1 lakh+ backlinks in one click</div>
        <div style={{ marginTop: 28, fontSize: 32, color: "#667085" }}>Start free with 100 · See every link live · Export CSV</div>
        <div style={{ marginTop: "auto", fontSize: 28, color: "#2f6fdb", fontWeight: 700 }}>backlinkgenerator.in</div>
      </div>
    ),
    size,
  );
}
