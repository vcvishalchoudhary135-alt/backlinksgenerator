import type { Metadata } from "next";
import { DashboardToolPage } from "../../routes";
import LinkCheckerTool from "../../link-checker/link-checker-tool";

export const metadata: Metadata = { title: "Broken link checker", robots: { index: false, follow: false } };

// The broken link checker inside the dashboard, with its own banner like the Website audit's.
// The public page sends its form here.
export default function Page() {
  return (
    <DashboardToolPage tool="links" banner={false} guests title="Broken link checker" copy="Every link on a page, with broken, redirected and nofollow links flagged.">
      <LinkCheckerTool hero />
    </DashboardToolPage>
  );
}
