"use client";
import { Fragment, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BlockMath } from "react-katex";
import "katex/dist/katex.min.css";
import { Panel, Alert, StatGrid, Stat, ResultList, ResultRow, EmptyState } from "@/components/ui";
import {
  cellColor, gyldigeKonsekvensTyper, fase4Oppsummering, fase4RadVerdier, deltaRTekst, pctRedTekst, fase4Formler,
  type Grunnlag, type Hendelse, type Fase4Rad,
} from "@/lib/beregninger/skaderisiko";
import { CELL, SkalaSelect, RisikoChip, RAD_ANIM } from "./felles";

export default function Fase4Restrisiko({
  grunnlag, hendelser, fase4Data, onUpdate, onUpdateK,
}: {
  grunnlag: Grunnlag;
  hendelser: Hendelse[];
  fase4Data: Record<string, Fase4Rad>;
  onUpdate: (hendelseId: string, field: "sEtter" | "kommentar", value: string | number) => void;
  onUpdateK: (hendelseId: string, kode: string, value: number) => void;
}) {
  const [visOriginalRisiko, setVisOriginalRisiko] = useState(false);
  const [openUtregning, setOpenUtregning] = useState<Record<string, boolean>>({});
  const gyldigeKTyper = gyldigeKonsekvensTyper(grunnlag);
  const o = fase4Oppsummering(hendelser, fase4Data);
  const antallKol = 8 + gyldigeKTyper.length;

  return (
    <div className="flex flex-col gap-6">
      <StatGrid className="lg:grid-cols-3">
        <Stat tone="ok" icon="check_circle" label="Lav / Akseptabel · R' = S' × K' ≤ 5" value={o.greenCount} />
        <Stat tone="warn" icon="warning" label="Moderat · R' = S' × K' = 6–14" value={o.yellowCount} />
        <Stat tone="danger" icon="dangerous" label="Kritisk · R' = S' × K' ≥ 15 (NS 5815:2006)" value={o.redCount} />
      </StatGrid>

      {o.redCount > 0 && (
        <Alert tone="warn" title={`ALARP: ${o.redCount} hendelse(r) med kritisk restrisiko`}>
          Ytterligere tiltak må vurderes. Begrunnelse kreves i kommentarfeltet for røde rader.
        </Alert>
      )}

      {o.sigmaRFor > 0 && (
        <Panel title="ΔR – Risikoreduksjon (totalt)" icon="trending_down">
          <ResultList className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 sm:gap-x-6">
            <ResultRow label="ΣR (før)" value={o.sigmaRFor} />
            <ResultRow label="ΣR' (etter)" value={o.sigmaREtter > 0 ? o.sigmaREtter : "–"} />
            <ResultRow label="Reduksjon" value={o.sigmaREtter > 0 ? `${o.pctTotalRed.toFixed(0)}%` : "–"} tone="primary" strong />
            <ResultRow label="R' ≥ 15 (kritisk)" value={o.kritiskEtterCount} tone={o.kritiskEtterCount > 0 ? "danger" : "ok"} strong />
          </ResultList>
        </Panel>
      )}

      <Panel
        title="Restrisiko per hendelse"
        icon="table_chart"
        description="Sett S' og K' etter tiltak. R' = S' × K', ΔR = R − R'."
        bodyClassName="p-0"
        actions={
          <label className="flex min-h-10 items-center gap-2 cursor-pointer text-[0.8125rem] text-steel-700">
            <input type="checkbox" className="accent-navy size-4" checked={visOriginalRisiko} onChange={(e) => setVisOriginalRisiko(e.target.checked)} />
            Vis opprinnelig risiko (før tiltak) som referanse
          </label>
        }
      >
        <div className="overflow-x-auto">
          <table className="bn-table min-w-[1200px]">
            <thead>
              <tr>
                <th className="sticky left-0 z-[3] w-16 text-center">Nr</th>
                <th className="sticky left-16 z-[3] w-36 shadow-[2px_0_4px_rgba(7,27,51,0.06)]">Prosjektprosess</th>
                <th className="w-52">Hendelse / Årsak</th>
                <th className="w-16 text-center">S&apos;</th>
                {gyldigeKTyper.map((kt) => (
                  <th key={kt.id} className="w-16 text-center normal-case"><span className="num">K&apos;: {kt.kode}</span></th>
                ))}
                <th className="w-14 text-center">K&apos;</th>
                <th className="w-14 text-center">R&apos;</th>
                <th className="w-16 text-center">ΔR</th>
                <th className="w-16 text-center">% Red.</th>
                <th className="w-28 text-center">Status</th>
                <th>Kommentar</th>
              </tr>
            </thead>
            <tbody>
              {hendelser.length === 0 && (
                <tr>
                  <td colSpan={antallKol}>
                    <EmptyState icon="inbox" title="Ingen hendelser i Fase 2." />
                  </td>
                </tr>
              )}
              {hendelser.map((h) => {
                const f4 = fase4Data[h.id];
                const v = fase4RadVerdier(h, f4);
                const åpen = !!openUtregning[h.id];
                const navn = `hendelse ${h.prosessNr}:${h.hendelseNr}`;
                const manglerBegrunnelse = v.isKritisk && !(f4?.kommentar?.trim());
                const formler = åpen && f4?.sEtter ? fase4Formler(gyldigeKTyper, f4, v) : null;
                return (
                  <Fragment key={h.id}>
                    <tr className="[&>td]:border-b-0">
                      <td className="sticky left-0 z-[1] bg-paper text-center num font-semibold">{h.prosessNr}:{h.hendelseNr}</td>
                      <td className="sticky left-16 z-[1] bg-paper max-w-36 shadow-[2px_0_4px_rgba(7,27,51,0.05)]">{h.prosessNavn}</td>
                      <td className="max-w-52 truncate" title={h.arsak}>
                        {visOriginalRisiko && (
                          <span className="block text-[0.6875rem] text-steel num">S={h.sannsynlighet} K={v.kMaxFor > 0 ? v.kMaxFor : "–"}</span>
                        )}
                        {h.arsak}
                      </td>
                      <td>
                        {visOriginalRisiko && <span className="block text-center text-[0.6875rem] text-steel num">{h.sannsynlighet || "–"}</span>}
                        <SkalaSelect value={f4?.sEtter ?? 0} aria-label={`S' etter tiltak, ${navn}`} onVerdi={(val) => onUpdate(h.id, "sEtter", val)} />
                      </td>
                      {gyldigeKTyper.map((kt) => {
                        const val = f4?.kEtterVerdier?.[kt.kode] ?? 0;
                        const origVal = h.kVerdier[kt.kode] ?? 0;
                        return (
                          <td key={kt.id}>
                            {visOriginalRisiko && <span className="block text-center text-[0.6875rem] text-steel num">{origVal || "–"}</span>}
                            <SkalaSelect
                              value={val}
                              aria-label={`K' ${kt.kode} etter tiltak, ${navn}`}
                              style={val > 0 ? { backgroundColor: cellColor(val) } : undefined}
                              onVerdi={(nv) => onUpdateK(h.id, kt.kode, nv)}
                            />
                          </td>
                        );
                      })}
                      <td className="text-center">
                        {v.kMaxEtter > 0 ? (
                          <span className="num inline-flex items-center justify-center min-w-7 h-6 px-1.5 rounded-sm font-semibold text-navy" style={{ background: cellColor(v.kMaxEtter) }}>
                            {v.kMaxEtter}
                          </span>
                        ) : <span className="text-steel">–</span>}
                      </td>
                      <td className="text-center">
                        {f4?.sEtter && v.kMaxEtter > 0 ? <RisikoChip r={v.rEtter}>{v.rEtter}</RisikoChip> : <span className="text-steel">–</span>}
                      </td>
                      <td className={`text-center num font-semibold ${v.deltaR === null ? "text-steel" : v.deltaR > 0 ? "text-ok" : v.deltaR < 0 ? "text-danger" : "text-navy"}`}>
                        {deltaRTekst(v.deltaR)}
                      </td>
                      <td className="text-center num">{pctRedTekst(v.pctRed)}</td>
                      <td className="text-center">
                        {f4?.sEtter ? <RisikoChip r={v.rEtter} bg={v.statusColor}>{v.statusLabel}</RisikoChip> : <span className="text-steel">–</span>}
                      </td>
                      <td className="min-w-40">
                        <input
                          className={`${CELL} ${manglerBegrunnelse ? "border-danger" : ""}`}
                          aria-invalid={manglerBegrunnelse || undefined}
                          aria-label={`Kommentar, ${navn}`}
                          value={f4?.kommentar ?? ""}
                          placeholder={v.isKritisk ? "Begrunnelse kreves for kritisk risiko…" : "Kommentar…"}
                          onChange={(e) => onUpdate(h.id, "kommentar", e.target.value)}
                        />
                      </td>
                    </tr>
                    <tr>
                      <td colSpan={antallKol} className="bg-mist/60 pt-0 pb-1">
                        <div className="sticky left-0 max-w-[calc(100vw-4rem)] lg:max-w-none">
                          <button
                            type="button"
                            aria-expanded={åpen}
                            className="inline-flex min-h-10 sm:min-h-7 items-center gap-1 text-[0.75rem] font-medium text-blue hover:underline"
                            onClick={() => setOpenUtregning((prev) => ({ ...prev, [h.id]: !prev[h.id] }))}
                          >
                            <span className="material-symbols-outlined" style={{ fontSize: 16 }} aria-hidden>{åpen ? "expand_less" : "expand_more"}</span>
                            {åpen ? "Skjul utregning" : "Utregning"}
                          </button>
                          <AnimatePresence initial={false}>
                            {formler && (
                              <motion.div {...RAD_ANIM} className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 py-2 text-[0.8125rem]">
                                <div className="min-w-0">
                                  <p className="font-semibold text-navy mb-0.5">K&apos; = max(K&apos;-verdier)</p>
                                  <div className="overflow-x-auto"><BlockMath settings={{ strict: false }} math={formler.k} /></div>
                                </div>
                                <div className="min-w-0">
                                  <p className="font-semibold text-navy mb-0.5">R&apos; = S&apos; × K&apos;</p>
                                  <div className="overflow-x-auto"><BlockMath settings={{ strict: false }} math={formler.r} /></div>
                                </div>
                                <div className="min-w-0">
                                  <p className="font-semibold text-navy mb-0.5">ΔR = R − R&apos;</p>
                                  <div className="overflow-x-auto"><BlockMath settings={{ strict: false }} math={formler.delta} /></div>
                                </div>
                                {formler.pct && (
                                  <div className="min-w-0">
                                    <p className="font-semibold text-navy mb-0.5">Risikoreduksjon</p>
                                    <div className="overflow-x-auto"><BlockMath settings={{ strict: false }} math={formler.pct} /></div>
                                  </div>
                                )}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      </td>
                    </tr>
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
