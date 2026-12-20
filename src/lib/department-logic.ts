export type DepartmentRole = "anc" | "mch" | "cashier";

export const DEPARTMENT_DETAILS: Record<DepartmentRole, { label: string; portalName: string }> = {
  anc: { label: "ANC Team", portalName: "ANC Portal" },
  mch: { label: "MCH Team", portalName: "MCH Portal" },
  cashier: { label: "Cashier", portalName: "Cashier Portal" },
};

export const MCH_PAYMENT_MODES = ["PHC", "SHIF", "BRITAM", "CASH", "USALAMA", "CIVIL", "DEFINITE", "SHA MWALIMU"] as const;
export const ANC_INSURANCE_MODES = MCH_PAYMENT_MODES;
export type MchPaymentMode = (typeof MCH_PAYMENT_MODES)[number];

export const ANC_MATERNITY_ACTIVITY_FIELDS = [
  { key: "maternity_sha_discharges", label: "Maternity SHA discharges" },
  { key: "maternity_cash_discharges", label: "Maternity CASH discharges" },
  { key: "deliveries", label: "Number of deliveries" },
  { key: "ambulating_mothers", label: "Ambulating mothers" },
  { key: "maternity_referrals", label: "Maternity referrals" },
  { key: "pending_discharge_ins", label: "Pending discharge-ins" },
] as const;

export const CASHIER_COLLECTION_MODES = [
  { key: "pochi_la_biashara", label: "POCHI LA BIASHARA" },
  { key: "kcb", label: "KCB" },
  { key: "ambulance_till", label: "AMBULANCE TILL" },
  { key: "send_money", label: "SEND MONEY" },
  { key: "birth_certificate_till", label: "BIRTH CERTIFICATE TILL" },
  { key: "cash", label: "CASH" },
] as const;

export function totalPatients(counts: number[]): number {
  return counts.reduce((total, count) => total + (Number.isFinite(count) && count > 0 ? Math.trunc(count) : 0), 0);
}

export function parseMoney(value: string): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.round((parsed + Number.EPSILON) * 100) / 100;
}

export function totalMoney(amounts: number[]): number {
  return Math.round(amounts.reduce((total, amount) => total + (Number.isFinite(amount) && amount > 0 ? amount : 0), 0) * 100) / 100;
}