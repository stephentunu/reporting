import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import logoUrl from "@/assets/kijanaheri-logo.png";
import { type ClaimsRow, type CountRow, grandTotal, claimsColumnTotals } from "@/lib/portal-logic";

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
  generatedAtLabel: string;
}

export interface ClaimsReportData {
  reportDate: string;
  officerName: string;
  officerId: string;
  outpatient: ClaimsRow[];
  inpatient: ClaimsRow[];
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

function drawMetaTable(doc: jsPDF, startY: number, cells: [string, string][]) {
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
  const y = lastTableY(doc, startY);
  doc.setDrawColor(...LIGHT_FILL);
  doc.setFillColor(...LIGHT_FILL);
  doc.rect(14, startY - 2, 182, y - startY + 8, "F");
  // Redraw table on top of the panel fill.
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
  autoTable(doc, {
    startY: opts.startIndexY,
    head: [["#", "Scheme / Category", opts.countHeader]],
    body: opts.rows.map((row, index) => [String(index + 1), row.label, String(row.count)]),
    foot: [["", "Grand Total", String(total)]],
    theme: "grid",
    headStyles: { fillColor: opts.accent, textColor: [255, 255, 255], fontSize: 9 },
    footStyles: { fillColor: LIGHT_FILL, textColor: DARK, fontStyle: "bold", fontSize: 9 },
    styles: { fontSize: 9, cellPadding: 2.5, textColor: DARK },
    columnStyles: { 0: { cellWidth: 12 }, 2: { halign: "right", cellWidth: 45 } },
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

function drawSignatureBlock(doc: jsPDF, y: number, leftLabel: string) {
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

  drawSignatureBlock(doc, Math.min(y + 10, 272), "Receptionist Signature");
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

  const out = claimsColumnTotals(data.outpatient);
  const inp = claimsColumnTotals(data.inpatient);
  y = drawSummaryTable(doc, y + 2, BLUE, [
    ["Outpatient — Claims Claimed", String(out.claimed)],
    ["Outpatient — Pending Claims", String(out.pending)],
    ["Inpatient — Claims Claimed", String(inp.claimed)],
    ["Inpatient — Pending Claims", String(inp.pending)],
  ]);

  drawSignatureBlock(doc, Math.min(y + 4, 272), "Claims Officer Signature");
  drawPageFooters(doc);
  return doc.output("blob");
}

export function reportFileName(prefix: string, reportDate: string): string {
  return `${prefix}_${reportDate}.pdf`;
}
