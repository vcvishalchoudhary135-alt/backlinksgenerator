import type { MetadataRoute } from "next";
import { posts } from "../lib/blog";
import { INDEXABLE_PATHS, SITE_URL } from "../lib/site";

const priority: Record<string, number> = { "/": 1, "/generator": 0.9, "/youtube-backlink-generator": 0.8, "/pricing": 0.8, "/blog": 0.7 };

export default function sitemap(): MetadataRoute.Sitemap {
  const pages: MetadataRoute.Sitemap = INDEXABLE_PATHS.map(path => ({
    url: path === "/" ? SITE_URL : `${SITE_URL}${path}`,
    changeFrequency: "monthly",
    priority: priority[path] ?? 0.5,
  }));
  const articles: MetadataRoute.Sitemap = posts.map(post => ({
    url: `${SITE_URL}/blog/${post.slug}`,
    lastModified: post.updated,
    changeFrequency: "monthly",
    priority: 0.6,
  }));
  return [...pages, ...articles];
}
