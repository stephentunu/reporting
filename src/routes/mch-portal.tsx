import { createFileRoute, redirect } from "@tanstack/react-router";

import { DepartmentPortal } from "@/components/department-portal";
import { getSession } from "@/lib/portal-logic";

export const Route = createFileRoute("/mch-portal")({
  ssr: false,
  beforeLoad: () => {
    const session = getSession();
    if (!session || session.role !== "mch") throw redirect({ to: "/login" });
  },
  head: () => ({
    meta: [
      { title: "MCH Portal | KIJANAHERI REPORTS" },
      { name: "description", content: "Daily maternal and child health patient reporting for Kijanaheri Medical Center." },
      { property: "og:title", content: "MCH Portal | KIJANAHERI REPORTS" },
      { property: "og:description", content: "Daily maternal and child health patient reporting for Kijanaheri Medical Center." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MchPortalPage,
});

function MchPortalPage() {
  return <DepartmentPortal department="mch" />;
}