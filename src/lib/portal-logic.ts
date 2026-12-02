// KIJANAHERI REPORTS — shared portal logic (pure, testable).

export type PortalRole = "reception" | "claims" | "anc" | "mch" | "cashier";

export interface DemoAccount {
  role: PortalRole;
  label: string;
  email: string;
  password: string;
  redirectTo: string;
}

// Hardcoded demonstration credentials defined by the KIJANAHERI REPORTS spec.
export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    role: "reception",
    label: "Receptionist",
    email: "reception@kijanaheri.co.ke",
    password: "reception",
    redirectTo: "/reception-portal",
  },
  {
    role: "claims",
    label: "Claims Officer",
    email: "claims@kijanaheri.co.ke",
    password: "claims",
    redirectTo: "/claims-portal",
  },
  {
    role: "anc",
    label: "ANC Team",
    email: "anc@kijanaheri.co.ke",
    password: "antenatal",
    redirectTo: "/anc-portal",
  },
  {
    role: "mch",
    label: "MCH Team",
    email: "mch@kijanaheri.co.ke",
    password: "maternity",
    redirectTo: "/mch-portal",
  },
  {
    role: "cashier",
    label: "Cashier",
    email: "cashier@kijanaheri.co.ke",
    password: "cashier",
    redirectTo: "/cashier-portal",
  },
];

export type AuthResult =
  | { ok: true; account: DemoAccount }
  | { ok: false; error: string };

export function authenticate(email: string, password: string): AuthResult {
  const normalized = email.trim().toLowerCase();
  const account = DEMO_ACCOUNTS.find((a) => a.email === normalized);
  if (!account) {
    return { ok: false, error: "No portal account matches that email address." };
  }
  if (account.password !== password) {
    return { ok: false, error: "Incorrect password. Please try again." };
  }
  return { ok: true, account };
}

const SESSION_KEY = "kijanaheri_portal_session";

export interface PortalSession {
  role: PortalRole;
  email: string;
  signedInAt: string;
}

export function saveSession(account: DemoAccount): void {
  if (typeof window === "undefined") return;
  const session: PortalSession = {
    role: account.role,
    email: account.email,
    signedInAt: new Date().toISOString(),
  };
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function getSession(): PortalSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PortalSession;
    if (
      parsed.role !== "reception" &&
      parsed.role !== "claims" &&
      parsed.role !== "anc" &&
      parsed.role !== "mch" &&
      parsed.role !== "cashier"
    ) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearSession(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(SESSION_KEY);
}

export interface CountRow {
  label: string;
  count: number;
  /** Claims seen at reception but not yet worked on. Optional so stored legacy rows still read as zero. */
  unworked?: number;
}

// "Cash" covers patients paying out of pocket; "Other" is the room provided for
// patients whose insurance type is not listed above.
export const ADMISSION_CATEGORIES = [
  "SHA Mwalimu",
  "SHA Usalama",
  "Civil Servants",
  "Britam",
  "Definite",
  "Cash",
  "Other",
] as const;

export const OUTPATIENT_CATEGORIES = [
  "SHA Mwalimu",
  "SHA Usalama",
  "SHA Civil Servant",
  "SHIF",
  "PHC",
  "BRITAM",
  "DEFINITE",
  "Cash",
  "Other",
] as const;

export function grandTotal(rows: CountRow[]): number {
  return rows.reduce((sum, row) => sum + (Number.isFinite(row.count) ? row.count : 0), 0);
}

export function unworkedTotal(rows: CountRow[]): number {
  return rows.reduce((sum, row) => sum + (Number.isFinite(row.unworked) ? (row.unworked ?? 0) : 0), 0);
}

export interface ClaimsRow {
  insurance: string;
  claimed: number;
  pending: number;
}

export const INPATIENT_ACTIVITY_FIELDS = [
  { key: "pre_oaths", label: "Pre-oaths" },
  { key: "done_claims", label: "Done claims" },
  { key: "maternity_awaiting_claiming", label: "Maternity patients awaiting claiming" },
  { key: "medical_discharges", label: "Medical discharges" },
  { key: "maternity_cash_discharges", label: "Maternity CASH discharges" },
  { key: "maternity_sha_discharges", label: "Maternity SHA discharges" },
  { key: "post_surgical_discharges", label: "Post-surgical discharges" },
  { key: "rejected_claims", label: "Rejected claims" },
  { key: "sent_back_claims", label: "Sent-back claims" },
] as const;

export type InpatientActivityKey = (typeof INPATIENT_ACTIVITY_FIELDS)[number]["key"];
export type InpatientActivity = Record<InpatientActivityKey, number>;

export function createEmptyInpatientActivity(): InpatientActivity {
  return {
    pre_oaths: 0,
    done_claims: 0,
    maternity_awaiting_claiming: 0,
    medical_discharges: 0,
    maternity_cash_discharges: 0,
    maternity_sha_discharges: 0,
    post_surgical_discharges: 0,
    rejected_claims: 0,
    sent_back_claims: 0,
  };
}

export function normalizeInpatientActivity(value: unknown): InpatientActivity {
  const activity = createEmptyInpatientActivity();
  if (value === null || typeof value !== "object" || Array.isArray(value)) return activity;
  for (const { key } of INPATIENT_ACTIVITY_FIELDS) {
    const count = (value as Record<string, unknown>)[key];
    activity[key] = typeof count === "number" && Number.isFinite(count) && count > 0 ? Math.trunc(count) : 0;
  }
  return activity;
}

export function sumInpatientActivity(rows: InpatientActivity[]): InpatientActivity {
  const totals = createEmptyInpatientActivity();
  for (const { key } of INPATIENT_ACTIVITY_FIELDS) {
    totals[key] = rows.reduce((sum, row) => sum + row[key], 0);
  }
  return totals;
}

export const INSURANCE_OPTIONS = [
  "SHA MWALIMU",
  "SHA CIVIL SERVANT",
  "SHA USALAMA",
  "BRITAM",
  "DEFINITE",
] as const;

export function claimsColumnTotals(rows: ClaimsRow[]): { claimed: number; pending: number } {
  return rows.reduce(
    (acc, row) => ({
      claimed: acc.claimed + (Number.isFinite(row.claimed) ? row.claimed : 0),
      pending: acc.pending + (Number.isFinite(row.pending) ? row.pending : 0),
    }),
    { claimed: 0, pending: 0 },
  );
}

// Local calendar date (YYYY-MM-DD) for "today" defaults and daily filtering.
export function todayIso(): string {
  return new Date().toLocaleDateString("en-CA");
}

export function parseCount(value: string): number {
  const parsed = parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return parsed;
}

// ---- Period summaries (daily / weekly / monthly report downloads) ----

export type ReportPeriod = "daily" | "weekly" | "monthly";

export const PERIOD_OPTIONS: { value: ReportPeriod; label: string; description: string }[] = [
  { value: "daily", label: "Daily", description: "Today only" },
  { value: "weekly", label: "Weekly", description: "Last 7 days" },
  { value: "monthly", label: "Monthly", description: "This calendar month" },
];

export interface PeriodRange {
  start: string;
  end: string;
  label: string;
}

function shiftIsoDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00`);
  date.setDate(date.getDate() + days);
  return date.toLocaleDateString("en-CA");
}

export function periodRange(period: ReportPeriod, today: string = todayIso()): PeriodRange {
  if (period === "daily") {
    return { start: today, end: today, label: "Daily (today)" };
  }
  if (period === "weekly") {
    const start = shiftIsoDays(today, -6);
    return { start, end: today, label: `Weekly (${start} to ${today})` };
  }
  const start = `${today.slice(0, 8)}01`;
  return { start, end: today, label: `Monthly (${start} to ${today})` };
}

export function withinPeriod(reportDate: string, range: PeriodRange): boolean {
  return reportDate >= range.start && reportDate <= range.end;
}

export function periodFileName(prefix: string, period: ReportPeriod, range: PeriodRange): string {
  return `${prefix}_${period}_${range.start}_to_${range.end}.pdf`;
}
