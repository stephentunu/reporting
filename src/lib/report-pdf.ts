import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import logoUrl from "@/assets/kijanaheri-logo.png";
import {
  type ClaimsRow,
  type CountRow,
  type InpatientActivity,
  INPATIENT_ACTIVITY_FIELDS,
  grandTotal,
  unworkedTotal,
  claimsColumnTotals,
  createEmptyInpatientActivity,
  sumInpatientActivity,
} from "@/lib/portal-logic";

// Pixel-consistent corporate PDF exports for KIJANAHERI REPORTS.

const ORANGE: [number, number, number] = [217, 72, 28];
const BLUE: [number, number, number] = [37, 88, 153];
const DARK: [number, number, number] = [30, 41, 59];
const GRAY: [number, number, number] = [100, 116, 139];
const LIGHT_FILL: [number, number, number] = [241, 245, 249];

const ORG_NAME = "KIJANAHERI MEDICAL CENTER";

export interface ReceptionReportData {
  reportDate: string;
  receptionistName: string;
  staffId: string;
  admissions: CountRow[];
  outpatients: CountRow[];
  signatureImageDataUrl?: string;
  remarks?: string;
  generatedAtLabel: string;
}

export interface ClaimsReportData {
  reportDate: string;
  officerName: string;
  officerId: string;
  outpatient: ClaimsRow[];
  inpatient: ClaimsRow[];
  inpatientActivity: InpatientActivity;
  remarks?: string;
  generatedAtLabel: string;
}

let cachedLogo: string | null | undefined;

async function getLogoDataUrl(): Promise<string | null> {
  if (cachedLogo !== undefined) return cachedLogo;
  try {
    const response = await fetch(logoUrl);
    const blob = await response.blob();
    cachedLogo = await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    cachedLogo = null;
  }
  return cachedLogo;
}

interface ReportHeaderOptions {
  accent: [number, number, number];
  title: string;
  dateLabel: string;
}

async function drawReportHeader(doc: jsPDF, opts: ReportHeaderOptions): Promise<number> {
  const logo = await getLogoDataUrl();
  if (logo) {
    doc.addImage(logo, "PNG", 14, 12, 20, 20);
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.setTextColor(...ORANGE);
  doc.text(ORG_NAME, 40, 19);
  doc.setFontSize(11);
  doc.setTextColor(...DARK);
  doc.text(opts.title, 40, 26);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...GRAY);
  doc.text(`Report Date: ${opts.dateLabel}`, 196, 19, { align: "right" });
  doc.setDrawColor(...opts.accent);
  doc.setLineWidth(0.8);
  doc.line(14, 36, 196, 36);
  return 44;
}

function drawMetaTable(doc: jsPDF, startY: number, cells: string[][]) {
  const panelTop = startY - 2;
  doc.setFillColor(...LIGHT_FILL);
  doc.rect(14, panelTop, 182, 14, "F");
  autoTable(doc, {
    startY,
    body: cells,
    theme: "plain",
    styles: { fontSize: 9, cellPadding: 1.5, textColor: GRAY },
    columnStyles: {
      0: { fontStyle: "bold", textColor: DARK, cellWidth: 38 },
      1: { textColor: DARK, cellWidth: 55 },
      2: { fontStyle: "bold", textColor: DARK, cellWidth: 38 },
      3: { textColor: DARK },
    },
    margin: { left: 14, right: 14 },
  });
  return lastTableY(doc, startY) + 8;
}

function lastTableY(doc: jsPDF, fallback: number): number {
  const y = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY;
  return typeof y === "number" ? y : fallback;
}

function drawSectionTitle(doc: jsPDF, y: number, text: string): number {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...DARK);
  doc.text(text, 14, y);
  return y + 4;
}

interface CountTableOptions {
  accent: [number, number, number];
  startIndexY: number;
  rows: CountRow[];
  countHeader: string;
}

function drawCountTable(doc: jsPDF, opts: CountTableOptions): number {
  const total = grandTotal(opts.rows);
  const unworked = unworkedTotal(opts.rows);
  autoTable(doc, {
    startY: opts.startIndexY,
    head: [["#", "Scheme / Category", opts.countHeader, "Unworked Claims"]],
    body: opts.rows.map((row, index) => [
      String(index + 1),
      row.label,
      String(row.count),
      String(Number.isFinite(row.unworked) ? (row.unworked ?? 0) : 0),
    ]),
    foot: [["", "Grand Total", String(total), String(unworked)]],
    theme: "grid",
    headStyles: { fillColor: opts.accent, textColor: [255, 255, 255], fontSize: 9 },
    footStyles: { fillColor: LIGHT_FILL, textColor: DARK, fontStyle: "bold", fontSize: 9 },
    styles: { fontSize: 9, cellPadding: 2.5, textColor: DARK },
    columnStyles: {
      0: { cellWidth: 12 },
      2: { halign: "right", cellWidth: 38 },
      3: { halign: "right", cellWidth: 38 },
    },
    margin: { left: 14, right: 14 },
  });
  return lastTableY(doc, opts.startIndexY) + 10;
}

interface ClaimsTableOptions {
  accent: [number, number, number];
  startY: number;
  rows: ClaimsRow[];
}

function drawClaimsTable(doc: jsPDF, opts: ClaimsTableOptions): number {
  const totals = claimsColumnTotals(opts.rows);
  autoTable(doc, {
    startY: opts.startY,
    head: [["#", "Insurance Type", "Claims Claimed", "Pending Claims (Portal Balance)"]],
    body: opts.rows.map((row, index) => [
      String(index + 1),
      row.insurance,
      String(row.claimed),
      String(row.pending),
    ]),
    foot: [["", "Subtotal", String(totals.claimed), String(totals.pending)]],
    theme: "grid",
    headStyles: { fillColor: opts.accent, textColor: [255, 255, 255], fontSize: 9 },
    footStyles: { fillColor: LIGHT_FILL, textColor: DARK, fontStyle: "bold", fontSize: 9 },
    styles: { fontSize: 9, cellPadding: 2.5, textColor: DARK },
    columnStyles: {
      0: { cellWidth: 12 },
      2: { halign: "right" },
      3: { halign: "right" },
    },
    margin: { left: 14, right: 14 },
  });
  return lastTableY(doc, opts.startY) + 10;
}

function drawSummaryTable(doc: jsPDF, startY: number, accent: [number, number, number], rows: [string, string][]) {
  autoTable(doc, {
    startY,
    head: [["Summary", "Count"]],
    body: rows,
    theme: "grid",
    headStyles: { fillColor: accent, textColor: [255, 255, 255], fontSize: 9 },
    styles: { fontSize: 9, cellPadding: 2.5, textColor: DARK },
    columnStyles: { 1: { halign: "right", cellWidth: 40 } },
    margin: { left: 14, right: 14 },
  });
  return lastTableY(doc, startY) + 12;
}

function drawSignatureBlock(doc: jsPDF, y: number, leftLabel: string, signatureImageDataUrl?: string) {
  if (signatureImageDataUrl) {
    const { width: imageWidth, height: imageHeight } = doc.getImageProperties(signatureImageDataUrl);
    if (imageWidth > 0 && imageHeight > 0) {
      const scale = Math.min(60 / imageWidth, 13 / imageHeight);
      const width = imageWidth * scale;
      const height = imageHeight * scale;
      const imageFormat = signatureImageDataUrl.startsWith("data:image/jpeg") ? "JPEG" : "PNG";
      doc.addImage(signatureImageDataUrl, imageFormat, 20, y - height - 1, width, height);
    }
  }
  doc.setDrawColor(...DARK);
  doc.setLineWidth(0.4);
  doc.line(20, y, 85, y);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...DARK);
  doc.text(leftLabel, 20, y + 5);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...GRAY);
  doc.text("Generated by KIJANAHERI REPORTS", 196, y + 5, { align: "right" });
}

function drawRemarksBlock(doc: jsPDF, startY: number, remarks?: string): number {
  let y = startY;
  if (y > 238) {
    doc.addPage();
    y = 30;
  }
  const drawHeading = (continued: boolean) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(...DARK);
    doc.text(continued ? "Remarks (continued)" : "Remarks — challenges, actions taken, or attention needed", 14, y);
    y += 7;
  };
  drawHeading(false);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...DARK);
  const lines = doc.splitTextToSize(remarks?.trim() || "None reported", 182);
  for (const line of lines) {
    if (y > 276) {
      doc.addPage();
      y = 30;
      drawHeading(true);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(...DARK);
    }
    doc.text(line, 14, y);
    y += 4;
  }
  return y;
}

function drawPageFooters(doc: jsPDF) {
  const pageCount = doc.getNumberOfPages();
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...GRAY);
    doc.text(`${ORG_NAME} — Internal Report`, 14, 290);
    doc.text(`Page ${page} of ${pageCount}`, 196, 290, { align: "right" });
  }
}

export async function buildReceptionReportPdf(data: ReceptionReportData): Promise<Blob> {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  let y = await drawReportHeader(doc, {
    accent: ORANGE,
    title: "RECEPTION DAILY WORKLOAD & ADMISSION REPORT",
    dateLabel: data.reportDate,
  });

  y = drawMetaTable(doc, y, [
    ["Receptionist:", data.receptionistName, "Staff ID / Badge No.:", data.staffId],
    ["Generated:", data.generatedAtLabel, "Status:", "Submitted"],
  ]);

  y = drawSectionTitle(doc, y + 2, "1. ADMISSIONS");
  y = drawCountTable(doc, { accent: ORANGE, startIndexY: y, rows: data.admissions, countHeader: "Patient Count" });

  y = drawSectionTitle(doc, y + 2, "2. OUTPATIENTS WORKLOAD SUMMARY");
  y = drawCountTable(doc, {
    accent: ORANGE,
    startIndexY: y,
    rows: data.outpatients,
    countHeader: "Patient Count",
  });

  const remarksEnd = drawRemarksBlock(doc, y + 2, data.remarks);
  let signatureY = remarksEnd + 10;
  if (signatureY > 276) {
    doc.addPage();
    signatureY = 40;
  }
  drawSignatureBlock(doc, signatureY, "Receptionist Signature", data.signatureImageDataUrl);
  drawPageFooters(doc);
  return doc.output("blob");
}

export async function buildClaimsReportPdf(data: ClaimsReportData): Promise<Blob> {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  let y = await drawReportHeader(doc, {
    accent: BLUE,
    title: "DAILY CLAIMS SUMMARY REPORT",
    dateLabel: data.reportDate,
  });

  y = drawMetaTable(doc, y, [
    ["Claims Officer:", data.officerName, "Officer ID:", data.officerId],
    ["Generated:", data.generatedAtLabel, "Status:", "Submitted"],
  ]);

  y = drawSectionTitle(doc, y + 2, "1. OUTPATIENT CLAIMS");
  y = drawClaimsTable(doc, { accent: BLUE, startY: y, rows: data.outpatient });

  y = drawSectionTitle(doc, y + 2, "2. INPATIENT CLAIMS");
  y = drawClaimsTable(doc, { accent: BLUE, startY: y, rows: data.inpatient });

  y = drawSectionTitle(doc, y + 2, "3. INPATIENT WORKFLOW & DISCHARGES");
  autoTable(doc, {
    startY: y,
    head: [["Workflow item", "Count"]],
    body: INPATIENT_ACTIVITY_FIELDS.map(({ key, label }) => [label, String(data.inpatientActivity[key] ?? 0)]),
    theme: "grid",
    headStyles: { fillColor: BLUE, textColor: [255, 255, 255], fontSize: 9 },
    styles: { fontSize: 9, cellPadding: 2, textColor: DARK },
    columnStyles: { 1: { halign: "right", cellWidth: 40 } },
    margin: { left: 14, right: 14 },
  });
  y = lastTableY(doc, y) + 8;

  const out = claimsColumnTotals(data.outpatient);
  const inp = claimsColumnTotals(data.inpatient);
  y = drawSummaryTable(doc, y + 2, BLUE, [
    ["Outpatient — Claims Claimed", String(out.claimed)],
    ["Outpatient — Pending Claims", String(out.pending)],
    ["Inpatient — Claims Claimed", String(inp.claimed)],
    ["Inpatient — Pending Claims", String(inp.pending)],
  ]);

  const remarksEnd = drawRemarksBlock(doc, y + 2, data.remarks);
  let signatureY = remarksEnd + 10;
  if (signatureY > 276) {
    doc.addPage();
    signatureY = 40;
  }
  drawSignatureBlock(doc, signatureY, "Claims Officer Signature");
  drawPageFooters(doc);
  return doc.output("blob");
}

export function reportFileName(prefix: string, reportDate: string): string {
  return `${prefix}_${reportDate}.pdf`;
}

// ---- Period summary reports (daily / weekly / monthly downloads) ----

export interface ReceptionPeriodRow {
  reportDate: string;
  receptionistName: string;
  staffId: string;
  admissionsTotal: number;
  outpatientsTotal: number;
  unworkedAdmissionsTotal: number;
  unworkedOutpatientsTotal: number;
  remarks: string;
}

export interface ReceptionPeriodReportData {
  periodLabel: string;
  rangeStart: string;
  rangeEnd: string;
  reports: ReceptionPeriodRow[];
  generatedAtLabel: string;
}

export async function buildReceptionPeriodPdf(data: ReceptionPeriodReportData): Promise<Blob> {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const width = 297;
  let y = await drawReportHeaderWide(doc, {
    accent: ORANGE,
    title: "RECEPTION PERIOD SUMMARY REPORT",
    dateLabel: `${data.rangeStart} to ${data.rangeEnd}`,
    width,
  });

  y = drawMetaTableWide(doc, y, width, [
    ["Period:", data.periodLabel, "Reports included:", String(data.reports.length)],
    ["Generated:", data.generatedAtLabel, "Status:", "Summary"],
  ]);

  y = drawSectionTitle(doc, y + 2, "SUBMISSIONS IN PERIOD");
  const detailHead = [["#", "Report Date", "Receptionist", "Staff ID", "Admissions", "Outpatients", "Unworked Admissions", "Unworked Outpatients", "Remarks"]];
  const detailBody = data.reports.map((row, index) => [
    String(index + 1),
    row.reportDate,
    row.receptionistName,
    row.staffId,
    String(row.admissionsTotal),
    String(row.outpatientsTotal),
    String(row.unworkedAdmissionsTotal),
    String(row.unworkedOutpatientsTotal),
    row.remarks || "None reported",
  ]);
  const totals = data.reports.reduce(
    (acc, row) => ({
      admissions: acc.admissions + row.admissionsTotal,
      outpatients: acc.outpatients + row.outpatientsTotal,
      unworkedAdmissions: acc.unworkedAdmissions + row.unworkedAdmissionsTotal,
      unworkedOutpatients: acc.unworkedOutpatients + row.unworkedOutpatientsTotal,
    }),
    { admissions: 0, outpatients: 0, unworkedAdmissions: 0, unworkedOutpatients: 0 },
  );
  autoTable(doc, {
    startY: y,
    head: detailHead,
    body: detailBody,
    foot: [["", "Period Total", "", "", String(totals.admissions), String(totals.outpatients), String(totals.unworkedAdmissions), String(totals.unworkedOutpatients), ""]],
    theme: "grid",
    headStyles: { fillColor: ORANGE, textColor: [255, 255, 255], fontSize: 9 },
    footStyles: { fillColor: LIGHT_FILL, textColor: DARK, fontStyle: "bold", fontSize: 9 },
    styles: { fontSize: 9, cellPadding: 2.5, textColor: DARK },
    columnStyles: {
      0: { cellWidth: 12 },
      4: { halign: "right" },
      5: { halign: "right" },
      6: { halign: "right" },
      7: { halign: "right" },
      8: { cellWidth: 48 },
    },
    margin: { left: 14, right: 14 },
  });
  y = lastTableY(doc, y) + 10;

  y = drawSectionTitle(doc, y + 2, "PERIOD SUMMARY");
  const summaryEnd = drawSummaryTableWide(doc, y, ORANGE, width, [
    ["Total admissions", String(totals.admissions)],
    ["Total outpatients", String(totals.outpatients)],
    ["Total unworked admissions", String(totals.unworkedAdmissions)],
    ["Total unworked outpatients", String(totals.unworkedOutpatients)],
    ["Reports submitted", String(data.reports.length)],
  ]);

  drawSignatureBlock(doc, Math.min(summaryEnd + 10, 190), "Prepared by (Reception)");
  drawPageFootersWide(doc, width);
  return doc.output("blob");
}

export interface ClaimsPeriodRow {
  reportDate: string;
  officerName: string;
  officerId: string;
  outpatientClaimedTotal: number;
  outpatientPendingTotal: number;
  inpatientClaimedTotal: number;
  inpatientPendingTotal: number;
  inpatientActivity: InpatientActivity;
  remarks: string;
}

export interface ClaimsPeriodReportData {
  periodLabel: string;
  rangeStart: string;
  rangeEnd: string;
  reports: ClaimsPeriodRow[];
  generatedAtLabel: string;
}

export async function buildClaimsPeriodPdf(data: ClaimsPeriodReportData): Promise<Blob> {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const width = 297;
  let y = await drawReportHeaderWide(doc, {
    accent: BLUE,
    title: "CLAIMS PERIOD SUMMARY REPORT",
    dateLabel: `${data.rangeStart} to ${data.rangeEnd}`,
    width,
  });

  y = drawMetaTableWide(doc, y, width, [
    ["Period:", data.periodLabel, "Reports included:", String(data.reports.length)],
    ["Generated:", data.generatedAtLabel, "Status:", "Summary"],
  ]);

  y = drawSectionTitle(doc, y + 2, "SUBMISSIONS IN PERIOD");
  const detailBody = data.reports.map((row, index) => [
    String(index + 1),
    row.reportDate,
    row.officerName,
    row.officerId,
    String(row.outpatientClaimedTotal),
    String(row.outpatientPendingTotal),
    String(row.inpatientClaimedTotal),
    String(row.inpatientPendingTotal),
    row.remarks || "None reported",
  ]);
  const totals = data.reports.reduce(
    (acc, row) => ({
      outClaimed: acc.outClaimed + row.outpatientClaimedTotal,
      outPending: acc.outPending + row.outpatientPendingTotal,
      inClaimed: acc.inClaimed + row.inpatientClaimedTotal,
      inPending: acc.inPending + row.inpatientPendingTotal,
    }),
    { outClaimed: 0, outPending: 0, inClaimed: 0, inPending: 0 },
  );
  autoTable(doc, {
    startY: y,
    head: [["#", "Report Date", "Claims Officer", "Officer ID", "Out. Claimed", "Out. Pending", "In. Claimed", "In. Pending", "Remarks"]],
    body: detailBody,
    foot: [["", "Period Total", "", "", String(totals.outClaimed), String(totals.outPending), String(totals.inClaimed), String(totals.inPending), ""]],
    theme: "grid",
    headStyles: { fillColor: BLUE, textColor: [255, 255, 255], fontSize: 9 },
    footStyles: { fillColor: LIGHT_FILL, textColor: DARK, fontStyle: "bold", fontSize: 9 },
    styles: { fontSize: 9, cellPadding: 2.5, textColor: DARK },
    columnStyles: {
      0: { cellWidth: 12 },
      4: { halign: "right" },
      5: { halign: "right" },
      6: { halign: "right" },
      7: { halign: "right" },
      8: { cellWidth: 48 },
    },
    margin: { left: 14, right: 14 },
  });
  y = lastTableY(doc, y) + 10;

  const activityTotals = sumInpatientActivity(data.reports.map((report) => report.inpatientActivity));
  y = drawSectionTitle(doc, y + 2, "INPATIENT WORKFLOW & DISCHARGE TOTALS");
  autoTable(doc, {
    startY: y,
    head: [["Workflow item", "Count"]],
    body: INPATIENT_ACTIVITY_FIELDS.map(({ key, label }) => [label, String(activityTotals[key])]),
    theme: "grid",
    headStyles: { fillColor: BLUE, textColor: [255, 255, 255], fontSize: 8 },
    styles: { fontSize: 8, cellPadding: 1.5, textColor: DARK },
    columnStyles: { 1: { halign: "right", cellWidth: 35 } },
    margin: { left: 14, right: width - 14 - 130 },
  });
  y = lastTableY(doc, y) + 8;

  y = drawSectionTitle(doc, y + 2, "PERIOD SUMMARY");
  const summaryEnd = drawSummaryTableWide(doc, y, BLUE, width, [
    ["Outpatient — Claims Claimed", String(totals.outClaimed)],
    ["Outpatient — Pending Claims", String(totals.outPending)],
    ["Inpatient — Claims Claimed", String(totals.inClaimed)],
    ["Inpatient — Pending Claims", String(totals.inPending)],
    ["Reports submitted", String(data.reports.length)],
  ]);

  drawSignatureBlock(doc, Math.min(summaryEnd + 10, 190), "Prepared by (Claims)");
  drawPageFootersWide(doc, width);
  return doc.output("blob");
}

// Landscape helpers for the period summary pages.

interface WideHeaderOptions extends ReportHeaderOptions {
  width: number;
}

async function drawReportHeaderWide(doc: jsPDF, opts: WideHeaderOptions): Promise<number> {
  const logo = await getLogoDataUrl();
  if (logo) {
    doc.addImage(logo, "PNG", 14, 12, 20, 20);
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.setTextColor(...ORANGE);
  doc.text(ORG_NAME, 40, 19);
  doc.setFontSize(11);
  doc.setTextColor(...DARK);
  doc.text(opts.title, 40, 26);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...GRAY);
  doc.text(`Report Date: ${opts.dateLabel}`, opts.width - 14, 19, { align: "right" });
  doc.setDrawColor(...opts.accent);
  doc.setLineWidth(0.8);
  doc.line(14, 36, opts.width - 14, 36);
  return 44;
}

function drawMetaTableWide(doc: jsPDF, startY: number, width: number, cells: string[][]): number {
  const panelTop = startY - 2;
  doc.setFillColor(...LIGHT_FILL);
  doc.rect(14, panelTop, width - 28, 14, "F");
  autoTable(doc, {
    startY,
    body: cells,
    theme: "plain",
    styles: { fontSize: 9, cellPadding: 1.5, textColor: GRAY },
    columnStyles: {
      0: { fontStyle: "bold", textColor: DARK, cellWidth: 38 },
      1: { textColor: DARK, cellWidth: 70 },
      2: { fontStyle: "bold", textColor: DARK, cellWidth: 38 },
      3: { textColor: DARK },
    },
    margin: { left: 14, right: 14 },
  });
  return lastTableY(doc, startY) + 8;
}

function drawSummaryTableWide(
  doc: jsPDF,
  startY: number,
  accent: [number, number, number],
  width: number,
  rows: [string, string][],
): number {
  autoTable(doc, {
    startY,
    head: [["Summary", "Count"]],
    body: rows,
    theme: "grid",
    headStyles: { fillColor: accent, textColor: [255, 255, 255], fontSize: 9 },
    styles: { fontSize: 9, cellPadding: 2.5, textColor: DARK },
    columnStyles: { 1: { halign: "right", cellWidth: 40 } },
    margin: { left: 14, right: width - 14 - 120 },
  });
  return lastTableY(doc, startY);
}

function drawPageFootersWide(doc: jsPDF, width: number) {
  const pageCount = doc.getNumberOfPages();
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...GRAY);
    doc.text(`${ORG_NAME} — Internal Report`, 14, 205);
    doc.text(`Page ${page} of ${pageCount}`, width - 14, 205, { align: "right" });
  }
}
