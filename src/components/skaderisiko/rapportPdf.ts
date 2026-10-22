import { drawPDFHeader, PDF_FARGER } from "@/lib/pdfUtils";
import { brukInter } from "@/lib/pdfRapport";
import {
  riskSumColor, gyldigeKonsekvensTyper, fase4Oppsummering, pdfFotTekst, fase2PdfHode, fase2PdfRader,
  fase2PdfRKolonne, fase2PdfRCelle, hexTilRgb, pdfCellLabels, pdfRestCellLabels, pdfEvalueringTekster,
  fase4PdfHode, fase4PdfRader, fase4PdfRKolonne, fase4PdfRFarge,
  type Grunnlag, type GrunnlagRad, type Hendelse, type Fase3State, type Fase4Rad, type ProsjektInfo,
} from "@/lib/beregninger/skaderisiko";

/** Rapport (5 sider) iht. NS 5815:2006. Innhold og layout uendret; kun teal byttet til merkefarger. */
export async function genererRisikoPdf({
  grunnlag, hendelser, fase3, fase4Data, prosjektInfo,
}: {
  grunnlag: Grunnlag;
  hendelser: Hendelse[];
  fase3: Fase3State;
  fase4Data: Record<string, Fase4Rad>;
  prosjektInfo: ProsjektInfo;
}) {
  const { default: jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  await brukInter(doc);
  const navy = PDF_FARGER.navy;
  const HEADER_H = 18;
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const datoStr = prosjektInfo.dato || new Date().toLocaleDateString("nb-NO");

  const drawHeader = (title: string) => {
    drawPDFHeader(doc, title, datoStr, doc.internal.pageSize.getWidth());
  };

  const addFooter = (pageNum: number, total: number) => {
    doc.setFontSize(8);
    doc.setTextColor(120);
    doc.text(pdfFotTekst(prosjektInfo, pageNum, total), pageW / 2, pageH - 8, { align: "center" });
  };

  // Cover page
  drawHeader("Risikovurdering – NS 5815:2006");

  doc.setTextColor(40, 40, 40);
  doc.setFontSize(12);
  doc.text(`Prosjekt: ${prosjektInfo.navn || "–"}`, 20, 35);
  doc.text(`Prosjektnr.: ${prosjektInfo.prosjektNr || "–"}`, 20, 45);
  doc.text(`Revisjon: ${prosjektInfo.revisjon || "–"}`, 20, 55);
  doc.text(`Dato: ${prosjektInfo.dato || "–"}`, 20, 65);
  doc.text(`Utført av: ${prosjektInfo.utfortAv || "–"}`, 20, 75);
  addFooter(1, 5);

  // Fase 1
  doc.addPage("a4", "portrait");
  drawHeader("FASE 1: Etablering av grunnlag (NS 5815:2006)");
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...navy);
  doc.text("FASE 1: Etablering av grunnlag", 14, HEADER_H + 10);
  doc.setTextColor(40, 40, 40);
  doc.setFont("helvetica", "normal");

  let y = HEADER_H + 18;
  const tableConfig = (title: string, data: GrunnlagRad[], startY: number) => {
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text(title, 14, startY);
    autoTable(doc, {
      startY: startY + 3,
      head: [["Nr", "Kode", "Beskrivelse"]],
      body: data.map((r, i) => [i + 1, r.kode, r.besk]),
      theme: "grid",
      headStyles: { fillColor: navy, textColor: [255, 255, 255] },
      styles: { fontSize: 9 },
      margin: { left: 14, right: 14 },
    });
    return (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;
  };

  y = tableConfig("Usikkerhetstyper", grunnlag.usikkerhetsTyper, y);
  y = tableConfig("Konsekvenstyper", grunnlag.konsekvensTyper, y);
  y = tableConfig("Risikoevalueringsstrategier", grunnlag.evalStrategier, y);
  tableConfig("Risikoaversjonsnivåer", grunnlag.aversjonNivaer, y);
  addFooter(2, 5);

  // Fase 2
  doc.addPage("a4", "landscape");
  drawHeader("FASE 2: Risikoidentifikasjon");
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...navy);
  doc.text("FASE 2: Risikoidentifikasjon", 14, HEADER_H + 7);
  doc.setTextColor(40, 40, 40);
  doc.setFont("helvetica", "normal");

  const kTyper = gyldigeKonsekvensTyper(grunnlag);
  const rColIndex = fase2PdfRKolonne(kTyper);

  autoTable(doc, {
    startY: HEADER_H + 14,
    head: [fase2PdfHode(kTyper)],
    body: fase2PdfRader(hendelser, kTyper),
    theme: "grid",
    headStyles: { fillColor: navy, textColor: [255, 255, 255], fontSize: 8 },
    styles: { fontSize: 8 },
    didParseCell: (data) => {
      if (data.section === "body" && data.column.index === rColIndex) {
        const h = hendelser[data.row.index];
        const celle = h ? fase2PdfRCelle(h) : null;
        if (celle) {
          data.cell.styles.fillColor = celle.fillColor;
          data.cell.styles.textColor = celle.textColor;
        }
      }
    },
    margin: { left: 14, right: 14 },
  });
  addFooter(3, 5);

  // Fase 3
  doc.addPage("a4", "portrait");
  drawHeader("FASE 3 & 4: Risikoanalyse og Risikoevaluering (NS 5815:2006)");
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...navy);
  doc.text("FASE 3 & 4: Risikoanalyse og Risikoevaluering", 14, HEADER_H + 7);
  doc.setTextColor(40, 40, 40);
  doc.setFont("helvetica", "normal");

  // Draw 5x5 matrix
  const mx = 14, my = HEADER_H + 14, cw = 20, ch = 16;
  for (let s = 5; s >= 1; s--) {
    for (let k = 1; k <= 5; k++) {
      const cx = mx + (k - 1) * cw + 16;
      const cy = my + (5 - s) * ch + 10;
      const [r, g, b] = hexTilRgb(riskSumColor(s * k));
      doc.setFillColor(r, g, b);
      doc.rect(cx, cy, cw, ch, "F");
      doc.setDrawColor(180);
      doc.rect(cx, cy, cw, ch, "S");
    }
  }

  // Axis labels
  doc.setFontSize(7);
  doc.setTextColor(60, 60, 60);
  for (let s = 5; s >= 1; s--) {
    doc.text(String(s), mx + 10, my + (5 - s) * ch + 10 + ch / 2 + 2, { align: "right" });
  }
  for (let k = 1; k <= 5; k++) {
    doc.text(String(k), mx + 16 + (k - 1) * cw + cw / 2, my + 10 + 5 * ch + 5, { align: "center" });
  }
  doc.setFontSize(8);
  doc.text("Sannsynlighet (S)", mx + 4, my + 10 + 2.5 * ch, { angle: 90, align: "center" });
  doc.text("Konsekvens (K)", mx + 16 + 2.5 * cw, my + 10 + 5 * ch + 10, { align: "center" });

  // Plot hendelser
  doc.setFontSize(7);
  doc.setTextColor(0, 0, 0);
  Object.entries(pdfCellLabels(hendelser)).forEach(([key, labels]) => {
    const [s, k] = key.split("-").map(Number);
    const cx = mx + (k - 1) * cw + 16;
    const cy = my + (5 - s) * ch + 10;
    labels.forEach((lbl, i) => {
      doc.text(lbl, cx + cw / 2, cy + 5 + i * 4, { align: "center" });
    });
  });

  // Evaluering
  const evalY = my + 10 + 5 * ch + 20;
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...navy);
  doc.text("Risikoevaluering", 14, evalY);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(40, 40, 40);
  doc.setFontSize(9);

  const ev = pdfEvalueringTekster(grunnlag, fase3);
  doc.text(ev.evaluering, 14, evalY + 7);
  doc.text(ev.aversjon, 14, evalY + 13);
  if (ev.begrunnelse) {
    doc.text(ev.begrunnelse, 14, evalY + 19, { maxWidth: pageW - 28 });
  }

  doc.setFontSize(8);
  doc.setTextColor(120);
  doc.text(
    "Metodikk (NS 5815:2006): K = max(K-verdier), R = S x K | Gronn R<=5 · Amber R 6-14 · Rod R>=15",
    14,
    pageH - 20
  );
  addFooter(4, 5);

  // Fase 4 page
  doc.addPage("a4", "landscape");
  drawHeader("FASE 4: Evaluering av Restrisiko (NS 5815:2006)");
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...navy);
  doc.text("FASE 4: Evaluering av Restrisiko", 14, HEADER_H + 8);
  doc.setTextColor(40, 40, 40);
  doc.setFont("helvetica", "normal");

  const f4TableData = fase4PdfRader(hendelser, fase4Data, kTyper);
  const f4RColIndex = fase4PdfRKolonne(kTyper);

  autoTable(doc, {
    startY: HEADER_H + 16,
    head: [fase4PdfHode(kTyper)],
    body: f4TableData,
    styles: { fontSize: 7, cellPadding: 2 },
    headStyles: { fillColor: navy, textColor: [255, 255, 255] as [number, number, number] },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    didParseCell: (data: any) => {
      // Farge må settes før cellen tegnes (didDrawCell kom for sent og ble aldri synlig)
      if (data.section === "body" && data.column.index === f4RColIndex) {
        const color = fase4PdfRFarge(f4TableData[data.row.index], kTyper);
        if (color) data.cell.styles.fillColor = color;
      }
    },
    margin: { left: 14, right: 14 },
  });

  // Delta-oversikt + Restrisiko-matrise i PDF
  const {
    sigmaRFor: sigmaRForPdf, sigmaREtter: sigmaREtterPdf, pctTotalRed: pctRedPdf, kritiskEtterCount: kritiskEtterPdf,
  } = fase4Oppsummering(hendelser, fase4Data);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const finalY = (doc as any).lastAutoTable?.finalY ?? 160;

  // Restrisiko 5x5 matrix under FASE 4-tabellen
  const rmx = 14, rcw = 20, rch = 16;
  const rmHeadY = finalY + 8;
  const rmy = rmHeadY + 4;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...navy);
  doc.text("Restrisiko – Visuell Risikomatrise (etter tiltak)", rmx, rmHeadY);
  doc.setTextColor(40, 40, 40);
  doc.setFont("helvetica", "normal");

  // Draw colored 5x5 cells
  for (let s = 5; s >= 1; s--) {
    for (let k = 1; k <= 5; k++) {
      const cx = rmx + (k - 1) * rcw + 16;
      const cy = rmy + (5 - s) * rch + 10;
      const [r2, g2, b2] = hexTilRgb(riskSumColor(s * k));
      doc.setFillColor(r2, g2, b2);
      doc.rect(cx, cy, rcw, rch, "F");
      doc.setDrawColor(180);
      doc.rect(cx, cy, rcw, rch, "S");
    }
  }

  // Axis labels for restrisiko matrix
  doc.setFontSize(7);
  doc.setTextColor(60, 60, 60);
  for (let s = 5; s >= 1; s--) {
    doc.text(String(s), rmx + 10, rmy + (5 - s) * rch + 10 + rch / 2 + 2, { align: "right" });
  }
  for (let k = 1; k <= 5; k++) {
    doc.text(String(k), rmx + 16 + (k - 1) * rcw + rcw / 2, rmy + 10 + 5 * rch + 5, { align: "center" });
  }
  doc.setFontSize(8);
  doc.text("S'", rmx + 4, rmy + 10 + 2.5 * rch, { angle: 90, align: "center" });
  doc.text("K'", rmx + 16 + 2.5 * rcw, rmy + 10 + 5 * rch + 10, { align: "center" });

  // Plot restrisiko hendelser on matrix
  doc.setFontSize(7);
  doc.setTextColor(0, 0, 0);
  Object.entries(pdfRestCellLabels(hendelser, fase4Data)).forEach(([key, labels]) => {
    const [s, k] = key.split("-").map(Number);
    const cx = rmx + (k - 1) * rcw + 16;
    const cy = rmy + (5 - s) * rch + 10;
    labels.forEach((lbl, i) => {
      doc.text(lbl, cx + rcw / 2, cy + 5 + i * 4, { align: "center" });
    });
  });

  // Summary box to the right of the matrix
  const summaryX = rmx + 16 + 5 * rcw + 20; // ~150mm from left edge
  const summaryY = rmy + 10;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...navy);
  doc.text("Risikoreduksjon totalt (Delta-R)", summaryX, summaryY);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(40, 40, 40);

  doc.text("SigmaR (for tiltak):", summaryX, summaryY + 12);
  doc.setFont("helvetica", "bold");
  doc.text(String(sigmaRForPdf), summaryX + 45, summaryY + 12);
  doc.setFont("helvetica", "normal");

  doc.text("SigmaR' (etter tiltak):", summaryX, summaryY + 20);
  doc.setFont("helvetica", "bold");
  doc.text(sigmaREtterPdf > 0 ? String(sigmaREtterPdf) : "-", summaryX + 45, summaryY + 20);
  doc.setFont("helvetica", "normal");

  doc.text("% Reduksjon:", summaryX, summaryY + 28);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(0, 128, 40);
  doc.text(sigmaREtterPdf > 0 ? pctRedPdf.toFixed(0) + "%" : "-", summaryX + 45, summaryY + 28);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(40, 40, 40);

  doc.text("R'>=15 (kritisk etter):", summaryX, summaryY + 36);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(kritiskEtterPdf > 0 ? 192 : 40, kritiskEtterPdf > 0 ? 0 : 40, 40);
  doc.text(String(kritiskEtterPdf), summaryX + 45, summaryY + 36);
  doc.setTextColor(40, 40, 40);
  doc.setFont("helvetica", "normal");

  addFooter(5, 5);

  doc.save(`risikovurdering-${prosjektInfo.dato || "export"}.pdf`);
}
