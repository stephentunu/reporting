import { useNavigate } from "@tanstack/react-router";
import { ChevronRight, LogOut, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { AppLogo } from "@/components/app-logo";
import { Button } from "@/components/ui/button";
import { clearSession, type PortalSession } from "@/lib/portal-logic";
import { cn } from "@/lib/utils";

export interface PortalSectionDef {
  id: string;
  label: string;
  icon: LucideIcon;
}

interface PortalShellProps {
  session: PortalSession;
  roleLabel: string;
  portalName: string;
  sections: PortalSectionDef[];
  activeSection: string;
  onSectionChange: (id: string) => void;
  accent: "orange" | "blue";
  children: ReactNode;
}

const accentNav: Record<NonNullable<PortalShellProps["accent"]>, { active: string; badge: string }> = {
  orange: {
    active: "bg-sidebar-accent text-sidebar-accent-foreground border-l-primary",
    badge: "bg-primary text-primary-foreground",
  },
  blue: {
    active: "bg-sidebar-accent text-sidebar-accent-foreground border-l-medical-blue",
    badge: "bg-medical-blue text-medical-blue-foreground",
  },
};

export function PortalShell({
  session,
  roleLabel,
  portalName,
  sections,
  activeSection,
  onSectionChange,
  accent,
  children,
}: PortalShellProps) {
  const navigate = useNavigate();
  const activeDef = sections.find((s) => s.id === activeSection) ?? sections[0];
  if (!activeDef) return null;

  const signOut = () => {
    clearSession();
    void navigate({ to: "/login" });
  };

  const navButtons = (isMobile: boolean) =>
    sections.map((section) => {
      const Icon = section.icon;
      const isActive = section.id === activeSection;
      return (
        <button
          key={section.id}
          type="button"
          onClick={() => onSectionChange(section.id)}
          className={cn(
            "flex items-center gap-2 rounded-md text-sm font-medium transition-colors",
            isMobile ? "px-3 py-1.5" : "w-full border-l-2 px-4 py-2.5",
            isActive ? accentNav[accent].active : isMobile ? "text-muted-foreground hover:text-foreground" : "border-l-transparent text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
          )}
        >
          <Icon className="h-4 w-4 shrink-0" />
          {section.label}
        </button>
      );
    });

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground md:flex">
        <div className="border-b border-sidebar-border px-5 py-5">
          <AppLogo wordmarkClassName="text-sidebar-foreground" size={38} />
        </div>
        <nav className="flex flex-1 flex-col gap-1 px-3 py-4">{navButtons(false)}</nav>
        <div className="border-t border-sidebar-border px-5 py-4">
          <p className="truncate text-xs font-semibold">{session.email}</p>
          <p className="mt-0.5 text-[11px] text-sidebar-foreground/60">Signed in · {roleLabel}</p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 border-b border-border bg-card">
          <div className="flex h-14 items-center justify-between gap-3 px-4 md:px-6">
            <div className="flex min-w-0 items-center gap-1 text-sm">
              <span className="hidden text-muted-foreground md:inline">Home</span>
              <ChevronRight className="hidden h-3.5 w-3.5 text-muted-foreground md:inline" />
              <span className="truncate font-semibold text-foreground md:font-medium">{portalName}</span>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              <span className="truncate text-muted-foreground">{activeDef.label}</span>
            </div>
            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              <span className={cn("hidden rounded-full px-2.5 py-1 text-[11px] font-semibold sm:inline-flex", accentNav[accent].badge)}>
                {roleLabel.toUpperCase()}
              </span>
              <Button variant="ghost" size="sm" onClick={signOut} className="shrink-0">
                <LogOut className="mr-1 h-4 w-4" />
                Sign out
              </Button>
            </div>
          </div>
          <div className="flex items-center gap-1 overflow-x-auto px-4 pb-2 md:hidden">{navButtons(true)}</div>
        </header>
        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-6xl p-4 md:p-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
