import jsPDF from "jspdf";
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

export interface PDFConfig {
  title: string;
  subtitle?: string;
  standard?: string;
  prosjekt?: string;
  ansvarlig?: string;
  prosjektNr?: string;
  revisjon?: string;
  dato?: string;
  utfortAv?: string;
  keyResults?: PDFKeyResult[];
  tables: PDFTable[];
  orientation?: "portrait" | "landscape";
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

export function drawPDFHeader(
  doc: jsPDF,
  title: string,
  dato: string,
  pageW: number
): void {
  const margin = 14;
  const HEADER_H = 18;
  doc.setFillColor(...NAVY_RGB);
  doc.rect(0, 0, pageW, HEADER_H, "F");
  doc.setFillColor(...ORANGE_RGB);
  doc.rect(0, HEADER_H - 0.8, pageW, 0.8, "F");
  const logoW = drawPDFLogo(doc, 6, 2, 11);
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("ByggNexus", 6 + logoW + 3, 12);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(title, pageW / 2, 12, { align: "center" });
  doc.text(dato, pageW - margin, 12, { align: "right" });
}

export function generateStandardPDF(config: PDFConfig): void {
  const doc = new jsPDF({
    orientation: config.orientation ?? "landscape",
    unit: "mm",
    format: "a4",
  });

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 14;
  const HEADER_H = 18;

  const dato = config.dato ?? new Date().toLocaleDateString("nb-NO");

  // ── Teal header ──────────────────────────────────────────────────────────────
  drawPDFHeader(doc, config.title, dato, pageW);

  // ── Metadata row ─────────────────────────────────────────────────────────────
  let y = HEADER_H + 7;
  doc.setTextColor(50, 50, 50);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);

  const parts: string[] = [];
  if (config.prosjekt) parts.push(`Prosjekt: ${config.prosjekt}`);
  if (config.ansvarlig) parts.push(`Ansvarlig: ${config.ansvarlig}`);
  if (config.prosjektNr) parts.push(`Nr: ${config.prosjektNr}`);
  if (config.revisjon) parts.push(`Rev: ${config.revisjon}`);
  if (config.utfortAv) parts.push(`Utført av: ${config.utfortAv}`);
  if (config.standard) parts.push(`Standard: ${config.standard}`);
  if (parts.length > 0) {
    doc.text(parts.join("  |  "), margin, y);
    y += 7;
  }

  // ── Key results ──────────────────────────────────────────────────────────────
  if (config.keyResults && config.keyResults.length > 0) {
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

  // ── Tables ───────────────────────────────────────────────────────────────────
  for (const table of config.tables) {
    if (table.title) {
      doc.setTextColor(...NAVY_RGB);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.text(table.title, margin, y);
      y += 4;
    }

    autoTable(doc, {
      startY: y,
      head: [table.columns],
      body: table.rows.map((row) => row.map(String)),
      margin: { left: margin, right: margin, top: HEADER_H + 5 },
      headStyles: { fillColor: NAVY_RGB, textColor: [255, 255, 255], fontSize: 7, fontStyle: "bold" },
      bodyStyles: { fontSize: 7.5, textColor: [50, 50, 50] },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles: table.columnStyles,
      didDrawPage: (data) => {
        drawPDFHeader(doc, config.title, dato, pageW);

        // Footer
        doc.setFontSize(7);
        doc.setTextColor(160, 160, 160);
        const footerLeft = [
          `Side ${data.pageNumber}`,
          config.standard,
          config.prosjektNr ? `Nr: ${config.prosjektNr}` : undefined,
          config.revisjon ? `Rev: ${config.revisjon}` : undefined,
        ]
          .filter(Boolean)
          .join("  |  ");
        doc.text(footerLeft, margin, pageH - 5);
        doc.text("ByggNexus", pageW - margin, pageH - 5, { align: "right" });
      },
    });

    // jspdf-autotable v5 exposes finalY as a side-effect on the doc object — no public API exists yet
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    y = (doc as any).lastAutoTable.finalY + 9;
  }

  const safeName = config.title.replace(/[^a-zA-Z0-9æøåÆØÅ]/g, "_");
  doc.save(`${safeName}_${dato.replace(/\./g, "-")}.pdf`);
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
      backgroundColor: "#fdfcfb",
      useCORS: true,
    });
    const imgData = canvas.toDataURL("image/png");
    const availW = pageW - 2 * margin;
    const availH = pageH - contentStartY - 12;
    const ratio = canvas.width / canvas.height;
    let imgW = availW;
    let imgH = imgW / ratio;
    if (imgH > availH) { imgH = availH; imgW = imgH * ratio; }
    doc.addImage(imgData, "PNG", margin, contentStartY, imgW, imgH);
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
