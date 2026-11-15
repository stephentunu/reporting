import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import {
  type ClaimsRow,
  type CountRow,
  grandTotal,
  unworkedTotal,
  claimsColumnTotals,
} from "@/lib/portal-logic";
import {
  CASHIER_COLLECTION_MODES,
  DEPARTMENT_DETAILS,
  MCH_PAYMENT_MODES,
  type DepartmentRole,
} from "@/lib/department-logic";

// Data layer for KIJANAHERI REPORTS — submissions, history and audit events.

export interface ReceptionReportRecord {
  id: string;
  report_date: string;
  receptionist_name: string;
  staff_id: string;
  admissions: CountRow[];
  admissions_total: number;
  outpatients: CountRow[];
  outpatients_total: number;
  unworked_admissions_total: number;
  unworked_outpatients_total: number;
  remarks: string | null;
  signature_data_url: string | null;
  created_at: string;
}

export interface ClaimsReportRecord {
  id: string;
  report_date: string;
  officer_name: string;
  officer_id: string;
  outpatient_claims: ClaimsRow[];
  inpatient_claims: ClaimsRow[];
  outpatient_claimed_total: number;
  outpatient_pending_total: number;
  inpatient_claimed_total: number;
  inpatient_pending_total: number;
  remarks: string | null;
  created_at: string;
}

export interface DepartmentReportRecord {
  id: string;
  department: DepartmentRole;
  report_date: string;
  reporter_name: string;
  staff_id: string;
  metrics: Record<string, number>;
  remarks: string | null;
  created_at: string;
}

export interface AuditEventRecord {
  id: string;
  portal: string;
  action: string;
  actor_name: string | null;
  details: Record<string, unknown> | null;
  created_at: string;
}

export interface ReceptionReportInput {
  reportDate: string;
  receptionistName: string;
  staffId: string;
  admissions: CountRow[];
  outpatients: CountRow[];
  remarks?: string;
  signatureDataUrl?: string;
}

export interface ClaimsReportInput {
  reportDate: string;
  officerName: string;
  officerId: string;
  outpatient: ClaimsRow[];
  inpatient: ClaimsRow[];
  remarks?: string;
}

export interface DepartmentReportInput {
  reportDate: string;
  reporterName: string;
  staffId: string;
  remarks: string;
  firstAncs?: number;
  revisits?: number;
  paymentCounts?: Record<string, number>;
  collectionAmounts?: Record<string, number>;
  pendingCharges?: number;
}

export async function insertReceptionReport(input: ReceptionReportInput): Promise<ReceptionReportRecord> {
  const { data, error } = await supabase
    .from("reception_reports")
    .insert({
      report_date: input.reportDate,
      receptionist_name: input.receptionistName,
      staff_id: input.staffId,
      admissions: input.admissions as unknown as Json,
      admissions_total: grandTotal(input.admissions),
      outpatients: input.outpatients as unknown as Json,
      outpatients_total: grandTotal(input.outpatients),
      unworked_admissions_total: unworkedTotal(input.admissions),
      unworked_outpatients_total: unworkedTotal(input.outpatients),
      remarks: input.remarks ?? null,
      ...(input.signatureDataUrl ? { signature_data_url: input.signatureDataUrl } : {}),
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as unknown as ReceptionReportRecord;
}

export async function deleteReceptionReport(id: string): Promise<void> {
  const { error } = await supabase.from("reception_reports").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function deleteClaimsReport(id: string): Promise<void> {
  const { error } = await supabase.from("claims_reports").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function insertClaimsReport(input: ClaimsReportInput): Promise<ClaimsReportRecord> {
  const out = claimsColumnTotals(input.outpatient);
  const inp = claimsColumnTotals(input.inpatient);
  const { data, error } = await supabase
    .from("claims_reports")
    .insert({
      report_date: input.reportDate,
      officer_name: input.officerName,
      officer_id: input.officerId,
      outpatient_claims: input.outpatient as unknown as Json,
      inpatient_claims: input.inpatient as unknown as Json,
      outpatient_claimed_total: out.claimed,
      outpatient_pending_total: out.pending,
      inpatient_claimed_total: inp.claimed,
      inpatient_pending_total: inp.pending,
      remarks: input.remarks ?? null,
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as unknown as ClaimsReportRecord;
}

export async function insertDepartmentReport(
  department: DepartmentRole,
  input: DepartmentReportInput,
): Promise<DepartmentReportRecord> {
  const shared = {
    report_date: input.reportDate,
    reporter_name: input.reporterName,
    staff_id: input.staffId,
    remarks: input.remarks,
  };

  if (department === "anc") {
    const firstAncs = input.firstAncs ?? 0;
    const revisits = input.revisits ?? 0;
    const { data, error } = await supabase
      .from("anc_reports")
      .insert({ ...shared, first_ancs: firstAncs, revisits, total_patients: firstAncs + revisits })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return {
      id: data.id,
      department,
      report_date: data.report_date,
      reporter_name: data.reporter_name,
      staff_id: data.staff_id,
      metrics: { total_patients: data.total_patients, first_ancs: data.first_ancs, revisits: data.revisits },
      remarks: data.remarks,
      created_at: data.created_at,
    };
  }

  if (department === "mch") {
    const paymentCounts = input.paymentCounts ?? {};
    const total = MCH_PAYMENT_MODES.reduce((sum, mode) => sum + (paymentCounts[mode] ?? 0), 0);
    const { data, error } = await supabase
      .from("mch_reports")
      .insert({ ...shared, payment_counts: paymentCounts as unknown as Json, total_patients: total })
      .select()
      .single();
    if (error) throw new Error(error.message);
    const savedCounts = data.payment_counts && typeof data.payment_counts === "object" && !Array.isArray(data.payment_counts)
      ? data.payment_counts as Record<string, Json>
      : {};
    return {
      id: data.id,
      department,
      report_date: data.report_date,
      reporter_name: data.reporter_name,
      staff_id: data.staff_id,
      metrics: {
        total_patients: data.total_patients,
        ...Object.fromEntries(MCH_PAYMENT_MODES.map((mode) => [mode, Number(savedCounts[mode]) || 0])),
      },
      remarks: data.remarks,
      created_at: data.created_at,
    };
  }

  const amounts = input.collectionAmounts ?? {};
  const { data, error } = await supabase
    .from("cashier_reports")
    .insert({
      ...shared,
      pochi_la_biashara: amounts["pochi_la_biashara"] ?? 0,
      kcb: amounts["kcb"] ?? 0,
      ambulance_till: amounts["ambulance_till"] ?? 0,
      send_money: amounts["send_money"] ?? 0,
      total_collected: CASHIER_COLLECTION_MODES.reduce((sum, mode) => sum + (amounts[mode.key] ?? 0), 0),
      pending_charges: input.pendingCharges ?? 0,
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return {
    id: data.id,
    department,
    report_date: data.report_date,
    reporter_name: data.reporter_name,
    staff_id: data.staff_id,
    metrics: {
      pochi_la_biashara: data.pochi_la_biashara,
      kcb: data.kcb,
      ambulance_till: data.ambulance_till,
      send_money: data.send_money,
      total_collected: data.total_collected,
      pending_charges: data.pending_charges,
    },
    remarks: data.remarks,
    created_at: data.created_at,
  };
}

export async function listDepartmentReports(department: DepartmentRole): Promise<DepartmentReportRecord[]> {
  if (department === "anc") {
    const { data, error } = await supabase.from("anc_reports").select("*").order("created_at", { ascending: false }).limit(100);
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => ({
      id: row.id,
      department,
      report_date: row.report_date,
      reporter_name: row.reporter_name,
      staff_id: row.staff_id,
      metrics: { total_patients: row.total_patients, first_ancs: row.first_ancs, revisits: row.revisits },
      remarks: row.remarks,
      created_at: row.created_at,
    }));
  }
  if (department === "mch") {
    const { data, error } = await supabase.from("mch_reports").select("*").order("created_at", { ascending: false }).limit(100);
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => {
      const paymentCounts = row.payment_counts && typeof row.payment_counts === "object" && !Array.isArray(row.payment_counts)
        ? row.payment_counts as Record<string, Json>
        : {};
      return {
        id: row.id,
        department,
        report_date: row.report_date,
        reporter_name: row.reporter_name,
        staff_id: row.staff_id,
        metrics: {
          total_patients: row.total_patients,
          ...Object.fromEntries(MCH_PAYMENT_MODES.map((mode) => [mode, Number(paymentCounts[mode]) || 0])),
        },
        remarks: row.remarks,
        created_at: row.created_at,
      };
    });
  }
  const { data, error } = await supabase.from("cashier_reports").select("*").order("created_at", { ascending: false }).limit(100);
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    id: row.id,
    department,
    report_date: row.report_date,
    reporter_name: row.reporter_name,
    staff_id: row.staff_id,
    metrics: {
      pochi_la_biashara: row.pochi_la_biashara,
      kcb: row.kcb,
      ambulance_till: row.ambulance_till,
      send_money: row.send_money,
      total_collected: row.total_collected,
      pending_charges: row.pending_charges,
    },
    remarks: row.remarks,
    created_at: row.created_at,
  }));
}

export async function deleteDepartmentReport(department: DepartmentRole, id: string): Promise<void> {
  const result = department === "anc"
    ? await supabase.from("anc_reports").delete().eq("id", id)
    : department === "mch"
      ? await supabase.from("mch_reports").delete().eq("id", id)
      : await supabase.from("cashier_reports").delete().eq("id", id);
  if (result.error) throw new Error(result.error.message);
}

export async function listReceptionReports(): Promise<ReceptionReportRecord[]> {
  const { data, error } = await supabase
    .from("reception_reports")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as ReceptionReportRecord[];
}

export async function listClaimsReports(): Promise<ClaimsReportRecord[]> {
  const { data, error } = await supabase
    .from("claims_reports")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as ClaimsReportRecord[];
}

export async function listAuditEvents(portal: string): Promise<AuditEventRecord[]> {
  const { data, error } = await supabase
    .from("audit_events")
    .select("*")
    .eq("portal", portal)
    .order("created_at", { ascending: false })
    .limit(10);
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as AuditEventRecord[];
}

export function departmentLabel(department: DepartmentRole): string {
  return DEPARTMENT_DETAILS[department].label;
}

export async function logAuditEvent(params: {
  portal: string;
  action: string;
  actorName: string;
  details: Record<string, unknown>;
}): Promise<void> {
  const { error } = await supabase.from("audit_events").insert({
    portal: params.portal,
    action: params.action,
    actor_name: params.actorName,
    details: params.details as unknown as Json,
  });
  if (error) throw new Error(error.message);
}
