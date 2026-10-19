import { ImageResponse } from "next/og";
import BrandMark from "../../../lib/brand-mark";
import { getPost, posts } from "../../../lib/blog";

export const alt = "Backlink Generator blog article";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export function generateStaticParams() {
  return posts.map(post => ({ slug: post.slug }));
}

// Share image with the article's own title, so each post looks distinct when shared.
export default async function PostImage({ params }: { params: Promise<{ slug: string }> }) {
  const post = getPost((await params).slug);
  const title = post?.title ?? "Backlink Generator Blog";
  const category = (post?.category ?? "Blog").toUpperCase();
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", padding: 72, background: "linear-gradient(135deg, #ffffff 0%, #edf4ff 100%)", color: "#111827", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 34, fontWeight: 800 }}>
          <div style={{ width: 60, height: 60, display: "flex" }}><BrandMark scale={0.95} /></div>
          <span>Backlink <span style={{ color: "#2f6fdb", marginLeft: 10 }}>Generator</span></span>
        </div>
        <div style={{ marginTop: 56, fontSize: 26, fontWeight: 800, letterSpacing: 3, color: "#2f6fdb" }}>{category}</div>
        <div style={{ marginTop: 18, fontSize: title.length > 52 ? 58 : 66, fontWeight: 800, lineHeight: 1.12, maxWidth: 1040 }}>{title}</div>
        <div style={{ marginTop: "auto", fontSize: 28, color: "#2f6fdb", fontWeight: 700 }}>backlinkgenerator.in/blog</div>
      </div>
    ),
    size,
  );
}
