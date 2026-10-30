import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import {
  type ClaimsRow,
  type CountRow,
  grandTotal,
  unworkedTotal,
  claimsColumnTotals,
} from "@/lib/portal-logic";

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
}

export interface ClaimsReportInput {
  reportDate: string;
  officerName: string;
  officerId: string;
  outpatient: ClaimsRow[];
  inpatient: ClaimsRow[];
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
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as unknown as ClaimsReportRecord;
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
