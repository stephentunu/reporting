import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import logoUrl from "@/assets/kijanaheri-logo.png";
import type { DepartmentRole } from "@/lib/department-logic";

export interface DepartmentPdfData {
  department: DepartmentRole;
  departmentName: string;
  reportDate: string;
  reporterName: string;
  staffId: string;
  rows: [string, string][];
  remarks: string;
  generatedAtLabel: string;
}

const COLORS = {
  orange: [217, 72, 28] as [number, number, number],
  blue: [37, 88, 153] as [number, number, number],
  dark: [30, 41, 59] as [number, number, number],
  gray: [100, 116, 139] as [number, number, number],
  light: [241, 245, 249] as [number, number, number],
};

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

export async function buildDepartmentReportPdf(data: DepartmentPdfData): Promise<Blob> {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const accent = data.department === "cashier" ? COLORS.orange : COLORS.blue;
  const logo = await getLogoDataUrl();
  if (logo) doc.addImage(logo, "PNG", 14, 12, 20, 20);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.setTextColor(...COLORS.orange);
  doc.text("KIJANAHERI MEDICAL CENTER", 40, 19);
  doc.setFontSize(11);
  doc.setTextColor(...COLORS.dark);
  doc.text(`${data.departmentName.toUpperCase()} DAILY REPORT`, 40, 26);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...COLORS.gray);
  doc.text(`Report Date: ${data.reportDate}`, 196, 19, { align: "right" });
  doc.setDrawColor(...accent);
  doc.setLineWidth(0.8);
  doc.line(14, 36, 196, 36);

  doc.setFillColor(...COLORS.light);
  doc.rect(14, 42, 182, 17, "F");
  autoTable(doc, {
    startY: 44,
    body: [
      ["Reported by:", data.reporterName, "Staff ID:", data.staffId],
      ["Generated:", data.generatedAtLabel, "Status:", "Submitted"],
    ],
    theme: "plain",
    styles: { fontSize: 9, cellPadding: 1.5, textColor: COLORS.dark },
    columnStyles: {
      0: { fontStyle: "bold", cellWidth: 30 },
      1: { cellWidth: 60 },
      2: { fontStyle: "bold", cellWidth: 26 },
    },
    margin: { left: 14, right: 14 },
  });

  const tableY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 62;
  autoTable(doc, {
    startY: tableY + 8,
    head: [["Report item", "Count / Amount"]],
    body: data.rows,
    theme: "grid",
    headStyles: { fillColor: accent, textColor: [255, 255, 255], fontSize: 9 },
    styles: { fontSize: 10, cellPadding: 3, textColor: COLORS.dark },
    columnStyles: { 1: { halign: "right", cellWidth: 55 } },
    margin: { left: 14, right: 14 },
  });

  const afterTable = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? tableY + 40;
  const remarksY = Math.min(afterTable + 12, 240);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...COLORS.dark);
  doc.text("Remarks — challenges, actions taken, or attention needed", 14, remarksY);
  doc.setDrawColor(...COLORS.gray);
  doc.setLineWidth(0.3);
  doc.rect(14, remarksY + 3, 182, 32);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  const remarkLines = doc.splitTextToSize(data.remarks.trim() || "None reported", 174);
  doc.text(remarkLines.slice(0, 5), 18, remarksY + 9);

  doc.setDrawColor(...COLORS.dark);
  doc.setLineWidth(0.4);
  doc.line(20, 265, 85, 265);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text(`${data.departmentName} Signature`, 20, 271);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.gray);
  doc.text("KIJANAHERI MEDICAL CENTER — Internal Report", 14, 290);
  doc.text("Page 1 of 1", 196, 290, { align: "right" });
  return doc.output("blob");
}