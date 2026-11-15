import { createFileRoute, redirect } from "@tanstack/react-router";

import { DepartmentPortal } from "@/components/department-portal";
import { getSession } from "@/lib/portal-logic";

export const Route = createFileRoute("/anc-portal")({
  ssr: false,
  beforeLoad: () => {
    const session = getSession();
    if (!session || session.role !== "anc") throw redirect({ to: "/login" });
  },
  head: () => ({
    meta: [
      { title: "ANC Portal | KIJANAHERI REPORTS" },
      { name: "description", content: "Daily ANC patient reporting for Kijanaheri Medical Center." },
      { property: "og:title", content: "ANC Portal | KIJANAHERI REPORTS" },
      { property: "og:description", content: "Daily ANC patient reporting for Kijanaheri Medical Center." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AncPortalPage,
});

function AncPortalPage() {
  return <DepartmentPortal department="anc" />;
}