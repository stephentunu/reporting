import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CalendarRange, ClipboardList, FileDown, History, LayoutDashboard, Trash2 } from "lucide-react";

import { DeleteReportDialog } from "@/components/delete-report-dialog";
import { PortalShell, type PortalSectionDef } from "@/components/portal-shell";
import { ReportPreviewDialog, downloadReport, formatTimestamp, type ReportPreview } from "@/components/report-preview-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { buildDepartmentReportPdf } from "@/lib/department-report-pdf";
import {
  CASHIER_COLLECTION_MODES,
  ANC_INSURANCE_MODES,
  ANC_MATERNITY_ACTIVITY_FIELDS,
  DEPARTMENT_DETAILS,
  MCH_PAYMENT_MODES,
  parseMoney,
  totalMoney,
  totalPatients,
  type DepartmentRole,
} from "@/lib/department-logic";
import { getSession, PERIOD_OPTIONS, periodFileName, periodRange, todayIso, withinPeriod, type ReportPeriod } from "@/lib/portal-logic";
import {
  deleteDepartmentReport,
  insertDepartmentReport,
  listAuditEvents,
  listDepartmentReports,
  logAuditEvent,
  type DepartmentReportRecord,
} from "@/lib/reports";

const SECTIONS: PortalSectionDef[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "entry", label: "Daily Entry Form", icon: ClipboardList },
  { id: "history", label: "Submission History", icon: History },
];

const DEPARTMENT_ACCENT: Record<DepartmentRole, "orange" | "blue"> = {
  anc: "blue",
  mch: "blue",
  cashier: "orange",
};

function metricRows(department: DepartmentRole, metrics: Record<string, number>): [string, string][] {
  if (department === "anc") {
    return [
      ["Total number of ANC patients", String(metrics["total_patients"] ?? 0)],
      ["First ANCs", String(metrics["first_ancs"] ?? 0)],
      ["Revisits", String(metrics["revisits"] ?? 0)],
      ...ANC_INSURANCE_MODES.map((mode) => [mode, String(metrics[mode] ?? 0)] as [string, string]),
      ...ANC_MATERNITY_ACTIVITY_FIELDS.map(({ key, label }) => [label, String(metrics[key] ?? 0)] as [string, string]),
      ["MPESA collected", `KSh ${formatCurrency(metrics["mpesa_amount"] ?? 0)}`],
      ["CASH collected", `KSh ${formatCurrency(metrics["cash_amount"] ?? 0)}`],
      ["Total collection", `KSh ${formatCurrency(metrics["total_collection"] ?? 0)}`],
    ];
  }
  if (department === "mch") {
    return [
      ["Total number of patients seen", String(metrics["total_patients"] ?? 0)],
      ...MCH_PAYMENT_MODES.map((mode) => [mode, String(metrics[mode] ?? 0)] as [string, string]),
      ["MPESA collected", `KSh ${formatCurrency(metrics["mpesa_amount"] ?? 0)}`],
      ["CASH collected", `KSh ${formatCurrency(metrics["cash_amount"] ?? 0)}`],
      ["Total collection", `KSh ${formatCurrency(metrics["total_collection"] ?? 0)}`],
    ];
  }
  return [
    ["Total cash collected", formatCurrency(metrics["total_collected"] ?? 0)],
    ...CASHIER_COLLECTION_MODES.map(({ key, label }) => [label, formatCurrency(metrics[key] ?? 0)] as [string, string]),
    ["Pending charges", formatCurrency(metrics["pending_charges"] ?? 0)],
  ];
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
}

function metricHeadline(department: DepartmentRole, record: DepartmentReportRecord): string {
  if (department === "cashier") return `KSh ${formatCurrency(record.metrics["total_collected"] ?? 0)} collected`;
  return `${record.metrics["total_patients"] ?? 0} patients`;
}

export function DepartmentPortal({ department }: { department: DepartmentRole }) {
  const session = getSession();
  const [section, setSection] = useState("dashboard");
  const [preview, setPreview] = useState<ReportPreview | null>(null);
  const queryClient = useQueryClient();
  const details = DEPARTMENT_DETAILS[department];
  const reports = useQuery({ queryKey: ["department-reports", department], queryFn: () => listDepartmentReports(department) });
  const audit = useQuery({ queryKey: ["audit-events", department], queryFn: () => listAuditEvents(department) });

  if (!session || session.role !== department) return null;

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["department-reports", department] });
    void queryClient.invalidateQueries({ queryKey: ["audit-events", department] });
  };

  return (
    <PortalShell
      session={session}
      roleLabel={details.label}
      portalName={details.portalName}
      sections={SECTIONS}
      activeSection={section}
      onSectionChange={setSection}
      accent={DEPARTMENT_ACCENT[department]}
    >
      {section === "dashboard" && <DepartmentDashboard department={department} reports={reports.data ?? []} audit={audit.data ?? []} />}
      {section === "entry" && <DepartmentEntry department={department} onSaved={refresh} onPreview={setPreview} />}
      {section === "history" && <DepartmentHistory department={department} reports={reports.data ?? []} onPreview={setPreview} onDeleted={refresh} />}
      <ReportPreviewDialog
        preview={preview}
        onClose={() => {
          if (preview) URL.revokeObjectURL(preview.url);
          setPreview(null);
        }}
      />
    </PortalShell>
  );
}

function DepartmentDashboard({
  department,
  reports,
  audit,
}: {
  department: DepartmentRole;
  reports: DepartmentReportRecord[];
  audit: Awaited<ReturnType<typeof listAuditEvents>>;
}) {
  const today = todayIso();
  const todayReports = useMemo(() => reports.filter((report) => report.report_date === today), [reports, today]);
  const currentTotal = department === "cashier"
    ? todayReports.reduce((sum, report) => sum + (report.metrics["total_collected"] ?? 0), 0)
    : todayReports.reduce((sum, report) => sum + (report.metrics["total_patients"] ?? 0), 0);
  const totalLabel = department === "cashier" ? "Cash collected today" : "Patients today";

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-foreground">{DEPARTMENT_DETAILS[department].portalName} Dashboard</h2>
        <p className="text-sm text-muted-foreground">Daily totals, recent submissions and team activity.</p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <MetricCard label={totalLabel} value={department === "cashier" ? `KSh ${formatCurrency(currentTotal)}` : currentTotal} sub={`Report date ${today}`} />
        <MetricCard label="Total submissions" value={reports.length} sub="All stored team reports" />
      </div>
      <section className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
        <div className="border-b border-border px-4 py-3"><h3 className="text-sm font-semibold">Recent submissions</h3></div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted text-xs uppercase text-muted-foreground">
              <tr><th className="px-4 py-2 text-left">Report date</th><th className="px-4 py-2 text-left">Summary</th><th className="px-4 py-2 text-left">Submitted by</th><th className="px-4 py-2 text-left">Generated</th></tr>
            </thead>
            <tbody>
              {reports.slice(0, 5).map((report) => (
                <tr key={report.id} className="border-t border-border">
                  <td className="px-4 py-2.5 font-medium">{report.report_date}</td>
                  <td className="px-4 py-2.5">{metricHeadline(department, report)}</td>
                  <td className="px-4 py-2.5">{report.reporter_name}</td>
                  <td className="px-4 py-2.5 text-muted-foreground">{formatTimestamp(report.created_at)}</td>
                </tr>
              ))}
              {reports.length === 0 && <tr><td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">No team reports submitted yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
      <section className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
        <div className="border-b border-border px-4 py-3"><h3 className="text-sm font-semibold">Audit log</h3><p className="text-xs text-muted-foreground">Latest team reporting activity.</p></div>
        <ul className="divide-y divide-border">
          {audit.map((event) => (
            <li key={event.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm">
              <span><span className="font-medium">{event.actor_name ?? "Unknown"}</span><span className="text-muted-foreground">{event.action === "report_deleted" ? " deleted a team report" : " generated a team report"}</span></span>
              <span className="text-xs text-muted-foreground">{formatTimestamp(event.created_at)}</span>
            </li>
          ))}
          {audit.length === 0 && <li className="px-4 py-8 text-center text-sm text-muted-foreground">No audit activity yet.</li>}
        </ul>
      </section>
    </div>
  );
}

function MetricCard({ label, value, sub }: { label: string; value: string | number; sub: string }) {
  return <div className="rounded-lg border border-border bg-card p-4 shadow-sm"><p className="text-xs font-semibold uppercase text-muted-foreground">{label}</p><p className="mt-2 break-words text-2xl font-bold tabular-nums text-foreground">{value}</p><p className="mt-1 text-xs text-muted-foreground">{sub}</p></div>;
}

function DepartmentEntry({
  department,
  onSaved,
  onPreview,
}: {
  department: DepartmentRole;
  onSaved: () => void;
  onPreview: (preview: ReportPreview) => void;
}) {
  const [reporterName, setReporterName] = useState("");
  const [staffId, setStaffId] = useState("");
  const [reportDate, setReportDate] = useState(todayIso());
  const [remarks, setRemarks] = useState("");
  const [firstAncs, setFirstAncs] = useState(0);
  const [revisits, setRevisits] = useState(0);
  const [insuranceCounts, setInsuranceCounts] = useState<Record<string, number>>(() => Object.fromEntries(ANC_INSURANCE_MODES.map((mode) => [mode, 0])));
  const [maternityActivity, setMaternityActivity] = useState<Record<string, number>>(() => Object.fromEntries(ANC_MATERNITY_ACTIVITY_FIELDS.map(({ key }) => [key, 0])));
  const [paymentCounts, setPaymentCounts] = useState<Record<string, number>>(() => Object.fromEntries(MCH_PAYMENT_MODES.map((mode) => [mode, 0])));
  const [collectionAmounts, setCollectionAmounts] = useState<Record<string, number>>(() => Object.fromEntries(CASHIER_COLLECTION_MODES.map(({ key }) => [key, 0])));
  const [departmentCollections, setDepartmentCollections] = useState({ mpesa: 0, cash: 0 });
  const [pendingCharges, setPendingCharges] = useState(0);
  const [generating, setGenerating] = useState(false);

  const patientTotal = department === "anc" ? totalPatients([firstAncs, revisits]) : totalPatients(Object.values(paymentCounts));
  const insuranceTotal = totalPatients(Object.values(insuranceCounts));
  const departmentCollectionTotal = totalMoney([departmentCollections.mpesa, departmentCollections.cash]);
  const cashTotal = totalMoney(Object.values(collectionAmounts));

  const submit = async () => {
    if (!reporterName.trim() || !staffId.trim()) {
      toast.error("Enter the reporting staff member’s name and staff ID before generating the report.");
      return;
    }
    setGenerating(true);
    try {
      const record = await insertDepartmentReport(department, {
        reportDate,
        reporterName: reporterName.trim(),
        staffId: staffId.trim(),
        remarks: remarks.trim(),
        ...(department === "anc" ? {
          firstAncs,
          revisits,
          insuranceCounts,
          maternityActivity,
          mpesaAmount: departmentCollections.mpesa,
          cashAmount: departmentCollections.cash,
        } : {}),
        ...(department === "mch" ? {
          paymentCounts,
          mpesaAmount: departmentCollections.mpesa,
          cashAmount: departmentCollections.cash,
        } : {}),
        ...(department === "cashier" ? { collectionAmounts, pendingCharges } : {}),
      });
      await logAuditEvent({
        portal: department,
        action: "report_generated",
        actorName: reporterName.trim(),
        details: { report_date: record.report_date, ...record.metrics },
      });
      const blob = await buildDepartmentReportPdf({
        department,
        departmentName: DEPARTMENT_DETAILS[department].label,
        reportDate: record.report_date,
        reporterName: record.reporter_name,
        staffId: record.staff_id,
        rows: metricRows(department, record.metrics),
        remarks: record.remarks ?? "",
        generatedAtLabel: formatTimestamp(new Date().toISOString()),
      });
      onSaved();
      onPreview({ url: URL.createObjectURL(blob), filename: `KIJANAHERI_${department.toUpperCase()}_Report_${record.report_date}.pdf` });
      toast.success("Team report generated and saved to submission history.");
      setRemarks("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to generate the report.");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div><h2 className="text-lg font-bold text-foreground">{DEPARTMENT_DETAILS[department].portalName} Entry Form</h2><p className="text-sm text-muted-foreground">Enter the day’s activity, then generate the report PDF.</p></div>
      <section className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
        <div className="border-b border-border px-4 py-3"><h3 className="text-sm font-semibold">{DEPARTMENT_DETAILS[department].label} Report</h3></div>
        <div className="space-y-4 p-4">
          {department === "anc" && <div className="space-y-5">
            <section className="space-y-3">
              <h4 className="text-sm font-semibold">ANC visit counts</h4>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <NumberField label="First ANCs" value={firstAncs} onChange={setFirstAncs} />
                <NumberField label="Revisits" value={revisits} onChange={setRevisits} />
                <div className="flex flex-col justify-center bg-muted p-3"><span className="text-xs font-semibold uppercase text-muted-foreground">Total number of ANC patients</span><span className="mt-1 text-2xl font-bold tabular-nums">{patientTotal}</span></div>
              </div>
            </section>
            <section className="space-y-3 border-t border-border pt-4">
              <h4 className="text-sm font-semibold">Insurance type counts</h4>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {ANC_INSURANCE_MODES.map((mode) => <NumberField key={mode} label={mode} value={insuranceCounts[mode] ?? 0} onChange={(value) => setInsuranceCounts((counts) => ({ ...counts, [mode]: value }))} />)}
              </div>
              <p className="text-right text-sm font-semibold">Insurance category total: <span className="tabular-nums">{insuranceTotal}</span></p>
            </section>
            <section className="space-y-3 border-t border-border pt-4">
              <h4 className="text-sm font-semibold">Collections</h4>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <MoneyField label="MPESA collected" value={departmentCollections.mpesa} onChange={(value) => setDepartmentCollections((amounts) => ({ ...amounts, mpesa: value }))} />
                <MoneyField label="CASH collected" value={departmentCollections.cash} onChange={(value) => setDepartmentCollections((amounts) => ({ ...amounts, cash: value }))} />
                <div className="flex flex-col justify-center bg-muted p-3"><span className="text-xs font-semibold uppercase text-muted-foreground">Total collection</span><span className="mt-1 text-lg font-bold tabular-nums">KSh {formatCurrency(departmentCollectionTotal)}</span></div>
              </div>
            </section>
            <section className="space-y-3 border-t border-border pt-4">
              <div>
                <h4 className="text-sm font-semibold">Maternity activity</h4>
                <p className="mt-1 text-xs text-muted-foreground">Pending discharge-ins are mothers ready to leave but still awaiting payment or another requirement.</p>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
                {ANC_MATERNITY_ACTIVITY_FIELDS.map(({ key, label }) => <NumberField key={key} label={label} value={maternityActivity[key] ?? 0} onChange={(value) => setMaternityActivity((activity) => ({ ...activity, [key]: value }))} />)}
              </div>
            </section>
          </div>}
          {department === "mch" && <div className="space-y-4">
            <section className="space-y-3">
              <h4 className="text-sm font-semibold">Patient count by payment mode</h4>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{MCH_PAYMENT_MODES.map((mode) => <NumberField key={mode} label={mode} value={paymentCounts[mode] ?? 0} onChange={(value) => setPaymentCounts((counts) => ({ ...counts, [mode]: value }))} />)}</div>
              <p className="text-right text-sm font-bold">Total number of patients seen: <span className="tabular-nums">{patientTotal}</span></p>
            </section>
            <section className="space-y-3 border-t border-border pt-4">
              <h4 className="text-sm font-semibold">Collections</h4>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <MoneyField label="MPESA collected" value={departmentCollections.mpesa} onChange={(value) => setDepartmentCollections((amounts) => ({ ...amounts, mpesa: value }))} />
                <MoneyField label="CASH collected" value={departmentCollections.cash} onChange={(value) => setDepartmentCollections((amounts) => ({ ...amounts, cash: value }))} />
                <div className="flex flex-col justify-center bg-muted p-3"><span className="text-xs font-semibold uppercase text-muted-foreground">Total collection</span><span className="mt-1 text-lg font-bold tabular-nums">KSh {formatCurrency(departmentCollectionTotal)}</span></div>
              </div>
            </section>
          </div>}
          {department === "cashier" && <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{CASHIER_COLLECTION_MODES.map(({ key, label }) => <MoneyField key={key} label={label} value={collectionAmounts[key] ?? 0} onChange={(value) => setCollectionAmounts((amounts) => ({ ...amounts, [key]: value }))} />)}</div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4"><span className="font-semibold">Total cash collected</span><span className="text-lg font-bold tabular-nums">KSh {formatCurrency(cashTotal)}</span></div>
            <MoneyField label="Pending charges" value={pendingCharges} onChange={setPendingCharges} />
          </div>}
        </div>
      </section>
      <section className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
        <div className="border-b border-border px-4 py-3"><h3 className="text-sm font-semibold">Report details</h3></div>
        <div className="grid grid-cols-1 gap-4 p-4 md:grid-cols-3">
          <div className="space-y-1.5"><Label htmlFor={`${department}-reporter-name`}>Reporting Staff Full Name</Label><Input id={`${department}-reporter-name`} value={reporterName} onChange={(event) => setReporterName(event.target.value)} required /></div>
          <div className="space-y-1.5"><Label htmlFor={`${department}-staff-id`}>Staff ID / Badge No.</Label><Input id={`${department}-staff-id`} value={staffId} onChange={(event) => setStaffId(event.target.value)} required /></div>
          <div className="space-y-1.5"><Label htmlFor={`${department}-report-date`}>Reporting Date</Label><Input id={`${department}-report-date`} type="date" value={reportDate} onChange={(event) => setReportDate(event.target.value)} /></div>
          <div className="space-y-1.5 md:col-span-3"><Label htmlFor={`${department}-remarks`}>Remarks — challenges, actions taken, or attention needed</Label><Textarea id={`${department}-remarks`} value={remarks} onChange={(event) => setRemarks(event.target.value)} placeholder="Describe challenges, actions taken, or items needing attention." rows={3} /></div>
        </div>
      </section>
      <Button className="w-full py-6 text-sm font-bold tracking-wide" onClick={() => void submit()} disabled={generating}>{generating ? "Generating report…" : "GENERATE REPORT"}</Button>
    </div>
  );
}

function NumberField({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return <div className="space-y-1.5"><Label>{label}</Label><Input aria-label={label} type="number" min={0} step={1} value={value} onChange={(event) => onChange(Math.max(0, Math.trunc(Number(event.target.value) || 0)))} className="text-right tabular-nums" /></div>;
}

function MoneyField({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return <div className="space-y-1.5"><Label>{label}</Label><div className="relative"><span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">KSh</span><Input aria-label={label} type="number" min={0} step="0.01" value={value} onChange={(event) => onChange(parseMoney(event.target.value))} className="pl-12 text-right tabular-nums" /></div></div>;
}

function DepartmentHistory({
  department,
  reports,
  onPreview,
  onDeleted,
}: {
  department: DepartmentRole;
  reports: DepartmentReportRecord[];
  onPreview: (preview: ReportPreview) => void;
  onDeleted: () => void;
}) {
  const [deleteTarget, setDeleteTarget] = useState<DepartmentReportRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [period, setPeriod] = useState<ReportPeriod>("daily");
  const [summaryBuilding, setSummaryBuilding] = useState(false);
  const summaryRange = useMemo(() => periodRange(period), [period]);
  const summaryReports = useMemo(() => reports.filter((report) => withinPeriod(report.report_date, summaryRange)), [reports, summaryRange]);

  const pdfFor = (record: DepartmentReportRecord) => buildDepartmentReportPdf({
    department,
    departmentName: DEPARTMENT_DETAILS[department].label,
    reportDate: record.report_date,
    reporterName: record.reporter_name,
    staffId: record.staff_id,
    rows: metricRows(department, record.metrics),
    remarks: record.remarks ?? "",
    generatedAtLabel: formatTimestamp(record.created_at),
  });

  const open = async (record: DepartmentReportRecord, mode: "preview" | "download") => {
    try {
      const preview = {
        url: URL.createObjectURL(await pdfFor(record)),
        filename: `KIJANAHERI_${department.toUpperCase()}_Report_${record.report_date}.pdf`,
      };
      if (mode === "preview") onPreview(preview);
      else {
        downloadReport(preview);
        setTimeout(() => URL.revokeObjectURL(preview.url), 10_000);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to build the PDF report.");
    }
  };

  const openSummary = async () => {
    if (summaryReports.length === 0) {
      toast.info("No team reports fall inside this period yet.");
      return;
    }
    setSummaryBuilding(true);
    try {
      const allRows = summaryReports.flatMap((record) => [
        [`${record.report_date} · ${record.reporter_name}`, ""],
        ...metricRows(department, record.metrics),
      ] as [string, string][]);
      const remarks = summaryReports.map((record) => `${record.report_date} — ${record.reporter_name}: ${record.remarks || "None reported"}`).join("\n");
      const blob = await buildDepartmentReportPdf({
        department,
        departmentName: `${DEPARTMENT_DETAILS[department].label} ${period.toUpperCase()} SUMMARY`,
        reportDate: `${summaryRange.start} to ${summaryRange.end}`,
        reporterName: "Department summary",
        staffId: "—",
        rows: allRows,
        remarks,
        generatedAtLabel: formatTimestamp(new Date().toISOString()),
      });
      onPreview({ url: URL.createObjectURL(blob), filename: periodFileName(`KIJANAHERI_${department.toUpperCase()}_Summary`, period, summaryRange) });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to build the summary report.");
    } finally {
      setSummaryBuilding(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteDepartmentReport(department, deleteTarget.id);
      await logAuditEvent({ portal: department, action: "report_deleted", actorName: getSession()?.email ?? "unknown", details: { report_date: deleteTarget.report_date, reporter_name: deleteTarget.reporter_name } });
      toast.success("Team report deleted from submission history.");
      setDeleteTarget(null);
      onDeleted();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to delete the report.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div><h2 className="text-lg font-bold text-foreground">Submission History</h2><p className="text-sm text-muted-foreground">Submitted {DEPARTMENT_DETAILS[department].label.toLowerCase()} reports, with PDF preview and download.</p></div>
      <section className="rounded-lg border border-border bg-card p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h3 className="flex items-center gap-2 text-sm font-semibold"><CalendarRange className="h-4 w-4" />Period summary report</h3><p className="mt-1 text-xs text-muted-foreground">{summaryRange.start} to {summaryRange.end} · {summaryReports.length} report{summaryReports.length === 1 ? "" : "s"} included</p></div>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={period} onValueChange={(value) => setPeriod(value as ReportPeriod)}><SelectTrigger className="w-52" aria-label="Summary period"><SelectValue /></SelectTrigger><SelectContent>{PERIOD_OPTIONS.map((option) => <SelectItem key={option.value} value={option.value}>{option.label} — {option.description}</SelectItem>)}</SelectContent></Select>
            <Button onClick={() => void openSummary()} disabled={summaryBuilding}><FileDown className="mr-2 h-4 w-4" />{summaryBuilding ? "Building…" : "Download"}</Button>
          </div>
        </div>
      </section>
      <section className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
        <div className="overflow-x-auto"><table className="w-full text-sm">
          <thead className="bg-muted text-xs uppercase text-muted-foreground"><tr><th className="px-4 py-2 text-left">Report date</th><th className="px-4 py-2 text-left">Summary</th><th className="px-4 py-2 text-left">Submitted by</th><th className="px-4 py-2 text-right">Actions</th></tr></thead>
          <tbody>
            {reports.map((report) => <tr key={report.id} className="border-t border-border"><td className="px-4 py-2.5 font-medium">{report.report_date}</td><td className="px-4 py-2.5">{metricHeadline(department, report)}</td><td className="px-4 py-2.5">{report.reporter_name}<span className="ml-1 text-xs text-muted-foreground">({report.staff_id})</span></td><td className="px-4 py-2.5 text-right"><div className="flex justify-end gap-2"><Button variant="outline" size="sm" onClick={() => void open(report, "preview")}>View PDF</Button><Button variant="outline" size="icon" aria-label={`Download report dated ${report.report_date}`} onClick={() => void open(report, "download")}><FileDown className="h-4 w-4" /></Button><Button variant="outline" size="icon" className="text-destructive hover:bg-destructive/10 hover:text-destructive" aria-label={`Delete report dated ${report.report_date}`} onClick={() => setDeleteTarget(report)}><Trash2 className="h-4 w-4" /></Button></div></td></tr>)}
            {reports.length === 0 && <tr><td colSpan={4} className="px-4 py-10 text-center text-muted-foreground">No submissions yet — generate your first report from the Daily Entry Form.</td></tr>}
          </tbody>
        </table></div>
      </section>
      <DeleteReportDialog open={deleteTarget !== null} onOpenChange={(open) => { if (!open && !deleting) setDeleteTarget(null); }} entityLabel={`${DEPARTMENT_DETAILS[department].label.toLowerCase()} report`} detail={deleteTarget ? `Report date ${deleteTarget.report_date} submitted by ${deleteTarget.reporter_name}.` : ""} onConfirm={() => void confirmDelete()} pending={deleting} />
    </div>
  );
}