import { useMemo, useState } from "react";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CalendarRange, ClipboardList, FileDown, History, LayoutDashboard, Plus, Trash2 } from "lucide-react";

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
  deleteClaimsReport,
  insertClaimsReport,
  listAuditEvents,
  listClaimsReports,
  logAuditEvent,
  type ClaimsReportRecord,
} from "@/lib/reports";
import {
  INSURANCE_OPTIONS,
  claimsColumnTotals,
  createEmptyInpatientActivity,
  getSession,
  INPATIENT_ACTIVITY_FIELDS,
  normalizeInpatientActivity,
  parseCount,
  todayIso,
  PERIOD_OPTIONS,
  periodFileName,
  periodRange,
  withinPeriod,
  type ClaimsRow,
  type InpatientActivity,
  type ReportPeriod,
} from "@/lib/portal-logic";
import {
  buildClaimsPeriodPdf,
  buildClaimsReportPdf,
  reportFileName,
  type ClaimsReportData,
} from "@/lib/report-pdf";

export const Route = createFileRoute("/claims-portal")({
  ssr: false,
  beforeLoad: () => {
    const session = getSession();
    if (!session || session.role !== "claims") throw redirect({ to: "/login" });
  },
  head: () => ({
    meta: [
      { title: "Claims Portal | KIJANAHERI REPORTS" },
      {
        name: "description",
        content: "Daily outpatient and inpatient claims summary reporting for Kijanaheri Medical Center.",
      },
      { property: "og:title", content: "Claims Portal | KIJANAHERI REPORTS" },
      {
        property: "og:description",
        content: "Daily outpatient and inpatient claims summary reporting for Kijanaheri Medical Center.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ClaimsPortal,
});

const SECTIONS: PortalSectionDef[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "entry", label: "Daily Claims Entry", icon: ClipboardList },
  { id: "history", label: "Submission History", icon: History },
];

const firstInsurance: string = INSURANCE_OPTIONS[0];

function ClaimsPortal() {
  const session = getSession();
  const [section, setSection] = useState("dashboard");
  const queryClient = useQueryClient();
  const reports = useQuery({ queryKey: ["claims-reports"], queryFn: listClaimsReports });
  const audit = useQuery({ queryKey: ["audit-events", "claims"], queryFn: () => listAuditEvents("claims") });
  const [preview, setPreview] = useState<ReportPreview | null>(null);

  if (!session) return null;

  const refreshData = () => {
    void queryClient.invalidateQueries({ queryKey: ["claims-reports"] });
    void queryClient.invalidateQueries({ queryKey: ["audit-events", "claims"] });
  };

  return (
    <PortalShell
      session={session}
      roleLabel="Claims Officer"
      portalName="Claims Portal"
      sections={SECTIONS}
      activeSection={section}
      onSectionChange={setSection}
      accent="blue"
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
    <div className="min-w-0 rounded-lg border border-border bg-card p-3.5 shadow-sm sm:p-4">
      <p className="break-words text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-2 text-2xl font-bold tabular-nums text-foreground sm:text-3xl">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{sub}</p>
    </div>
  );
}

function Dashboard({
  reports,
  audit,
}: {
  reports: ClaimsReportRecord[];
  audit: Awaited<ReturnType<typeof listAuditEvents>>;
}) {
  const today = todayIso();
  const todays = useMemo(() => reports.filter((r) => r.report_date === today), [reports, today]);
  const outClaimed = todays.reduce((sum, r) => sum + r.outpatient_claimed_total, 0);
  const outPending = todays.reduce((sum, r) => sum + r.outpatient_pending_total, 0);
  const inClaimed = todays.reduce((sum, r) => sum + r.inpatient_claimed_total, 0);
  const inPending = todays.reduce((sum, r) => sum + r.inpatient_pending_total, 0);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-foreground">Claims Dashboard</h2>
        <p className="text-sm text-muted-foreground">Portal status, daily totals and claims audit activity.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        <MetricCard label="Outpatient claimed" value={outClaimed} sub={`Today · ${today}`} />
        <MetricCard label="Outpatient pending" value={outPending} sub="Portal balance today" />
        <MetricCard label="Inpatient claimed" value={inClaimed} sub={`Today · ${today}`} />
        <MetricCard label="Inpatient pending" value={inPending} sub="Portal balance today" />
        <MetricCard label="Total submissions" value={reports.length} sub="All stored claims reports" />
      </div>

      <section className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
        <div className="border-b border-border px-4 py-3">
          <h3 className="text-sm font-semibold">Recent submissions</h3>
        </div>
        <div className="divide-y divide-border md:hidden">
          {reports.slice(0, 5).map((r) => (
            <div key={r.id} className="space-y-2.5 p-4 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <span className="font-semibold text-foreground">{r.report_date}</span>
                <span className="text-xs text-muted-foreground">{formatTimestamp(r.created_at)}</span>
              </div>
              <p className="text-xs text-muted-foreground">Submitted by <span className="font-medium text-foreground">{r.officer_name}</span></p>
              <div className="grid grid-cols-2 gap-2 rounded-md bg-muted/50 p-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Out. claimed</span>
                  <span className="font-semibold tabular-nums text-foreground">{r.outpatient_claimed_total}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Out. pending</span>
                  <span className="font-semibold tabular-nums text-foreground">{r.outpatient_pending_total}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">In. claimed</span>
                  <span className="font-semibold tabular-nums text-foreground">{r.inpatient_claimed_total}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">In. pending</span>
                  <span className="font-semibold tabular-nums text-foreground">{r.inpatient_pending_total}</span>
                </div>
              </div>
            </div>
          ))}
          {reports.length === 0 && (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">No claims reports submitted yet.</p>
          )}
        </div>
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-sm">
            <thead className="bg-muted text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-2 text-left font-semibold">Submission date</th>
                <th className="px-4 py-2 text-right font-semibold">Out. claimed</th>
                <th className="px-4 py-2 text-right font-semibold">Out. pending</th>
                <th className="px-4 py-2 text-right font-semibold">In. claimed</th>
                <th className="px-4 py-2 text-right font-semibold">In. pending</th>
                <th className="px-4 py-2 text-left font-semibold">Submitted by</th>
                <th className="px-4 py-2 text-left font-semibold">Generated</th>
              </tr>
            </thead>
            <tbody>
              {reports.slice(0, 5).map((r) => (
                <tr key={r.id} className="border-t border-border">
                  <td className="px-4 py-2.5 font-medium">{r.report_date}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{r.outpatient_claimed_total}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{r.outpatient_pending_total}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{r.inpatient_claimed_total}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{r.inpatient_pending_total}</td>
                  <td className="px-4 py-2.5">{r.officer_name}</td>
                  <td className="px-4 py-2.5 text-muted-foreground">{formatTimestamp(r.created_at)}</td>
                </tr>
              ))}
              {reports.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                    No claims reports submitted yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
        <div className="border-b border-border px-4 py-3">
          <h3 className="text-sm font-semibold">Audit log</h3>
          <p className="text-xs text-muted-foreground">Latest claims portal activity recorded by the system.</p>
        </div>
        <ul className="divide-y divide-border">
          {audit.map((event) => (
            <li key={event.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm">
              <span>
                <span className="font-medium">{event.actor_name ?? "Unknown"}</span>{" "}
                <span className="text-muted-foreground">
                  {event.action === "report_deleted"
                    ? "deleted a claims summary report"
                    : "generated a claims summary report"}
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
  const [outpatient, setOutpatient] = useState<ClaimsRow[]>([{ insurance: firstInsurance, claimed: 0, pending: 0 }]);
  const [inpatient, setInpatient] = useState<ClaimsRow[]>([{ insurance: firstInsurance, claimed: 0, pending: 0 }]);
  const [officerName, setOfficerName] = useState("");
  const [officerId, setOfficerId] = useState("");
  const [submissionDate, setSubmissionDate] = useState(todayIso());
  const [remarks, setRemarks] = useState("");
  const [inpatientActivity, setInpatientActivity] = useState<InpatientActivity>(() => createEmptyInpatientActivity());
  const [generating, setGenerating] = useState(false);
  const [previewData, setPreviewData] = useState<ReportPreview | null>(null);

  const outTotals = claimsColumnTotals(outpatient);
  const inTotals = claimsColumnTotals(inpatient);

  const updateRow = (
    setter: React.Dispatch<React.SetStateAction<ClaimsRow[]>>,
    index: number,
    patch: Partial<ClaimsRow>,
  ) => {
    setter((rows) => rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  };

  const addRow = (setter: React.Dispatch<React.SetStateAction<ClaimsRow[]>>) =>
    setter((rows) => [...rows, { insurance: firstInsurance, claimed: 0, pending: 0 }]);

  const removeRow = (setter: React.Dispatch<React.SetStateAction<ClaimsRow[]>>, index: number) =>
    setter((rows) => (rows.length > 1 ? rows.filter((_, i) => i !== index) : rows));

  const claimsTable = (
    title: string,
    description: string,
    rows: ClaimsRow[],
    setter: React.Dispatch<React.SetStateAction<ClaimsRow[]>>,
    totals: { claimed: number; pending: number },
  ) => (
    <section className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold">{title}</h3>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => addRow(setter)}>
          <Plus className="mr-1 h-4 w-4" />
          Add row
        </Button>
      </div>
      <div className="hidden bg-muted px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground md:grid md:grid-cols-[minmax(0,1fr)_8.5rem_8.5rem_2.5rem] md:items-center md:gap-3">
        <span>Insurance Type</span>
        <span className="text-right">Claimed (per day)</span>
        <span className="text-right">Pending (portal balance)</span>
        <span className="sr-only">Remove row</span>
      </div>
      <div className="divide-y divide-border">
        {rows.map((row, index) => (
          <div
            key={index}
            className="relative grid grid-cols-2 items-end gap-3 p-4 md:grid-cols-[minmax(0,1fr)_8.5rem_8.5rem_2.5rem] md:items-center md:px-4 md:py-2"
          >
            <div className="col-span-2 min-w-0 space-y-1.5 md:col-span-1 md:space-y-0">
              <div className="flex items-center pr-10 md:hidden">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Insurance Type · Row {index + 1}
                </span>
              </div>
              <Select value={row.insurance} onValueChange={(value) => updateRow(setter, index, { insurance: value })}>
                <SelectTrigger className="w-full md:w-56" aria-label={`Insurance type row ${index + 1}`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {INSURANCE_OPTIONS.map((option) => (
                    <SelectItem key={option} value={option}>
                      {option}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="min-w-0 space-y-1.5 md:space-y-0">
              <Label className="text-xs text-muted-foreground md:hidden">Claimed (per day)</Label>
              <Input
                type="number"
                min={0}
                value={row.claimed}
                aria-label={`Claimed count row ${index + 1}`}
                onChange={(e) => updateRow(setter, index, { claimed: parseCount(e.target.value) })}
                className="w-full text-right tabular-nums md:ml-auto md:w-28"
              />
            </div>
            <div className="min-w-0 space-y-1.5 md:space-y-0">
              <Label className="text-xs text-muted-foreground md:hidden">Pending (portal balance)</Label>
              <Input
                type="number"
                min={0}
                value={row.pending}
                aria-label={`Pending count row ${index + 1}`}
                onChange={(e) => updateRow(setter, index, { pending: parseCount(e.target.value) })}
                className="w-full text-right tabular-nums md:ml-auto md:w-28"
              />
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="absolute right-2.5 top-2.5 h-8 w-8 md:static md:h-9 md:w-9 md:justify-self-center"
              aria-label={`Remove row ${index + 1}`}
              disabled={rows.length <= 1}
              onClick={() => removeRow(setter, index)}
            >
              <Trash2 className="h-4 w-4 text-muted-foreground" />
            </Button>
          </div>
        ))}
      </div>
      <div className="border-t border-border bg-muted/60 px-4 py-3 text-sm md:grid md:grid-cols-[minmax(0,1fr)_8.5rem_8.5rem_2.5rem] md:items-center md:gap-3 md:py-2.5">
        <span className="mb-2 block font-bold md:mb-0">Subtotals</span>
        <div className="grid grid-cols-2 gap-3 md:contents">
          <div className="flex items-center justify-between gap-2 md:block md:text-right">
            <span className="text-xs text-muted-foreground md:hidden">Claimed</span>
            <span className="font-bold tabular-nums">{totals.claimed}</span>
          </div>
          <div className="flex items-center justify-between gap-2 md:block md:text-right">
            <span className="text-xs text-muted-foreground md:hidden">Pending</span>
            <span className="font-bold tabular-nums">{totals.pending}</span>
          </div>
        </div>
        <span className="hidden md:block" />
      </div>
    </section>
  );

  const submit = async () => {
    if (!officerName.trim() || !officerId.trim()) {
      toast.error("Enter the claims officer full name and officer ID before generating the report.");
      return;
    }
    setGenerating(true);
    try {
      const record = await insertClaimsReport({
        reportDate: submissionDate,
        officerName: officerName.trim(),
        officerId: officerId.trim(),
        outpatient,
        inpatient,
        inpatientActivity,
        remarks: remarks.trim(),
      });
      await logAuditEvent({
        portal: "claims",
        action: "report_generated",
        actorName: officerName.trim(),
        details: {
          report_date: record.report_date,
          outpatient_claimed_total: record.outpatient_claimed_total,
          inpatient_claimed_total: record.inpatient_claimed_total,
        },
      });
      const blob = await buildClaimsReportPdf({
        reportDate: record.report_date,
        officerName: record.officer_name,
        officerId: record.officer_id,
        outpatient,
        inpatient,
        inpatientActivity,
        remarks: record.remarks ?? "",
        generatedAtLabel: formatTimestamp(new Date().toISOString()),
      });
      onSaved();
      setPreviewData({
        url: URL.createObjectURL(blob),
        filename: reportFileName("KIJANAHERI_Claims_Report", record.report_date),
      });
      toast.success("Claims report generated and saved to submission history.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to generate the report.");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-foreground">Daily Claims Summary Entry Form</h2>
        <p className="text-sm text-muted-foreground">Add a row per insurance type. Column subtotals update live.</p>
      </div>

      {claimsTable("1. Outpatient Claims", "Claims claimed per day and pending portal balance.", outpatient, setOutpatient, outTotals)}
      {claimsTable("2. Inpatient Claims", "Claims claimed per day and pending portal balance.", inpatient, setInpatient, inTotals)}

      <section className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
        <div className="border-b border-border px-4 py-3">
          <h3 className="text-sm font-semibold">3. Inpatient Workflow &amp; Discharges</h3>
          <p className="text-xs text-muted-foreground">Record the day’s inpatient processing and discharge counts.</p>
        </div>
        <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3">
          {INPATIENT_ACTIVITY_FIELDS.map(({ key, label }) => (
            <div key={key} className="space-y-1.5">
              <Label htmlFor={`inpatient-activity-${key}`}>{label}</Label>
              <Input
                id={`inpatient-activity-${key}`}
                type="number"
                min={0}
                step={1}
                value={inpatientActivity[key]}
                onChange={(event) => setInpatientActivity((current) => ({
                  ...current,
                  [key]: parseCount(event.target.value),
                }))}
                className="text-right tabular-nums"
              />
            </div>
          ))}
        </div>
      </section>

      <section className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
        <div className="border-b border-border px-4 py-3">
          <h3 className="text-sm font-semibold">Report details</h3>
        </div>
        <div className="grid grid-cols-1 gap-4 p-4 md:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="officer-name">Claims Officer Full Name</Label>
            <Input id="officer-name" value={officerName} onChange={(e) => setOfficerName(e.target.value)} placeholder="e.g. Peter Otieno" required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="officer-id">Officer ID</Label>
            <Input id="officer-id" value={officerId} onChange={(e) => setOfficerId(e.target.value)} placeholder="e.g. KMC-CLS-07" required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="submission-date">Submission Date</Label>
            <Input id="submission-date" type="date" value={submissionDate} onChange={(e) => setSubmissionDate(e.target.value)} />
          </div>
          <div className="space-y-1.5 md:col-span-3">
            <Label htmlFor="claims-remarks">Remarks — challenges, actions taken, or attention needed</Label>
            <Textarea id="claims-remarks" value={remarks} onChange={(event) => setRemarks(event.target.value)} placeholder="Describe challenges, actions taken, or items needing attention." rows={3} />
          </div>
        </div>
      </section>

      <Button
        className="w-full bg-medical-blue py-6 text-sm font-bold tracking-wide text-medical-blue-foreground hover:bg-medical-blue/90"
        onClick={submit}
        disabled={generating}
      >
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

function recordToPdfData(r: ClaimsReportRecord): ClaimsReportData {
  return {
    reportDate: r.report_date,
    officerName: r.officer_name,
    officerId: r.officer_id,
    outpatient: (r.outpatient_claims ?? []) as ClaimsRow[],
    inpatient: (r.inpatient_claims ?? []) as ClaimsRow[],
    inpatientActivity: normalizeInpatientActivity(r.inpatient_activity),
    remarks: r.remarks ?? "",
    generatedAtLabel: formatTimestamp(r.created_at),
  };
}

function HistoryView({
  reports,
  onPreview,
  onDeleted,
}: {
  reports: ClaimsReportRecord[];
  onPreview: (preview: ReportPreview) => void;
  onDeleted: () => void;
}) {
  const [deleteTarget, setDeleteTarget] = useState<ClaimsReportRecord | null>(null);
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
      toast.info("No claims reports fall inside this period yet.");
      return;
    }
    setSummaryBuilding(true);
    try {
      const blob = await buildClaimsPeriodPdf({
        periodLabel: summaryRange.label,
        rangeStart: summaryRange.start,
        rangeEnd: summaryRange.end,
        reports: summaryReports.map((r) => ({
          reportDate: r.report_date,
          officerName: r.officer_name,
          officerId: r.officer_id,
          outpatientClaimedTotal: r.outpatient_claimed_total,
          outpatientPendingTotal: r.outpatient_pending_total,
          inpatientClaimedTotal: r.inpatient_claimed_total,
          inpatientPendingTotal: r.inpatient_pending_total,
          inpatientActivity: normalizeInpatientActivity(r.inpatient_activity),
          remarks: r.remarks ?? "None reported",
        })),
        generatedAtLabel: formatTimestamp(new Date().toISOString()),
      });
      onPreview({
        url: URL.createObjectURL(blob),
        filename: periodFileName("KIJANAHERI_Claims_Summary", period, summaryRange),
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
      await deleteClaimsReport(deleteTarget.id);
      await logAuditEvent({
        portal: "claims",
        action: "report_deleted",
        actorName: session?.email ?? "unknown",
        details: {
          report_date: deleteTarget.report_date,
          officer_name: deleteTarget.officer_name,
        },
      });
      toast.success("Claims report deleted from submission history.");
      setDeleteTarget(null);
      onDeleted();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to delete the report.");
    } finally {
      setDeleting(false);
    }
  };

  const open = async (record: ClaimsReportRecord, mode: "preview" | "download") => {
    try {
      const blob = await buildClaimsReportPdf(recordToPdfData(record));
      const item: ReportPreview = {
        url: URL.createObjectURL(blob),
        filename: reportFileName("KIJANAHERI_Claims_Report", record.report_date),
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
        <p className="text-sm text-muted-foreground">Every generated claims report, with PDF re-download.</p>
      </div>
      <section className="rounded-lg border border-border bg-card p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <CalendarRange className="h-4 w-4 text-medical-blue" />
              Period summary report
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Consolidated PDF of every submission in the period ({summaryRange.start} to {summaryRange.end}) —{" "}
              {summaryReports.length} report{summaryReports.length === 1 ? "" : "s"} included.
            </p>
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
            <Select value={period} onValueChange={(value) => setPeriod(value as ReportPeriod)}>
              <SelectTrigger className="w-full sm:w-56" aria-label="Summary period">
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
            <Button
              className="w-full bg-medical-blue text-medical-blue-foreground hover:bg-medical-blue/90 sm:w-auto"
              onClick={() => void openSummary()}
              disabled={summaryBuilding}
            >
              <FileDown className="mr-2 h-4 w-4" />
              {summaryBuilding ? "Building…" : "Download"}
            </Button>
          </div>
        </div>
      </section>
      <section className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
        <div className="divide-y divide-border md:hidden">
          {reports.map((r) => (
            <div key={r.id} className="space-y-3 p-4 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <span className="font-semibold text-foreground">{r.report_date}</span>
                <span className="text-xs text-muted-foreground">
                  {r.officer_name} ({r.officer_id})
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 rounded-md bg-muted/50 p-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Out. claimed</span>
                  <span className="font-semibold tabular-nums text-foreground">{r.outpatient_claimed_total}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Out. pending</span>
                  <span className="font-semibold tabular-nums text-foreground">{r.outpatient_pending_total}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">In. claimed</span>
                  <span className="font-semibold tabular-nums text-foreground">{r.inpatient_claimed_total}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">In. pending</span>
                  <span className="font-semibold tabular-nums text-foreground">{r.inpatient_pending_total}</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" className="flex-1" onClick={() => void open(r, "preview")}>
                  View PDF
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label={`Download report dated ${r.report_date}`}
                  onClick={() => void open(r, "download")}
                >
                  <FileDown className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                  aria-label={`Delete report dated ${r.report_date}`}
                  onClick={() => setDeleteTarget(r)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
          {reports.length === 0 && (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">
              No submissions yet — generate your first claims report from the Daily Claims Entry tab.
            </p>
          )}
        </div>
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-sm">
            <thead className="bg-muted text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-2 text-left font-semibold">Submission date</th>
                <th className="px-4 py-2 text-right font-semibold">Out. claimed</th>
                <th className="px-4 py-2 text-right font-semibold">Out. pending</th>
                <th className="px-4 py-2 text-right font-semibold">In. claimed</th>
                <th className="px-4 py-2 text-right font-semibold">In. pending</th>
                <th className="px-4 py-2 text-left font-semibold">Submitted by</th>
                <th className="px-4 py-2 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {reports.map((r) => (
                <tr key={r.id} className="border-t border-border">
                  <td className="px-4 py-2.5 font-medium">{r.report_date}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{r.outpatient_claimed_total}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{r.outpatient_pending_total}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{r.inpatient_claimed_total}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{r.inpatient_pending_total}</td>
                  <td className="px-4 py-2.5">
                    {r.officer_name}
                    <span className="ml-1 text-xs text-muted-foreground">({r.officer_id})</span>
                  </td>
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
                  <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">
                    No submissions yet — generate your first claims report from the Daily Claims Entry tab.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      <DeleteReportDialog
        open={deleteTarget !== null}
        onOpenChange={(next) => {
          if (!next && !deleting) setDeleteTarget(null);
        }}
        entityLabel="claims report"
        detail={
          deleteTarget
            ? `Report date ${deleteTarget.report_date} submitted by ${deleteTarget.officer_name}.`
            : ""
        }
        onConfirm={() => void confirmDelete()}
        pending={deleting}
      />
    </div>
  );
}
