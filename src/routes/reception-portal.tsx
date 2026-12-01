import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CalendarRange, ClipboardList, FileDown, History, LayoutDashboard, Trash2 } from "lucide-react";

import { PortalShell, type PortalSectionDef } from "@/components/portal-shell";
import { DeleteReportDialog } from "@/components/delete-report-dialog";
import {
  ReportPreviewDialog,
  downloadReport,
  formatTimestamp,
  type ReportPreview,
} from "@/components/report-preview-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  deleteReceptionReport,
  listAuditEvents,
  listReceptionReports,
  logAuditEvent,
  insertReceptionReport,
  type ReceptionReportRecord,
} from "@/lib/reports";
import {
  ADMISSION_CATEGORIES,
  OUTPATIENT_CATEGORIES,
  getSession,
  grandTotal,
  unworkedTotal,
  parseCount,
  todayIso,
  PERIOD_OPTIONS,
  periodFileName,
  periodRange,
  withinPeriod,
  type CountRow,
  type ReportPeriod,
} from "@/lib/portal-logic";
import {
  buildReceptionPeriodPdf,
  buildReceptionReportPdf,
  reportFileName,
  type ReceptionReportData,
} from "@/lib/report-pdf";

export const Route = createFileRoute("/reception-portal")({
  ssr: false,
  beforeLoad: () => {
    const session = getSession();
    if (!session || session.role !== "reception") throw redirect({ to: "/login" });
  },
  head: () => ({
    meta: [
      { title: "Reception Portal | KIJANAHERI REPORTS" },
      {
        name: "description",
        content: "Daily reception workload and admission reporting for Kijanaheri Medical Center.",
      },
      { property: "og:title", content: "Reception Portal | KIJANAHERI REPORTS" },
      {
        property: "og:description",
        content: "Daily reception workload and admission reporting for Kijanaheri Medical Center.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ReceptionPortal,
});

const SECTIONS: PortalSectionDef[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "entry", label: "Daily Entry Form", icon: ClipboardList },
  { id: "history", label: "Submission History", icon: History },
];

function ReceptionPortal() {
  const session = getSession();
  const [section, setSection] = useState("dashboard");
  const queryClient = useQueryClient();
  const reports = useQuery({ queryKey: ["reception-reports"], queryFn: listReceptionReports });
  const audit = useQuery({ queryKey: ["audit-events", "reception"], queryFn: () => listAuditEvents("reception") });
  const [preview, setPreview] = useState<ReportPreview | null>(null);

  if (!session) return null;

  const refreshData = () => {
    void queryClient.invalidateQueries({ queryKey: ["reception-reports"] });
    void queryClient.invalidateQueries({ queryKey: ["audit-events", "reception"] });
  };

  return (
    <PortalShell
      session={session}
      roleLabel="Receptionist"
      portalName="Reception Portal"
      sections={SECTIONS}
      activeSection={section}
      onSectionChange={setSection}
      accent="orange"
    >
      {section === "dashboard" && <Dashboard reports={reports.data ?? []} audit={audit.data ?? []} />}
      {section === "entry" && <EntryForm onSaved={refreshData} />}
      {section === "history" && (
        <HistoryView
          reports={reports.data ?? []}
          onPreview={(data) => setPreview(data)}
          onDeleted={refreshData}
        />
      )}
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

function MetricCard({ label, value, sub }: { label: string; value: string | number; sub: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-4 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-2 text-3xl font-bold tabular-nums text-foreground">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{sub}</p>
    </div>
  );
}

function Dashboard({ reports, audit }: { reports: ReceptionReportRecord[]; audit: Awaited<ReturnType<typeof listAuditEvents>> }) {
  const today = todayIso();
  const todays = useMemo(() => reports.filter((r) => r.report_date === today), [reports, today]);
  const admissionsToday = todays.reduce((sum, r) => sum + r.admissions_total, 0);
  const outpatientsToday = todays.reduce((sum, r) => sum + r.outpatients_total, 0);
  const unworkedToday = todays.reduce(
    (sum, r) => sum + (r.unworked_admissions_total ?? 0) + (r.unworked_outpatients_total ?? 0),
    0,
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-foreground">Reception Dashboard</h2>
        <p className="text-sm text-muted-foreground">Quick metrics, recent submissions and portal audit activity.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="Admissions today" value={admissionsToday} sub={`Report date ${today}`} />
        <MetricCard label="Outpatients today" value={outpatientsToday} sub={`Report date ${today}`} />
        <MetricCard label="Unworked claims today" value={unworkedToday} sub="Seen at reception, not yet claimed" />
        <MetricCard label="Total submissions" value={reports.length} sub="All stored reception reports" />
      </div>

      <section className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
        <div className="border-b border-border px-4 py-3">
          <h3 className="text-sm font-semibold">Recent submissions</h3>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-muted text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-2 text-left font-semibold">Report date</th>
              <th className="px-4 py-2 text-right font-semibold">Admissions</th>
              <th className="px-4 py-2 text-right font-semibold">Outpatients</th>
              <th className="px-4 py-2 text-left font-semibold">Submitted by</th>
              <th className="px-4 py-2 text-left font-semibold">Generated</th>
            </tr>
          </thead>
          <tbody>
            {reports.slice(0, 5).map((r) => (
              <tr key={r.id} className="border-t border-border">
                <td className="px-4 py-2.5 font-medium">{r.report_date}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{r.admissions_total}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{r.outpatients_total}</td>
                <td className="px-4 py-2.5">{r.receptionist_name}</td>
                <td className="px-4 py-2.5 text-muted-foreground">{formatTimestamp(r.created_at)}</td>
              </tr>
            ))}
            {reports.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                  No reception reports submitted yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>

      <section className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
        <div className="border-b border-border px-4 py-3">
          <h3 className="text-sm font-semibold">Audit log</h3>
          <p className="text-xs text-muted-foreground">Latest portal activity recorded by the system.</p>
        </div>
        <ul className="divide-y divide-border">
          {audit.map((event) => (
            <li key={event.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm">
              <span>
                <span className="font-medium">{event.actor_name ?? "Unknown"}</span>{" "}
                <span className="text-muted-foreground">
                  {event.action === "report_deleted"
                    ? "deleted a reception report"
                    : "generated a reception report"}
                </span>
              </span>
              <span className="text-xs text-muted-foreground">{formatTimestamp(event.created_at)}</span>
            </li>
          ))}
          {audit.length === 0 && (
            <li className="px-4 py-8 text-center text-sm text-muted-foreground">No audit activity yet.</li>
          )}
        </ul>
      </section>
    </div>
  );
}

function EntryForm({ onSaved }: { onSaved: () => void }) {
  const [admissions, setAdmissions] = useState<CountRow[]>(() =>
    ADMISSION_CATEGORIES.map((label) => ({ label, count: 0, unworked: 0 })),
  );
  const [outpatients, setOutpatients] = useState<CountRow[]>(() =>
    OUTPATIENT_CATEGORIES.map((label) => ({ label, count: 0, unworked: 0 })),
  );
  const [name, setName] = useState("");
  const [staffId, setStaffId] = useState("");
  const [reportDate, setReportDate] = useState(todayIso());
  const [signatureImageDataUrl, setSignatureImageDataUrl] = useState<string | null>(null);
  const [signatureFileName, setSignatureFileName] = useState("");
  const signatureInputRef = useRef<HTMLInputElement>(null);
  const [remarks, setRemarks] = useState("");
  const [generating, setGenerating] = useState(false);

  const admissionsTotal = grandTotal(admissions);
  const outpatientsTotal = grandTotal(outpatients);

  const updateRow = (
    setter: React.Dispatch<React.SetStateAction<CountRow[]>>,
    index: number,
    field: "count" | "unworked",
    value: string,
  ) => {
    setter((rows) => rows.map((row, i) => (i === index ? { ...row, [field]: parseCount(value) } : row)));
  };

  const handleSignatureChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    if (file.type !== "image/png" && file.type !== "image/jpeg") {
      toast.error("Choose a PNG or JPEG image for the digital signature.");
      input.value = "";
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Choose a signature image smaller than 2 MB.");
      input.value = "";
      return;
    }
    try {
      setSignatureImageDataUrl(await readSignatureImage(file));
      setSignatureFileName(file.name);
    } catch {
      toast.error("That image could not be read. Choose a valid PNG or JPEG signature.");
      input.value = "";
    }
  };

  const removeSignature = () => {
    setSignatureImageDataUrl(null);
    setSignatureFileName("");
    if (signatureInputRef.current) signatureInputRef.current.value = "";
  };

  const countTable = (
    title: string,
    description: string,
    rows: CountRow[],
    setter: React.Dispatch<React.SetStateAction<CountRow[]>>,
    total: number,
  ) => (
    <section className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
      <div className="border-b border-border px-4 py-3">
        <h3 className="text-sm font-semibold">{title}</h3>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <table className="w-full text-sm">
        <thead className="bg-muted text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th className="px-4 py-2 text-left font-semibold">Scheme / Category</th>
            <th className="px-4 py-2 text-right font-semibold">Patient Count</th>
            <th className="px-4 py-2 text-right font-semibold">Unworked Claims</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={row.label} className="border-t border-border">
              <td className="px-4 py-2 font-medium">{row.label}</td>
              <td className="px-4 py-2 text-right">
                <Input
                  type="number"
                  min={0}
                  value={row.count}
                  aria-label={`${row.label} patient count`}
                  onChange={(e) => updateRow(setter, index, "count", e.target.value)}
                  className="ml-auto w-28 text-right tabular-nums"
                />
              </td>
              <td className="px-4 py-2 text-right">
                <Input
                  type="number"
                  min={0}
                  value={row.unworked ?? 0}
                  aria-label={`${row.label} unworked claims`}
                  onChange={(e) => updateRow(setter, index, "unworked", e.target.value)}
                  className="ml-auto w-28 text-right tabular-nums"
                />
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot className="border-t border-border bg-muted/60">
          <tr>
            <td className="px-4 py-2.5 font-bold">Grand Total</td>
            <td className="px-4 py-2.5 text-right text-base font-bold tabular-nums">{total}</td>
            <td className="px-4 py-2.5 text-right text-base font-bold tabular-nums">{unworkedTotal(rows)}</td>
          </tr>
        </tfoot>
      </table>
    </section>
  );

  const submit = async () => {
    if (!name.trim() || !staffId.trim()) {
      toast.error("Enter the receptionist full name and staff ID before generating the report.");
      return;
    }
    setGenerating(true);
    try {
      const record = await insertReceptionReport({
        reportDate,
        receptionistName: name.trim(),
        staffId: staffId.trim(),
        admissions,
        outpatients,
        remarks: remarks.trim(),
        ...(signatureImageDataUrl ? { signatureDataUrl: signatureImageDataUrl } : {}),
      });
      await logAuditEvent({
        portal: "reception",
        action: "report_generated",
        actorName: name.trim(),
        details: {
          report_date: record.report_date,
          admissions_total: record.admissions_total,
          outpatients_total: record.outpatients_total,
        },
      });
      const blob = await buildReceptionReportPdf({
        reportDate: record.report_date,
        receptionistName: record.receptionist_name,
        staffId: record.staff_id,
        admissions,
        outpatients,
        ...(signatureImageDataUrl ? { signatureImageDataUrl } : {}),
        remarks: record.remarks ?? "",
        generatedAtLabel: formatTimestamp(new Date().toISOString()),
      });
      onSaved();
      setPreviewUrl(URL.createObjectURL(blob), record.report_date);
      toast.success("Report generated and saved to submission history.");
      setAdmissions((rows) => rows.map((row) => ({ ...row, count: 0, unworked: 0 })));
      setOutpatients((rows) => rows.map((row) => ({ ...row, count: 0, unworked: 0 })));
      setRemarks("");
      removeSignature();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to generate the report.");
    } finally {
      setGenerating(false);
    }
  };

  const [previewData, setPreviewData] = useState<ReportPreview | null>(null);
  const setPreviewUrl = (url: string, date: string) =>
    setPreviewData({ url, filename: reportFileName("KIJANAHERI_Reception_Report", date) });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-foreground">Daily Reception Workload &amp; Admission Entry Form</h2>
        <p className="text-sm text-muted-foreground">Counts update totals live. Generate a printable PDF report when done.</p>
      </div>

      {countTable(
        "1. Admissions",
        "Patients admitted per scheme. Unworked claims were seen but not yet claimed.",
        admissions,
        setAdmissions,
        admissionsTotal,
      )}
      {countTable(
        "2. Outpatients Workload Summary",
        "Outpatient attendances per scheme. Unworked claims were seen but not yet claimed.",
        outpatients,
        setOutpatients,
        outpatientsTotal,
      )}

      <section className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
        <div className="border-b border-border px-4 py-3">
          <h3 className="text-sm font-semibold">Report details</h3>
        </div>
        <div className="grid grid-cols-1 gap-4 p-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="receptionist-name">Receptionist Full Name</Label>
            <Input id="receptionist-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Jane Wanjiru" required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="staff-id">Staff ID / Badge No.</Label>
            <Input id="staff-id" value={staffId} onChange={(e) => setStaffId(e.target.value)} placeholder="e.g. KMC-0142" required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="report-date">Reporting Date</Label>
            <Input id="report-date" type="date" value={reportDate} onChange={(e) => setReportDate(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reception-signature">Digital Signature (Optional)</Label>
            <Input
              ref={signatureInputRef}
              id="reception-signature"
              type="file"
              accept="image/png,image/jpeg"
              onChange={handleSignatureChange}
            />
            <p className="text-xs text-muted-foreground">PNG or JPEG, up to 2 MB. The signature is saved with this report for later downloads.</p>
            {signatureImageDataUrl && (
              <div className="flex flex-wrap items-center gap-3 rounded-md border border-border p-2">
                <img src={signatureImageDataUrl} alt="Digital signature preview" className="h-14 w-36 object-contain" />
                <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{signatureFileName}</span>
                <Button type="button" variant="outline" size="sm" onClick={removeSignature}>
                  Remove
                </Button>
              </div>
            )}
          </div>
          <div className="space-y-1.5 md:col-span-2">
            <Label htmlFor="reception-remarks">Remarks — challenges, actions taken, or attention needed</Label>
            <Textarea id="reception-remarks" value={remarks} onChange={(event) => setRemarks(event.target.value)} placeholder="Describe challenges, actions taken, or items needing attention." rows={3} />
          </div>
        </div>
      </section>

      <Button className="w-full py-6 text-sm font-bold tracking-wide" onClick={submit} disabled={generating}>
        {generating ? "Generating report…" : "GENERATE REPORT"}
      </Button>

      <ReportPreviewDialog
        preview={previewData}
        onClose={() => {
          if (previewData) URL.revokeObjectURL(previewData.url);
          setPreviewData(null);
        }}
      />
    </div>
  );
}

function readSignatureImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image."));
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== "string") {
        reject(new Error("Could not read image."));
        return;
      }
      const image = new Image();
      image.onload = () => resolve(result);
      image.onerror = () => reject(new Error("Invalid image."));
      image.src = result;
    };
    reader.readAsDataURL(file);
  });
}

function recordToPdfData(r: ReceptionReportRecord): ReceptionReportData {
  return {
    reportDate: r.report_date,
    receptionistName: r.receptionist_name,
    staffId: r.staff_id,
    admissions: (r.admissions ?? []) as CountRow[],
    outpatients: (r.outpatients ?? []) as CountRow[],
    remarks: r.remarks ?? "",
    ...(r.signature_data_url ? { signatureImageDataUrl: r.signature_data_url } : {}),
    generatedAtLabel: formatTimestamp(r.created_at),
  };
}

function HistoryView({
  reports,
  onPreview,
  onDeleted,
}: {
  reports: ReceptionReportRecord[];
  onPreview: (preview: ReportPreview) => void;
  onDeleted: () => void;
}) {
  const [deleteTarget, setDeleteTarget] = useState<ReceptionReportRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [period, setPeriod] = useState<ReportPeriod>("daily");
  const [summaryBuilding, setSummaryBuilding] = useState(false);
  const summaryRange = useMemo(() => periodRange(period), [period]);
  const summaryReports = useMemo(
    () => reports.filter((r) => withinPeriod(r.report_date, summaryRange)),
    [reports, summaryRange],
  );

  const openSummary = async () => {
    if (summaryReports.length === 0) {
      toast.info("No reception reports fall inside this period yet.");
      return;
    }
    setSummaryBuilding(true);
    try {
      const blob = await buildReceptionPeriodPdf({
        periodLabel: summaryRange.label,
        rangeStart: summaryRange.start,
        rangeEnd: summaryRange.end,
        reports: summaryReports.map((r) => ({
          reportDate: r.report_date,
          receptionistName: r.receptionist_name,
          staffId: r.staff_id,
          admissionsTotal: r.admissions_total,
          outpatientsTotal: r.outpatients_total,
          unworkedAdmissionsTotal: r.unworked_admissions_total ?? 0,
          unworkedOutpatientsTotal: r.unworked_outpatients_total ?? 0,
          remarks: r.remarks ?? "None reported",
        })),
        generatedAtLabel: formatTimestamp(new Date().toISOString()),
      });
      onPreview({
        url: URL.createObjectURL(blob),
        filename: periodFileName("KIJANAHERI_Reception_Summary", period, summaryRange),
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to build the summary report.");
    } finally {
      setSummaryBuilding(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const session = getSession();
    setDeleting(true);
    try {
      await deleteReceptionReport(deleteTarget.id);
      await logAuditEvent({
        portal: "reception",
        action: "report_deleted",
        actorName: session?.email ?? "unknown",
        details: {
          report_date: deleteTarget.report_date,
          receptionist_name: deleteTarget.receptionist_name,
        },
      });
      toast.success("Reception report deleted from submission history.");
      setDeleteTarget(null);
      onDeleted();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to delete the report.");
    } finally {
      setDeleting(false);
    }
  };

  const open = async (record: ReceptionReportRecord, mode: "preview" | "download") => {
    try {
      const blob = await buildReceptionReportPdf(recordToPdfData(record));
      const item: ReportPreview = {
        url: URL.createObjectURL(blob),
        filename: reportFileName("KIJANAHERI_Reception_Report", record.report_date),
      };
      if (mode === "preview") {
        onPreview(item);
      } else {
        downloadReport(item);
        setTimeout(() => URL.revokeObjectURL(item.url), 10_000);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to build the PDF report.");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-foreground">Submission History</h2>
        <p className="text-sm text-muted-foreground">Every generated reception report, with PDF re-download.</p>
      </div>
      <section className="rounded-lg border border-border bg-card p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <CalendarRange className="h-4 w-4 text-primary" />
              Period summary report
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Consolidated PDF of every submission in the period ({summaryRange.start} to {summaryRange.end}) —{" "}
              {summaryReports.length} report{summaryReports.length === 1 ? "" : "s"} included.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Select value={period} onValueChange={(value) => setPeriod(value as ReportPeriod)}>
              <SelectTrigger className="w-56" aria-label="Summary period">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PERIOD_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label} — {option.description}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button onClick={() => void openSummary()} disabled={summaryBuilding}>
              <FileDown className="mr-2 h-4 w-4" />
              {summaryBuilding ? "Building…" : "Download"}
            </Button>
          </div>
        </div>
      </section>
      <section className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-muted text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-2 text-left font-semibold">Report date</th>
              <th className="px-4 py-2 text-right font-semibold">Admissions</th>
              <th className="px-4 py-2 text-right font-semibold">Outpatients</th>
              <th className="px-4 py-2 text-left font-semibold">Submitted by</th>
              <th className="px-4 py-2 text-left font-semibold">Generated</th>
              <th className="px-4 py-2 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {reports.map((r) => (
              <tr key={r.id} className="border-t border-border">
                <td className="px-4 py-2.5 font-medium">{r.report_date}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{r.admissions_total}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{r.outpatients_total}</td>
                <td className="px-4 py-2.5">
                  {r.receptionist_name}
                  <span className="ml-1 text-xs text-muted-foreground">({r.staff_id})</span>
                </td>
                <td className="px-4 py-2.5 text-muted-foreground">{formatTimestamp(r.created_at)}</td>
                <td className="px-4 py-2.5 text-right">
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" size="sm" onClick={() => void open(r, "preview")}>
                      View PDF
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => void open(r, "download")}>
                      <FileDown className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      aria-label={`Delete report dated ${r.report_date}`}
                      onClick={() => setDeleteTarget(r)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
            {reports.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">
                  No submissions yet — generate your first report from the Daily Entry Form.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
      <DeleteReportDialog
        open={deleteTarget !== null}
        onOpenChange={(next) => {
          if (!next && !deleting) setDeleteTarget(null);
        }}
        entityLabel="reception report"
        detail={
          deleteTarget
            ? `Report date ${deleteTarget.report_date} submitted by ${deleteTarget.receptionist_name}.`
            : ""
        }
        onConfirm={() => void confirmDelete()}
        pending={deleting}
      />
    </div>
  );
}
