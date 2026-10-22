"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { AnimatePresence, motion } from "framer-motion";
import { auth } from "@/lib/firebase";
import { useFirestoreDraft } from "@/hooks/useFirestoreDraft";
import { lagRapport, rapportFilnavn } from "@/lib/pdfRapport";
import Grensesammenligning, { GrenseRad } from "@/components/ui/Grensesammenligning";
import Fordeling from "@/components/ui/Fordeling";
import {
  CalculatorLayout, Panel, Field, Input, Select, FieldGrid, TABLE_CONTROL, Button,
  ResultPanel, ResultValue, ResultList, ResultRow, Badge, Alert, EmptyState, Segmented, Icon,
} from "@/components/ui";
import {
  NORSKE_BYER, TEK17_U, TEK17_LABELS, pN, f0, f1, f2, f6, mkDel, mkBru, beregn,
  heatDaysForBy, infFaktorFraTekst, volBraForhold, volBraAdvarsel, uMaxFor, delH, kbProd,
  harResultat,
  type Meta, type Klima, type BygningsDel, type KuldeBru, type Ventilasjon, type IndreLaster,
  type VarmetapResultat,
} from "@/lib/beregninger/varmetap";


// ─── PDF-eksport (felles rapportmal) ─────────────────────────────────────────
async function exportVarmetapPDF(
  meta: Meta, klima: Klima, deler: BygningsDel[],
  kuldebruModus: "sjablon" | "detaljert", kuldebroer: KuldeBru[],
  vent: Ventilasjon, indre: IndreLaster,
  res: VarmetapResultat,
  valgtBy: string, infiltrasjonFaktor: string,
) {
  if (!res || res.H_total === 0) return;
  const dato = meta.dato ? meta.dato.split("-").reverse().join(".") : undefined;
  const gtTekst = res.gt_korr !== 0
    ? `${res.gt_base} Kd/år (referanse) ${res.gt_korr > 0 ? "+" : "−"} ${Math.abs(res.gt_korr)} (korreksjon) = ${f0(res.gt)} Kd/år`
    : `${f0(res.gt)} Kd/år`;
  const komp = (navn: string, H: number, Q: number, pct: number) => [navn, f2(H), f0(Q), f2(pct) + " %"];

  await lagRapport({
    tittel: "Varmetap og energibehov",
    undertittel: "Varmetapstall, dimensjonerende effektbehov og årlig energibehov etter gradtallsmetoden.",
    standard: "NS 3031 (gradtallsmetoden) · TEK17 § 14",
    prosjekt: meta.prosjekt,
    ansvarlig: meta.ansvarlig,
    dato,
    meta: [
      { label: "BRA / oppvarmet volum", verdi: `${klima.bra} m² / ${klima.volum} m³` },
      { label: "Klimasted", verdi: valgtBy || "Angitt manuelt" },
    ],
    hovedresultat: { label: "Dimensjonerende effektbehov P_dim", verdi: f1(res.P_dim / 1000), enhet: "kW" },
    nokkeltall: [
      { label: "Netto energibehov", verdi: f2(res.q_net), enhet: "kWh/m²·år" },
      { label: "Brutto energibehov", verdi: f0(res.Q_heat), enhet: "kWh/år" },
      { label: "H_total", verdi: f2(res.H_total), enhet: "W/K" },
    ],
    merknader: [
      `Sammenligning med grenseverdien i verktøyet (${f2(res.q_limit)} kWh/m²·år): netto energibehov er ${res.passed ? "innenfor" : "over"} grenseverdien. Beregningen er forenklet og er ikke en energiberegning etter NS 3031 for dokumentasjon av energikravene i TEK17.`,
      `Effektbehov per m² BRA: ${Math.round(res.p_dim)} W/m² ved ΔT = ${res.dT} K (${klima.inne_temp} °C inne, ${klima.ute_temp} °C ute).`,
    ],
    seksjoner: [
      {
        type: "tabell",
        tittel: "Varmetap per komponent",
        kolonner: ["Komponent", "H (W/K)", "Q (kWh/år)", "Andel"],
        hoyrejuster: [1, 2, 3],
        rader: [
          komp("Transmisjon (ΣU·A)", res.H_T, res.Q_T, res.pct_T),
          komp("Kuldebroer", res.H_kb, res.Q_kb, res.pct_kb),
          komp("Infiltrasjon", res.H_inf, res.Q_inf, res.pct_inf),
          komp("Ventilasjon", res.H_vent, res.Q_vent, res.pct_vent),
          ["Totalt", f2(res.H_total), f0(res.Q_heat), "100 %"],
        ],
        uthev: [4],
      },
      {
        type: "tabell",
        tittel: "Bygningsdeler",
        kolonner: ["Type", "Navn", "Areal (m²)", "U (W/m²K)", "H (W/K)", "Grense (W/m²K)", "Sammenligning"],
        hoyrejuster: [2, 3, 4, 5],
        rader: deler.map((d) => {
          const uMax = TEK17_U[d.type] ?? 0.22;
          const u = pN(d.u_verdi);
          const a = pN(d.areal);
          return [
            TEK17_LABELS[d.type] ?? d.type, d.navn || "—", d.areal ? d.areal.replace(".", ",") : "—", d.u_verdi ? d.u_verdi.replace(".", ",") : "—",
            a !== null && u !== null ? f2(a * u) : "—",
            `≤ ${String(uMax).replace(".", ",")}`,
            u === null ? "—" : u <= uMax ? "Innenfor" : "Over",
          ];
        }),
      },
      ...(kuldebruModus === "detaljert" && kuldebroer.length > 0 ? [{
        type: "tabell" as const,
        tittel: "Kuldebroer (ψ · l)",
        kolonner: ["Beskrivelse", "ψ (W/mK)", "Lengde (m)", "ψ · l (W/K)"],
        hoyrejuster: [1, 2, 3],
        rader: [
          ...kuldebroer.map((b) => {
            const prod = (pN(b.psi) ?? 0) * (pN(b.lengde) ?? 0);
            return [b.navn || "—", b.psi || "—", b.lengde || "—", prod > 0 ? f2(prod) : "—"];
          }),
          ["H_kb totalt", "", "", f2(res.H_kb)],
        ],
        uthev: [kuldebroer.length],
      }] : []),
      {
        type: "tabell",
        tittel: "Infiltrasjon og ventilasjon",
        kolonner: ["Størrelse", "Grunnlag", "Verdi"],
        hoyrejuster: [2],
        rader: [
          ["Lekkasjetall n50", "Angitt", `${klima.n50} h⁻¹`],
          ["Faktor n50 → n_inf", "Angitt", infiltrasjonFaktor],
          ["Infiltrasjonstall n_inf", "n50 / faktor", `${f6(res.n_inf)} h⁻¹`],
          ["H_inf", `0,33 · n_inf · V = 0,33 · ${f6(res.n_inf)} · ${klima.volum}`, `${f2(res.H_inf)} W/K`],
          ["Luftmengde q_vent", "Angitt", `${vent.q_vent} m³/h`],
          ["Varmegjenvinning η", "Angitt", `${vent.eta} %`],
          ["H_vent", `0,33 · q_vent · (1 − η)`, `${f2(res.H_vent)} W/K`],
        ],
      },
      {
        type: "tabell",
        tittel: "Indre laster og gratisvarme",
        kolonner: ["Post", "Grunnlag", "Q (kWh/år)"],
        hoyrejuster: [2],
        rader: [
          ["Personvarme", `${indre.antall_pers} pers · 80 W · ${indre.timer_dag} h/døgn · 365`, f0(res.Q_pers)],
          ["Belysning og utstyr", `${indre.belysning} W/m² · ${klima.bra} m² · ${indre.timer_dag} h/døgn · 365`, f0(res.Q_equip)],
          ["Solvarme gjennom glass", `${indre.sol_innstraling} kWh/m²·år · ${indre.glass_areal} m² · g = ${indre.g_verdi}`, f0(res.Q_sol)],
          ["Gratisvarme, sum (95 % utnyttet)", "", `${f0(res.Q_gains)} → ${f0(res.Q_gains * 0.95)}`],
        ],
        uthev: [3],
      },
    ],
    metode: [
      "H_T = Σ(U·A). H_kb fra sjablong eller Σ(ψ·l). H_inf = 0,33 · n_inf · V. H_vent = 0,33 · q_vent · (1 − η).",
      "P_dim = H_total · ΔT.  Q = H · Gt · 24 / 1000 (kWh/år).  Netto energibehov = brutto − utnyttet gratisvarme.",
    ],
    forutsetninger: [
      `Graddagtall: ${gtTekst}.`,
      `Dimensjonerende temperaturer: ${klima.inne_temp} °C inne og ${klima.ute_temp} °C ute.`,
      `Kuldebroer: ${kuldebruModus === "detaljert" ? "detaljert (ψ · l)" : "sjablongverdi H_kb = 0,03 W/K per m² BRA"}.`,
      "Gratisvarme: personer 80 W, utnyttelsesgrad 95 %.",
    ],
    begrensninger: [
      "Forenklet stasjonær gradtallsmetode. Ikke en energiberegning etter NS 3031 med timesoppløsning eller standardiserte brukerverdier.",
      "Grenseverdiene er sammenligningsgrunnlag og dokumenterer ikke at energikravene i TEK17 er oppfylt.",
    ],
    referanser: [
      "NS 3031 Beregning av bygningers energiytelse — Metode og data.",
      "Byggteknisk forskrift (TEK17) kapittel 14 Energi.",
    ],
    filnavn: rapportFilnavn(meta.prosjekt, "Varmetap", dato),
  });
}

// ─── Små visningshjelpere ─────────────────────────────────────────────────────
const ROW_MOTION = {
  initial: { opacity: 0, y: -4 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0 },
  transition: { duration: 0.15 },
} as const;

// ─── Hoved-komponent ──────────────────────────────────────────────────────────
export default function VarmetapsKalkulator() {
  const [user, setUser] = useState<User | null>(null);
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, setUser);
    return () => unsub();
  }, []);

  // ── State ──
  const [meta, setMeta] = useState<Meta>({
    prosjekt: "", dato: new Date().toLocaleDateString("sv-SE") /* lokal dato ÅÅÅÅ-MM-DD (toISOString gir UTC) */, ansvarlig: "",
  });
  const [klima, setKlima] = useState<Klima>({
    bra: "", volum: "", ute_temp: "-15", inne_temp: "20", gt: "4000", n50: "1.5",
  });
  const [valgtBy, setValgtBy]                 = useState<string>("");
  const [infiltrasjonFaktor, setInfiltrasjonFaktor] = useState<string>("20");
  const [deler, setDeler]   = useState<BygningsDel[]>([
    { uid: 1, type: "vegg",  navn: "Yttervegg",    areal: "", u_verdi: "" },
    { uid: 2, type: "tak",   navn: "Tak",           areal: "", u_verdi: "" },
    { uid: 3, type: "gulv",  navn: "Gulv mot mark", areal: "", u_verdi: "" },
    { uid: 4, type: "vindu", navn: "Vinduer/Dører", areal: "", u_verdi: "" },
  ]);
  const [nextDelUid, setNextDelUid] = useState(5);
  const [kbModus, setKbModus]       = useState<"sjablon" | "detaljert">("sjablon");
  const [kuldebroer, setKuldebroer] = useState<KuldeBru[]>([{ uid: 1, navn: "", psi: "", lengde: "" }]);
  const [nextKbUid, setNextKbUid]   = useState(2);
  const [vent, setVent]             = useState<Ventilasjon>({ q_vent: "", eta: "80" });
  const [indre, setIndre]           = useState<IndreLaster>({
    antall_pers: "2", timer_dag: "16", belysning: "4",
    g_verdi: "0.5", glass_areal: "", sol_innstraling: "400",
  });
  const [fieldMode, setFieldMode]       = useState(false);
  const [visNullstill, setVisNullstill] = useState(false);

  // heatDays avledet fra valgtBy
  const heatDays = useMemo(() => heatDaysForBy(valgtBy), [valgtBy]);

  // ── Beregning ──
  const infFaktorNum = useMemo(() => infFaktorFraTekst(infiltrasjonFaktor), [infiltrasjonFaktor]);
  const res = useMemo(
    () => beregn(klima, deler, kbModus, kuldebroer, vent, indre, heatDays, infFaktorNum),
    [klima, deler, kbModus, kuldebroer, vent, indre, heatDays, infFaktorNum]
  );
  const hasResult = harResultat(res, klima.bra);

  // BRA/volum validering
  const volBraRatio = useMemo(() => volBraForhold(klima.bra, klima.volum), [klima.bra, klima.volum]);
  const volBraWarning = volBraAdvarsel(volBraRatio);

  // ── Draft data ──
  const draftData = useMemo(() => ({
    meta, klima, deler, nextDelUid, kbModus, kuldebroer, nextKbUid,
    vent, indre, valgtBy, infiltrasjonFaktor,
  }), [meta, klima, deler, nextDelUid, kbModus, kuldebroer, nextKbUid,
      vent, indre, valgtBy, infiltrasjonFaktor]);

  const handleDraftLoad = useCallback((d: Partial<typeof draftData>) => {
    if (d.meta)       setMeta(d.meta);
    if (d.klima)      setKlima(d.klima);
    if (d.deler)      setDeler(d.deler);
    if (d.nextDelUid) setNextDelUid(d.nextDelUid);
    if (d.kbModus)    setKbModus(d.kbModus);
    if (d.kuldebroer) setKuldebroer(d.kuldebroer);
    if (d.nextKbUid)  setNextKbUid(d.nextKbUid);
    if (d.vent)       setVent(d.vent);
    if (d.indre)      setIndre(d.indre);
    if (d.valgtBy !== undefined)           setValgtBy(d.valgtBy);
    if (d.infiltrasjonFaktor !== undefined) setInfiltrasjonFaktor(d.infiltrasjonFaktor);
  }, []);

  const draftStatus = useFirestoreDraft("varmetap", user?.uid ?? null, draftData, handleDraftLoad);

  useEffect(() => {
    try {
      const s = sessionStorage.getItem("varmetap-v1");
      if (s) handleDraftLoad(JSON.parse(s));
    } catch { /* ignore */ }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    try { sessionStorage.setItem("varmetap-v1", JSON.stringify(draftData)); }
    catch { /* ignore */ }
  }, [draftData]);

  // ── Nullstill ──
  const nullstill = useCallback(() => {
    setMeta({ prosjekt: "", dato: new Date().toLocaleDateString("sv-SE") /* lokal dato ÅÅÅÅ-MM-DD (toISOString gir UTC) */, ansvarlig: "" });
    setKlima({ bra: "", volum: "", ute_temp: "-15", inne_temp: "20", gt: "4000", n50: "1.5" });
    setValgtBy(""); setInfiltrasjonFaktor("20");
    setDeler([
      { uid: 1, type: "vegg",  navn: "Yttervegg",    areal: "", u_verdi: "" },
      { uid: 2, type: "tak",   navn: "Tak",           areal: "", u_verdi: "" },
      { uid: 3, type: "gulv",  navn: "Gulv mot mark", areal: "", u_verdi: "" },
      { uid: 4, type: "vindu", navn: "Vinduer/Dører", areal: "", u_verdi: "" },
    ]);
    setNextDelUid(5);
    setKbModus("sjablon");
    setKuldebroer([{ uid: 1, navn: "", psi: "", lengde: "" }]);
    setNextKbUid(2);
    setVent({ q_vent: "", eta: "80" });
    setIndre({ antall_pers: "2", timer_dag: "16", belysning: "4", g_verdi: "0.5", glass_areal: "", sol_innstraling: "400" });
    try { sessionStorage.removeItem("varmetap-v1"); } catch { /* ignore */ }
    setVisNullstill(false);
  }, []);

  // Nullstill-dialog: Esc lukker
  useEffect(() => {
    if (!visNullstill) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setVisNullstill(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visNullstill]);

  // ── Handlers ──
  const updateDel = (idx: number, field: keyof BygningsDel, val: string) =>
    setDeler(ds => ds.map((d, i) => i === idx ? { ...d, [field]: val } : d));
  const addDel    = () => { setDeler(ds => [...ds, mkDel(nextDelUid)]); setNextDelUid(n => n + 1); };
  const removeDel = (uid: number) => setDeler(ds => ds.filter(d => d.uid !== uid));

  const updateKb = (idx: number, field: keyof KuldeBru, val: string) =>
    setKuldebroer(bs => bs.map((b, i) => i === idx ? { ...b, [field]: val } : b));
  const addKb    = () => { setKuldebroer(bs => [...bs, mkBru(nextKbUid)]); setNextKbUid(n => n + 1); };
  const removeKb = (uid: number) => setKuldebroer(bs => bs.filter(b => b.uid !== uid));

  const velgBy = useCallback((byNavn: string) => {
    setValgtBy(byNavn);
    const by = NORSKE_BYER.find(b => b.navn === byNavn);
    if (by) setKlima(kl => ({ ...kl, gt: String(by.gt) }));
  }, []);

  const eksporter = () =>
    exportVarmetapPDF(meta, klima, deler, kbModus, kuldebroer, vent, indre, res, valgtBy, infiltrasjonFaktor)
      .catch((err) => { console.error("[ByggNexus] PDF-feil:", err); });

  // ── Draft badge ──
  const draftBadge = draftStatus === "saving"
    ? <span className="text-[0.75rem] text-steel" role="status">Lagrer…</span>
    : draftStatus === "saved"
    ? <Badge tone="ok" icon="check">Lagret</Badge>
    : null;

  // ── n_inf display verdi ──
  const nInfDisplay = res.n_inf > 0 ? f6(res.n_inf) : "—";
  const nInfFormel  = res.n_inf > 0
    ? `= 0,33 × ${f6(res.n_inf)} × ${klima.volum || "—"} = `
    : "";

  const n50Over = pN(klima.n50) !== null && pN(klima.n50)! > 1.5;
  const etaUnder = pN(vent.eta) !== null && pN(vent.eta)! < 80;
  const valgtByData = NORSKE_BYER.find(b => b.navn === valgtBy);

  // ── Resultat (høyre kolonne) ──
  const KOMP_FARGER = ["#071B33", "#FF6500", "#3563F6", "#94A3B8"]; // transmisjon, kuldebroer, infiltrasjon, ventilasjon
  const resultat = (
    <>
      <ResultPanel title="Resultat">
        {hasResult ? (
          <div className="flex flex-col gap-5">
            <ResultValue
              label="Dimensjonerende effektbehov P_dim"
              value={f1(res.P_dim / 1000)}
              unit="kW"
              tone="default"
              sub={<span className="num">{Math.round(res.p_dim)} W/m² · ΔT = {res.dT} K ({klima.inne_temp} °C − {klima.ute_temp} °C)</span>}
            />
            <ResultList>
              <ResultRow label="Netto energibehov" value={f2(res.q_net)} unit="kWh/m²·år" strong />
              <ResultRow label="Årlig energibehov, brutto" value={f0(res.Q_heat)} unit="kWh/år" />
              <ResultRow label="Årlig energibehov, netto" value={f0(res.Q_net)} unit="kWh/år" />
              <ResultRow label="Varmetapstall H_total" value={f2(res.H_total)} unit="W/K" />
              <ResultRow label="Gratisvarme" value={f0(res.Q_gains)} unit="kWh/år" />
            </ResultList>
            {res.gt_korr !== 0 && (
              <p className="text-[0.75rem] text-steel">
                Gt brukt: <span className="num">{f0(res.gt)}</span> Kd/år (korrigert fra {res.gt_base} for T_inne = {klima.inne_temp} °C
                med {heatDays} oppvarmingsdager{valgtBy ? "" : " — standardverdi når ingen by er valgt"})
              </p>
            )}

            <Fordeling
              tittel="Varmetap per komponent (brutto)"
              kolonner={["H (W/K)", "Q (kWh/år)"]}
              rader={[
                { navn: "Transmisjon", farge: KOMP_FARGER[0], andel: res.pct_T, verdier: [f2(res.H_T), f0(res.Q_T)] },
                { navn: "Kuldebroer", farge: KOMP_FARGER[1], andel: res.pct_kb, verdier: [f2(res.H_kb), f0(res.Q_kb)] },
                { navn: "Infiltrasjon", farge: KOMP_FARGER[2], andel: res.pct_inf, verdier: [f2(res.H_inf), f0(res.Q_inf)] },
                { navn: "Ventilasjon", farge: KOMP_FARGER[3], andel: res.pct_vent, verdier: [f2(res.H_vent), f0(res.Q_vent)] },
              ]}
              total={[f2(res.H_total), f0(res.Q_heat)]}
            />

            <Grensesammenligning
              tittel="Netto energibehov · grenseverdi i verktøyet"
              verdi={res.q_net}
              desimaler={1}
              grenser={[{ navn: "Energiramme (forenklet)", verdi: res.q_limit, innenfor: res.passed, desimaler: 1 }]}
              merknad="Forenklet gradtallsberegning. Sammenligningen er veiledende og er ikke en energiberegning etter NS 3031 for dokumentasjon av TEK17."
            />
          </div>
        ) : (
          <EmptyState icon="thermostat" title="Ingen beregning ennå">
            Fyll inn BRA, graddagtall og minst én bygningsdel for å se beregningen.
          </EmptyState>
        )}
      </ResultPanel>

      {hasResult && (
        <Panel title="Sammenligning med komponentkrav" icon="rule" description="Angitte verdier sammenlignet med grenseverdiene i verktøyet. Veiledende.">
          <ul className="divide-y divide-line">
            {deler.map(d => {
              const u = pN(d.u_verdi); const uMax = TEK17_U[d.type] ?? 0.22;
              return <GrenseRad key={d.uid} navn={d.navn || TEK17_LABELS[d.type]} verdi={u !== null ? String(u).replace(".", ",") : "—"}
                grense={`≤ ${String(uMax).replace(".", ",")}`} innenfor={u === null ? null : u <= uMax} />;
            })}
            {(() => {
              const n = pN(klima.n50);
              return <GrenseRad navn="Lekkasjetall n50" verdi={n !== null ? `${String(n).replace(".", ",")} h⁻¹` : "—"} grense="≤ 1,5" innenfor={n === null ? null : n <= 1.5} />;
            })()}
            {(() => {
              const e = pN(vent.eta);
              return <GrenseRad navn="Varmegjenvinning" verdi={e !== null ? `${e} %` : "—"} grense="≥ 80 %" innenfor={e === null ? null : e >= 80} />;
            })()}
          </ul>
        </Panel>
      )}
    </>
  );

  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <>
      {/* ── Nullstill-dialog ── */}
      <AnimatePresence>
        {visNullstill && (
          <motion.div
            key="nullstill"
            className="fixed inset-0 z-[1000] grid place-items-center bg-navy/50 p-4"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}
            onClick={() => setVisNullstill(false)}
          >
            <motion.div
              role="dialog" aria-modal="true" aria-labelledby="vt-nullstill-tittel" aria-describedby="vt-nullstill-tekst"
              className="w-full max-w-sm rounded-xl bg-paper p-6 shadow-pop"
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.15 }}
              onClick={e => e.stopPropagation()}
            >
              <h2 id="vt-nullstill-tittel" className="text-base font-bold">Nullstill kalkulator?</h2>
              <p id="vt-nullstill-tekst" className="mt-2 text-[0.8125rem] text-steel leading-relaxed">
                Alle feltene og beregningene vil bli slettet. Dette kan ikke angres.
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <Button autoFocus variant="secondary" onClick={() => setVisNullstill(false)}>Avbryt</Button>
                <Button variant="danger" icon="restart_alt" onClick={nullstill}>Ja, nullstill</Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* shortcut: felt-modus er en invertert (mørk) visning via CSS-filter, ikke egne mørke tokens; bytt til ekte mørkt tema når designsystemet får det */}
      <div className="transition-[filter] duration-200" style={fieldMode ? { filter: "invert(1) hue-rotate(180deg)" } : undefined}>
        <CalculatorLayout
          actions={
            <>
              {draftBadge}
              <Button variant="ghost" icon={fieldMode ? "light_mode" : "dark_mode"} aria-pressed={fieldMode} onClick={() => setFieldMode(f => !f)}>
                {fieldMode ? "Felt-modus PÅ" : "Felt"}
              </Button>
              <Button variant="ghost" icon="restart_alt" onClick={() => setVisNullstill(true)}>Nullstill</Button>
              <Button variant="primary" icon="picture_as_pdf" disabled={!hasResult} onClick={() => hasResult && eksporter()}>
                {hasResult ? "Eksporter PDF" : "PDF (fyll inn data)"}
              </Button>
            </>
          }
          result={resultat}
          mobilSammendrag={hasResult ? (
            <>
              <span className="text-[0.75rem] text-steel-700 whitespace-nowrap">P_dim</span>
              <span className="num text-[1.25rem] font-semibold">{f1(res.P_dim / 1000)}</span>
              <span className="num text-[0.75rem] text-steel">kW · {f2(res.q_net)} kWh/m²·år</span>
            </>
          ) : undefined}
        >
          {/* ── Prosjektinformasjon ── */}
          <Panel title="Prosjektinformasjon" icon="folder">
            <FieldGrid>
              <Field label="Prosjektnavn">
                <Input value={meta.prosjekt} onChange={e => setMeta(m => ({ ...m, prosjekt: e.target.value }))} placeholder="Prosjektnavn" />
              </Field>
              <Field label="Dato">
                <Input type="date" value={meta.dato} onChange={e => setMeta(m => ({ ...m, dato: e.target.value }))} />
              </Field>
              <Field label="Ansvarlig" className="sm:col-span-2">
                <Input value={meta.ansvarlig} onChange={e => setMeta(m => ({ ...m, ansvarlig: e.target.value }))} placeholder="Navn" />
              </Field>
            </FieldGrid>
          </Panel>

          {/* ── Klimadata & geometri ── */}
          <Panel title="Klimadata og bygningsgeometri" icon="partly_cloudy_day"
            description="Velg by for å fylle inn graddagstall automatisk, eller skriv inn egne verdier.">
            <div className="flex flex-col gap-4">
              <Field label="By / klimasone"
                hint={valgtByData ? `${valgtByData.heatDays} oppvarmingsdager` : "Typiske Gt (NS 3031, T_inne = 17 °C): Oslo ≈ 4 000 · Bergen ≈ 3 600 · Trondheim ≈ 4 400 · Tromsø ≈ 5 200 Kd/år"}>
                <Select value={valgtBy} onChange={e => velgBy(e.target.value)}>
                  <option value="">— Velg by (auto-fyll Gt) —</option>
                  {NORSKE_BYER.map(b => (
                    <option key={b.navn} value={b.navn}>{b.navn} — Gt {b.gt} Kd/år</option>
                  ))}
                </Select>
              </Field>
              <FieldGrid cols={3}>
                {([
                  ["bra",      "BRA",                   "150",  "m²"],
                  ["volum",    "Oppvarmet volum",       "375",  "m³"],
                  ["gt",       "Graddagtall Gt",        "4000", "Kd/år"],
                  ["ute_temp", "Dim. utetemperatur",    "-15",  "°C"],
                  ["inne_temp","Innetemperatur",        "20",   "°C"],
                ] as [keyof Klima, string, string, string][]).map(([k, lbl, ph, unit]) => (
                  <Field key={k} label={lbl}>
                    <Input inputMode="decimal" unit={unit} value={klima[k]}
                      onChange={e => setKlima(kl => ({ ...kl, [k]: e.target.value }))}
                      placeholder={ph} />
                  </Field>
                ))}
              </FieldGrid>

              {/* Gt-korreksjon info */}
              {pN(klima.inne_temp) !== null && pN(klima.inne_temp) !== 17 && pN(klima.gt) !== null && (
                <Alert tone="info" title={`Gt-korreksjon for T_inne = ${klima.inne_temp} °C`}>
                  <span className="num">{klima.gt}</span> (ref. 17°C) {res.gt_korr >= 0 ? "+" : ""}<span className="num">{f0(res.gt_korr)}</span> ={" "}
                  <strong className="num text-orange-ink">{f0(res.gt)} Kd/år</strong> (brukes i beregningen)
                </Alert>
              )}

              {/* BRA/volum advarsel */}
              {volBraWarning && (
                <Alert tone="warn">
                  Volum/BRA = <span className="num">{f1(volBraRatio!)}</span> — typisk bolig: 2,2–3,5. Sjekk at målene er riktige.
                </Alert>
              )}
            </div>
          </Panel>

          {/* ── Bygningsdeler (transmisjon) ── */}
          <Panel title="Bygningsdeler (transmisjon)" icon="home"
            description="Røde U-verdier overskrider TEK17-krav."
            actions={<span className="num text-[0.8125rem] font-semibold text-orange-ink whitespace-nowrap">H_T = {f2(res.H_T)} W/K</span>}>
            <div className="overflow-x-auto -mx-4 sm:-mx-5 px-4 sm:px-5">
              <table className="bn-table min-w-[620px]">
                <caption className="sr-only">Bygningsdeler med areal og U-verdi</caption>
                <thead>
                  <tr>
                    <th scope="col">Type</th>
                    <th scope="col">Navn</th>
                    <th scope="col" className="!text-right">Areal [m²]</th>
                    <th scope="col" className="!text-right">U-verdi [W/m²K]</th>
                    <th scope="col" className="!text-right">H = U×A [W/K]</th>
                    <th scope="col" className="w-12"><span className="sr-only">Handlinger</span></th>
                  </tr>
                </thead>
                <tbody>
                  <AnimatePresence initial={false}>
                    {deler.map((d, i) => {
                      const hti   = delH(d);
                      const uMax  = uMaxFor(d.type);
                      const uOver = pN(d.u_verdi) !== null && pN(d.u_verdi)! > uMax;
                      const rad   = d.navn || TEK17_LABELS[d.type];
                      return (
                        <motion.tr key={d.uid} {...ROW_MOTION}>
                          <td className="min-w-[8.5rem]">
                            <select aria-label={`Type, rad ${i + 1}`} className={TABLE_CONTROL} value={d.type} onChange={e => updateDel(i, "type", e.target.value)}>
                              {Object.entries(TEK17_LABELS).map(([v, l]) => (
                                <option key={v} value={v}>{l}</option>
                              ))}
                            </select>
                          </td>
                          <td className="min-w-[9rem]">
                            <input aria-label={`Navn, rad ${i + 1}`} className={TABLE_CONTROL} value={d.navn} onChange={e => updateDel(i, "navn", e.target.value)} placeholder={TEK17_LABELS[d.type]} />
                          </td>
                          <td>
                            <input aria-label={`Areal for ${rad} [m²]`} inputMode="decimal" className={`${TABLE_CONTROL} num text-right`} value={d.areal} onChange={e => updateDel(i, "areal", e.target.value)} placeholder="0.0" />
                          </td>
                          <td>
                            <input aria-label={`U-verdi for ${rad} [W/m²K]`} inputMode="decimal"
                              aria-describedby={uOver ? `vt-u-${d.uid}` : undefined}
                              className={`${TABLE_CONTROL} num text-right ${uOver ? "!border-warn" : ""}`}
                              value={d.u_verdi} onChange={e => updateDel(i, "u_verdi", e.target.value)} placeholder={`≤${uMax}`} />
                            {uOver && <p id={`vt-u-${d.uid}`} className="mt-0.5 text-[0.6875rem] text-warn text-right">Over grenseverdi ≤ {String(uMax).replace(".", ",")}</p>}
                          </td>
                          <td className="num text-right font-semibold text-orange-ink">
                            {hti > 0 ? f2(hti) : "—"}
                          </td>
                          <td className="text-center !px-1">
                            <button type="button" onClick={() => removeDel(d.uid)} aria-label={`Slett bygningsdel ${rad}`}
                              className="grid place-items-center w-10 h-10 rounded-md text-steel hover:text-danger hover:bg-danger-50 transition-colors">
                              <Icon name="delete" size={18} />
                            </button>
                          </td>
                        </motion.tr>
                      );
                    })}
                  </AnimatePresence>
                </tbody>
              </table>
            </div>
            <div className="mt-4">
              <Button variant="secondary" icon="add" onClick={addDel}>Legg til bygningsdel</Button>
            </div>
          </Panel>

          {/* ── Kuldebroer ── */}
          <Panel title="Kuldebroer" icon="ac_unit"
            actions={<span className="num text-[0.8125rem] font-semibold text-orange-ink whitespace-nowrap">H_kb = {f2(res.H_kb)} W/K</span>}>
            <Segmented
              label="Metode for kuldebroer"
              value={kbModus}
              onChange={setKbModus}
              options={[
                { value: "sjablon", label: "Sjablon (0,03 W/m²K)" },
                { value: "detaljert", label: "Detaljert (ψ × l)" },
              ]}
            />
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={kbModus} className="mt-4"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
                {kbModus === "sjablon" ? (
                  <div className="rounded-lg bg-mist border border-line px-3.5 py-3 text-[0.8125rem]">
                    <span className="font-semibold text-navy">Sjablonverdi:</span>
                    <span className="ml-2 text-steel-700">
                      H_kb = 0,03 × BRA = 0,03 × <span className="num font-semibold text-navy">{pN(klima.bra) ?? "—"}</span> = <span className="num font-semibold text-orange-ink">{f2(res.H_kb)} W/K</span>
                    </span>
                    <p className="mt-1 text-[0.75rem] text-steel">Forenklet metode iht. TEK17 §14-3 — bytt til Detaljert for nøyaktig beregning per kuldebru.</p>
                  </div>
                ) : (
                  <>
                    <div className="overflow-x-auto -mx-4 sm:-mx-5 px-4 sm:px-5">
                      <table className="bn-table min-w-[520px]">
                        <caption className="sr-only">Kuldebroer med ψ-verdi og lengde</caption>
                        <thead>
                          <tr>
                            <th scope="col">Navn / beskrivelse</th>
                            <th scope="col" className="!text-right">ψ [W/mK]</th>
                            <th scope="col" className="!text-right">Lengde l [m]</th>
                            <th scope="col" className="!text-right">ψ×l [W/K]</th>
                            <th scope="col" className="w-12"><span className="sr-only">Handlinger</span></th>
                          </tr>
                        </thead>
                        <tbody>
                          <AnimatePresence initial={false}>
                            {kuldebroer.map((b, i) => {
                              const prod = kbProd(b);
                              return (
                                <motion.tr key={b.uid} {...ROW_MOTION}>
                                  <td className="min-w-[10rem]"><input aria-label={`Navn, kuldebru ${i + 1}`} className={TABLE_CONTROL} value={b.navn} onChange={e => updateKb(i, "navn", e.target.value)} placeholder="Fundamentkant, hjørne…" /></td>
                                  <td><input aria-label={`ψ-verdi, kuldebru ${i + 1} [W/mK]`} inputMode="decimal" className={`${TABLE_CONTROL} num text-right`} value={b.psi} onChange={e => updateKb(i, "psi", e.target.value)} placeholder="0.000" /></td>
                                  <td><input aria-label={`Lengde, kuldebru ${i + 1} [m]`} inputMode="decimal" className={`${TABLE_CONTROL} num text-right`} value={b.lengde} onChange={e => updateKb(i, "lengde", e.target.value)} placeholder="0.0" /></td>
                                  <td className="num text-right font-semibold text-orange-ink">{prod > 0 ? f2(prod) : "—"}</td>
                                  <td className="text-center !px-1">
                                    <button type="button" onClick={() => removeKb(b.uid)} aria-label={`Slett kuldebru ${i + 1}`}
                                      className="grid place-items-center w-10 h-10 rounded-md text-steel hover:text-danger hover:bg-danger-50 transition-colors">
                                      <Icon name="delete" size={18} />
                                    </button>
                                  </td>
                                </motion.tr>
                              );
                            })}
                          </AnimatePresence>
                        </tbody>
                      </table>
                    </div>
                    <div className="mt-4">
                      <Button variant="secondary" icon="add" onClick={addKb}>Legg til kuldebru</Button>
                    </div>
                  </>
                )}
              </motion.div>
            </AnimatePresence>
          </Panel>

          {/* ── Infiltrasjon (regneark-tabell) ── */}
          <Panel title="Infiltrasjonsvarmetap" icon="air">
            <div className="overflow-x-auto -mx-4 sm:-mx-5 px-4 sm:px-5">
              <table className="bn-table min-w-[420px]">
                <caption className="sr-only">Infiltrasjon: n50, volum, faktor og resultat</caption>
                <thead>
                  <tr>
                    <th scope="col" className="w-[45%]">Parameter</th>
                    <th scope="col" className="w-[13%]">Symbol</th>
                    <th scope="col" className="w-[28%] !text-right">Verdi</th>
                    <th scope="col" className="w-[14%]">Enhet</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><label htmlFor="vt-n50">Tetthetstall</label></td>
                    <td className="num font-semibold">n₅₀</td>
                    <td className="text-right">
                      <input id="vt-n50" inputMode="decimal" aria-invalid={n50Over || undefined} aria-describedby={n50Over ? "vt-n50-err" : undefined}
                        className={`${TABLE_CONTROL} num text-right max-w-[120px] ml-auto block ${n50Over ? "!border-warn" : ""}`}
                        value={klima.n50}
                        onChange={e => setKlima(kl => ({ ...kl, n50: e.target.value }))}
                        placeholder="1.5" />
                      {n50Over && <p id="vt-n50-err" className="mt-0.5 text-[0.6875rem] text-warn">Over grenseverdi ≤ 1,5 h⁻¹</p>}
                    </td>
                    <td className="num">h⁻¹</td>
                  </tr>
                  <tr>
                    <td>Romvolum</td>
                    <td className="num font-semibold">V</td>
                    <td className={`text-right ${pN(klima.volum) ? "num font-semibold" : "text-steel text-[0.75rem]"}`}>
                      {pN(klima.volum) ? klima.volum : "— (fyll inn i Klimadata)"}
                    </td>
                    <td className="num">m³</td>
                  </tr>
                  <tr>
                    <td><label htmlFor="vt-faktor">Faktor for å bestemme n_inf</label></td>
                    <td className="num font-semibold">÷</td>
                    <td className="text-right">
                      <input id="vt-faktor" inputMode="decimal" aria-describedby="vt-faktor-hint"
                        className={`${TABLE_CONTROL} num text-right max-w-[120px] ml-auto block`}
                        value={infiltrasjonFaktor}
                        onChange={e => setInfiltrasjonFaktor(e.target.value)}
                        placeholder="20" />
                      <p id="vt-faktor-hint" className="mt-0.5 text-[0.6875rem] text-steel">NS 3031: 15–25</p>
                    </td>
                    <td>—</td>
                  </tr>
                  <tr className="bg-orange-50">
                    <td>Reelt infiltrasjonstall</td>
                    <td className="num font-bold">n_inf</td>
                    <td className="num text-right font-bold text-orange-ink">{nInfDisplay}</td>
                    <td className="num">h⁻¹</td>
                  </tr>
                  <tr className="bg-orange-50">
                    <td className="font-semibold">Varmetapskoeffisient for infiltrasjon</td>
                    <td className="num font-bold">H_inf</td>
                    <td className="num text-right font-bold text-orange-ink text-[0.9375rem]">{res.H_inf > 0 ? f2(res.H_inf) : "—"}</td>
                    <td className="num font-semibold">W/K</td>
                  </tr>
                </tbody>
              </table>
            </div>
            {/* Formel-linje */}
            <p className="mt-3 num text-[0.8125rem] text-steel break-words">
              H_inf = 0,33 × n_inf × V
              {res.H_inf > 0 && (
                <span className="text-navy">
                  {" "}{nInfFormel}
                  <span className="font-semibold text-orange-ink">{f2(res.H_inf)} W/K</span>
                </span>
              )}
            </p>
          </Panel>

          {/* ── Ventilasjon ── */}
          <Panel title="Ventilasjon og luftmengder" icon="mode_fan">
            <FieldGrid>
              <Field label="Luftmengde q_vent" hint="TEK17: ≥ 1,2 m³/h per m² BRA for bolig">
                <Input inputMode="decimal" unit="m³/h" value={vent.q_vent} onChange={e => setVent(v => ({ ...v, q_vent: e.target.value }))} placeholder="f.eks. 120" />
              </Field>
              <Field label="Varmegjenvinning η" hint={etaUnder ? "Under grenseverdien i TEK17 (≥ 80 %)" : undefined}>
                <Input inputMode="decimal" unit="%" value={vent.eta} onChange={e => setVent(v => ({ ...v, eta: e.target.value }))} placeholder="80" />
              </Field>
            </FieldGrid>
            {res.H_vent > 0 && (
              <p className="mt-3 num text-[0.8125rem] text-steel break-words">
                H_vent = 0,33 × {vent.q_vent} × (1 − {vent.eta}%) = <span className="font-semibold text-orange-ink">{f2(res.H_vent)} W/K</span>
              </p>
            )}
          </Panel>

          {/* ── Indre laster & gratisvarme ── */}
          <Panel title="Indre laster og gratisvarme" icon="emoji_objects">
            <FieldGrid cols={3}>
              {([
                ["antall_pers", "Antall personer",               "2",    "",          ""],
                ["timer_dag",   "Brukstimer per dag",            "16",   "h",         "Brukes for personvarme og belysning"],
                ["belysning",   "Belysning + utstyr",            "4.0",  "W/m²",      "TEK17 sjablon: 4 W/m²"],
                ["glass_areal", "Glassareal (sør-orientert)",    "12",   "m²",        ""],
                ["g_verdi",     "g-verdi (solenergikoeffisient)", "0.50", "",          "Typisk: 0,5–0,6 for 2-lags"],
                ["sol_innstraling","Solinnstråling mot glass",   "400",  "kWh/m²·år", "Sør ≈ 650 · Øst/Vest ≈ 400 · Nord ≈ 150"],
              ] as [keyof IndreLaster, string, string, string, string][]).map(([k, lbl, ph, unit, hint]) => (
                <Field key={k} label={lbl} hint={hint || undefined}>
                  <Input inputMode="decimal" unit={unit || undefined} className={unit.length > 4 ? "!pr-24" : ""}
                    value={indre[k]} onChange={e => setIndre(i => ({ ...i, [k]: e.target.value }))} placeholder={ph} />
                </Field>
              ))}
            </FieldGrid>
            {res.Q_gains > 0 && (
              <div className="mt-4 rounded-lg bg-mist border border-line px-3.5 py-3 text-[0.8125rem] text-steel-700">
                <span className="font-semibold text-navy">Gratisvarme: </span>
                Personvarme <span className="num">{f0(res.Q_pers)}</span> + Belysning/utstyr <span className="num">{f0(res.Q_equip)}</span> + Sol <span className="num">{f0(res.Q_sol)}</span> ={" "}
                <span className="num font-semibold text-orange-ink">{f0(res.Q_gains)} kWh/år</span>
                <span className="ml-2">(utnyttelse 95%)</span>
              </div>
            )}
          </Panel>
        </CalculatorLayout>
      </div>
    </>
  );
}
