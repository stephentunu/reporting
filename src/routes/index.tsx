import { redirect, createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Staff Portal | KIJANAHERI REPORTS" },
      { name: "description", content: "Staff access for Kijanaheri Medical Center’s internal reporting portals." },
      { property: "og:title", content: "Staff Portal | KIJANAHERI REPORTS" },
      { property: "og:description", content: "Staff access for Kijanaheri Medical Center’s internal reporting portals." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  beforeLoad: () => {
    throw redirect({ to: "/login" });
  },
});
