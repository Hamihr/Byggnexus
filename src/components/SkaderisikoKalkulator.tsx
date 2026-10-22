"use client";
import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useFirestoreDraft, type DraftStatus } from "@/hooks/useFirestoreDraft";
import { BlockMath } from "react-katex";
import "katex/dist/katex.min.css";
import { CalculatorLayout, Button, Icon, StatGrid, Stat } from "@/components/ui";
import { GuideSection, GuideFormula } from "@/components/layout/EngineeringLayout";
import {
  genId, STORAGE_KEY, NS5815_MAL, tomtGrunnlag, tomFase3, tomProsjektInfo, tomFase4Rad,
  grunnlagErGyldig, FASE1_FEILMELDING, initFilter, synkroniserFilter,
  fjernKonsekvensKodeFraHendelser, fjernKonsekvensKodeFraFase4, fjernUsikkerhetsKodeFraHendelser,
  nyHendelse, dupliserHendelse, migrerHendelser, migrerFase4Data, normaliserImporterteHendelser, fase4Oppsummering,
  type Grunnlag, type GrunnlagKey, type Hendelse, type Fase3State, type ProsjektInfo, type Fase4Rad,
} from "@/lib/beregninger/skaderisiko";
import { genererRisikoPdf } from "@/components/skaderisiko/rapportPdf";
import Fase1Grunnlag from "@/components/skaderisiko/Fase1Grunnlag";
import Fase2Identifikasjon from "@/components/skaderisiko/Fase2Identifikasjon";
import Fase3Analyse from "@/components/skaderisiko/Fase3Analyse";
import Fase4Restrisiko from "@/components/skaderisiko/Fase4Restrisiko";

type Fase = 1 | 2 | 3 | 4;

const STEG: { num: Fase; label: string }[] = [
  { num: 1, label: "Grunnlag" },
  { num: 2, label: "Identifikasjon" },
  { num: 3, label: "Analyse & Evaluering" },
  { num: 4, label: "Restrisiko" },
];

const FASE_TITTEL: Record<Fase, string> = {
  1: "Fase 1: Etablering av grunnlag",
  2: "Fase 2: Risikoidentifikasjon",
  3: "Fase 3: Risikoanalyse og risikoevaluering (NS 5815:2006)",
  4: "Fase 4: Restrisiko etter tiltak",
};

// ─── Main Component ───────────────────────────────────────────────────────────

export default function SkaderisikoKalkulator() {
  const [aktivFase, setAktivFase] = useState<Fase>(1);
  const [grunnlagLastet, setGrunnlagLastet] = useState(false);
  const [grunnlag, setGrunnlag] = useState<Grunnlag>(tomtGrunnlag);
  const [hendelser, setHendelser] = useState<Hendelse[]>([]);
  const [fase3, setFase3] = useState<Fase3State>(tomFase3);
  const [prosjektInfo, setProsjektInfo] = useState<ProsjektInfo>(tomProsjektInfo);
  const [fase4Data, setFase4Data] = useState<Record<string, Fase4Rad>>({});
  const [fase3Besøkt, setFase3Besøkt] = useState(false);
  const [highlightedHendelseId, setHighlightedHendelseId] = useState<string | null>(null);
  const [fase1Error, setFase1Error] = useState("");
  const fase2Ref = useRef<HTMLDivElement>(null);
  const filRef = useRef<HTMLInputElement>(null);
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
        // sessionStorage finnes bare i nettleseren — må leses etter mount for å unngå hydreringsavvik
        // eslint-disable-next-line react-hooks/set-state-in-effect
        if (data.grunnlag) setGrunnlag(data.grunnlag);
        if (data.hendelser) setHendelser(migrerHendelser(data.hendelser));
        if (data.fase3) setFase3(data.fase3);
        if (data.fase4Data) setFase4Data(migrerFase4Data(data.fase4Data));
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
        setHendelser((hs) => fjernKonsekvensKodeFraHendelser(hs, kode));
        setFase4Data((prev) => fjernKonsekvensKodeFraFase4(prev, kode));
      }
      if (key === "usikkerhetsTyper" && kode) {
        setHendelser((hs) => fjernUsikkerhetsKodeFraHendelser(hs, kode));
      }

      return { ...g, [key]: g[key].filter((r) => r.id !== id) };
    });
  }, []);

  const brukMal = useCallback(() => {
    const harData = grunnlag.usikkerhetsTyper.length > 0 || grunnlag.konsekvensTyper.length > 0;
    if (harData && !window.confirm("Dette erstatter eksisterende grunnlag med NS 5815:2006-mal. Fortsette?")) return;
    setGrunnlag(NS5815_MAL);
  }, [grunnlag]);

  // ─── Phase 1: Confirm grunnlag ──────────────────────────────────────────────
  const bekreftGrunnlag = useCallback(() => {
    if (!grunnlagErGyldig(grunnlag)) {
      setFase1Error(FASE1_FEILMELDING);
      return;
    }
    setFase1Error("");

    // Initialize filter state — all true
    const filter = initFilter(grunnlag, hendelser);
    setFase3((f) => ({ ...f, ...filter }));
    setGrunnlagLastet(true);
    setAktivFase(2);
  }, [grunnlag, hendelser]);

  // ─── Phase 2: Hendelse helpers ──────────────────────────────────────────────
  const addHendelse = useCallback(() => {
    const newH = nyHendelse(hendelser, genId());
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

  const duplikerHendelse = useCallback((id: string) => {
    setHendelser((hs) => dupliserHendelse(hs, id, genId()));
  }, []);

  // ─── Phase 3: filter update ─────────────────────────────────────────────────
  const syncFiltersForNewHendelser = useCallback(() => {
    setFase3((f) => synkroniserFilter(f, hendelser, grunnlag));
  }, [hendelser, grunnlag]);

  const onMatriseKlikk = useCallback((h: Hendelse) => {
    setHighlightedHendelseId(h.id);
    fase2Ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  // ─── Phase 4: update helpers ────────────────────────────────────────────────
  const updateFase4 = useCallback((hendelseId: string, field: "sEtter" | "kommentar", value: string | number) => {
    setFase4Data((prev) => {
      const existing: Fase4Rad = prev[hendelseId] ?? tomFase4Rad(hendelseId);
      return { ...prev, [hendelseId]: { ...existing, [field]: value } };
    });
  }, []);

  const updateFase4K = useCallback((hendelseId: string, kode: string, value: number) => {
    setFase4Data((prev) => {
      const existing: Fase4Rad = prev[hendelseId] ?? tomFase4Rad(hendelseId);
      return {
        ...prev,
        [hendelseId]: {
          ...existing,
          kEtterVerdier: { ...existing.kEtterVerdier, [kode]: value },
        },
      };
    });
  }, []);

  // ─── Nullstill ────────────────────────────────────────────────────────────────
  const nullstill = useCallback(() => {
    if (!window.confirm("Er du sikker på at du vil nullstille alle data?")) return;
    setGrunnlag(tomtGrunnlag());
    setHendelser([]);
    setFase3(tomFase3());
    setFase4Data({});
    setProsjektInfo(tomProsjektInfo());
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
        if (Array.isArray(data.hendelser)) setHendelser(normaliserImporterteHendelser(data.hendelser));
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

  // ─── PDF Export ─────────────────────────────────────────────────────────────
  const generatePDF = () => genererRisikoPdf({ grunnlag, hendelser, fase3, fase4Data, prosjektInfo });

  // ─── Stepper ────────────────────────────────────────────────────────────────
  const isLocked = (n: Fase) => {
    if (n === 2) return !grunnlagLastet;
    if (n === 3) return !grunnlagLastet || hendelser.length === 0;
    if (n === 4) return !grunnlagLastet || hendelser.length === 0;
    return false;
  };

  const oppsummering = fase4Oppsummering(hendelser, fase4Data);
  const ingenHendelser = hendelser.length === 0;

  const actions = (
    <>
      {user && draftStatus !== "idle" && (
        <span className={`flex items-center gap-1 text-[0.75rem] ${draftStatus === "saved" ? "text-ok" : "text-steel"}`} role="status">
          <Icon name={draftStatus === "saved" ? "cloud_done" : "cloud_sync"} size={15} />
          {draftStatus === "saving" ? "Lagrer…" : "Lagret"}
        </span>
      )}
      <input ref={filRef} type="file" accept=".json" className="hidden" onChange={importJSON} tabIndex={-1} aria-hidden />
      <Button variant="secondary" icon="upload_file" onClick={() => filRef.current?.click()}>Importer JSON</Button>
      <Button variant="secondary" icon="download" onClick={eksporterJSON} disabled={ingenHendelser}>Eksporter JSON</Button>
      <Button variant="danger" icon="delete_sweep" onClick={nullstill}>Nullstill</Button>
      <Button
        variant="primary"
        icon="picture_as_pdf"
        onClick={generatePDF}
        disabled={ingenHendelser}
        title={ingenHendelser ? "Legg til hendelser i Fase 2 for å generere rapport" : undefined}
      >
        Generer rapport
      </Button>
    </>
  );

  const nøkkeltall = (
    <StatGrid>
      <Stat icon="list_alt" label="Hendelser registrert" value={hendelser.length} />
      <Stat icon="warning" label="ΣR før tiltak" value={oppsummering.sigmaRFor} />
      <Stat
        icon="shield"
        tone="primary"
        label="ΣR' etter tiltak"
        value={oppsummering.sigmaREtter > 0 ? oppsummering.sigmaREtter : "–"}
        unit={oppsummering.sigmaREtter > 0 ? `${oppsummering.pctTotalRed.toFixed(0)}% red.` : undefined}
      />
      <Stat
        icon="dangerous"
        tone={oppsummering.kritiskEtterCount > 0 ? "danger" : "default"}
        label="Kritisk etter tiltak (R' ≥ 15)"
        value={oppsummering.kritiskEtterCount}
      />
    </StatGrid>
  );

  const guide = (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-x-8">
      <GuideSection title="Metodikk (NS 5815:2006)">
        <GuideFormula>
          <BlockMath settings={{ strict: false }} math={"K = \\max(K_1, \\dots, K_n), \\quad R = S \\times K"} />
        </GuideFormula>
        Konsekvensen er den høyeste K-verdien for hendelsen (konservativ vurdering).
      </GuideSection>
      <GuideSection title="Risikonivå">
        Lav R ≤ 5 (akseptabel) · Moderat R 6–14 (ALARP-vurdering) · Høy R ≥ 15 (tiltak påkrevd).
        Restrisiko R&apos; = S&apos; × K&apos; vurderes etter tiltak, og ΔR = R − R&apos;.
      </GuideSection>
      <GuideSection title="Arbeidsflyt og lagring">
        1 Grunnlag → 2 Identifikasjon → 3 Analyse og evaluering → 4 Restrisiko. Data lagres i nettleserøkten
        (og som kladd når du er innlogget). Bruk Eksporter/Importer JSON for å ta vare på vurderingen.
      </GuideSection>
    </div>
  );

  // ─── Main render ─────────────────────────────────────────────────────────────
  return (
    <CalculatorLayout wide actions={actions} result={nøkkeltall} guide={guide}>
      <div className="flex flex-col gap-6">
        <nav aria-label="Faser i risikovurderingen" className="bg-paper border border-line rounded-xl shadow-card px-2 sm:px-4 py-3">
          <ol className="grid grid-cols-4">
            {STEG.map((step, i) => {
              const locked = isLocked(step.num);
              const completed = aktivFase > step.num;
              const active = aktivFase === step.num;
              return (
                <li key={step.num} className="relative flex justify-center">
                  {i > 0 && (
                    <span
                      aria-hidden
                      className={`absolute top-[1.4rem] h-0.5 transition-colors ${locked ? "bg-line" : "bg-navy"}`}
                      style={{ left: "calc(-50% + 1.5rem)", right: "calc(50% + 1.5rem)" }}
                    />
                  )}
                  <button
                    type="button"
                    disabled={locked}
                    aria-current={active ? "step" : undefined}
                    onClick={() => { if (!locked) setAktivFase(step.num); }}
                    className="relative z-[1] flex min-h-11 flex-col items-center gap-1.5 rounded-lg px-1 py-1 text-center disabled:cursor-not-allowed enabled:hover:bg-mist"
                  >
                    <span
                      className={`grid place-items-center size-9 rounded-full num text-[0.875rem] font-semibold transition-shadow ${
                        locked ? "bg-line text-steel" : active ? "bg-orange text-navy ring-4 ring-orange/25" : "bg-navy text-white"
                      }`}
                    >
                      {completed ? <Icon name="check" size={18} /> : step.num}
                    </span>
                    <span className={`text-[0.6875rem] sm:text-[0.75rem] leading-tight ${active ? "font-bold text-navy" : locked ? "text-steel" : "text-steel-700"}`}>
                      {step.label}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        <h2 className="font-display text-[1.125rem] sm:text-[1.25rem] font-bold text-navy">{FASE_TITTEL[aktivFase]}</h2>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={aktivFase}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="min-w-0"
          >
            {aktivFase === 1 && (
              <Fase1Grunnlag
                grunnlag={grunnlag}
                prosjektInfo={prosjektInfo}
                setProsjektInfo={setProsjektInfo}
                onAdd={addGrunnlagRad}
                onUpdate={updateGrunnlagRad}
                onDelete={deleteGrunnlagRad}
                onBrukMal={brukMal}
                feil={fase1Error}
                onBekreft={bekreftGrunnlag}
              />
            )}
            {aktivFase === 2 && grunnlagLastet && (
              <Fase2Identifikasjon
                ref={fase2Ref}
                grunnlag={grunnlag}
                hendelser={hendelser}
                highlightedId={highlightedHendelseId}
                onUpdate={updateHendelse}
                onUpdateK={updateHendelseK}
                onToggleU={toggleUsikkerhetsType}
                onToggleUtregning={toggleVisUtregning}
                onDupliser={duplikerHendelse}
                onSlett={deleteHendelse}
                onAdd={addHendelse}
              />
            )}
            {aktivFase === 3 && grunnlagLastet && hendelser.length > 0 && (
              <Fase3Analyse
                grunnlag={grunnlag}
                hendelser={hendelser}
                fase3={fase3}
                setFase3={setFase3}
                fase4Data={fase4Data}
                onSynkroniser={syncFiltersForNewHendelser}
                onLabelClick={onMatriseKlikk}
              />
            )}
            {aktivFase === 4 && grunnlagLastet && hendelser.length > 0 && (
              <Fase4Restrisiko
                grunnlag={grunnlag}
                hendelser={hendelser}
                fase4Data={fase4Data}
                onUpdate={updateFase4}
                onUpdateK={updateFase4K}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </CalculatorLayout>
  );
}
