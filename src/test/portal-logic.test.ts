import { describe, expect, it } from "vitest";

import {
  ADMISSION_CATEGORIES,
  OUTPATIENT_CATEGORIES,
  authenticate,
  claimsColumnTotals,
  grandTotal,
  parseCount,
  periodRange,
  unworkedTotal,
  withinPeriod,
} from "@/lib/portal-logic";

// KIJANAHERI REPORTS rule checks: demo credentials, role routing and live totals.

describe("Portal authentication", () => {
  it("signs the receptionist in and routes to the reception portal", () => {
    const result = authenticate("reception@kijanaheri.co.ke", "reception");
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.account.redirectTo).toBe("/reception-portal");
  });

  it("signs the claims officer in and routes to the claims portal", () => {
    const result = authenticate("claims@kijanaheri.co.ke", "claims");
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.account.redirectTo).toBe("/claims-portal");
  });

  it("rejects a wrong password and an unknown email", () => {
    expect(authenticate("reception@kijanaheri.co.ke", "claims").ok).toBe(false);
    expect(authenticate("nobody@example.com", "reception").ok).toBe(false);
  });
});

describe("Reception categories", () => {
  it("offers Cash and Other alongside the insurance types for admissions and outpatients", () => {
    expect(ADMISSION_CATEGORIES).toContain("Cash");
    expect(ADMISSION_CATEGORIES).toContain("Other");
    expect(OUTPATIENT_CATEGORIES).toContain("Cash");
    expect(OUTPATIENT_CATEGORIES).toContain("Other");
  });
});

describe("Period summaries", () => {
  it("daily covers today only", () => {
    const range = periodRange("daily", "2026-11-02");
    expect(range.start).toBe("2026-11-02");
    expect(range.end).toBe("2026-11-02");
  });

  it("weekly covers the last 7 days ending today", () => {
    const range = periodRange("weekly", "2026-11-02");
    expect(range.start).toBe("2026-10-27");
    expect(range.end).toBe("2026-11-02");
  });

  it("monthly starts on the first day of the current month", () => {
    const range = periodRange("monthly", "2026-11-02");
    expect(range.start).toBe("2026-11-01");
    expect(range.end).toBe("2026-11-02");
  });

  it("includes report dates inside the period and excludes ones outside it", () => {
    const range = periodRange("weekly", "2026-11-02");
    expect(withinPeriod("2026-10-27", range)).toBe(true);
    expect(withinPeriod("2026-11-02", range)).toBe(true);
    expect(withinPeriod("2026-10-26", range)).toBe(false);
    expect(withinPeriod("2026-11-03", range)).toBe(false);
  });
});

describe("Live form totals", () => {
  it("sums admission and outpatient counts into a grand total", () => {
    expect(
      grandTotal([
        { label: "SHA Mwalimu", count: 3 },
        { label: "Britam", count: 4 },
        { label: "Definite", count: 5 },
      ]),
    ).toBe(12);
  });

  it("totals claimed and pending claim columns separately", () => {
    const totals = claimsColumnTotals([
      { insurance: "BRITAM", claimed: 2, pending: 1 },
      { insurance: "DEFINITE", claimed: 3, pending: 4 },
    ]);
    expect(totals).toEqual({ claimed: 5, pending: 5 });
  });

  it("clamps negative or invalid counts to zero", () => {
    expect(parseCount("-5")).toBe(0);
    expect(parseCount("7")).toBe(7);
  });

  it("sums unworked claims separately from patients seen, treating missing values as zero", () => {
    expect(
      unworkedTotal([
        { label: "SHA Mwalimu", count: 6, unworked: 2 },
        { label: "Britam", count: 4, unworked: 1 },
        { label: "Definite", count: 5 },
      ]),
    ).toBe(3);
  });
});
