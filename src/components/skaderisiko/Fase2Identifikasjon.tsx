"use client";
import { forwardRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BlockMath } from "react-katex";
import "katex/dist/katex.min.css";
import { Panel, Button, Alert, Badge, EmptyState } from "@/components/ui";
import {
  cellColor, risikoScore, fase2Utregning, gyldigeKonsekvensTyper, gyldigeUsikkerhetsTyper,
  SANNSYNLIGHET_KLASSER, KONSEKVENS_KLASSER,
  type Grunnlag, type GrunnlagRad, type Hendelse,
} from "@/lib/beregninger/skaderisiko";
import { CELL, IkonKnapp, SkalaSelect, RisikoChip, RAD_ANIM } from "./felles";

type Props = {
  grunnlag: Grunnlag;
  hendelser: Hendelse[];
  highlightedId: string | null;
  onUpdate: <K extends keyof Hendelse>(id: string, field: K, value: Hendelse[K]) => void;
  onUpdateK: (id: string, kode: string, value: number) => void;
  onToggleU: (id: string, kode: string) => void;
  onToggleUtregning: (id: string) => void;
  onDupliser: (id: string) => void;
  onSlett: (id: string) => void;
  onAdd: () => void;
};

function Referansetabeller() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-6">
      <Panel title="Beskrivelse sannsynlighet" icon="casino" bodyClassName="p-0">
        <div className="overflow-x-auto">
          <table className="bn-table">
            <thead>
              <tr><th className="w-16 text-center">Klasse</th><th>Sannsynlighet</th></tr>
            </thead>
            <tbody>
              {SANNSYNLIGHET_KLASSER.map(([k, v]) => (
                <tr key={k}><td className="text-center num font-semibold">{k}</td><td>{v}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <Panel title="Beskrivelse konsekvensklasser" icon="crisis_alert" bodyClassName="p-0">
        <div className="overflow-x-auto">
          <table className="bn-table min-w-[30rem]">
            <thead>
              <tr><th className="w-12 text-center">Kl.</th><th>Nedsatt helse</th><th>Umiddelbar personskade</th><th>NS 5815:2006</th></tr>
            </thead>
            <tbody>
              {KONSEKVENS_KLASSER.map(([k, a, b, c]) => (
                <tr key={k}><td className="text-center num font-semibold">{k}</td><td>{a}</td><td>{b}</td><td>{c}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

function Utregning({ h, gyldigeKTyper, colSpan }: { h: Hendelse; gyldigeKTyper: GrunnlagRad[]; colSpan: number }) {
  const u = fase2Utregning(h, gyldigeKTyper);
  return (
    <motion.tr {...RAD_ANIM}>
      <td colSpan={colSpan} className="bg-mist">
        <div className="sticky left-0 max-w-[calc(100vw-4rem)] lg:max-w-none grid grid-cols-1 md:grid-cols-3 gap-4 py-2 text-[0.8125rem]">
          <div className="min-w-0">
            <p className="font-semibold text-navy mb-1">Steg 1: Dimensjonerende konsekvens</p>
            <p className="text-steel text-[0.75rem] mb-1 num">{u.kValuesStr}</p>
            <div className="overflow-x-auto"><BlockMath settings={{ strict: false }} math={u.steg1} /></div>
            <p className="text-[0.75rem] text-steel italic">Vi velger den høyeste konsekvensen for å sikre konservativ vurdering.</p>
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-navy mb-1">Steg 2: Risikoscore (NS 5815:2006)</p>
            <div className="overflow-x-auto"><BlockMath settings={{ strict: false }} math={u.steg2} /></div>
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-navy mb-1">Steg 3: Fargenivå (R-skala)</p>
            <div className="overflow-x-auto"><BlockMath settings={{ strict: false }} math={u.steg3} /></div>
            <span
              className="inline-block mt-1 rounded-sm px-2.5 py-0.5 font-semibold text-[0.8125rem]"
              style={{ background: u.color, color: u.textColor }}
            >
              {u.label}
            </span>
            {h.tiltak && (
              <p className="mt-2 text-[0.8125rem] text-steel-700"><strong className="text-navy">Tiltak registrert:</strong> {h.tiltak}</p>
            )}
          </div>
        </div>
      </td>
    </motion.tr>
  );
}

/** Flervalg av usikkerhetstyper: chips + utvidbar avkrysningsliste i cellen (klippes ikke av tabellrulling). */
function UsikkerhetVelger({ h, typer, onToggle, radNavn }: { h: Hendelse; typer: GrunnlagRad[]; onToggle: (kode: string) => void; radNavn: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}>
      <button
        type="button"
        aria-expanded={open}
        aria-label={`Usikkerhetstyper for ${radNavn}`}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full min-h-10 sm:min-h-8 flex-wrap items-center gap-1 rounded-md border border-line-strong bg-paper px-2 py-1 text-left hover:border-steel"
      >
        {h.usikkerhetsTyper.length === 0 && <span className="text-[0.75rem] text-steel">Velg…</span>}
        {h.usikkerhetsTyper.map((kode) => <Badge key={kode} tone="navy" mono>{kode}</Badge>)}
        <span className="material-symbols-outlined ml-auto text-steel" style={{ fontSize: 16 }} aria-hidden>{open ? "expand_less" : "expand_more"}</span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="mt-1 rounded-md border border-line bg-paper p-1.5 shadow-card"
          >
            {typer.length === 0 && <p className="p-1 text-[0.75rem] text-steel">Ingen typer i Fase 1</p>}
            {typer.map((r) => (
              <label key={r.id} className="flex min-h-10 sm:min-h-8 cursor-pointer items-center gap-2 rounded px-1.5 text-[0.8125rem] hover:bg-mist">
                <input
                  type="checkbox"
                  className="accent-navy size-4"
                  checked={h.usikkerhetsTyper.includes(r.kode)}
                  onChange={() => onToggle(r.kode)}
                />
                <span className="num font-semibold text-navy">{r.kode}</span>
                <span className="text-steel-700">{r.besk}</span>
              </label>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const Fase2Identifikasjon = forwardRef<HTMLDivElement, Props>(function Fase2Identifikasjon(
  { grunnlag, hendelser, highlightedId, onUpdate, onUpdateK, onToggleU, onToggleUtregning, onDupliser, onSlett, onAdd },
  ref
) {
  const validUsikkerhetsTyper = gyldigeUsikkerhetsTyper(grunnlag);
  const gyldigeKTyper = gyldigeKonsekvensTyper(grunnlag);
  const antallKol = 12 + Math.max(gyldigeKTyper.length, 1);
  const sticky = "sticky z-[1] bg-paper";

  return (
    <div ref={ref} className="flex flex-col gap-6 scroll-mt-20">
      <Referansetabeller />

      <Panel
        title="Hendelser"
        icon="list_alt"
        description="Én rad per uønsket hendelse. R = S × K, der K er høyeste konsekvensverdi."
        bodyClassName="p-0"
        actions={<Button size="sm" variant="secondary" icon="add" onClick={onAdd}>Legg til rad</Button>}
      >
        <div className="overflow-x-auto">
          <table className="bn-table min-w-[1100px]">
            <thead>
              <tr>
                <th rowSpan={2} className="sticky left-0 z-[3] w-14 text-center">P-Nr</th>
                <th rowSpan={2} className="sticky left-14 z-[3] w-40 shadow-[2px_0_4px_rgba(7,27,51,0.06)]">Prosjektprosess</th>
                <th rowSpan={2} className="w-14 text-center">H-Nr</th>
                <th rowSpan={2} className="w-52">Årsak / kilde</th>
                <th rowSpan={2} className="w-40">Usikkerh. type</th>
                <th rowSpan={2} className="w-16 text-center">S</th>
                {gyldigeKTyper.length > 0 ? (
                  <th colSpan={gyldigeKTyper.length} className="text-center">Konsekvens</th>
                ) : (
                  <th rowSpan={2} className="text-center">K</th>
                )}
                <th rowSpan={2} className="w-16 text-center">R</th>
                <th rowSpan={2} className="w-44">Besk. konsekvens</th>
                <th rowSpan={2} className="w-40">Tiltak</th>
                <th rowSpan={2} className="w-32">Ansvarlig</th>
                <th rowSpan={2} className="w-36">Frist</th>
                <th rowSpan={2} className="w-32 text-center">Handl.</th>
              </tr>
              {gyldigeKTyper.length > 0 && (
                <tr>
                  {gyldigeKTyper.map((kt) => (
                    <th key={kt.id} className="w-16 text-center normal-case tracking-normal">
                      <span className="num">K: {kt.kode}</span>
                      <span className="block text-[0.625rem] font-normal text-steel whitespace-normal">{kt.besk}</span>
                    </th>
                  ))}
                </tr>
              )}
            </thead>
            <tbody>
              {hendelser.length === 0 && (
                <tr>
                  <td colSpan={antallKol}>
                    <div className="sticky left-0 max-w-[calc(100vw-4rem)]">
                      <EmptyState icon="playlist_add" title="Ingen hendelser ennå" action={<Button variant="primary" icon="add" onClick={onAdd}>Legg til rad</Button>}>
                        Klikk «Legg til rad» for å starte.
                      </EmptyState>
                    </div>
                  </td>
                </tr>
              )}
              <AnimatePresence initial={false}>
                {hendelser.flatMap((h, idx) => {
                  const isNewProsess = idx > 0 && h.prosessNavn !== hendelser[idx - 1].prosessNavn;
                  const r = risikoScore(h);
                  const navn = `hendelse ${h.prosessNr}:${h.hendelseNr}`;
                  const rader = [
                    <motion.tr
                      key={h.id}
                      {...RAD_ANIM}
                      className={`${isNewProsess ? "[&>td]:border-t-2 [&>td]:border-t-line-strong" : ""} ${highlightedId === h.id ? "[&>td]:bg-orange-50" : ""}`}
                    >
                      <td className={`${sticky} left-0`}>
                        <input className={`${CELL} text-center num`} value={h.prosessNr} placeholder="Nr" aria-label={`Prosessnr., ${navn}`}
                          onChange={(e) => onUpdate(h.id, "prosessNr", e.target.value)} />
                      </td>
                      <td className={`${sticky} left-14 shadow-[2px_0_4px_rgba(7,27,51,0.05)]`}>
                        <input className={CELL} value={h.prosessNavn} placeholder="Prosessnavn…" aria-label={`Prosessnavn, ${navn}`}
                          onChange={(e) => onUpdate(h.id, "prosessNavn", e.target.value)} />
                      </td>
                      <td>
                        <input className={`${CELL} text-center num`} value={h.hendelseNr} aria-label={`Hendelsesnr., ${navn}`}
                          onChange={(e) => onUpdate(h.id, "hendelseNr", e.target.value)} />
                      </td>
                      <td>
                        <input className={CELL} value={h.arsak} placeholder="Årsak / kilde…" aria-label={`Årsak / kilde, ${navn}`}
                          onChange={(e) => onUpdate(h.id, "arsak", e.target.value)} />
                      </td>
                      <td className="align-top">
                        <UsikkerhetVelger h={h} typer={validUsikkerhetsTyper} radNavn={navn} onToggle={(kode) => onToggleU(h.id, kode)} />
                      </td>
                      <td>
                        <SkalaSelect value={h.sannsynlighet} aria-label={`Sannsynlighet S, ${navn}`} onVerdi={(v) => onUpdate(h.id, "sannsynlighet", v)} />
                      </td>
                      {gyldigeKTyper.length === 0 ? (
                        <td className="text-center text-steel">–</td>
                      ) : (
                        gyldigeKTyper.map((kt) => {
                          const val = h.kVerdier[kt.kode] ?? 0;
                          return (
                            <td key={kt.id}>
                              <SkalaSelect
                                value={val}
                                aria-label={`Konsekvens ${kt.kode}, ${navn}`}
                                style={val > 0 ? { backgroundColor: cellColor(val) } : undefined}
                                onVerdi={(v) => onUpdateK(h.id, kt.kode, v)}
                              />
                            </td>
                          );
                        })
                      )}
                      <td className="text-center">
                        {r > 0 ? <RisikoChip r={r}>{r}</RisikoChip> : <span className="text-steel">–</span>}
                      </td>
                      <td>
                        <input className={CELL} value={h.konsBesk} placeholder="Beskriv konsekvens…" aria-label={`Beskrivelse av konsekvens, ${navn}`}
                          onChange={(e) => onUpdate(h.id, "konsBesk", e.target.value)} />
                      </td>
                      <td>
                        <input className={CELL} value={h.tiltak} placeholder="Tiltak…" aria-label={`Tiltak, ${navn}`}
                          onChange={(e) => onUpdate(h.id, "tiltak", e.target.value)} />
                      </td>
                      <td>
                        <input className={CELL} value={h.ansvarlig} placeholder="Ansvarlig…" aria-label={`Ansvarlig, ${navn}`}
                          onChange={(e) => onUpdate(h.id, "ansvarlig", e.target.value)} />
                      </td>
                      <td>
                        <input className={CELL} type="date" value={h.frist} aria-label={`Frist, ${navn}`}
                          onChange={(e) => onUpdate(h.id, "frist", e.target.value)} />
                      </td>
                      <td>
                        <div className="flex justify-center gap-0.5">
                          <IkonKnapp
                            ikon={h.visUtregning ? "expand_less" : "expand_more"}
                            label={h.visUtregning ? `Skjul utregning, ${navn}` : `Vis utregning, ${navn}`}
                            aktiv={h.visUtregning}
                            onClick={() => onToggleUtregning(h.id)}
                          />
                          <IkonKnapp ikon="content_copy" label={`Dupliser rad, ${navn}`} onClick={() => onDupliser(h.id)} />
                          <IkonKnapp ikon="delete" label={`Slett ${navn}`} fare onClick={() => onSlett(h.id)} />
                        </div>
                      </td>
                    </motion.tr>,
                  ];
                  if (h.visUtregning) {
                    rader.push(<Utregning key={`${h.id}-utregning`} h={h} gyldigeKTyper={gyldigeKTyper} colSpan={antallKol} />);
                  }
                  return rader;
                })}
              </AnimatePresence>
            </tbody>
          </table>
        </div>
        {gyldigeKTyper.length === 0 && (
          <div className="border-t border-line p-4">
            <Alert tone="info">Definer konsekvenstyper i Fase 1 for å aktivere K-kolonner</Alert>
          </div>
        )}
      </Panel>
    </div>
  );
});

export default Fase2Identifikasjon;
