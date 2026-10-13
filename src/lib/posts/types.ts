export type BlogPost = {
  slug: string;
  title: string;
  description: string;
  category: "Comparison" | "Guide" | "SEO Basics" | "Link Building" | "YouTube" | "Technical SEO" | "Local SEO";
  published: string;
  updated: string;
  readingMinutes: number;
  body: string;
};
