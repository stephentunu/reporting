import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import {
  type ClaimsRow,
  type CountRow,
  grandTotal,
  normalizeInpatientActivity,
  unworkedTotal,
  claimsColumnTotals,
  type InpatientActivity,
} from "@/lib/portal-logic";
import {
  CASHIER_COLLECTION_MODES,
  ANC_INSURANCE_MODES,
  ANC_MATERNITY_ACTIVITY_FIELDS,
  MCH_PAYMENT_MODES,
  totalMoney,
  totalPatients,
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
  inpatient_activity: InpatientActivity;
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
  inpatientActivity: InpatientActivity;
  remarks?: string;
}

export interface DepartmentReportInput {
  reportDate: string;
  reporterName: string;
  staffId: string;
  remarks: string;
  firstAncs?: number;
  revisits?: number;
  insuranceCounts?: Record<string, number>;
  paymentCounts?: Record<string, number>;
  mpesaAmount?: number;
  cashAmount?: number;
  collectionAmounts?: Record<string, number>;
  pendingCharges?: number;
  maternityActivity?: Record<string, number>;
}

export async function insertReceptionReport(input: ReceptionReportInput): Promise<ReceptionReportRecord> {
  const { data, error } = await supabase
    .from("reception_reports")
    .insert({
      report_date: input.reportDate,
      receptionist_name: input.receptionistName,
      staff_id: input.staffId,
      admissions: input.admissions as unknown as NonNullable<Json>,
      admissions_total: grandTotal(input.admissions),
      outpatients: input.outpatients as unknown as NonNullable<Json>,
      outpatients_total: grandTotal(input.outpatients),
      unworked_admissions_total: unworkedTotal(input.admissions),
      unworked_outpatients_total: unworkedTotal(input.outpatients),
      remarks: input.remarks ?? null,
      signature_data_url: input.signatureDataUrl ?? null,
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
      outpatient_claims: input.outpatient as unknown as NonNullable<Json>,
      inpatient_claims: input.inpatient as unknown as NonNullable<Json>,
      outpatient_claimed_total: out.claimed,
      outpatient_pending_total: out.pending,
      inpatient_claimed_total: inp.claimed,
      inpatient_pending_total: inp.pending,
      inpatient_activity: input.inpatientActivity as unknown as NonNullable<Json>,
      remarks: input.remarks ?? null,
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return {
    ...(data as unknown as ClaimsReportRecord),
    inpatient_activity: normalizeInpatientActivity(data.inpatient_activity),
  };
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
    const insuranceCounts = input.insuranceCounts ?? {};
    const maternityActivity = input.maternityActivity ?? {};
    const mpesaAmount = input.mpesaAmount ?? 0;
    const cashAmount = input.cashAmount ?? 0;
    const totalCollection = totalMoney([mpesaAmount, cashAmount]);
    const { data, error } = await supabase
      .from("anc_reports")
      .insert({
        ...shared,
        first_ancs: firstAncs,
        revisits,
        total_patients: totalPatients([firstAncs, revisits]),
        insurance_counts: insuranceCounts as unknown as NonNullable<Json>,
        maternity_sha_discharges: maternityActivity["maternity_sha_discharges"] ?? 0,
        maternity_cash_discharges: maternityActivity["maternity_cash_discharges"] ?? 0,
        deliveries: maternityActivity["deliveries"] ?? 0,
        ambulating_mothers: maternityActivity["ambulating_mothers"] ?? 0,
        maternity_referrals: maternityActivity["maternity_referrals"] ?? 0,
        pending_discharge_ins: maternityActivity["pending_discharge_ins"] ?? 0,
        mpesa_amount: mpesaAmount,
        cash_amount: cashAmount,
        total_collection: totalCollection,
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
        total_patients: data.total_patients,
        first_ancs: data.first_ancs,
        revisits: data.revisits,
        ...Object.fromEntries(ANC_INSURANCE_MODES.map((mode) => [mode, insuranceCounts[mode] ?? 0])),
        ...Object.fromEntries(ANC_MATERNITY_ACTIVITY_FIELDS.map(({ key }) => [key, data[key]])),
        mpesa_amount: data.mpesa_amount,
        cash_amount: data.cash_amount,
        total_collection: data.total_collection,
      },
      remarks: data.remarks,
      created_at: data.created_at,
    };
  }

  if (department === "mch") {
    const paymentCounts = input.paymentCounts ?? {};
    const total = totalPatients(MCH_PAYMENT_MODES.map((mode) => paymentCounts[mode] ?? 0));
    const mpesaAmount = input.mpesaAmount ?? 0;
    const cashAmount = input.cashAmount ?? 0;
    const { data, error } = await supabase
      .from("mch_reports")
      .insert({
        ...shared,
        payment_counts: paymentCounts as unknown as NonNullable<Json>,
        total_patients: total,
        mpesa_amount: mpesaAmount,
        cash_amount: cashAmount,
        total_collection: totalMoney([mpesaAmount, cashAmount]),
      })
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
        mpesa_amount: data.mpesa_amount,
        cash_amount: data.cash_amount,
        total_collection: data.total_collection,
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
      birth_certificate_till: amounts["birth_certificate_till"] ?? 0,
      cash: amounts["cash"] ?? 0,
      total_collected: totalMoney(CASHIER_COLLECTION_MODES.map(({ key }) => amounts[key] ?? 0)),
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
      birth_certificate_till: data.birth_certificate_till,
      cash: data.cash,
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
      metrics: {
        total_patients: row.total_patients,
        first_ancs: row.first_ancs,
        revisits: row.revisits,
        ...Object.fromEntries(ANC_INSURANCE_MODES.map((mode) => [mode, Number((row.insurance_counts as Record<string, Json> | null)?.[mode]) || 0])),
        ...Object.fromEntries(ANC_MATERNITY_ACTIVITY_FIELDS.map(({ key }) => [key, row[key]])),
        mpesa_amount: row.mpesa_amount,
        cash_amount: row.cash_amount,
        total_collection: row.total_collection,
      },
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
          mpesa_amount: row.mpesa_amount,
          cash_amount: row.cash_amount,
          total_collection: row.total_collection,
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
      birth_certificate_till: row.birth_certificate_till,
      cash: row.cash,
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
