/**
 * Felles rapportmal for ByggNexus (jsPDF + autoTable).
 *
 * Oppbygning: topptekst med logo · tittelblokk · prosjektboks · hovedresultat og nøkkeltall ·
 * merknader · nummererte seksjoner (tabeller, bilder, tekst) · metode, forutsetninger,
 * begrensninger og referanser · bunntekst med sidetall og ansvarsmerknad.
 *
 * Malen viser bare verdier verktøyet allerede har beregnet og formatert — den regner aldri selv.
 * Inter (OFL) lastes fra /fonts ved første eksport slik at λ, Δ, ≤, ², → osv. vises riktig.
 */
import type jsPDFType from "jspdf";
import { PDF_LOGO_DATA, PDF_LOGO_RATIO } from "./pdfLogo";

type RGB = [number, number, number];
const NAVY: RGB = [7, 27, 51];
const ORANSJE: RGB = [255, 101, 0];
const STAAL: RGB = [71, 85, 105];
const STAAL_LYS: RGB = [100, 116, 139];
const LINJE: RGB = [220, 227, 234];
const MIST: RGB = [243, 246, 248];

export interface RapportVerdi {
  label: string;
  verdi: string;
  enhet?: string;
}

export type RapportSeksjon =
  | { type: "tabell"; tittel: string; kolonner: string[]; rader: (string | number)[][]; hoyrejuster?: number[]; uthev?: number[]; fotnote?: string }
  | { type: "bilde"; tittel: string; dataUrl: string; forhold: number; maksHoyde?: number; fotnote?: string }
  | { type: "tekst"; tittel: string; avsnitt: string[] }
  | { type: "liste"; tittel: string; punkter: string[] };

export interface RapportConfig {
  /** Verktøyets navn, f.eks. «U-verdi» */
  tittel: string;
  undertittel?: string;
  standard?: string;
  prosjekt?: string;
  ansvarlig?: string;
  /** Visningsdato (dd.mm.åååå). Standard: i dag. */
  dato?: string;
  /** Ekstra felt i prosjektboksen, f.eks. konstruksjonstype */
  meta?: RapportVerdi[];
  hovedresultat?: RapportVerdi;
  nokkeltall?: RapportVerdi[];
  /** Korte merknader under resultatet (varsler, sammenligninger) */
  merknader?: string[];
  seksjoner: RapportSeksjon[];
  metode?: string[];
  forutsetninger?: string[];
  begrensninger?: string[];
  referanser?: string[];
  orientering?: "portrait" | "landscape";
  filnavn: string;
}

/* ── Font ─────────────────────────────────────────────────────────────────── */
let fontCache: { regular: string; bold: string } | null = null;

async function hentFont(url: string): Promise<string> {
  const buf = await (await fetch(url)).arrayBuffer();
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

async function registrerFont(doc: jsPDFType): Promise<string> {
  try {
    if (!fontCache) {
      const [regular, bold] = await Promise.all([hentFont("/fonts/Inter-400.ttf"), hentFont("/fonts/Inter-700.ttf")]);
      fontCache = { regular, bold };
    }
    doc.addFileToVFS("Inter-400.ttf", fontCache.regular);
    doc.addFont("Inter-400.ttf", "Inter", "normal");
    doc.addFileToVFS("Inter-700.ttf", fontCache.bold);
    doc.addFont("Inter-700.ttf", "Inter", "bold");
    return "Inter";
  } catch {
    return "helvetica"; // Reserve hvis fonten ikke kan lastes (spesialtegn kan da mangle)
  }
}

/**
 * For eksisterende, skreddersydde PDF-eksporter: laster Inter og sender alle «helvetica»-kall
 * (også fra autoTable) til Inter, slik at spesialtegn (λ, Δ, ≤, ², ✓, ⚠) vises riktig.
 * Kursiv finnes ikke i utvalget og vises som normal/fet.
 */
export async function brukInter(doc: jsPDFType): Promise<void> {
  const font = await registrerFont(doc);
  if (font !== "Inter") return;
  const original = doc.setFont.bind(doc);
  (doc as unknown as { setFont: (f: string, s?: string, w?: string | number) => jsPDFType }).setFont = (f, stil, vekt) => {
    if (f && f.toLowerCase() === "helvetica") {
      const st = (stil ?? "normal").toLowerCase();
      return original("Inter", st.includes("bold") ? "bold" : "normal", vekt);
    }
    return original(f, stil, vekt);
  };
  doc.setFont("Inter", "normal");
}

/** Dagens dato som dd.mm.åååå */
export function rapportDato(d = new Date()): string {
  return d.toLocaleDateString("nb-NO", { day: "2-digit", month: "2-digit", year: "numeric" });
}

/** Trygt filnavn: «Prosjekt_U-verdi_22-10-2026.pdf» */
export function rapportFilnavn(prosjekt: string | undefined, verktoy: string, dato = rapportDato()): string {
  const del = (s: string) => s.trim().replace(/[^a-zA-Z0-9æøåÆØÅ_-]+/g, "_").replace(/^_+|_+$/g, "");
  return [prosjekt ? del(prosjekt) : "", del(verktoy), dato.replace(/\./g, "-")].filter(Boolean).join("_") + ".pdf";
}

/* ── Rapport ──────────────────────────────────────────────────────────────── */
export async function lagRapport(cfg: RapportConfig): Promise<void> {
  const { default: jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");

  const doc = new jsPDF({ orientation: cfg.orientering ?? "portrait", unit: "mm", format: "a4", compress: true });
  const font = await registrerFont(doc);
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 16;
  const TOPP = 28;
  const BUNN = H - 22;
  const bredde = W - 2 * M;
  const dato = cfg.dato ?? rapportDato();
  let y = TOPP;

  const settFont = (stil: "normal" | "bold", str: number, farge: RGB = NAVY) => {
    doc.setFont(font, stil);
    doc.setFontSize(str);
    doc.setTextColor(...farge);
  };
  const nySide = () => { doc.addPage(); y = TOPP; };
  const plass = (h: number) => { if (y + h > BUNN) nySide(); };

  // ── Tittelblokk ──
  settFont("normal", 8, STAAL_LYS);
  doc.text("BEREGNINGSRAPPORT", M, y);
  y += 7;
  settFont("bold", 20);
  doc.text(cfg.tittel, M, y);
  y += 6;
  if (cfg.undertittel) {
    settFont("normal", 9.5, STAAL);
    const linjer = doc.splitTextToSize(cfg.undertittel, bredde);
    doc.text(linjer, M, y);
    y += linjer.length * 4.4;
  }
  y += 3;

  // ── Prosjektboks ──
  const felt: RapportVerdi[] = [
    { label: "Prosjekt", verdi: cfg.prosjekt || "—" },
    { label: "Ansvarlig", verdi: cfg.ansvarlig || "—" },
    { label: "Dato", verdi: dato },
    ...(cfg.standard ? [{ label: "Standard / metode", verdi: cfg.standard }] : []),
    ...(cfg.meta ?? []),
  ];
  const kol = cfg.orientering === "landscape" ? 4 : 2;
  const radH = 10;
  const boksH = Math.ceil(felt.length / kol) * radH + 4;
  doc.setFillColor(...MIST);
  doc.rect(M, y, bredde, boksH, "F");
  felt.forEach((f, i) => {
    const fx = M + 5 + (i % kol) * (bredde / kol);
    const fy = y + 6 + Math.floor(i / kol) * radH;
    settFont("normal", 6.5, STAAL_LYS);
    doc.text(f.label.toUpperCase(), fx, fy);
    settFont("bold", 9);
    doc.text(doc.splitTextToSize(f.verdi + (f.enhet ? ` ${f.enhet}` : ""), bredde / kol - 8)[0], fx, fy + 4.2);
  });
  y += boksH + 8;

  // ── Hovedresultat + nøkkeltall ──
  if (cfg.hovedresultat) {
    plass(28);
    const hr = cfg.hovedresultat;
    doc.setFillColor(...ORANSJE);
    doc.rect(M, y, 1.2, 17, "F");
    settFont("normal", 8, STAAL);
    doc.text(hr.label, M + 5, y + 3.5);
    settFont("bold", 24);
    doc.text(hr.verdi, M + 5, y + 14);
    if (hr.enhet) {
      const vb = doc.getTextWidth(hr.verdi);
      settFont("normal", 11, STAAL);
      doc.text(hr.enhet, M + 5 + vb + 2, y + 14);
    }
    // Nøkkeltall til høyre i celler
    const nt = cfg.nokkeltall ?? [];
    if (nt.length) {
      const startX = M + bredde * 0.42;
      const cw = (M + bredde - startX) / nt.length;
      nt.forEach((n, i) => {
        const cx = startX + i * cw;
        doc.setDrawColor(...LINJE);
        doc.setLineWidth(0.2);
        doc.line(cx, y, cx, y + 17);
        settFont("normal", 6.5, STAAL_LYS);
        doc.text(doc.splitTextToSize(n.label, cw - 5), cx + 3, y + 3.5);
        settFont("bold", 11);
        doc.text(n.verdi, cx + 3, y + 13);
        if (n.enhet) {
          const vb = doc.getTextWidth(n.verdi);
          settFont("normal", 7, STAAL);
          doc.text(n.enhet, cx + 3 + vb + 1.2, y + 13);
        }
      });
    }
    y += 24;
  } else if (cfg.nokkeltall?.length) {
    plass(20);
    const cw = bredde / cfg.nokkeltall.length;
    cfg.nokkeltall.forEach((n, i) => {
      const cx = M + i * cw;
      if (i > 0) { doc.setDrawColor(...LINJE); doc.setLineWidth(0.2); doc.line(cx, y, cx, y + 14); }
      settFont("normal", 6.5, STAAL_LYS);
      doc.text(n.label, cx + (i ? 3 : 0), y + 3.5);
      settFont("bold", 12);
      doc.text(n.verdi + (n.enhet ? ` ${n.enhet}` : ""), cx + (i ? 3 : 0), y + 11);
    });
    y += 20;
  }

  // ── Merknader ──
  if (cfg.merknader?.length) {
    for (const m of cfg.merknader) {
      settFont("normal", 8.5, STAAL);
      const linjer = doc.splitTextToSize(m, bredde - 8);
      const h = linjer.length * 4 + 4;
      plass(h + 2);
      doc.setDrawColor(...NAVY);
      doc.setLineWidth(0.5);
      doc.line(M, y, M, y + h);
      settFont("normal", 8.5, STAAL);
      doc.text(linjer, M + 4, y + 4.5);
      y += h + 3;
    }
    y += 3;
  }

  // ── Seksjoner ──
  let nr = 0;
  /** Seksjonsoverskrift; `holdSammen` er høyden som må få plass under overskriften på samme side. */
  const overskrift = (tittel: string, holdSammen = 16) => {
    plass(7 + holdSammen);
    nr++;
    settFont("bold", 11);
    doc.text(`${nr}`, M, y);
    doc.text(tittel, M + 7, y);
    doc.setDrawColor(...LINJE);
    doc.setLineWidth(0.2);
    doc.line(M, y + 2.5, M + bredde, y + 2.5);
    y += 7;
  };
  const fotnote = (t?: string) => {
    if (!t) return;
    settFont("normal", 7, STAAL_LYS);
    const linjer = doc.splitTextToSize(t, bredde);
    plass(linjer.length * 3.4 + 2);
    doc.text(linjer, M, y);
    y += linjer.length * 3.4 + 2;
  };
  const liste = (punkter: string[]) => {
    settFont("normal", 8.5, STAAL);
    for (const p of punkter) {
      const linjer = doc.splitTextToSize(p, bredde - 5);
      plass(linjer.length * 4 + 1.5);
      doc.text("–", M, y);
      doc.text(linjer, M + 4, y);
      y += linjer.length * 4 + 1.5;
    }
    y += 4;
  };

  const maalBilde = (s: { forhold: number; maksHoyde?: number }) => {
    let iw = bredde, ih = iw / s.forhold;
    const maks = s.maksHoyde ?? 80;
    if (ih > maks) { ih = maks; iw = ih * s.forhold; }
    return { iw, ih };
  };
  for (const s of cfg.seksjoner) {
    overskrift(s.tittel, s.type === "bilde" ? maalBilde(s).ih + 4 : s.type === "tabell" ? 24 : 12);
    if (s.type === "tabell") {
      const hoyre = new Set(s.hoyrejuster ?? []);
      const uthev = new Set(s.uthev ?? []);
      autoTable(doc, {
        startY: y,
        head: [s.kolonner],
        body: s.rader.map((r) => r.map(String)),
        theme: "plain",
        margin: { left: M, right: M, top: TOPP, bottom: H - BUNN },
        styles: { font, fontSize: 8, textColor: NAVY, cellPadding: { top: 1.8, bottom: 1.8, left: 2, right: 2 }, lineColor: LINJE },
        headStyles: { font, fontStyle: "bold", fontSize: 7, textColor: STAAL, fillColor: MIST, lineWidth: { bottom: 0.3 }, lineColor: NAVY },
        bodyStyles: { lineWidth: { bottom: 0.15 } },
        didParseCell: (d) => {
          if (hoyre.has(d.column.index)) d.cell.styles.halign = "right";
          if (d.section === "body" && uthev.has(d.row.index)) d.cell.styles.fontStyle = "bold";
        },
      });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- autoTable v5 eksponerer finalY kun som sideeffekt
      y = (doc as any).lastAutoTable.finalY + 3;
      fotnote(s.fotnote);
      y += 5;
    } else if (s.type === "bilde") {
      const { iw, ih } = maalBilde(s);
      plass(ih + 4);
      doc.addImage(s.dataUrl, s.dataUrl.startsWith("data:image/jpeg") ? "JPEG" : "PNG", M, y, iw, ih, undefined, "FAST");
      y += ih + 3;
      fotnote(s.fotnote);
      y += 5;
    } else if (s.type === "tekst") {
      settFont("normal", 8.5, STAAL);
      for (const a of s.avsnitt) {
        const linjer = doc.splitTextToSize(a, bredde);
        plass(linjer.length * 4 + 2);
        doc.text(linjer, M, y);
        y += linjer.length * 4 + 2;
      }
      y += 4;
    } else {
      liste(s.punkter);
    }
  }

  // ── Metode, forutsetninger, begrensninger, referanser ──
  const avslutning: [string, string[] | undefined][] = [
    ["Beregningsmetode", cfg.metode],
    ["Forutsetninger", cfg.forutsetninger],
    ["Begrensninger", cfg.begrensninger],
    ["Referanser", cfg.referanser],
  ];
  for (const [tittel, punkter] of avslutning) {
    if (!punkter?.length) continue;
    overskrift(tittel);
    liste(punkter);
  }

  // ── Topptekst og bunntekst på alle sider ──
  const sider = doc.getNumberOfPages();
  for (let s = 1; s <= sider; s++) {
    doc.setPage(s);
    const lh = 6.5;
    doc.addImage(PDF_LOGO_DATA, "PNG", M, 9, lh * PDF_LOGO_RATIO, lh);
    settFont("bold", 10);
    doc.text("Bygg", M + lh * PDF_LOGO_RATIO + 2.5, 14);
    const bw = doc.getTextWidth("Bygg");
    doc.setTextColor(...ORANSJE);
    doc.text("Nexus", M + lh * PDF_LOGO_RATIO + 2.5 + bw, 14);
    settFont("normal", 7.5, STAAL_LYS);
    doc.text(`${cfg.tittel}  ·  ${dato}`, W - M, 14, { align: "right" });
    doc.setDrawColor(...LINJE);
    doc.setLineWidth(0.2);
    doc.line(M, 19, W - M, 19);
    doc.setFillColor(...ORANSJE);
    doc.rect(M, 18.7, 18, 0.6, "F");

    doc.line(M, H - 15, W - M, H - 15);
    settFont("normal", 6.5, STAAL_LYS);
    doc.text("Generert med ByggNexus · byggnexus.com", M, H - 10.5);
    doc.text(`Side ${s} av ${sider}`, W - M, H - 10.5, { align: "right" });
    doc.text(
      "Beregningen er veiledende og må kontrolleres av ansvarlig prosjekterende mot gjeldende regelverk og standarder.",
      M, H - 7,
    );
  }

  doc.save(cfg.filnavn);
}

/** Gjør et SVG-element om til PNG (data-URL) for bruk i rapporten. */
export async function svgTilPng(kilde: SVGSVGElement | string, skala = 2.5): Promise<{ dataUrl: string; forhold: number }> {
  const svg = typeof kilde === "string"
    ? (new DOMParser().parseFromString(
        kilde.includes("xmlns=") ? kilde : kilde.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"'),
        "image/svg+xml",
      ).documentElement as unknown as SVGSVGElement)
    : kilde;
  const vb = svg.viewBox?.baseVal;
  const w = vb?.width || svg.clientWidth, h = vb?.height || svg.clientHeight;
  const klone = svg.cloneNode(true) as SVGSVGElement;
  klone.setAttribute("width", String(w));
  klone.setAttribute("height", String(h));
  klone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  // Fonter via CSS-variabler finnes ikke i et frittstående bilde: bruk generiske familier
  klone.querySelectorAll("text").forEach((t) => {
    const ff = t.getAttribute("font-family") ?? "";
    t.setAttribute("font-family", ff.includes("mono") ? "ui-monospace, Menlo, monospace" : "Inter, Arial, sans-serif");
  });
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(klone)], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    await new Promise<void>((ok, feil) => { img.onload = () => ok(); img.onerror = feil; img.src = url; });
    const c = document.createElement("canvas");
    c.width = w * skala; c.height = h * skala;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    // JPEG på hvit bakgrunn gir en brøkdel av filstørrelsen til PNG i PDF-en
    return { dataUrl: c.toDataURL("image/jpeg", 0.92), forhold: w / h };
  } finally {
    URL.revokeObjectURL(url);
  }
}
