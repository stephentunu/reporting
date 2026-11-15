import { createFileRoute, redirect } from "@tanstack/react-router";

import { DepartmentPortal } from "@/components/department-portal";
import { getSession } from "@/lib/portal-logic";

export const Route = createFileRoute("/cashier-portal")({
  ssr: false,
  beforeLoad: () => {
    const session = getSession();
    if (!session || session.role !== "cashier") throw redirect({ to: "/login" });
  },
  head: () => ({
    meta: [
      { title: "Cashier Portal | KIJANAHERI REPORTS" },
      { name: "description", content: "Daily cash collection and pending charge reporting for Kijanaheri Medical Center." },
      { property: "og:title", content: "Cashier Portal | KIJANAHERI REPORTS" },
      { property: "og:description", content: "Daily cash collection and pending charge reporting for Kijanaheri Medical Center." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CashierPortalPage,
});

function CashierPortalPage() {
  return <DepartmentPortal department="cashier" />;
}