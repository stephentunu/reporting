import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Lock, Mail, ShieldCheck, UserRound } from "lucide-react";

import { AppLogo } from "@/components/app-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  authenticate,
  DEMO_ACCOUNTS,
  getSession,
  saveSession,
  type PortalRole,
} from "@/lib/portal-logic";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign in | KIJANAHERI REPORTS" },
      {
        name: "description",
        content: "Staff sign-in for the Kijanaheri Medical Center reporting portal.",
      },
      { property: "og:title", content: "Sign in | KIJANAHERI REPORTS" },
      {
        property: "og:description",
        content: "Staff sign-in for the Kijanaheri Medical Center reporting portal.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LoginPage,
});

const roleLabels: Record<PortalRole, string> = {
  reception: "Receptionist",
  claims: "Claims Officer",
  anc: "ANC Team",
  mch: "MCH Team",
  cashier: "Cashier",
};

function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Already signed in? Route straight to the matching portal.
  useEffect(() => {
    const session = getSession();
    if (session) {
      const account = DEMO_ACCOUNTS.find((a) => a.role === session.role);
      if (account) void navigate({ to: account.redirectTo });
    }
  }, [navigate]);

  const prefill = (role: PortalRole) => {
    const account = DEMO_ACCOUNTS.find((a) => a.role === role);
    if (!account) return;
    setEmail(account.email);
    setPassword(account.password);
    setError(null);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    const result = authenticate(email, password);
    if (!result.ok) {
      setError(result.error);
      setSubmitting(false);
      return;
    }
    saveSession(result.account);
    void navigate({ to: result.account.redirectTo });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md">
        <div className="rounded-xl border border-border bg-card p-8 shadow-sm">
          <div className="flex flex-col items-center text-center">
            <AppLogo size={72} withWordmark={false} />
            <h1 className="mt-4 text-xl font-bold tracking-tight text-foreground">KIJANAHERI REPORTS</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Kijanaheri Medical Center — internal reporting portal
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-8 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Staff email</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  autoComplete="username"
                  placeholder="name@kijanaheri.co.ke"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-9"
                  required
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-9"
                  required
                />
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive"
              >
                {error}
              </div>
            )}

            <Button type="submit" className="w-full" disabled={submitting}>
              <ShieldCheck className="mr-2 h-4 w-4" />
              {submitting ? "Signing in…" : "Sign in to portal"}
            </Button>
          </form>

          <div className="mt-6 border-t border-border pt-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Role switcher (demo)
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {DEMO_ACCOUNTS.map((account) => (
                <Button key={account.role} type="button" variant="outline" size="sm" onClick={() => prefill(account.role)}>
                  <UserRound className="mr-1 h-3.5 w-3.5" />
                  {roleLabels[account.role]}
                </Button>
              ))}
            </div>
          </div>
        </div>
        <p className="mt-4 text-center text-xs text-muted-foreground">
          Access is restricted to authorized Kijanaheri Medical Center staff.
        </p>
      </div>
    </div>
  );
}
