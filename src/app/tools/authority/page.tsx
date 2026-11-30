import type { Metadata } from "next";
import { DashboardToolPage } from "../../routes";
import AuthorityTool from "../../domain-authority-checker/authority-tool";

export const metadata: Metadata = { title: "DA/PA checker", robots: { index: false, follow: false } };

// The DA/PA checker inside the dashboard, with its own banner like the Website audit's.
// The public page sends its form here.
export default function Page() {
  return (
    <DashboardToolPage tool="authority" banner={false} guests title="DA/PA checker" copy="Moz Domain Authority, Page Authority, spam score, OpenPageRank and Tranco rank for up to 10 domains.">
      <AuthorityTool hero />
    </DashboardToolPage>
  );
}
