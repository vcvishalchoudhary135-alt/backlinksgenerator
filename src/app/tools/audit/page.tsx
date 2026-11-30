import type { Metadata } from "next";
import { DashboardToolPage } from "../../routes";
import AuditTool from "../../website-audit/audit-tool";

export const metadata: Metadata = { title: "Website audit", robots: { index: false, follow: false } };

// The Website audit inside the dashboard. The public /website-audit page only shows the form
// and sends what was entered here, where the audit runs.
export default function Page() {
  return (
    <DashboardToolPage tool="audit" banner={false} guests title="Website audit" copy="Over 90 SEO checks with a score out of 100, Core Web Vitals and a list of fixes.">
      <AuditTool />
    </DashboardToolPage>
  );
}
