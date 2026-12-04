import type { Metadata } from "next";
import { DashboardToolPage } from "../../routes";
import AuthorityTool from "../../domain-authority-checker/authority-tool";

export const metadata: Metadata = { title: "Authority checker", robots: { index: false, follow: false } };

// The Authority checker inside the dashboard, with its own banner like the Website audit's.
// The public page sends its form here.
export default function Page() {
  return (
    <DashboardToolPage tool="authority" banner={false} guests title="Authority checker" copy="Estimated authority score, Tranco rank and domain age for up to 10 domains.">
      <AuthorityTool hero />
    </DashboardToolPage>
  );
}
