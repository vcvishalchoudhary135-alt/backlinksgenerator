import type { Metadata } from "next";
import { notFound } from "next/navigation";
import SiteApp from "../../routes";

// Signed-in detail page; the app in routes.tsx renders it from the pathname.
export const metadata: Metadata = { title: "Support ticket", robots: { index: false, follow: false } };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) notFound();
  return <SiteApp />;
}
