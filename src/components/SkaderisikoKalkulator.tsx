"use client";
import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useFirestoreDraft, type DraftStatus } from "@/hooks/useFirestoreDraft";
import { BlockMath } from "react-katex";
import "katex/dist/katex.min.css";
import { drawPDFHeader } from "@/lib/pdfUtils";

// ─── Types ────────────────────────────────────────────────────────────────────

interface GrunnlagRad {
  id: string;
  kode: string;
  besk: string;
}

interface Grunnlag {
  usikkerhetsTyper: GrunnlagRad[];
  konsekvensTyper: GrunnlagRad[];
  evalStrategier: GrunnlagRad[];
  aversjonNivaer: GrunnlagRad[];
}

interface Hendelse {
  id: string;
  prosessNr: string;
  prosessNavn: string;
  hendelseNr: string;
  arsak: string;
  usikkerhetsTyper: string[];
  sannsynlighet: number;
  konsBesk: string;
  kVerdier: Record<string, number>;   // key = konsekvenstype kode, value = 0-5
  naermereBesk: string;
  tiltak: string;
  ansvarlig: string;
  frist: string;
  visUtregning: boolean;
}

interface Fase3State {
  plotProsess: Record<string, boolean>;
  plotUsikkerhet: Record<string, boolean>;
  plotKonsekvens: Record<string, boolean>;
  evalueringValg: string;
  aversjonValg: string;
  begrunnelse: string;
}

interface ProsjektInfo {
  navn: string;
  dato: string;
  utfortAv: string;
  prosjektNr: string;
  revisjon: string;
}

interface Fase4Rad {
  hendelseId: string;  // links to Hendelse.id
  sEtter: number;      // 0 = not set, 1-5
  kEtterVerdier: Record<string, number>;  // key = konsekvenstype kode, value = 0-5
  kommentar: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function genId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function cellColor(val: number): string {
  if (val === 0) return "transparent";
  if (val === 1) return "#c6efce";
  if (val === 2) return "#ffeb9c";
  if (val === 3) return "#ffcc00";
  if (val === 4) return "#ffa500";
  return "#ff6b6b";
}

// NS 5815:2006: R = S × K — fargekoding basert på produktet
function riskSumColor(r: number): string {
  if (r <= 0) return "transparent";
  if (r <= 5) return "#00B050";   // Grønn — Lav
  if (r <= 14) return "#FFC000";  // Amber — Moderat
  return "#FF0000";               // Rød   — Høy
}

function riskSumLabel(r: number): string {
  if (r <= 0) return "–";
  if (r <= 5) return "Lav risiko";
  if (r <= 14) return "Moderat";
  return "Høy risiko";
}

// Tekstfarge på risiko-bakgrunn
function riskTextColor(r: number): string {
  return r > 5 && r <= 14 ? "#333" : "#fff";
}

// Returns K_max from a kVerdier record
function kMax(kVerdier: Record<string, number>): number {
  const vals = Object.values(kVerdier);
  return vals.length > 0 ? Math.max(0, ...vals) : 0;
}

// Returns the kode with the highest value (for matrix label)
function dominantKode(kVerdier: Record<string, number>): string {
  let best = "";
  let bestVal = 0;
  for (const [k, v] of Object.entries(kVerdier)) {
    if (v > bestVal) { bestVal = v; best = k; }
    else if (v === bestVal && v > 0) { best = best ? `${best}/${k}` : k; }
  }
  return best;
}

const STORAGE_KEY = "skaderisiko-v3";

// ─── NS 5815:2006 Standardmal ─────────────────────────────────────────────────
const NS5815_MAL: Grunnlag = {
  usikkerhetsTyper: [
    { id: "mal-u1", kode: "T", besk: "Teknisk svikt" },
    { id: "mal-u2", kode: "O", besk: "Operasjonell feil" },
    { id: "mal-u3", kode: "H", besk: "Menneskelig feil" },
    { id: "mal-u4", kode: "E", besk: "Eksterne hendelser" },
    { id: "mal-u5", kode: "Y", besk: "Ytre miljøpåvirkning" },
  ],
  konsekvensTyper: [
    { id: "mal-k1", kode: "P", besk: "Personskade / HMS" },
    { id: "mal-k2", kode: "M", besk: "Materielle skader" },
    { id: "mal-k3", kode: "Ø", besk: "Økonomi / kostnad" },
    { id: "mal-k4", kode: "YM", besk: "Ytre miljø" },
  ],
  evalStrategier: [
    { id: "mal-e1", kode: "A", besk: "Unngå — eliminer risikoen" },
    { id: "mal-e2", kode: "R", besk: "Reduser sannsynlighet" },
    { id: "mal-e3", kode: "K", besk: "Reduser konsekvens" },
    { id: "mal-e4", kode: "O", besk: "Overfør — forsikring / kontrakt" },
    { id: "mal-e5", kode: "AK", besk: "Aksepter — dokumenter begrunnelse" },
  ],
  aversjonNivaer: [
    { id: "mal-a1", kode: "L", besk: "Lav — R ≤ 5, akseptabelt" },
    { id: "mal-a2", kode: "M", besk: "Moderat — R 6–14, ALARP-vurdering" },
    { id: "mal-a3", kode: "H", besk: "Høy — R ≥ 15, uakseptabelt, tiltak påkrevd" },
  ],
};

// ─── Main Component ───────────────────────────────────────────────────────────

export default function SkaderisikoKalkulator() {
  const [aktivFase, setAktivFase] = useState<1 | 2 | 3 | 4>(1);
  const [grunnlagLastet, setGrunnlagLastet] = useState(false);
  const [grunnlag, setGrunnlag] = useState<Grunnlag>({
    usikkerhetsTyper: [],
    konsekvensTyper: [],
    evalStrategier: [],
    aversjonNivaer: [],
  });
  const [hendelser, setHendelser] = useState<Hendelse[]>([]);
  const [fase3, setFase3] = useState<Fase3State>({
    plotProsess: {},
    plotUsikkerhet: {},
    plotKonsekvens: {},
    evalueringValg: "",
    aversjonValg: "",
    begrunnelse: "",
  });
  const [prosjektInfo, setProsjektInfo] = useState<ProsjektInfo>({
    navn: "",
    dato: new Date().toISOString().slice(0, 10),
    utfortAv: "",
    prosjektNr: "",
    revisjon: "A",
  });
  const [fase4Data, setFase4Data] = useState<Record<string, Fase4Rad>>({});
  const [fase3Besøkt, setFase3Besøkt] = useState(false);
  const [visOriginalRisiko, setVisOriginalRisiko] = useState(false);
  const [fase4OpenUtregning, setFase4OpenUtregning] = useState<Record<string, boolean>>({});
  const [highlightedHendelseId, setHighlightedHendelseId] = useState<string | null>(null);
  const [hoveredLabel, setHoveredLabel] = useState<string | null>(null);
  const [fase1Error, setFase1Error] = useState("");
  const [openDropdowns, setOpenDropdowns] = useState<Record<string, boolean>>({});
  const fase2Ref = useRef<HTMLDivElement>(null);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, setUser);
    return () => unsub();
  }, []);

  const draftData = useMemo(
    () => ({ grunnlag, hendelser, fase3, fase4Data, prosjektInfo, grunnlagLastet, aktivFase, fase3Besøkt }),
    [grunnlag, hendelser, fase3, fase4Data, prosjektInfo, grunnlagLastet, aktivFase, fase3Besøkt]
  );

  const handleDraftLoad = useCallback((draft: Partial<typeof draftData>) => {
    if (draft.grunnlag) setGrunnlag(draft.grunnlag);
    if (Array.isArray(draft.hendelser)) setHendelser(draft.hendelser);
    if (draft.fase3) setFase3(draft.fase3);
    if (draft.fase4Data) setFase4Data(draft.fase4Data);
    if (draft.prosjektInfo) setProsjektInfo(draft.prosjektInfo);
    if (typeof draft.grunnlagLastet === "boolean") setGrunnlagLastet(draft.grunnlagLastet);
    if (typeof draft.fase3Besøkt === "boolean") setFase3Besøkt(draft.fase3Besøkt);
    if (draft.aktivFase === 1 || draft.aktivFase === 2 || draft.aktivFase === 3 || draft.aktivFase === 4) setAktivFase(draft.aktivFase);
  }, []);

  const draftStatus: DraftStatus = useFirestoreDraft("skaderisiko", user?.uid ?? null, draftData, handleDraftLoad);

  // ─── Load from sessionStorage ─────────────────────────────────────────────────
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        const data = JSON.parse(raw) as {
          grunnlag?: Grunnlag;
          hendelser?: (Hendelse & { kHelse?: number; kPerson?: number })[];
          fase3?: Fase3State;
          fase4Data?: Record<string, Fase4Rad & { khEtter?: number; kpEtter?: number }>;
          prosjektInfo?: ProsjektInfo;
          grunnlagLastet?: boolean;
          aktivFase?: number;
          fase3Besøkt?: boolean;
        };
        if (data.grunnlag) setGrunnlag(data.grunnlag);
        if (data.hendelser) {
          setHendelser(
            data.hendelser.map((h) => {
              // Migrate old format
              const kVerdier: Record<string, number> = h.kVerdier ?? {};
              if (!h.kVerdier) {
                if (h.kHelse) kVerdier["H"] = h.kHelse;
                if (h.kPerson) kVerdier["S"] = h.kPerson;
              }
              return { ...h, kVerdier, visUtregning: false, ansvarlig: h.ansvarlig ?? "", frist: h.frist ?? "" };
            })
          );
        }
        if (data.fase3) setFase3(data.fase3);
        if (data.fase4Data) {
          const migrated: Record<string, Fase4Rad> = {};
          for (const [id, row] of Object.entries(data.fase4Data)) {
            const kEtterVerdier: Record<string, number> = row.kEtterVerdier ?? {};
            if (!row.kEtterVerdier) {
              if (row.khEtter) kEtterVerdier["H"] = row.khEtter;
              if (row.kpEtter) kEtterVerdier["S"] = row.kpEtter;
            }
            migrated[id] = { ...row, kEtterVerdier };
          }
          setFase4Data(migrated);
        }
        if (data.prosjektInfo) setProsjektInfo(data.prosjektInfo);
        if (typeof data.grunnlagLastet === "boolean") setGrunnlagLastet(data.grunnlagLastet);
        if (typeof data.fase3Besøkt === "boolean") setFase3Besøkt(data.fase3Besøkt);
        if (data.aktivFase === 1 || data.aktivFase === 2 || data.aktivFase === 3 || data.aktivFase === 4) {
          setAktivFase(data.aktivFase);
        }
      }
    } catch {
      // ignore parse errors
    }
  }, []);

  // ─── Save to sessionStorage ───────────────────────────────────────────────────
  useEffect(() => {
    try {
      sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ grunnlag, hendelser, fase3, fase4Data, prosjektInfo, grunnlagLastet, aktivFase, fase3Besøkt })
      );
    } catch {
      // ignore
    }
  }, [grunnlag, hendelser, fase3, fase4Data, prosjektInfo, grunnlagLastet, aktivFase, fase3Besøkt]);

  // ─── Grunnlag helpers ───────────────────────────────────────────────────────
  type GrunnlagKey = keyof Grunnlag;

  const addGrunnlagRad = useCallback((key: GrunnlagKey) => {
    setGrunnlag((g) => ({
      ...g,
      [key]: [...g[key], { id: genId(), kode: "", besk: "" }],
    }));
  }, []);

  const updateGrunnlagRad = useCallback(
    (key: GrunnlagKey, id: string, field: "kode" | "besk", value: string) => {
      setGrunnlag((g) => ({
        ...g,
        [key]: g[key].map((r) => (r.id === id ? { ...r, [field]: value } : r)),
      }));
    },
    []
  );

  const deleteGrunnlagRad = useCallback((key: GrunnlagKey, id: string) => {
    setGrunnlag((g) => {
      const removed = g[key].find((r) => r.id === id);
      const kode = removed?.kode ?? "";

      // Cascade: fjern kode-referanser nedover i Fase 2 og Fase 4
      if (key === "konsekvensTyper" && kode) {
        setHendelser((hs) =>
          hs.map((h) => ({
            ...h,
            kVerdier: Object.fromEntries(Object.entries(h.kVerdier).filter(([k]) => k !== kode)),
          }))
        );
        setFase4Data((prev) => {
          const result: Record<string, Fase4Rad> = {};
          for (const [hId, row] of Object.entries(prev)) {
            result[hId] = {
              ...row,
              kEtterVerdier: Object.fromEntries(Object.entries(row.kEtterVerdier).filter(([k]) => k !== kode)),
            };
          }
          return result;
        });
      }
      if (key === "usikkerhetsTyper" && kode) {
        setHendelser((hs) =>
          hs.map((h) => ({
            ...h,
            usikkerhetsTyper: h.usikkerhetsTyper.filter((k) => k !== kode),
          }))
        );
      }

      return { ...g, [key]: g[key].filter((r) => r.id !== id) };
    });
  }, []);

  // ─── Phase 1: Confirm grunnlag ──────────────────────────────────────────────
  const bekreftGrunnlag = useCallback(() => {
    const hasU = grunnlag.usikkerhetsTyper.some((r) => r.kode.trim() && r.besk.trim());
    const hasK = grunnlag.konsekvensTyper.some((r) => r.kode.trim() && r.besk.trim());
    if (!hasU || !hasK) {
      setFase1Error(
        "Du må ha minst én Usikkerhetstype og én Konsekvenstype med både kode og beskrivelse."
      );
      return;
    }
    setFase1Error("");

    // Initialize filter state — all true
    const plotProsess: Record<string, boolean> = {};
    const uniqueProc = Array.from(new Set(hendelser.map((h) => h.prosessNavn)));
    uniqueProc.forEach((p) => { plotProsess[p] = true; });

    const plotUsikkerhet: Record<string, boolean> = {};
    grunnlag.usikkerhetsTyper.forEach((r) => { if (r.kode) plotUsikkerhet[r.kode] = true; });

    const plotKonsekvens: Record<string, boolean> = {};
    grunnlag.konsekvensTyper.forEach((r) => { if (r.kode) plotKonsekvens[r.kode] = true; });

    setFase3((f) => ({ ...f, plotProsess, plotUsikkerhet, plotKonsekvens }));
    setGrunnlagLastet(true);
    setAktivFase(2);
  }, [grunnlag, hendelser]);

  // ─── Phase 2: Hendelse helpers ──────────────────────────────────────────────
  const addHendelse = useCallback(() => {
    const last = hendelser[hendelser.length - 1];
    const sameProsessHendelser = last
      ? hendelser.filter((h) => h.prosessNavn === last.prosessNavn)
      : [];
    const lastHendelseNr = sameProsessHendelser.length > 0
      ? parseInt(sameProsessHendelser[sameProsessHendelser.length - 1].hendelseNr || "0", 10)
      : 0;

    const newH: Hendelse = {
      id: genId(),
      prosessNr: last?.prosessNr ?? "1",
      prosessNavn: last?.prosessNavn ?? "",
      hendelseNr: String(lastHendelseNr + 1),
      arsak: "",
      usikkerhetsTyper: [],
      sannsynlighet: 0,
      konsBesk: "",
      kVerdier: {},
      naermereBesk: "",
      tiltak: "",
      ansvarlig: "",
      frist: "",
      visUtregning: false,
    };
    setHendelser((hs) => [...hs, newH]);

    // Ensure new prosessNavn is in filter
    if (newH.prosessNavn) {
      setFase3((f) => ({
        ...f,
        plotProsess: { ...f.plotProsess, [newH.prosessNavn]: f.plotProsess[newH.prosessNavn] ?? true },
      }));
    }
  }, [hendelser]);

  const updateHendelse = useCallback(
    <K extends keyof Hendelse>(id: string, field: K, value: Hendelse[K]) => {
      setHendelser((hs) =>
        hs.map((h) => (h.id === id ? { ...h, [field]: value } : h))
      );
      // Track new prosessNavn for filter
      if (field === "prosessNavn" && typeof value === "string") {
        setFase3((f) => ({
          ...f,
          plotProsess: { ...f.plotProsess, [value]: f.plotProsess[value] ?? true },
        }));
      }
    },
    []
  );

  const updateHendelseK = useCallback((id: string, kode: string, value: number) => {
    setHendelser((prev) =>
      prev.map((h) =>
        h.id === id
          ? { ...h, kVerdier: { ...h.kVerdier, [kode]: value } }
          : h
      )
    );
  }, []);

  const deleteHendelse = useCallback((id: string) => {
    setHendelser((hs) => hs.filter((h) => h.id !== id));
  }, []);

  const toggleUsikkerhetsType = useCallback((hendelseId: string, kode: string) => {
    setHendelser((hs) =>
      hs.map((h) => {
        if (h.id !== hendelseId) return h;
        const has = h.usikkerhetsTyper.includes(kode);
        return {
          ...h,
          usikkerhetsTyper: has
            ? h.usikkerhetsTyper.filter((k) => k !== kode)
            : [...h.usikkerhetsTyper, kode],
        };
      })
    );
  }, []);

  const toggleVisUtregning = useCallback((id: string) => {
    setHendelser((hs) =>
      hs.map((h) => (h.id === id ? { ...h, visUtregning: !h.visUtregning } : h))
    );
  }, []);

  // ─── Phase 3: filter update ─────────────────────────────────────────────────
  const syncFiltersForNewHendelser = useCallback(() => {
    const uniqueProc = Array.from(new Set(hendelser.map((h) => h.prosessNavn)));
    setFase3((f) => {
      const plotProsess = { ...f.plotProsess };
      uniqueProc.forEach((p) => { if (plotProsess[p] === undefined) plotProsess[p] = true; });
      const plotUsikkerhet = { ...f.plotUsikkerhet };
      grunnlag.usikkerhetsTyper.forEach((r) => {
        if (r.kode && plotUsikkerhet[r.kode] === undefined) plotUsikkerhet[r.kode] = true;
      });
      const plotKonsekvens = { ...f.plotKonsekvens };
      grunnlag.konsekvensTyper.forEach((r) => {
        if (r.kode && plotKonsekvens[r.kode] === undefined) plotKonsekvens[r.kode] = true;
      });
      return { ...f, plotProsess, plotUsikkerhet, plotKonsekvens };
    });
  }, [hendelser, grunnlag]);

  // ─── Nullstill ────────────────────────────────────────────────────────────────
  const nullstill = useCallback(() => {
    if (!window.confirm("Er du sikker på at du vil nullstille alle data?")) return;
    setGrunnlag({ usikkerhetsTyper: [], konsekvensTyper: [], evalStrategier: [], aversjonNivaer: [] });
    setHendelser([]);
    setFase3({ plotProsess: {}, plotUsikkerhet: {}, plotKonsekvens: {}, evalueringValg: "", aversjonValg: "", begrunnelse: "" });
    setFase4Data({});
    setProsjektInfo({ navn: "", dato: new Date().toISOString().slice(0, 10), utfortAv: "", prosjektNr: "", revisjon: "A" });
    setGrunnlagLastet(false);
    setAktivFase(1);
    try { sessionStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
  }, []);

  // ─── JSON eksport / import ────────────────────────────────────────────────────
  const eksporterJSON = useCallback(() => {
    const data = { grunnlag, hendelser, fase3, fase4Data, prosjektInfo };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `risikovurdering-${prosjektInfo.dato || "export"}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [grunnlag, hendelser, fase3, fase4Data, prosjektInfo]);

  const importJSON = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(ev.target?.result as string);
        if (data.grunnlag) setGrunnlag(data.grunnlag);
        if (Array.isArray(data.hendelser)) setHendelser(data.hendelser.map((h: Hendelse) => ({ ...h, visUtregning: false, ansvarlig: h.ansvarlig ?? "", frist: h.frist ?? "" })));
        if (data.fase3) setFase3(data.fase3);
        if (data.fase4Data) setFase4Data(data.fase4Data);
        if (data.prosjektInfo) setProsjektInfo(data.prosjektInfo);
        setGrunnlagLastet(true);
        setAktivFase(2);
      } catch {
        alert("Ugyldig JSON-fil. Kontroller at filen er eksportert fra dette verktøyet.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }, []);

  // ─── Dupliser hendelse ────────────────────────────────────────────────────────
  const duplikerHendelse = useCallback((id: string) => {
    setHendelser((hs) => {
      const idx = hs.findIndex((h) => h.id === id);
      if (idx < 0) return hs;
      const orig = hs[idx];
      const kopi: Hendelse = { ...orig, id: genId(), hendelseNr: String(parseInt(orig.hendelseNr || "0", 10) + 1), visUtregning: false };
      return [...hs.slice(0, idx + 1), kopi, ...hs.slice(idx + 1)];
    });
  }, []);

  // ─── PDF Export ─────────────────────────────────────────────────────────────
  const generatePDF = async () => {
    const { default: jsPDF } = await import("jspdf");
    const { default: autoTable } = await import("jspdf-autotable");

    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const teal = [0, 81, 71] as [number, number, number];
    const HEADER_H = 18;
    const margin = 14;
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const datoStr = prosjektInfo.dato || new Date().toLocaleDateString("nb-NO");

    // Unified teal header via shared drawPDFHeader
    const drawHeader = (title: string) => {
      drawPDFHeader(doc, title, datoStr, doc.internal.pageSize.getWidth());
    };

    const addFooter = (pageNum: number, total: number) => {
      doc.setFontSize(8);
      doc.setTextColor(120);
      doc.text(
        `Side ${pageNum} av ${total}${prosjektInfo.prosjektNr ? ` | ProsjektNr: ${prosjektInfo.prosjektNr}` : ""}${prosjektInfo.revisjon ? ` | Rev.: ${prosjektInfo.revisjon}` : ""}`,
        pageW / 2,
        pageH - 8,
        { align: "center" }
      );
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
    doc.setTextColor(...teal);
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
        headStyles: { fillColor: teal, textColor: [255, 255, 255] },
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
    doc.setTextColor(...teal);
    doc.text("FASE 2: Risikoidentifikasjon", 14, HEADER_H + 7);
    doc.setTextColor(40, 40, 40);
    doc.setFont("helvetica", "normal");

    const kTyper = grunnlag.konsekvensTyper.filter(r => r.kode.trim() && r.besk.trim());

    const fase2Head = ["PNr", "Prosess", "HNr", "Årsak", "Usikkerhetstype", "S",
      ...kTyper.map(kt => `K: ${kt.kode}`),
      "K'", "R", "Tiltak", "Ansvarlig", "Frist"];

    const fase2Body = hendelser.map((h) => {
      const kMaxVal = kMax(h.kVerdier);
      const r = h.sannsynlighet > 0 && kMaxVal > 0 ? h.sannsynlighet * kMaxVal : 0;
      return [
        h.prosessNr,
        h.prosessNavn,
        h.hendelseNr,
        h.arsak,
        h.usikkerhetsTyper.join(", "),
        h.sannsynlighet || "–",
        ...kTyper.map(kt => String(h.kVerdier[kt.kode] || "–")),
        String(kMaxVal || "–"),
        String(r || "–"),
        h.tiltak,
        h.ansvarlig || "–",
        h.frist || "–",
      ];
    });

    const rColIndex = 6 + kTyper.length + 1; // S col=5, then k cols, then K', then R

    autoTable(doc, {
      startY: HEADER_H + 14,
      head: [fase2Head],
      body: fase2Body,
      theme: "grid",
      headStyles: { fillColor: teal, textColor: [255, 255, 255], fontSize: 8 },
      styles: { fontSize: 8 },
      didParseCell: (data) => {
        if (data.section === "body" && data.column.index === rColIndex) {
          const rowIdx = data.row.index;
          const h = hendelser[rowIdx];
          if (h) {
            const kMaxVal = kMax(h.kVerdier);
            const rVal = h.sannsynlighet * kMaxVal;
            if (rVal > 0) {
              const col = riskSumColor(rVal);
              data.cell.styles.fillColor = col;
              data.cell.styles.textColor = rVal <= 12 && rVal > 5 ? "#000000" : "#ffffff";
            }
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
    doc.setTextColor(...teal);
    doc.text("FASE 3 & 4: Risikoanalyse og Risikoevaluering", 14, HEADER_H + 7);
    doc.setTextColor(40, 40, 40);
    doc.setFont("helvetica", "normal");

    // Draw 5x5 matrix
    const mx = 14, my = HEADER_H + 14, cw = 20, ch = 16;
    for (let s = 5; s >= 1; s--) {
      for (let k = 1; k <= 5; k++) {
        const cx = mx + (k - 1) * cw + 16;
        const cy = my + (5 - s) * ch + 10;
        const col = riskSumColor(s * k);
        const r = parseInt(col.slice(1, 3), 16);
        const g = parseInt(col.slice(3, 5), 16);
        const b = parseInt(col.slice(5, 7), 16);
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
    const cellLabels: Record<string, string[]> = {};
    hendelser.forEach((h) => {
      const kMaxVal = kMax(h.kVerdier);
      if (!h.sannsynlighet || !kMaxVal) return;
      const cellKey = `${h.sannsynlighet}-${kMaxVal}`;
      const label = `${h.prosessNr}:${h.hendelseNr}`;
      if (!cellLabels[cellKey]) cellLabels[cellKey] = [];
      cellLabels[cellKey].push(label);
    });
    Object.entries(cellLabels).forEach(([key, labels]) => {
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
    doc.setTextColor(...teal);
    doc.text("Risikoevaluering", 14, evalY);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(40, 40, 40);
    doc.setFontSize(9);

    const evalRow = grunnlag.evalStrategier.find((r) => r.kode === fase3.evalueringValg);
    const aversRow = grunnlag.aversjonNivaer.find((r) => r.kode === fase3.aversjonValg);
    doc.text(`Evalueringsstrategi: ${evalRow ? `${evalRow.kode} – ${evalRow.besk}` : "Ikke valgt"}`, 14, evalY + 7);
    doc.text(`Risikoaversjon: ${aversRow ? `${aversRow.kode} – ${aversRow.besk}` : "Ikke valgt"}`, 14, evalY + 13);
    if (fase3.begrunnelse) {
      doc.text(`Begrunnelse: ${fase3.begrunnelse}`, 14, evalY + 19, { maxWidth: pageW - 28 });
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
    doc.setTextColor(...teal);
    doc.text("FASE 4: Evaluering av Restrisiko", 14, HEADER_H + 8);
    doc.setTextColor(40, 40, 40);
    doc.setFont("helvetica", "normal");

    const fase4Head = ["Nr", "Prosess", "Hendelse", "S'",
      ...kTyper.map(kt => `K': ${kt.kode}`),
      "K'", "R'", "ΔR", "%Red", "Status", "Kommentar"];

    const f4TableData = hendelser.map((h) => {
      const f4 = fase4Data[h.id];
      const kMaxFor = kMax(h.kVerdier);
      const rFor = h.sannsynlighet * kMaxFor;
      if (!f4 || f4.sEtter === 0) return [
        `${h.prosessNr}:${h.hendelseNr}`, h.prosessNavn, h.arsak.slice(0, 40),
        "–",
        ...kTyper.map(() => "–"),
        "–", "–", "–", "–", "Ikke vurdert", f4?.kommentar || "",
      ];
      const kMaxEtter = kMax(f4.kEtterVerdier);
      const rEtter = f4.sEtter * kMaxEtter;
      const deltaR = rFor - rEtter;
      const pct = rFor > 0 ? ((deltaR / rFor) * 100).toFixed(0) + "%" : "–";
      return [
        `${h.prosessNr}:${h.hendelseNr}`, h.prosessNavn, h.arsak.slice(0, 40),
        String(f4.sEtter),
        ...kTyper.map(kt => String(f4.kEtterVerdier[kt.kode] || "–")),
        String(kMaxEtter), String(rEtter),
        deltaR > 0 ? `- ${deltaR}` : deltaR < 0 ? `+ ${Math.abs(deltaR)}` : "0",
        pct, riskSumLabel(rEtter), f4.kommentar,
      ];
    });

    const f4RColIndex = 4 + kTyper.length + 1; // Nr,Prosess,Hendelse,S' = 4 base cols, then k cols, then K', then R'

    autoTable(doc, {
      startY: HEADER_H + 16,
      head: [fase4Head],
      body: f4TableData,
      styles: { fontSize: 7, cellPadding: 2 },
      headStyles: { fillColor: [0, 81, 71] as [number, number, number], textColor: [255, 255, 255] as [number, number, number] },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      didDrawCell: (data: any) => {
        if (data.section === "body" && data.column.index === f4RColIndex) {
          const rowData = f4TableData[data.row.index];
          const s = parseFloat(rowData[3] as string);
          const kIdx = 4 + kTyper.length;
          const k = parseFloat(rowData[kIdx] as string);
          if (!isNaN(s) && !isNaN(k) && s > 0) {
            const rProd = s * k;
            const color = rProd <= 5 ? [0, 176, 80] : rProd <= 12 ? [255, 192, 0] : [255, 0, 0];
            data.cell.styles.fillColor = color;
          }
        }
      },
      margin: { left: 14, right: 14 },
    });

    // Delta-oversikt + Restrisiko-matrise i PDF
    const sigmaRForPdf = hendelser.reduce((s, h) => s + h.sannsynlighet * kMax(h.kVerdier), 0);
    const sigmaREtterPdf = hendelser.reduce((s, h) => {
      const f4 = fase4Data[h.id];
      return s + (f4?.sEtter ? f4.sEtter * kMax(f4.kEtterVerdier) : 0);
    }, 0);
    const deltaRPdf = sigmaRForPdf - sigmaREtterPdf;
    const pctRedPdf = sigmaRForPdf > 0 ? (deltaRPdf / sigmaRForPdf) * 100 : 0;
    const kritiskEtterPdf = hendelser.filter((h) => {
      const f4 = fase4Data[h.id];
      return f4?.sEtter && f4.sEtter * kMax(f4.kEtterVerdier) >= 15;
    }).length;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const finalY = (doc as any).lastAutoTable?.finalY ?? 160;

    // Restrisiko 5x5 matrix under FASE 4-tabellen
    const rmx = 14, rcw = 20, rch = 16;
    const rmHeadY = finalY + 8;
    const rmy = rmHeadY + 4;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(...teal);
    doc.text("Restrisiko – Visuell Risikomatrise (etter tiltak)", rmx, rmHeadY);
    doc.setTextColor(40, 40, 40);
    doc.setFont("helvetica", "normal");

    // Draw colored 5x5 cells
    for (let s = 5; s >= 1; s--) {
      for (let k = 1; k <= 5; k++) {
        const cx = rmx + (k - 1) * rcw + 16;
        const cy = rmy + (5 - s) * rch + 10;
        const col = riskSumColor(s * k);
        const r2 = parseInt(col.slice(1, 3), 16);
        const g2 = parseInt(col.slice(3, 5), 16);
        const b2 = parseInt(col.slice(5, 7), 16);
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
    const restCellLabels: Record<string, string[]> = {};
    hendelser.forEach((h) => {
      const f4 = fase4Data[h.id];
      if (!f4?.sEtter) return;
      const kMaxEtter = kMax(f4.kEtterVerdier);
      if (!kMaxEtter) return;
      const cellKey = `${f4.sEtter}-${kMaxEtter}`;
      const label = `${h.prosessNr}:${h.hendelseNr}`;
      if (!restCellLabels[cellKey]) restCellLabels[cellKey] = [];
      restCellLabels[cellKey].push(label);
    });
    Object.entries(restCellLabels).forEach(([key, labels]) => {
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
    doc.setTextColor(...teal);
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
  };

  // ─── Styles ──────────────────────────────────────────────────────────────────
  const sectionHeader: React.CSSProperties = {
    color: "#c00000",
    fontWeight: 700,
    fontSize: "1.25rem",
    fontFamily: "Manrope, sans-serif",
    marginBottom: "1rem",
    marginTop: "0.5rem",
  };

  const tableStyle: React.CSSProperties = {
    borderCollapse: "collapse",
    width: "100%",
    fontFamily: "Manrope, sans-serif",
    fontSize: "0.85rem",
  };

  const thStyle: React.CSSProperties = {
    backgroundColor: "#fff9c4",
    border: "1px solid #e0e0a0",
    padding: "6px 8px",
    textAlign: "left",
    fontWeight: 700,
    fontSize: "0.82rem",
  };

  const tdStyle: React.CSSProperties = {
    backgroundColor: "#fffff0",
    border: "1px solid #e0e0a0",
    padding: "4px 6px",
    verticalAlign: "middle",
  };

  const inputInCell: React.CSSProperties = {
    background: "transparent",
    border: "none",
    outline: "none",
    width: "100%",
    fontFamily: "Manrope, sans-serif",
    fontSize: "0.82rem",
    padding: "2px 0",
  };

  const tealBtn: React.CSSProperties = {
    background: "#005147",
    color: "#fff",
    border: "none",
    borderRadius: "0.75rem",
    padding: "0.75rem 2.5rem",
    fontFamily: "Manrope, sans-serif",
    fontWeight: 700,
    fontSize: "0.95rem",
    cursor: "pointer",
  };

  const smallTealBtn: React.CSSProperties = {
    background: "#005147",
    color: "#fff",
    border: "none",
    borderRadius: "0.5rem",
    padding: "0.3rem 0.8rem",
    fontFamily: "Manrope, sans-serif",
    fontSize: "0.78rem",
    cursor: "pointer",
    display: "inline-flex",
    alignItems: "center",
    gap: "0.25rem",
  };

  const iconBtn: React.CSSProperties = {
    background: "transparent",
    border: "none",
    cursor: "pointer",
    padding: "2px 4px",
    borderRadius: "4px",
    color: "#888",
    display: "inline-flex",
    alignItems: "center",
  };

  const iconStyle: React.CSSProperties = {
    fontSize: "1.1rem",
    lineHeight: 1,
    userSelect: "none",
  };

  // ─── Render: Grunnlag table ─────────────────────────────────────────────────
  const renderGrunnlagTable = (
    key: GrunnlagKey,
    title: string
  ) => {
    const rows = grunnlag[key];
    return (
      <div style={{ marginBottom: "1rem" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: "0.4rem",
          }}
        >
          <span style={{ fontWeight: 700, fontSize: "0.9rem", fontFamily: "Manrope, sans-serif" }}>
            {title}
          </span>
          <button style={smallTealBtn} onClick={() => addGrunnlagRad(key)}>
            <span className="material-symbols-outlined" style={{ fontSize: "0.9rem" }}>
              add
            </span>
            Legg til rad
          </button>
        </div>
        <table style={tableStyle}>
          <thead>
            <tr>
              <th style={{ ...thStyle, width: "36px", textAlign: "center" }}>Nr</th>
              <th style={{ ...thStyle, width: "90px" }}>Kode</th>
              <th style={thStyle}>Beskrivelse</th>
              <th style={{ ...thStyle, width: "36px" }}></th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={4} style={{ ...tdStyle, textAlign: "center", color: "#aaa", fontStyle: "italic" }}>
                  Ingen rader ennå
                </td>
              </tr>
            )}
            {rows.map((row, idx) => (
              <tr key={row.id}>
                <td style={{ ...tdStyle, textAlign: "center", fontWeight: 600 }}>{idx + 1}</td>
                <td style={tdStyle}>
                  <input
                    className="input-field"
                    style={inputInCell}
                    value={row.kode}
                    placeholder="Kode"
                    onChange={(e) => updateGrunnlagRad(key, row.id, "kode", e.target.value)}
                  />
                </td>
                <td style={tdStyle}>
                  <input
                    className="input-field"
                    style={inputInCell}
                    value={row.besk}
                    placeholder="Beskrivelse"
                    onChange={(e) => updateGrunnlagRad(key, row.id, "besk", e.target.value)}
                  />
                </td>
                <td style={tdStyle}>
                  <button
                    style={iconBtn}
                    title="Slett rad"
                    onClick={() => deleteGrunnlagRad(key, row.id)}
                    onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.color = "#c00000"; }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.color = "#888"; }}
                  >
                    <span className="material-symbols-outlined" style={iconStyle}>delete</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  // ─── Render: Stepper ────────────────────────────────────────────────────────
  const renderStepper = () => {
    const steps = [
      { num: 1 as const, label: "Grunnlag" },
      { num: 2 as const, label: "Identifikasjon" },
      { num: 3 as const, label: "Analyse & Evaluering" },
      { num: 4 as const, label: "Restrisiko" },
    ];
    const isLocked = (n: 1 | 2 | 3 | 4) => {
      if (n === 2) return !grunnlagLastet;
      if (n === 3) return !grunnlagLastet || hendelser.length === 0;
      if (n === 4) return !grunnlagLastet || hendelser.length === 0;
      return false;
    };
    const isCompleted = (n: 1 | 2 | 3 | 4) => aktivFase > n;

    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: "0",
          marginBottom: "2rem",
          flexWrap: "wrap",
          fontFamily: "Manrope, sans-serif",
        }}
      >
        {steps.map((step, i) => {
          const locked = isLocked(step.num);
          const completed = isCompleted(step.num);
          const active = aktivFase === step.num;
          const circleColor = locked ? "#cbd5e1" : "#005147";
          const labelColor = locked ? "#94a3b8" : active ? "#005147" : "#334155";
          const canClick = !locked && !active;

          return (
            <div key={step.num} style={{ display: "flex", alignItems: "center" }}>
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: "0.4rem",
                  cursor: canClick ? "pointer" : "default",
                }}
                onClick={() => {
                  if (!locked) {
                    setAktivFase(step.num);
                  }
                }}
              >
                <div
                  style={{
                    width: "36px",
                    height: "36px",
                    borderRadius: "50%",
                    backgroundColor: circleColor,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#fff",
                    fontWeight: 700,
                    fontSize: "0.9rem",
                    boxShadow: active ? "0 0 0 3px rgba(0,81,71,0.25)" : "none",
                    transition: "box-shadow 0.2s",
                  }}
                >
                  {completed ? (
                    <span className="material-symbols-outlined" style={{ fontSize: "1.1rem", color: "#fff" }}>
                      check
                    </span>
                  ) : (
                    step.num
                  )}
                </div>
                <span
                  style={{
                    fontSize: "0.78rem",
                    fontWeight: active ? 700 : 400,
                    color: labelColor,
                    textAlign: "center",
                    maxWidth: "90px",
                  }}
                >
                  {step.label}
                </span>
              </div>
              {i < steps.length - 1 && (
                <div
                  style={{
                    width: "60px",
                    height: "2px",
                    backgroundColor: isLocked(steps[i + 1].num) ? "#cbd5e1" : "#005147",
                    margin: "0 4px",
                    marginBottom: "22px",
                    transition: "background-color 0.3s",
                  }}
                />
              )}
            </div>
          );
        })}
      </div>
    );
  };

  // ─── Render: Phase 1 ────────────────────────────────────────────────────────
  const renderFase1 = () => (
    <div>
      <h2 style={sectionHeader}>Fase 1: Etablering av grunnlag</h2>

      {/* Project info */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr 1fr",
          gap: "1rem",
          marginBottom: "1.5rem",
          fontFamily: "Manrope, sans-serif",
        }}
      >
        {(
          [
            { field: "navn", label: "Prosjektnavn" },
            { field: "dato", label: "Dato" },
            { field: "utfortAv", label: "Utført av" },
            { field: "prosjektNr", label: "Prosjektnr." },
            { field: "revisjon", label: "Revisjon" },
          ] as { field: keyof ProsjektInfo; label: string }[]
        ).map(({ field, label }) => (
          <label key={field} style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "0.85rem" }}>
            <span style={{ fontWeight: 600, color: "#555" }}>{label}</span>
            <input
              className="input-field"
              type={field === "dato" ? "date" : "text"}
              value={prosjektInfo[field]}
              onChange={(e) => setProsjektInfo((p) => ({ ...p, [field]: e.target.value }))}
              style={{
                border: "1px solid #ccc",
                borderRadius: "6px",
                padding: "6px 10px",
                fontFamily: "Manrope, sans-serif",
                fontSize: "0.85rem",
                background: "#fffff0",
              }}
            />
          </label>
        ))}
      </div>

      {/* NS 5815:2006 standardmal-knapp */}
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "1rem" }}>
        <button
          style={{ ...smallTealBtn, background: "transparent", color: "#005147", border: "1.5px solid #005147" }}
          onClick={() => {
            const harData = grunnlag.usikkerhetsTyper.length > 0 || grunnlag.konsekvensTyper.length > 0;
            if (harData && !window.confirm("Dette erstatter eksisterende grunnlag med NS 5815:2006-mal. Fortsette?")) return;
            setGrunnlag(NS5815_MAL);
          }}
        >
          <span className="material-symbols-outlined" style={{ fontSize: "0.9rem" }}>auto_fix_high</span>
          Bruk NS 5815:2006-mal
        </button>
      </div>

      {/* 2×2 grid of tables */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: "1.5rem",
          marginBottom: "1.5rem",
        }}
      >
        {renderGrunnlagTable("usikkerhetsTyper", "Usikkerhetstyper (farekilder)")}
        {renderGrunnlagTable("konsekvensTyper", "Konsekvenstyper (risikoområder)")}
        {renderGrunnlagTable("evalStrategier", "Risikoevalueringsstrategier")}
        {renderGrunnlagTable("aversjonNivaer", "Risikoaversjonsnivåer")}
      </div>

      {fase1Error && (
        <div
          style={{
            color: "#c55a00",
            background: "#fff3e0",
            border: "1px solid #ffb74d",
            borderRadius: "8px",
            padding: "0.6rem 1rem",
            marginBottom: "1rem",
            fontFamily: "Manrope, sans-serif",
            fontSize: "0.88rem",
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
          }}
        >
          <span className="material-symbols-outlined" style={{ fontSize: "1.2rem" }}>warning</span>
          {fase1Error}
        </div>
      )}

      <div style={{ display: "flex", justifyContent: "center" }}>
        <button style={tealBtn} onClick={bekreftGrunnlag}>
          Gå til Fase 2 — Risikoidentifikasjon
        </button>
      </div>
    </div>
  );

  // ─── Render: Phase 2 reference tables ───────────────────────────────────────
  const renderReferanseTables = () => (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "1fr 1fr",
        gap: "1.5rem",
        marginBottom: "1.5rem",
      }}
    >
      {/* Sannsynlighet */}
      <div
        style={{
          background: "#fffff0",
          border: "1px solid #e0e0a0",
          borderRadius: "8px",
          padding: "0.75rem",
        }}
      >
        <div style={{ fontWeight: 700, fontSize: "0.88rem", marginBottom: "0.5rem", fontFamily: "Manrope, sans-serif" }}>
          Beskrivelse sannsynlighet
        </div>
        <table style={{ ...tableStyle, fontSize: "0.78rem" }}>
          <thead>
            <tr>
              <th style={{ ...thStyle, width: "50px" }}>Klasse</th>
              <th style={thStyle}>Sannsynlighet</th>
            </tr>
          </thead>
          <tbody>
            {[
              [1, "< 0,1% per år"],
              [2, "0,1–1% per år"],
              [3, "1–3% per år"],
              [4, "3–10% per år"],
              [5, "> 10% per år"],
            ].map(([k, v]) => (
              <tr key={k}>
                <td style={{ ...tdStyle, textAlign: "center", fontWeight: 700 }}>{k}</td>
                <td style={tdStyle}>{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Konsekvensklasser */}
      <div
        style={{
          background: "#fffff0",
          border: "1px solid #e0e0a0",
          borderRadius: "8px",
          padding: "0.75rem",
        }}
      >
        <div style={{ fontWeight: 700, fontSize: "0.88rem", marginBottom: "0.5rem", fontFamily: "Manrope, sans-serif" }}>
          Beskrivelse konsekvensklasser
        </div>
        <table style={{ ...tableStyle, fontSize: "0.75rem" }}>
          <thead>
            <tr>
              <th style={{ ...thStyle, width: "30px" }}>Kl.</th>
              <th style={thStyle}>Nedsatt helse</th>
              <th style={thStyle}>Umiddelbar personskade</th>
              <th style={thStyle}>NS 5815:2006</th>
            </tr>
          </thead>
          <tbody>
            {[
              [1, "Skader uten fravær", "Små miljøskader", "K1 = Ufarlig"],
              [2, "Fravær < 10 dager", "Miljøskader. Rest tid < 1 år", "K2 = Farlig"],
              [3, "Fravær > 10 dager", "Betydelig. Rest tid 1–3 år", "K3 = Kritisk"],
              [4, "Alvorlige skader", "Alvorlig. Rest tid 3–10 år", "K4 = Meget kritisk"],
              [5, "Dødsfall", "Rest tid > 10 år", "K5 = Katastrofal"],
            ].map(([k, a, b, c]) => (
              <tr key={k}>
                <td style={{ ...tdStyle, textAlign: "center", fontWeight: 700 }}>{k}</td>
                <td style={tdStyle}>{a}</td>
                <td style={tdStyle}>{b}</td>
                <td style={tdStyle}>{c}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  // ─── Render: Utregning accordion ─────────────────────────────────────────────
  const renderUtregning = (h: Hendelse) => {
    const gyldigeKTyper = grunnlag.konsekvensTyper.filter(r => r.kode.trim() && r.besk.trim());
    const kMaxVal = kMax(h.kVerdier);
    const s = h.sannsynlighet || 0;
    const r = s > 0 && kMaxVal > 0 ? s * kMaxVal : 0;
    const sum = s + kMaxVal;
    const color = sum > 0 ? riskSumColor(sum) : "#eee";
    const label = sum > 0 ? riskSumLabel(sum) : "–";

    const kValuesStr = gyldigeKTyper.map(kt => `K_{${kt.kode}} = ${h.kVerdier[kt.kode] || 0}`).join(", ");
    const kMaxFormula = `K = \\max(${gyldigeKTyper.map(kt => h.kVerdier[kt.kode] || 0).join(",\\,")})`;

    return (
      <tr key={`${h.id}-utregning`}>
        <td
          colSpan={12}
          style={{
            background: "rgba(0,81,71,0.04)",
            borderBottom: "2px solid #c8c800",
            padding: "0.75rem 1.25rem",
            fontFamily: "Manrope, sans-serif",
          }}
        >
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "1rem", fontSize: "0.85rem" }}>
            {/* Steg 1 */}
            <div>
              <div style={{ fontWeight: 700, color: "#005147", marginBottom: "0.25rem" }}>
                Steg 1: Dimensjonerende konsekvens
              </div>
              <div style={{ color: "#555", marginBottom: "0.3rem", fontSize: "0.78rem" }}>
                {kValuesStr}
              </div>
              <BlockMath settings={{ strict: false }} math={`${kMaxFormula} = ${kMaxVal}`} />
              <div style={{ fontSize: "0.78rem", color: "#777", fontStyle: "italic" }}>
                Vi velger den høyeste konsekvensen for å sikre konservativ vurdering.
              </div>
            </div>

            {/* Steg 2 */}
            <div>
              <div style={{ fontWeight: 700, color: "#005147", marginBottom: "0.25rem" }}>
                Steg 2: Risikoscore (NS 5815:2006)
              </div>
              <BlockMath settings={{ strict: false }} math={`R = S \\times K = ${s} \\times ${kMaxVal} = ${r}`} />
            </div>

            {/* Steg 3 */}
            <div>
              <div style={{ fontWeight: 700, color: "#005147", marginBottom: "0.25rem" }}>
                Steg 3: Fargenivå (R-skala)
              </div>
              <BlockMath settings={{ strict: false }} math={`R = ${r} \\Rightarrow \\text{${label}}`} />
              <span
                style={{
                  display: "inline-block",
                  background: color,
                  color: riskTextColor(r),
                  borderRadius: "6px",
                  padding: "2px 10px",
                  fontWeight: 700,
                  fontSize: "0.82rem",
                  marginTop: "0.25rem",
                }}
              >
                {label}
              </span>
              {h.tiltak && (
                <div style={{ marginTop: "0.4rem", fontSize: "0.8rem", color: "#444" }}>
                  <strong>Tiltak registrert:</strong> {h.tiltak}
                </div>
              )}
            </div>
          </div>
        </td>
      </tr>
    );
  };

  // ─── Render: Phase 2 main table ─────────────────────────────────────────────
  const renderFase2Table = () => {
    const validUsikkerhetsTyper = grunnlag.usikkerhetsTyper.filter((r) => r.kode && r.besk);
    const gyldigeKTyper = grunnlag.konsekvensTyper.filter(r => r.kode.trim() && r.besk.trim());

    return (
      <div style={{ overflowX: "auto", border: "1px solid #e0e0a0", borderRadius: "8px" }}>
        <table
          style={{
            ...tableStyle,
            borderCollapse: "separate",
            borderSpacing: 0,
            minWidth: "1100px",
          }}
        >
          <thead>
            <tr>
              <th style={{ ...thStyle, width: "40px", textAlign: "center", position: "sticky", left: 0, zIndex: 3 }} rowSpan={2}>
                P-Nr
              </th>
              <th style={{ ...thStyle, width: "150px", position: "sticky", left: 40, zIndex: 3, boxShadow: "2px 0 4px rgba(0,0,0,0.07)" }} rowSpan={2}>
                Prosjektprosess
              </th>
              <th style={{ ...thStyle, width: "40px", textAlign: "center" }} rowSpan={2}>
                H-Nr
              </th>
              <th style={{ ...thStyle, width: "200px" }} rowSpan={2}>
                Årsak / kilde
              </th>
              <th style={{ ...thStyle, width: "140px", textAlign: "center" }} rowSpan={2}>
                Usikkerh. type
              </th>
              <th style={{ ...thStyle, width: "55px", textAlign: "center" }} rowSpan={2}>
                S
              </th>
              {gyldigeKTyper.length > 0 ? (
                <th
                  style={{ ...thStyle, textAlign: "center" }}
                  colSpan={gyldigeKTyper.length}
                >
                  Konsekvens
                </th>
              ) : (
                <th style={{ ...thStyle, textAlign: "center" }} rowSpan={2}>
                  K
                </th>
              )}
              <th style={{ ...thStyle, width: "55px", textAlign: "center" }} rowSpan={2}>
                R
              </th>
              <th style={{ ...thStyle, width: "160px" }} rowSpan={2}>
                Besk. konsekvens
              </th>
              <th style={{ ...thStyle, width: "140px" }} rowSpan={2}>
                Tiltak
              </th>
              <th style={{ ...thStyle, width: "110px" }} rowSpan={2}>
                Ansvarlig
              </th>
              <th style={{ ...thStyle, width: "100px" }} rowSpan={2}>
                Frist
              </th>
              <th style={{ ...thStyle, width: "80px", textAlign: "center" }} rowSpan={2}>
                Handl.
              </th>
            </tr>
            {gyldigeKTyper.length > 0 && (
              <tr>
                {gyldigeKTyper.map(kt => (
                  <th key={kt.id} style={{ ...thStyle, width: 55, textAlign: "center" }}>
                    K: {kt.kode}
                    <div style={{ fontSize: "0.65rem", fontWeight: 400, color: "#888" }}>{kt.besk}</div>
                  </th>
                ))}
              </tr>
            )}
          </thead>
          <tbody>
            {hendelser.length === 0 && (
              <tr>
                <td
                  colSpan={7 + gyldigeKTyper.length}
                  style={{ ...tdStyle, textAlign: "center", color: "#aaa", fontStyle: "italic", padding: "1rem" }}
                >
                  Ingen hendelser ennå. Klikk &quot;Legg til rad&quot; for å starte.
                </td>
              </tr>
            )}
            {gyldigeKTyper.length === 0 && hendelser.length === 0 && (
              <tr>
                <td colSpan={12} style={{ ...tdStyle, textAlign: "center", color: "#999", fontStyle: "italic", padding: "0.75rem 1rem", background: "#fffde7" }}>
                  Definer konsekvenstyper i Fase 1 for å aktivere K-kolonner
                </td>
              </tr>
            )}
            {(() => {
              const rows: React.ReactNode[] = [];
              let lastProsess = "";
              hendelser.forEach((h, idx) => {
                const isNewProsess = h.prosessNavn !== lastProsess;
                if (isNewProsess) lastProsess = h.prosessNavn;

                rows.push(
                  <tr
                    key={h.id}
                    style={{
                      borderTop: isNewProsess && idx > 0 ? "2px solid #c8c800" : undefined,
                      background: highlightedHendelseId === h.id ? "rgba(0,81,71,0.08)" : undefined,
                    }}
                  >
                    {/* P-Nr */}
                    <td style={{ ...tdStyle, textAlign: "center", position: "sticky", left: 0, zIndex: 1 }}>
                      <input
                        className="input-field"
                        style={{ ...inputInCell, textAlign: "center", width: "36px" }}
                        value={h.prosessNr}
                        placeholder="Nr"
                        onChange={(e) => updateHendelse(h.id, "prosessNr", e.target.value)}
                      />
                    </td>

                    {/* Prosessnavn */}
                    <td style={{ ...tdStyle, position: "sticky", left: 40, zIndex: 1, boxShadow: "2px 0 4px rgba(0,0,0,0.05)" }}>
                      <input
                        className="input-field"
                        style={inputInCell}
                        value={h.prosessNavn}
                        placeholder="Prosessnavn…"
                        onChange={(e) => updateHendelse(h.id, "prosessNavn", e.target.value)}
                      />
                    </td>

                    {/* H-Nr */}
                    <td style={{ ...tdStyle, textAlign: "center" }}>
                      <input
                        className="input-field"
                        style={{ ...inputInCell, textAlign: "center", width: "36px" }}
                        value={h.hendelseNr}
                        onChange={(e) => updateHendelse(h.id, "hendelseNr", e.target.value)}
                      />
                    </td>

                    {/* Årsak */}
                    <td style={tdStyle}>
                      <input
                        className="input-field"
                        style={inputInCell}
                        value={h.arsak}
                        placeholder="Årsak / kilde…"
                        onChange={(e) => updateHendelse(h.id, "arsak", e.target.value)}
                      />
                    </td>

                    {/* Usikkerhetstype multi-select */}
                    <td style={{ ...tdStyle, position: "relative" }}>
                      <div
                        style={{
                          minHeight: "24px",
                          display: "flex",
                          flexWrap: "wrap",
                          gap: "3px",
                          cursor: "pointer",
                        }}
                        onClick={() =>
                          setOpenDropdowns((d) => ({ ...d, [h.id]: !d[h.id] }))
                        }
                      >
                        {h.usikkerhetsTyper.length === 0 && (
                          <span style={{ color: "#bbb", fontSize: "0.78rem" }}>Velg…</span>
                        )}
                        {h.usikkerhetsTyper.map((kode) => (
                          <span
                            key={kode}
                            style={{
                              background: "#005147",
                              color: "#fff",
                              borderRadius: "4px",
                              padding: "1px 6px",
                              fontSize: "0.72rem",
                              fontWeight: 600,
                            }}
                          >
                            {kode}
                          </span>
                        ))}
                      </div>
                      {openDropdowns[h.id] && (
                        <div
                          style={{
                            position: "absolute",
                            top: "100%",
                            left: 0,
                            zIndex: 100,
                            background: "#fff",
                            border: "1px solid #ccc",
                            borderRadius: "8px",
                            boxShadow: "0 4px 12px rgba(0,0,0,0.12)",
                            padding: "0.5rem",
                            minWidth: "180px",
                          }}
                          onMouseLeave={() =>
                            setOpenDropdowns((d) => ({ ...d, [h.id]: false }))
                          }
                        >
                          {validUsikkerhetsTyper.length === 0 && (
                            <div style={{ fontSize: "0.78rem", color: "#aaa", padding: "4px" }}>
                              Ingen typer i Fase 1
                            </div>
                          )}
                          {validUsikkerhetsTyper.map((r) => (
                            <label
                              key={r.id}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "6px",
                                padding: "3px 4px",
                                cursor: "pointer",
                                fontSize: "0.82rem",
                                borderRadius: "4px",
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={h.usikkerhetsTyper.includes(r.kode)}
                                onChange={() => toggleUsikkerhetsType(h.id, r.kode)}
                              />
                              <span style={{ fontWeight: 700, color: "#005147" }}>{r.kode}</span>
                              <span style={{ color: "#555" }}>{r.besk}</span>
                            </label>
                          ))}
                        </div>
                      )}
                    </td>

                    {/* Sannsynlighet */}
                    <td style={{ ...tdStyle, textAlign: "center" }}>
                      <select
                        value={h.sannsynlighet}
                        onChange={(e) =>
                          updateHendelse(h.id, "sannsynlighet", Number(e.target.value))
                        }
                        style={{
                          background: "transparent",
                          border: "none",
                          textAlign: "center",
                          fontFamily: "Manrope, sans-serif",
                          fontSize: "0.85rem",
                          cursor: "pointer",
                          width: "100%",
                        }}
                      >
                        <option value={0}>–</option>
                        {[1, 2, 3, 4, 5].map((v) => (
                          <option key={v} value={v}>{v}</option>
                        ))}
                      </select>
                    </td>

                    {/* Dynamic K columns */}
                    {gyldigeKTyper.length === 0 ? (
                      <td style={{ ...tdStyle, textAlign: "center", color: "#ccc", fontStyle: "italic", fontSize: "0.75rem" }}>
                        –
                      </td>
                    ) : (
                      gyldigeKTyper.map(kt => {
                        const val = h.kVerdier[kt.kode] ?? 0;
                        return (
                          <td key={kt.id} style={{ ...tdStyle, textAlign: "center", backgroundColor: val > 0 ? cellColor(val) : "#fffff0" }}>
                            <select
                              value={val}
                              onChange={e => updateHendelseK(h.id, kt.kode, Number(e.target.value))}
                              style={{ background: "transparent", border: "none", fontFamily: "Manrope,sans-serif", fontSize: "0.8125rem", width: "100%", textAlign: "center" }}
                            >
                              <option value={0}>–</option>
                              {[1,2,3,4,5].map(v => <option key={v} value={v}>{v}</option>)}
                            </select>
                          </td>
                        );
                      })
                    )}

                    {/* R-kolonne */}
                    {(() => {
                      const kMaxVal = kMax(h.kVerdier);
                      const r = h.sannsynlighet > 0 && kMaxVal > 0 ? h.sannsynlighet * kMaxVal : 0;
                      return (
                        <td style={{ ...tdStyle, textAlign: "center" }}>
                          {r > 0 ? (
                            <span style={{ display: "inline-block", background: riskSumColor(r), color: riskTextColor(r), borderRadius: "4px", padding: "1px 8px", fontWeight: 700, fontSize: "0.82rem" }}>
                              {r}
                            </span>
                          ) : "–"}
                        </td>
                      );
                    })()}

                    {/* Besk. konsekvens */}
                    <td style={tdStyle}>
                      <input
                        className="input-field"
                        style={inputInCell}
                        value={h.konsBesk}
                        placeholder="Beskriv konsekvens…"
                        onChange={(e) => updateHendelse(h.id, "konsBesk", e.target.value)}
                      />
                    </td>

                    {/* Tiltak */}
                    <td style={tdStyle}>
                      <input
                        className="input-field"
                        style={inputInCell}
                        value={h.tiltak}
                        placeholder="Tiltak…"
                        onChange={(e) => updateHendelse(h.id, "tiltak", e.target.value)}
                      />
                    </td>

                    {/* Ansvarlig */}
                    <td style={tdStyle}>
                      <input
                        className="input-field"
                        style={inputInCell}
                        value={h.ansvarlig}
                        placeholder="Ansvarlig…"
                        onChange={(e) => updateHendelse(h.id, "ansvarlig", e.target.value)}
                      />
                    </td>

                    {/* Frist */}
                    <td style={tdStyle}>
                      <input
                        className="input-field"
                        type="date"
                        style={inputInCell}
                        value={h.frist}
                        onChange={(e) => updateHendelse(h.id, "frist", e.target.value)}
                      />
                    </td>

                    {/* Actions */}
                    <td style={{ ...tdStyle, textAlign: "center" }}>
                      <div style={{ display: "flex", gap: "4px", justifyContent: "center" }}>
                        <button
                          style={iconBtn}
                          title={h.visUtregning ? "Skjul utregning" : "Vis utregning"}
                          onClick={() => toggleVisUtregning(h.id)}
                        >
                          <span className="material-symbols-outlined" style={iconStyle}>
                            {h.visUtregning ? "expand_less" : "expand_more"}
                          </span>
                        </button>
                        <button
                          style={iconBtn}
                          title="Dupliser rad"
                          onClick={() => duplikerHendelse(h.id)}
                        >
                          <span className="material-symbols-outlined" style={iconStyle}>content_copy</span>
                        </button>
                        <button
                          style={iconBtn}
                          title="Slett hendelse"
                          onClick={() => deleteHendelse(h.id)}
                          onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.color = "#c00000"; }}
                          onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.color = "#888"; }}
                        >
                          <span className="material-symbols-outlined" style={iconStyle}>delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );

                if (h.visUtregning) {
                  rows.push(renderUtregning(h));
                }
              });
              return rows;
            })()}
          </tbody>
        </table>
        {gyldigeKTyper.length === 0 && (
          <div style={{ padding: "0.6rem 1rem", background: "#fffde7", borderTop: "1px solid #e0e0a0", fontSize: "0.82rem", color: "#888", fontStyle: "italic", fontFamily: "Manrope, sans-serif" }}>
            Definer konsekvenstyper i Fase 1 for å aktivere K-kolonner
          </div>
        )}
      </div>
    );
  };

  // ─── Render: Phase 2 ────────────────────────────────────────────────────────
  const renderFase2 = () => (
    <div ref={fase2Ref}>
      <h2 style={sectionHeader}>Fase 2: Risikoidentifikasjon</h2>
      {renderReferanseTables()}
      {renderFase2Table()}
      <div style={{ display: "flex", justifyContent: "flex-start", marginTop: "1rem" }}>
        <button style={smallTealBtn} onClick={addHendelse}>
          <span className="material-symbols-outlined" style={{ fontSize: "0.9rem" }}>add</span>
          Legg til rad
        </button>
      </div>
    </div>
  );

  // ─── Render: Risk Matrix SVG (shared helper) ────────────────────────────────
  const renderRiskMatrixSvg = (
    cellLabels: Record<string, { h: Hendelse; label: string }[]>,
    onLabelClick: (h: Hendelse) => void
  ) => {
    const cellW = 60;
    const cellH = 55;
    const marginLeft = 40;
    const marginTop = 20;
    const marginBottom = 30;
    const svgW = marginLeft + 5 * cellW + 20;
    const svgH = marginTop + 5 * cellH + marginBottom;

    return (
      <svg
        width={svgW}
        height={svgH}
        style={{ fontFamily: "Manrope, sans-serif", display: "block", margin: "0 auto" }}
      >
        {/* Y-axis label */}
        <text
          x={12}
          y={marginTop + (5 * cellH) / 2}
          transform={`rotate(-90, 12, ${marginTop + (5 * cellH) / 2})`}
          textAnchor="middle"
          fontSize="11"
          fill="#555"
          fontWeight="600"
        >
          Sannsynlighet (S)
        </text>

        {/* Draw cells */}
        {[1, 2, 3, 4, 5].map((s) =>
          [1, 2, 3, 4, 5].map((k) => {
            const prod = s * k;
            const col = riskSumColor(prod);
            const row = 5 - s;
            const x = marginLeft + (k - 1) * cellW;
            const y = marginTop + row * cellH;
            return (
              <rect
                key={`${s}-${k}`}
                x={x}
                y={y}
                width={cellW}
                height={cellH}
                fill={col}
                stroke="#fff"
                strokeWidth="1"
              />
            );
          })
        )}

        {/* Y-axis S labels */}
        {[1, 2, 3, 4, 5].map((s) => {
          const row = 5 - s;
          const y = marginTop + row * cellH + cellH / 2 + 4;
          return (
            <text key={s} x={marginLeft - 8} y={y} textAnchor="middle" fontSize="12" fill="#333" fontWeight="700">
              {s}
            </text>
          );
        })}

        {/* X-axis K labels */}
        {[1, 2, 3, 4, 5].map((k) => {
          const x = marginLeft + (k - 1) * cellW + cellW / 2;
          return (
            <text key={k} x={x} y={marginTop + 5 * cellH + 18} textAnchor="middle" fontSize="12" fill="#333" fontWeight="700">
              {k}
            </text>
          );
        })}

        {/* X-axis label */}
        <text x={marginLeft + (5 * cellW) / 2} y={svgH - 4} textAnchor="middle" fontSize="11" fill="#555" fontWeight="600">
          Konsekvens (K)
        </text>

        {/* Plot labels */}
        {Object.entries(cellLabels).map(([key, items]) => {
          const [sStr, kStr] = key.split("-");
          const s = parseInt(sStr, 10);
          const k = parseInt(kStr, 10);
          const row = 5 - s;
          const cellX = marginLeft + (k - 1) * cellW;
          const cellY = marginTop + row * cellH;
          return items.map(({ h, label }, i) => (
            <g
              key={`${h.id}-label`}
              onClick={() => onLabelClick(h)}
              onMouseEnter={() => setHoveredLabel(h.id)}
              onMouseLeave={() => setHoveredLabel(null)}
              style={{ cursor: "pointer" }}
            >
              <rect
                x={cellX + 4}
                y={cellY + 5 + i * 16}
                width={label.length * 6.5 + 6}
                height={14}
                rx={3}
                fill="rgba(255,255,255,0.85)"
                stroke={hoveredLabel === h.id ? "gold" : "none"}
                strokeWidth={hoveredLabel === h.id ? 2 : 0}
              />
              <text x={cellX + 7} y={cellY + 16 + i * 16} fontSize="10" fill="#111" fontWeight="600">
                {label}
              </text>
            </g>
          ));
        })}
      </svg>
    );
  };

  // ─── Render: Risk Matrix SVG ─────────────────────────────────────────────────
  const renderRiskMatrix = () => {
    const gyldigeKTyper = grunnlag.konsekvensTyper.filter(r => r.kode.trim() && r.besk.trim());

    // Build cell labels for Fase 2 (original) data
    const buildFase2CellLabels = () => {
      const cellLabels: Record<string, { h: Hendelse; label: string }[]> = {};
      hendelser.forEach((h) => {
        if (fase3.plotProsess[h.prosessNavn] === false) return;
        const hasU =
          h.usikkerhetsTyper.length === 0 ||
          h.usikkerhetsTyper.some((k) => fase3.plotUsikkerhet[k] !== false);
        if (!hasU) return;
        const kMaxVal = kMax(h.kVerdier);
        if (!h.sannsynlighet || !kMaxVal) return;

        // konsPass: at least one of the hendelse's K types is checked
        let konsPass = false;
        for (const [kode, val] of Object.entries(h.kVerdier)) {
          if (val > 0 && fase3.plotKonsekvens[kode] !== false) {
            konsPass = true;
            break;
          }
        }
        if (gyldigeKTyper.length === 0) konsPass = true;
        if (!konsPass) return;

        const domKode = dominantKode(h.kVerdier);
        const label = `${h.prosessNr}:${h.hendelseNr}${domKode ? "-" + domKode : ""}`;
        const key = `${h.sannsynlighet}-${kMaxVal}`;
        if (!cellLabels[key]) cellLabels[key] = [];
        cellLabels[key].push({ h, label });
      });
      return cellLabels;
    };

    // Build cell labels for Fase 4 (after measures) data
    const buildFase4CellLabels = () => {
      const cellLabels: Record<string, { h: Hendelse; label: string }[]> = {};
      hendelser.forEach((h) => {
        if (fase3.plotProsess[h.prosessNavn] === false) return;
        const hasU =
          h.usikkerhetsTyper.length === 0 ||
          h.usikkerhetsTyper.some((k) => fase3.plotUsikkerhet[k] !== false);
        if (!hasU) return;

        // f4 konsPass
        let konsPassEtter = false;
        const f4 = fase4Data[h.id];
        if (!f4 || f4.sEtter === 0) return;

        for (const [kode, val] of Object.entries(f4.kEtterVerdier)) {
          if (val > 0 && fase3.plotKonsekvens[kode] !== false) {
            konsPassEtter = true;
            break;
          }
        }
        if (gyldigeKTyper.length === 0) konsPassEtter = true;
        if (!konsPassEtter) return;

        const kMaxEtterVal = kMax(f4.kEtterVerdier);
        if (!kMaxEtterVal) return;
        const domKodeEtter = dominantKode(f4.kEtterVerdier);
        const label = `${h.prosessNr}:${h.hendelseNr}${domKodeEtter ? "-" + domKodeEtter : ""}'`;
        const key = `${f4.sEtter}-${kMaxEtterVal}`;
        if (!cellLabels[key]) cellLabels[key] = [];
        cellLabels[key].push({ h, label });
      });
      return cellLabels;
    };

    const hasFase4Data = Object.values(fase4Data).some((r) => r.sEtter > 0);

    if (!hasFase4Data) {
      // Single matrix (original behavior)
      return (
        <div style={{ overflowX: "auto" }}>
          {renderRiskMatrixSvg(buildFase2CellLabels(), (h) => {
            setHighlightedHendelseId(h.id);
            fase2Ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          })}
        </div>
      );
    }

    // Dual matrices side by side
    return (
      <div style={{ display: "flex", gap: "1.5rem", flexWrap: "wrap" }}>
        <div style={{ flex: "1 1 auto", overflowX: "auto" }}>
          <div style={{ fontWeight: 700, fontSize: "0.88rem", color: "#005147", marginBottom: "0.4rem", fontFamily: "Manrope, sans-serif" }}>
            Risikobilde Før Tiltak
          </div>
          {renderRiskMatrixSvg(buildFase2CellLabels(), (h) => {
            setHighlightedHendelseId(h.id);
            fase2Ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          })}
        </div>
        <div style={{ flex: "1 1 auto", overflowX: "auto" }}>
          <div style={{ fontWeight: 700, fontSize: "0.88rem", color: "#c00000", marginBottom: "0.4rem", fontFamily: "Manrope, sans-serif" }}>
            Risikobilde Etter Tiltak
          </div>
          {renderRiskMatrixSvg(buildFase4CellLabels(), (h) => {
            setHighlightedHendelseId(h.id);
            fase2Ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          })}
        </div>
      </div>
    );
  };

  // ─── Render: Phase 3 ────────────────────────────────────────────────────────
  const renderFase3 = () => {
    const uniqueProsesser = Array.from(new Set(hendelser.map((h) => h.prosessNavn))).filter(Boolean);
    const validUsikkerhetsTyper = grunnlag.usikkerhetsTyper.filter((r) => r.kode && r.besk);
    const validKonsekvensTyper = grunnlag.konsekvensTyper.filter((r) => r.kode && r.besk);

    const filterTableStyle: React.CSSProperties = {
      width: "100%",
      borderCollapse: "collapse",
      fontSize: "0.78rem",
      fontFamily: "Manrope, sans-serif",
      marginBottom: "0.75rem",
    };

    const filterThStyle: React.CSSProperties = {
      background: "#fff9c4",
      border: "1px solid #e0e0a0",
      padding: "4px 6px",
      textAlign: "left",
      fontWeight: 700,
    };

    const filterTdStyle: React.CSSProperties = {
      background: "#fffff0",
      border: "1px solid #e0e0a0",
      padding: "3px 6px",
    };

    return (
      <div>
        <h2 style={{ ...sectionHeader, display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <span className="material-symbols-outlined" style={{ fontSize: "1.3rem", color: "#c00000" }}>warning</span>
          Fase 3: Risikoanalyse og risikoevaluering (NS 5815:2006)
        </h2>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "220px 1fr 220px",
            gap: "1.5rem",
            alignItems: "start",
          }}
        >
          {/* Left: Filter tables */}
          <div>
            {/* Prosess filter */}
            <div style={{ fontWeight: 700, fontSize: "0.82rem", marginBottom: "0.3rem", fontFamily: "Manrope, sans-serif" }}>
              Prosess
            </div>
            <table style={filterTableStyle}>
              <thead>
                <tr>
                  <th style={filterThStyle}>Nr</th>
                  <th style={filterThStyle}>Prosess</th>
                  <th style={{ ...filterThStyle, textAlign: "center" }}>Plot</th>
                </tr>
              </thead>
              <tbody>
                {uniqueProsesser.length === 0 && (
                  <tr>
                    <td colSpan={3} style={{ ...filterTdStyle, color: "#aaa", fontStyle: "italic" }}>
                      Ingen prosesser
                    </td>
                  </tr>
                )}
                {uniqueProsesser.map((name, i) => (
                  <tr key={name}>
                    <td style={filterTdStyle}>{i + 1}</td>
                    <td style={filterTdStyle}>{name}</td>
                    <td style={{ ...filterTdStyle, textAlign: "center" }}>
                      <input
                        type="checkbox"
                        checked={fase3.plotProsess[name] !== false}
                        onChange={(e) =>
                          setFase3((f) => ({
                            ...f,
                            plotProsess: { ...f.plotProsess, [name]: e.target.checked },
                          }))
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Usikkerhetstype filter */}
            <div style={{ fontWeight: 700, fontSize: "0.82rem", marginBottom: "0.3rem", fontFamily: "Manrope, sans-serif" }}>
              Usikkerhetstype
            </div>
            <table style={filterTableStyle}>
              <thead>
                <tr>
                  <th style={filterThStyle}>Kode</th>
                  <th style={filterThStyle}>Usikkerhetstype</th>
                  <th style={{ ...filterThStyle, textAlign: "center" }}>Plot</th>
                </tr>
              </thead>
              <tbody>
                {validUsikkerhetsTyper.length === 0 && (
                  <tr>
                    <td colSpan={3} style={{ ...filterTdStyle, color: "#aaa", fontStyle: "italic" }}>
                      Ingen typer
                    </td>
                  </tr>
                )}
                {validUsikkerhetsTyper.map((r) => (
                  <tr key={r.id}>
                    <td style={{ ...filterTdStyle, fontWeight: 700, color: "#005147" }}>{r.kode}</td>
                    <td style={filterTdStyle}>{r.besk}</td>
                    <td style={{ ...filterTdStyle, textAlign: "center" }}>
                      <input
                        type="checkbox"
                        checked={fase3.plotUsikkerhet[r.kode] !== false}
                        onChange={(e) =>
                          setFase3((f) => ({
                            ...f,
                            plotUsikkerhet: { ...f.plotUsikkerhet, [r.kode]: e.target.checked },
                          }))
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Konsekvenstype filter */}
            <div style={{ fontWeight: 700, fontSize: "0.82rem", marginBottom: "0.3rem", fontFamily: "Manrope, sans-serif" }}>
              Konsekvenstype
            </div>
            <table style={filterTableStyle}>
              <thead>
                <tr>
                  <th style={filterThStyle}>Kode</th>
                  <th style={filterThStyle}>Konsekvenstype</th>
                  <th style={{ ...filterThStyle, textAlign: "center" }}>Plot</th>
                </tr>
              </thead>
              <tbody>
                {validKonsekvensTyper.length === 0 && (
                  <tr>
                    <td colSpan={3} style={{ ...filterTdStyle, color: "#aaa", fontStyle: "italic" }}>
                      Ingen typer
                    </td>
                  </tr>
                )}
                {validKonsekvensTyper.map((r) => (
                  <tr key={r.id}>
                    <td style={{ ...filterTdStyle, fontWeight: 700, color: "#723521" }}>{r.kode}</td>
                    <td style={filterTdStyle}>{r.besk}</td>
                    <td style={{ ...filterTdStyle, textAlign: "center" }}>
                      <input
                        type="checkbox"
                        checked={fase3.plotKonsekvens[r.kode] !== false}
                        onChange={(e) =>
                          setFase3((f) => ({
                            ...f,
                            plotKonsekvens: { ...f.plotKonsekvens, [r.kode]: e.target.checked },
                          }))
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Center: Matrix */}
          <div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: "0.75rem",
              }}
            >
              <div>
                <div
                  style={{
                    fontWeight: 700,
                    fontSize: "1.05rem",
                    color: "#005147",
                    fontFamily: "Manrope, sans-serif",
                  }}
                >
                  Risikomatrise
                </div>
                <div style={{ fontSize: "0.78rem", color: "#777", fontFamily: "Manrope, sans-serif" }}>
                  {(() => {
                    const activeProc = uniqueProsesser.filter((p) => fase3.plotProsess[p] !== false);
                    return `Viser ${activeProc.length} av ${uniqueProsesser.length} prosesser`;
                  })()}
                </div>
              </div>
              <button
                style={{
                  background: "transparent",
                  color: "#005147",
                  border: "1.5px solid #005147",
                  borderRadius: "0.5rem",
                  padding: "0.3rem 0.8rem",
                  fontFamily: "Manrope, sans-serif",
                  fontSize: "0.78rem",
                  cursor: "pointer",
                  fontWeight: 600,
                }}
                onClick={syncFiltersForNewHendelser}
              >
                Synkroniser filter
              </button>
            </div>

            {/* Legende — NS 5815:2006 */}
            <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", marginBottom: "0.75rem" }}>
              {[
                { col: "#00B050", label: "Lav  R ≤ 5" },
                { col: "#FFC000", label: "Moderat  R 6–14" },
                { col: "#FF0000", label: "Høy  R ≥ 15" },
              ].map(({ col, label }) => (
                <div key={label} style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "0.72rem", fontFamily: "Manrope, sans-serif" }}>
                  <div style={{ width: "14px", height: "14px", background: col, borderRadius: "3px", border: "1px solid #ccc" }} />
                  {label}
                </div>
              ))}
            </div>

            {renderRiskMatrix()}
          </div>

          {/* Right: Evaluering */}
          <div style={{ fontFamily: "Manrope, sans-serif" }}>
            {/* Evaluering */}
            <div
              style={{
                background: "#fffff0",
                border: "1px solid #e0e0a0",
                borderRadius: "8px",
                padding: "0.75rem",
                marginBottom: "1rem",
              }}
            >
              <div style={{ fontWeight: 700, fontSize: "0.88rem", marginBottom: "0.6rem", color: "#005147" }}>
                Risikoevaluering
              </div>
              {grunnlag.evalStrategier.length === 0 ? (
                <div style={{ fontSize: "0.78rem", color: "#999", fontStyle: "italic" }}>
                  Definer strategier i Fase 1 for å aktivere dette.
                </div>
              ) : (
                grunnlag.evalStrategier.map((r) => (
                  <label
                    key={r.id}
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: "6px",
                      marginBottom: "0.4rem",
                      cursor: "pointer",
                      fontSize: "0.82rem",
                    }}
                  >
                    <input
                      type="radio"
                      name="evaluering"
                      value={r.kode}
                      checked={fase3.evalueringValg === r.kode}
                      onChange={() => setFase3((f) => ({ ...f, evalueringValg: r.kode }))}
                      style={{ marginTop: "2px", accentColor: "#005147" }}
                    />
                    <span>
                      <strong style={{ color: "#005147" }}>{r.kode}</strong>
                      {r.besk ? ` – ${r.besk}` : ""}
                    </span>
                  </label>
                ))
              )}
            </div>

            {/* Aversjon */}
            <div
              style={{
                background: "#fffff0",
                border: "1px solid #e0e0a0",
                borderRadius: "8px",
                padding: "0.75rem",
                marginBottom: "1rem",
              }}
            >
              <div style={{ fontWeight: 700, fontSize: "0.88rem", marginBottom: "0.6rem", color: "#005147" }}>
                Risikoaversjon
              </div>
              {grunnlag.aversjonNivaer.length === 0 ? (
                <div style={{ fontSize: "0.78rem", color: "#999", fontStyle: "italic" }}>
                  Definer nivåer i Fase 1 for å aktivere dette.
                </div>
              ) : (
                grunnlag.aversjonNivaer.map((r) => (
                  <label
                    key={r.id}
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: "6px",
                      marginBottom: "0.4rem",
                      cursor: "pointer",
                      fontSize: "0.82rem",
                    }}
                  >
                    <input
                      type="radio"
                      name="aversjon"
                      value={r.kode}
                      checked={fase3.aversjonValg === r.kode}
                      onChange={() => setFase3((f) => ({ ...f, aversjonValg: r.kode }))}
                      style={{ marginTop: "2px", accentColor: "#005147" }}
                    />
                    <span>
                      <strong style={{ color: "#723521" }}>{r.kode}</strong>
                      {r.besk ? ` – ${r.besk}` : ""}
                    </span>
                  </label>
                ))
              )}
            </div>

            {/* Begrunnelse */}
            <div
              style={{
                background: "#fffff0",
                border: "1px solid #e0e0a0",
                borderRadius: "8px",
                padding: "0.75rem",
              }}
            >
              <label
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "6px",
                  fontSize: "0.85rem",
                  fontWeight: 700,
                  color: "#005147",
                }}
              >
                Begrunnelse
                <textarea
                  rows={3}
                  value={fase3.begrunnelse}
                  onChange={(e) => setFase3((f) => ({ ...f, begrunnelse: e.target.value }))}
                  style={{
                    background: "#fffff0",
                    border: "1px solid #e0e0a0",
                    borderRadius: "6px",
                    padding: "6px 8px",
                    fontFamily: "Manrope, sans-serif",
                    fontSize: "0.82rem",
                    resize: "vertical",
                    color: "#333",
                    fontWeight: 400,
                  }}
                  placeholder="Begrunn risikovurderingen…"
                />
              </label>
            </div>
          </div>
        </div>

        {/* Rapporten genereres fra topplinjens knapp */}
      </div>
    );
  };

  // ─── Fase 4: update helpers ───────────────────────────────────────────────────
  const updateFase4 = (hendelseId: string, field: "sEtter" | "kommentar" | "kEtterVerdier", value: string | number | Record<string, number>) => {
    setFase4Data((prev) => {
      const existing: Fase4Rad = prev[hendelseId] ?? {
        hendelseId,
        sEtter: 0,
        kEtterVerdier: {},
        kommentar: "",
      };
      return { ...prev, [hendelseId]: { ...existing, [field]: value } };
    });
  };

  // New helper for updating a single K value in Fase 4
  const updateFase4K = (hendelseId: string, kode: string, value: number) => {
    setFase4Data((prev) => {
      const existing: Fase4Rad = prev[hendelseId] ?? {
        hendelseId,
        sEtter: 0,
        kEtterVerdier: {},
        kommentar: "",
      };
      return {
        ...prev,
        [hendelseId]: {
          ...existing,
          kEtterVerdier: { ...existing.kEtterVerdier, [kode]: value },
        },
      };
    });
  };

  // ─── Render: Phase 4 ────────────────────────────────────────────────────────
  const renderFase4 = () => {
    const gyldigeKTyper = grunnlag.konsekvensTyper.filter(r => r.kode.trim() && r.besk.trim());
    const f4Rows = hendelser.map((h) => fase4Data[h.id]).filter(Boolean) as Fase4Rad[];
    const greenCount = f4Rows.filter(
      (r) => r.sEtter > 0 && r.sEtter * kMax(r.kEtterVerdier) <= 5
    ).length;
    const yellowCount = f4Rows.filter((r) => {
      const rP = r.sEtter * kMax(r.kEtterVerdier);
      return r.sEtter > 0 && rP >= 6 && rP <= 14;
    }).length;
    const redCount = f4Rows.filter(
      (r) => r.sEtter > 0 && r.sEtter * kMax(r.kEtterVerdier) >= 15
    ).length;

    // Delta-oversikt totals
    const sigmaRFor = hendelser.reduce((sum, h) => sum + h.sannsynlighet * kMax(h.kVerdier), 0);
    const sigmaREtter = hendelser.reduce((sum, h) => {
      const f4 = fase4Data[h.id];
      return sum + (f4?.sEtter ? f4.sEtter * kMax(f4.kEtterVerdier) : 0);
    }, 0);
    const deltaTotal = sigmaRFor - sigmaREtter;
    const pctTotalRed = sigmaRFor > 0 ? (deltaTotal / sigmaRFor) * 100 : 0;
    const kritiskEtterCount = hendelser.filter((h) => {
      const f4 = fase4Data[h.id];
      return f4?.sEtter && f4.sEtter * kMax(f4.kEtterVerdier) >= 15;
    }).length;

    return (
      <div>
        <h2 style={{ color: "#c00000", fontWeight: 700, fontSize: "1.375rem", marginBottom: "1.5rem" }}>
          Fase 4: Restrisiko etter tiltak
        </h2>

        {/* Summary cards */}
        <div style={{ display: "flex", gap: "1rem", marginBottom: "1.5rem", flexWrap: "wrap" }}>
          <div style={{ flex: 1, minWidth: 140, background: "#e8f5e9", borderRadius: "0.75rem", padding: "1rem", border: "1px solid #a5d6a7" }}>
            <div style={{ fontSize: "1.5rem", fontWeight: 800, color: "#1b5e20" }}>{greenCount}</div>
            <div style={{ fontSize: "0.8125rem", color: "#2e7d32", fontWeight: 600 }}>🟢 Lav / Akseptabel</div>
            <div style={{ fontSize: "0.7rem", color: "#388e3c" }}>R&apos; = S&apos; × K&apos; ≤ 5</div>
          </div>
          <div style={{ flex: 1, minWidth: 140, background: "#fffde7", borderRadius: "0.75rem", padding: "1rem", border: "1px solid #fff176" }}>
            <div style={{ fontSize: "1.5rem", fontWeight: 800, color: "#f57f17" }}>{yellowCount}</div>
            <div style={{ fontSize: "0.8125rem", color: "#f9a825", fontWeight: 600 }}>🟡 Moderat</div>
            <div style={{ fontSize: "0.7rem", color: "#f9a825" }}>R&apos; = S&apos; × K&apos; = 6–14</div>
          </div>
          <div style={{ flex: 1, minWidth: 140, background: "#ffebee", borderRadius: "0.75rem", padding: "1rem", border: redCount > 0 ? "2px solid #ef5350" : "1px solid #ef9a9a" }}>
            <div style={{ fontSize: "1.5rem", fontWeight: 800, color: "#c62828" }}>{redCount}</div>
            <div style={{ fontSize: "0.8125rem", color: "#c62828", fontWeight: 600 }}>🔴 Kritisk</div>
            <div style={{ fontSize: "0.7rem", color: "#c62828" }}>R&apos; = S&apos; × K&apos; ≥ 15 (NS 5815:2006)</div>
          </div>
        </div>

        {/* ALARP warning */}
        {redCount > 0 && (
          <div style={{ background: "#fff3e0", border: "1.5px solid #ff9800", borderRadius: "0.75rem", padding: "0.875rem 1.25rem", marginBottom: "1.5rem", display: "flex", gap: "0.75rem", alignItems: "flex-start" }}>
            <span className="material-symbols-outlined" style={{ color: "#e65100", fontSize: "1.25rem", flexShrink: 0, marginTop: "0.1rem" }}>warning</span>
            <div>
              <div style={{ fontWeight: 700, color: "#bf360c", fontSize: "0.875rem" }}>ALARP: {redCount} hendelse(r) med kritisk restrisiko</div>
              <div style={{ fontSize: "0.8125rem", color: "#bf360c", marginTop: "0.25rem" }}>Ytterligere tiltak må vurderes. Begrunnelse kreves i kommentarfeltet for røde rader.</div>
            </div>
          </div>
        )}

        {/* Delta-oversikt */}
        {sigmaRFor > 0 && (
          <div style={{ background: "#f0fdf4", border: "1.5px solid #86efac", borderRadius: "0.75rem", padding: "1rem 1.25rem", marginBottom: "1.5rem" }}>
            <div style={{ fontWeight: 700, color: "#166534", fontSize: "0.875rem", marginBottom: "0.625rem" }}>
              ΔR – Risikoreduksjon (totalt)
            </div>
            <div style={{ display: "flex", gap: "1.5rem", flexWrap: "wrap", fontSize: "0.8125rem" }}>
              <span><strong>ΣR (før):</strong> {sigmaRFor}</span>
              <span><strong>ΣR&apos; (etter):</strong> {sigmaREtter > 0 ? sigmaREtter : "–"}</span>
              <span><strong>Reduksjon:</strong> {sigmaREtter > 0 ? `${pctTotalRed.toFixed(0)}%` : "–"}</span>
              <span style={{ color: kritiskEtterCount > 0 ? "#c62828" : "#166534", fontWeight: 700 }}>
                <strong>R&apos; ≥ 15 (kritisk):</strong> {kritiskEtterCount}
              </span>
            </div>
          </div>
        )}

        {/* Toggle original risk */}
        <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1rem", cursor: "pointer", fontSize: "0.8125rem", color: "#334155" }}>
          <input type="checkbox" checked={visOriginalRisiko} onChange={(e) => setVisOriginalRisiko(e.target.checked)} />
          Vis opprinnelig risiko (før tiltak) som referanse
        </label>

        {/* Main table */}
        <div style={{ overflowX: "auto", border: "1px solid #e0e0a0", borderRadius: "8px" }}>
          <table style={{ ...tableStyle, borderCollapse: "separate", borderSpacing: 0, minWidth: "1200px" }}>
            <thead>
              <tr>
                <th style={{ ...thStyle, width: 50, textAlign: "center", position: "sticky", left: 0, zIndex: 3 }}>Nr</th>
                <th style={{ ...thStyle, width: 140, position: "sticky", left: 50, zIndex: 3, boxShadow: "2px 0 4px rgba(0,0,0,0.07)" }}>Prosjektprosess</th>
                <th style={{ ...thStyle, width: 200 }}>Hendelse / Årsak</th>
                <th style={{ ...thStyle, width: 55, textAlign: "center" }}>S&apos;</th>
                {gyldigeKTyper.map(kt => (
                  <th key={kt.id} style={{ ...thStyle, width: 55, textAlign: "center" }}>
                    K&apos;: {kt.kode}
                  </th>
                ))}
                <th style={{ ...thStyle, width: 55, textAlign: "center" }}>K&apos;</th>
                <th style={{ ...thStyle, width: 55, textAlign: "center" }}>R&apos;</th>
                <th style={{ ...thStyle, width: 55, textAlign: "center" }}>ΔR</th>
                <th style={{ ...thStyle, width: 60, textAlign: "center" }}>% Red.</th>
                <th style={{ ...thStyle, width: 90, textAlign: "center" }}>Status</th>
                <th style={{ ...thStyle }}>Kommentar</th>
              </tr>
            </thead>
            <tbody>
              {hendelser.length === 0 && (
                <tr>
                  <td colSpan={8 + gyldigeKTyper.length} style={{ ...tdStyle, textAlign: "center", color: "#aaa", fontStyle: "italic", padding: "1rem" }}>
                    Ingen hendelser i Fase 2.
                  </td>
                </tr>
              )}
              {hendelser.map((h) => {
                const f4 = fase4Data[h.id];
                const kMaxFor = kMax(h.kVerdier);
                const rFor = h.sannsynlighet * kMaxFor;
                const kMaxEtter = kMax(f4?.kEtterVerdier ?? {});
                const rEtter = (f4?.sEtter || 0) * kMaxEtter;
                const deltaR = f4?.sEtter ? rFor - rEtter : null;
                const pctRed = deltaR !== null && rFor > 0 ? (deltaR / rFor) * 100 : null;
                const statusLabel = f4?.sEtter ? riskSumLabel(rEtter) : "–";
                const statusColor = f4?.sEtter ? riskSumColor(rEtter) : "#eee";
                const isKritisk = f4?.sEtter && rEtter >= 15;
                const openUtregning = !!fase4OpenUtregning[h.id];

                return (
                  <React.Fragment key={h.id}>
                    <tr>
                      <td style={{ ...tdStyle, textAlign: "center", fontWeight: 700, position: "sticky", left: 0, zIndex: 1 }}>
                        {h.prosessNr}:{h.hendelseNr}
                      </td>
                      <td style={{ ...tdStyle, maxWidth: 140, position: "sticky", left: 50, zIndex: 1, boxShadow: "2px 0 4px rgba(0,0,0,0.05)" }}>{h.prosessNavn}</td>
                      <td style={{ ...tdStyle, maxWidth: 200, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={h.arsak}>
                        {visOriginalRisiko && (
                          <div style={{ fontSize: "0.7rem", color: "#999", marginBottom: "2px" }}>
                            S={h.sannsynlighet} K={kMaxFor > 0 ? kMaxFor : "–"}
                          </div>
                        )}
                        {h.arsak}
                      </td>
                      {/* S' */}
                      <td style={{ ...tdStyle, textAlign: "center" }}>
                        {visOriginalRisiko && (
                          <div style={{ fontSize: "0.7rem", color: "#999" }}>{h.sannsynlighet || "–"}</div>
                        )}
                        <select
                          value={f4?.sEtter ?? 0}
                          onChange={(e) => updateFase4(h.id, "sEtter", Number(e.target.value))}
                          style={{ background: "transparent", border: "none", textAlign: "center", fontFamily: "Manrope, sans-serif", fontSize: "0.85rem", cursor: "pointer", width: "100%" }}
                        >
                          <option value={0}>–</option>
                          {[1, 2, 3, 4, 5].map((v) => <option key={v} value={v}>{v}</option>)}
                        </select>
                      </td>
                      {/* Dynamic K' columns */}
                      {gyldigeKTyper.map(kt => {
                        const val = f4?.kEtterVerdier?.[kt.kode] ?? 0;
                        const origVal = h.kVerdier[kt.kode] ?? 0;
                        return (
                          <td key={kt.id} style={{ ...tdStyle, textAlign: "center", backgroundColor: val > 0 ? cellColor(val) : "#fffff0" }}>
                            {visOriginalRisiko && (
                              <div style={{ fontSize: "0.65rem", color: "#999", marginBottom: "2px" }}>{origVal || "–"}</div>
                            )}
                            <select
                              value={val}
                              onChange={e => updateFase4K(h.id, kt.kode, Number(e.target.value))}
                              style={{ background: "transparent", border: "none", fontFamily: "Manrope,sans-serif", fontSize: "0.8125rem", width: "100%", textAlign: "center" }}
                            >
                              <option value={0}>–</option>
                              {[1,2,3,4,5].map(v => <option key={v} value={v}>{v}</option>)}
                            </select>
                          </td>
                        );
                      })}
                      {/* K' */}
                      <td style={{ ...tdStyle, textAlign: "center" }}>
                        {kMaxEtter > 0 ? (
                          <span style={{ display: "inline-block", background: cellColor(kMaxEtter), borderRadius: "4px", padding: "1px 6px", fontWeight: 700 }}>
                            {kMaxEtter}
                          </span>
                        ) : "–"}
                      </td>
                      {/* R' */}
                      <td style={{ ...tdStyle, textAlign: "center" }}>
                        {f4?.sEtter && kMaxEtter > 0 ? (
                          <span style={{ display: "inline-block", background: riskSumColor(rEtter), color: riskTextColor(rEtter), borderRadius: "4px", padding: "1px 6px", fontWeight: 700 }}>
                            {rEtter}
                          </span>
                        ) : "–"}
                      </td>
                      {/* ΔR */}
                      <td style={{ ...tdStyle, textAlign: "center", fontWeight: 700, color: deltaR === null ? "#aaa" : deltaR > 0 ? "#1b5e20" : deltaR < 0 ? "#c00000" : "#333" }}>
                        {deltaR === null ? "–" : deltaR > 0 ? `↓ ${deltaR}` : deltaR < 0 ? `↑ ${Math.abs(deltaR)}` : "0"}
                      </td>
                      {/* % Red. */}
                      <td style={{ ...tdStyle, textAlign: "center" }}>
                        {pctRed === null ? "–" : `${pctRed.toFixed(0)}%`}
                      </td>
                      {/* Status */}
                      <td style={{ ...tdStyle, textAlign: "center" }}>
                        {f4?.sEtter ? (
                          <span style={{ display: "inline-block", background: statusColor, color: riskTextColor(rEtter), borderRadius: "6px", padding: "2px 6px", fontWeight: 700, fontSize: "0.75rem" }}>
                            {statusLabel}
                          </span>
                        ) : "–"}
                      </td>
                      {/* Kommentar */}
                      <td style={{ ...tdStyle, minWidth: 140 }}>
                        <input
                          className="input-field"
                          style={{ ...inputInCell, border: isKritisk && !(f4?.kommentar?.trim()) ? "1px solid #ef5350" : "none" }}
                          value={f4?.kommentar ?? ""}
                          placeholder={isKritisk ? "Begrunnelse kreves for kritisk risiko…" : "Kommentar…"}
                          onChange={(e) => updateFase4(h.id, "kommentar", e.target.value)}
                        />
                      </td>
                    </tr>
                    {/* KaTeX utregning accordion */}
                    <tr>
                      <td colSpan={8 + gyldigeKTyper.length} style={{ ...tdStyle, paddingTop: 0, paddingBottom: "0.25rem", background: "#fafafa" }}>
                        <button
                          style={{ background: "none", border: "none", cursor: "pointer", color: "#005147", fontSize: "0.75rem", fontFamily: "Manrope, sans-serif", padding: "0 2px" }}
                          onClick={() => setFase4OpenUtregning((prev) => ({ ...prev, [h.id]: !prev[h.id] }))}
                        >
                          {openUtregning ? "▲ Skjul utregning" : "▼ Utregning"}
                        </button>
                        {openUtregning && f4?.sEtter && (
                          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: "0.75rem", padding: "0.5rem 0", fontSize: "0.82rem" }}>
                            <div>
                              <div style={{ fontWeight: 700, color: "#005147", marginBottom: "0.2rem" }}>K&apos; = max(K&apos;-verdier)</div>
                              <BlockMath settings={{ strict: false }} math={`K' = \\max(${gyldigeKTyper.map(kt => f4.kEtterVerdier[kt.kode] ?? 0).join(",\\,")}) = ${kMaxEtter}`} />
                            </div>
                            <div>
                              <div style={{ fontWeight: 700, color: "#005147", marginBottom: "0.2rem" }}>R&apos; = S&apos; × K&apos;</div>
                              <BlockMath settings={{ strict: false }} math={`R' = ${f4.sEtter} \\times ${kMaxEtter} = ${rEtter}`} />
                            </div>
                            <div>
                              <div style={{ fontWeight: 700, color: "#005147", marginBottom: "0.2rem" }}>ΔR = R − R&apos;</div>
                              <BlockMath settings={{ strict: false }} math={`\\Delta R = ${rFor} - ${rEtter} = ${rFor - rEtter}`} />
                            </div>
                            {pctRed !== null && (
                              <div>
                                <div style={{ fontWeight: 700, color: "#005147", marginBottom: "0.2rem" }}>Risikoreduksjon</div>
                                <BlockMath settings={{ strict: false }} math={`\\frac{\\Delta R}{R} = ${pctRed.toFixed(1)}\\%`} />
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  // ─── Main render ─────────────────────────────────────────────────────────────
  return (
    <div
      style={{
        fontFamily: "Manrope, sans-serif",
        maxWidth: "1400px",
        margin: "0 auto",
        padding: "1.5rem",
        background: "#fafafa",
        minHeight: "100vh",
      }}
    >
      {/* Page title */}
      <div style={{ marginBottom: "0.5rem" }}>
        <h1
          style={{
            fontSize: "1.5rem",
            fontWeight: 800,
            color: "#005147",
            margin: 0,
            fontFamily: "Manrope, sans-serif",
          }}
        >
          Risikovurdering
        </h1>
        <p
          style={{
            color: "#666",
            fontSize: "0.85rem",
            margin: "0.25rem 0 0",
            fontFamily: "Manrope, sans-serif",
          }}
        >
          Risikovurdering iht. NS 5815:2006 — 4-fase arbeidsflyt
        </p>
      </div>

      {/* Stepper */}
      {renderStepper()}

      {/* Verktøylinje */}
      <div style={{ display: "flex", gap: "0.625rem", justifyContent: "flex-end", marginBottom: "1rem", flexWrap: "wrap", alignItems: "center" }}>
        {user && draftStatus !== "idle" && (
          <span style={{ fontSize: "0.65rem", color: draftStatus === "saved" ? "#16a34a" : "#94a3b8", display: "flex", alignItems: "center", gap: "0.25rem" }}>
            <span className="material-symbols-outlined" style={{ fontSize: "13px" }}>{draftStatus === "saved" ? "cloud_done" : "cloud_sync"}</span>
            {draftStatus === "saving" ? "Lagrer…" : "Lagret"}
          </span>
        )}
        <label style={{ ...smallTealBtn, background: "transparent", color: "#005147", border: "1.5px solid #005147", cursor: "pointer" }}>
          <span className="material-symbols-outlined" style={{ fontSize: "0.9rem" }}>upload_file</span>
          Importer JSON
          <input type="file" accept=".json" style={{ display: "none" }} onChange={importJSON} />
        </label>
        <button
          style={{ ...smallTealBtn, background: "transparent", color: "#005147", border: "1.5px solid #005147", opacity: hendelser.length === 0 ? 0.5 : 1 }}
          onClick={eksporterJSON}
          disabled={hendelser.length === 0}
        >
          <span className="material-symbols-outlined" style={{ fontSize: "0.9rem" }}>download</span>
          Eksporter JSON
        </button>
        <button
          style={{ ...smallTealBtn, background: "transparent", color: "#c00000", border: "1.5px solid #c00000" }}
          onClick={nullstill}
        >
          <span className="material-symbols-outlined" style={{ fontSize: "0.9rem" }}>delete_sweep</span>
          Nullstill
        </button>
        <button
          style={{ ...smallTealBtn, opacity: hendelser.length === 0 ? 0.5 : 1 }}
          onClick={generatePDF}
          disabled={hendelser.length === 0}
          title={hendelser.length === 0 ? "Legg til hendelser i Fase 2 for å generere rapport" : ""}
        >
          <span className="material-symbols-outlined" style={{ fontSize: "0.9rem" }}>picture_as_pdf</span>
          Generer rapport
        </button>
      </div>

      {/* Phase content */}
      <div
        style={{
          background: "#fff",
          borderRadius: "12px",
          padding: "2rem",
          boxShadow: "0 2px 12px rgba(0,0,0,0.07)",
          border: "1px solid #e8e8e8",
        }}
      >
        {aktivFase === 1 && renderFase1()}
        {aktivFase === 2 && grunnlagLastet && renderFase2()}
        {aktivFase === 3 && grunnlagLastet && hendelser.length > 0 && renderFase3()}
        {aktivFase === 4 && grunnlagLastet && hendelser.length > 0 && renderFase4()}
      </div>

      {/* Mobile-only: show only active step name */}
      <style>{`
        @media (max-width: 768px) {
          .skaderisiko-stepper-full { display: none !important; }
          .skaderisiko-stepper-mobile { display: flex !important; }
        }
        @media (min-width: 769px) {
          .skaderisiko-stepper-mobile { display: none !important; }
        }
      `}</style>
    </div>
  );
}
