import jsPDF from "jspdf";
import { brukInter } from "@/lib/pdfRapport";
import autoTable from "jspdf-autotable";
import { PDF_LOGO_DATA, PDF_LOGO_RATIO } from "./pdfLogo";

// Merkefarger (samme som nettsiden): marineblå struktur, oransje aksent
const NAVY_RGB: [number, number, number] = [7, 27, 51];
const ORANGE_RGB: [number, number, number] = [255, 101, 0];
const ORANGE_INK_RGB: [number, number, number] = [196, 74, 0];
const MIST_RGB: [number, number, number] = [243, 246, 250];

/** Merkefarger for komponenter som tegner egne PDF-er. */
export const PDF_FARGER = { navy: NAVY_RGB, orange: ORANGE_RGB, orangeInk: ORANGE_INK_RGB, mist: MIST_RGB } as const;

export interface PDFTable {
  title?: string;
  columns: string[];
  rows: (string | number)[][];
  /** jspdf-autotable column styles by index */
  columnStyles?: Record<number, object>;
}

export interface PDFKeyResult {
  label: string;
  value: string;
  sub?: string;
}


/** Logo-ikonet på en hvit, avrundet flate (leselig på teal bånd). Returnerer brukt bredde. */
export function drawPDFLogo(doc: jsPDF, x: number, y: number, h: number): number {
  const pad = h * 0.15;
  const w = h * PDF_LOGO_RATIO;
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(x, y, w + 2 * pad, h + 2 * pad, 1.5, 1.5, "F");
  doc.addImage(PDF_LOGO_DATA, "PNG", x + pad, y + pad, w, h);
  return w + 2 * pad;
}

/**
 * Felles topptekst (samme uttrykk som rapportmalen i pdfRapport.ts): logo, «ByggNexus», tittel og dato,
 * tynn linje med kort oransje aksent. Holder seg innenfor de øverste 19 mm, slik at eksisterende
 * eksporter (innhold fra y ≈ 24) fortsatt får plass.
 */
export function drawPDFHeader(
  doc: jsPDF,
  title: string,
  dato: string,
  pageW: number
): void {
  const margin = 14;
  const lh = 6.5;
  doc.addImage(PDF_LOGO_DATA, "PNG", margin, 7, lh * PDF_LOGO_RATIO, lh);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...NAVY_RGB);
  const tx = margin + lh * PDF_LOGO_RATIO + 2.5;
  doc.text("Bygg", tx, 12);
  doc.setTextColor(...ORANGE_RGB);
  doc.text("Nexus", tx + doc.getTextWidth("Bygg"), 12);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(`${title}  ·  ${dato}`, pageW - margin, 12, { align: "right" });
  doc.setDrawColor(220, 227, 234);
  doc.setLineWidth(0.2);
  doc.line(margin, 17, pageW - margin, 17);
  doc.setFillColor(...ORANGE_RGB);
  doc.rect(margin, 16.7, 18, 0.6, "F");
  doc.setTextColor(7, 27, 51);
}

/* ─── Hybrid PDF (diagram + tabell) ────────────────────────────────────────── */

export interface HybridPDFConfig {
  title: string;
  prosjekt?: string;
  ansvarlig?: string;
  dato?: string;
  standard?: string;
  orientation?: "portrait" | "landscape";
  /** Side 1: visuelt element via html2canvas */
  visualElement?: HTMLElement | SVGSVGElement | null;
  /** Tabelldata (side 2 hvis visualElement finnes, ellers side 1) */
  table?: PDFTable & { kritiskeRader?: number[] };
  keyResults?: PDFKeyResult[];
  /** Flytt grafen til siste side (etter tabell og sammendrag) */
  graphLast?: boolean;
  filename: string;
}

export async function generateByggNexusPDF(config: HybridPDFConfig): Promise<void> {
  const html2canvas = (await import("html2canvas")).default;

  const orientation = config.orientation ?? "landscape";
  const doc = new jsPDF({ orientation, unit: "mm", format: "a4" });
  await brukInter(doc);
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 14;
  const HEADER_H = 18;

  const datoDisplay = config.dato
    ? config.dato.split("-").reverse().join(".")
    : new Date().toLocaleDateString("nb-NO");

  const hasMeta = !!(config.prosjekt || config.ansvarlig);
  const contentStartY = hasMeta ? 29 : HEADER_H + 4;

  function drawHeader(title: string) {
    drawPDFHeader(doc, title, datoDisplay, pageW);
    if (hasMeta) {
      const parts: string[] = [];
      if (config.prosjekt)  parts.push(`Prosjekt: ${config.prosjekt}`);
      if (config.ansvarlig) parts.push(`Ansvarlig: ${config.ansvarlig}`);
      doc.setTextColor(50, 50, 50);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.text(parts.join("  |  "), margin, 25);
    }
  }

  function drawFooter(pageNum: number) {
    doc.setFontSize(7);
    doc.setTextColor(160, 160, 160);
    doc.text(`Side ${pageNum}`, margin, pageH - 5);
    if (config.standard) doc.text(config.standard, pageW / 2, pageH - 5, { align: "center" });
    doc.text("ByggNexus", pageW - margin, pageH - 5, { align: "right" });
  }

  async function renderVisual(title: string, pageNum: number) {
    const el = config.visualElement as HTMLElement;
    drawHeader(title);
    const canvas = await html2canvas(el, {
      scale: Math.min(2, 3840 / Math.max(el.offsetWidth, 1)),
      backgroundColor: "#ffffff",
      useCORS: true,
    });
    const imgData = canvas.toDataURL("image/jpeg", 0.9); // JPEG: en brøkdel av PNG-størrelsen
    const availW = pageW - 2 * margin;
    const availH = pageH - contentStartY - 12;
    const ratio = canvas.width / canvas.height;
    let imgW = availW;
    let imgH = imgW / ratio;
    if (imgH > availH) { imgH = availH; imgW = imgH * ratio; }
    doc.addImage(imgData, "JPEG", margin, contentStartY, imgW, imgH, undefined, "FAST");
    drawFooter(pageNum);
  }

  function renderTable(tablePageOffset: number) {
    if (!config.table) return;
    drawHeader(config.title + " — Oversikt");
    let y = hasMeta ? 30 : HEADER_H + 5;

    if (config.keyResults?.length) {
      const boxH = 14;
      const boxW = Math.min(50, (pageW - 2 * margin) / config.keyResults.length);
      config.keyResults.forEach((kr, i) => {
        const bx = margin + i * (boxW + 2);
        doc.setFillColor(...MIST_RGB);
        doc.roundedRect(bx, y, boxW, boxH, 2, 2, "F");
        doc.setTextColor(...ORANGE_INK_RGB);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(11);
        doc.text(kr.value, bx + 3, y + 9);
        doc.setTextColor(100, 100, 100);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(6.5);
        doc.text(kr.label, bx + 3, y + 13);
      });
      y += boxH + 5;
    }

    const kritiske = new Set(config.table.kritiskeRader ?? []);

    autoTable(doc, {
      startY: y,
      head: [config.table.columns],
      body: config.table.rows.map((r) => r.map(String)),
      margin: { left: margin, right: margin, top: HEADER_H + 5 },
      headStyles: { fillColor: NAVY_RGB, textColor: [255, 255, 255], fontSize: 7, fontStyle: "bold" },
      bodyStyles: { fontSize: 7.5, textColor: [50, 50, 50] },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles: config.table.columnStyles,
      didDrawCell: (data) => {
        if (data.section === "body" && kritiske.has(data.row.index)) {
          doc.setFillColor(254, 226, 226);
          doc.rect(data.cell.x, data.cell.y, data.cell.width, data.cell.height, "F");
          doc.setTextColor(185, 28, 28);
          doc.setFontSize(7.5);
          const text = String(data.cell.raw ?? "");
          doc.text(text, data.cell.x + 1.5, data.cell.y + data.cell.height / 2 + 2.5);
        }
      },
      didDrawPage: (data) => {
        drawHeader(config.title + " — Oversikt");
        drawFooter(data.pageNumber + tablePageOffset);
      },
    });
  }

  if (config.graphLast) {
    // ── Tabell først, graf sist ──────────────────────────────────────────────
    if (config.table) {
      renderTable(0);
    }
    if (config.visualElement) {
      doc.addPage();
      const grafPage = doc.getNumberOfPages();
      await renderVisual(config.title + " — Sannsynlighetsfordeling", grafPage);
    }
  } else {
    // ── Graf først (original rekkefølge) ─────────────────────────────────────
    if (config.visualElement) {
      await renderVisual(config.title, 1);
    }
    if (config.table) {
      if (config.visualElement) doc.addPage();
      renderTable(config.visualElement ? 1 : 0);
    }
  }

  doc.save(config.filename);
}
