"use client";
import type { Dispatch, SetStateAction } from "react";
import { Panel, Button, Field, Textarea, SectionLabel } from "@/components/ui";
import {
  unikeProsesser, visteProsesserTekst, gyldigeUsikkerhetsTyper, konsekvensTyperForFilter, gyldigeKonsekvensTyper,
  byggFase2CellLabels, byggFase4CellLabels, harFase4Data, RISIKO_LEGENDE,
  type Grunnlag, type GrunnlagRad, type Hendelse, type Fase3State, type Fase4Rad,
} from "@/lib/beregninger/skaderisiko";
import RisikoMatrise from "./RisikoMatrise";

type FilterNøkkel = "plotProsess" | "plotUsikkerhet" | "plotKonsekvens";

function FilterTabell({
  tittel, kolonne, rader, tom, fase3, nøkkel, setFase3, kodeKlasse,
}: {
  tittel: string;
  kolonne: [string, string];
  rader: { key: string; nr: string; navn: string }[];
  tom: string;
  fase3: Fase3State;
  nøkkel: FilterNøkkel;
  setFase3: Dispatch<SetStateAction<Fase3State>>;
  kodeKlasse?: string;
}) {
  return (
    <div>
      <SectionLabel className="mb-1.5">{tittel}</SectionLabel>
      <div className="overflow-x-auto rounded-md border border-line">
        <table className="bn-table">
          <thead>
            <tr><th>{kolonne[0]}</th><th>{kolonne[1]}</th><th className="text-center">Plot</th></tr>
          </thead>
          <tbody>
            {rader.length === 0 && (
              <tr><td colSpan={3} className="text-steel italic">{tom}</td></tr>
            )}
            {rader.map((r) => (
              <tr key={r.key}>
                <td className={`num ${kodeKlasse ?? ""}`}>{r.nr}</td>
                <td>{r.navn}</td>
                <td className="text-center">
                  <input
                    type="checkbox"
                    className="accent-navy size-5 sm:size-4 cursor-pointer"
                    aria-label={`Vis ${r.navn} i matrisen`}
                    checked={fase3[nøkkel][r.key] !== false}
                    onChange={(e) =>
                      setFase3((f) => ({ ...f, [nøkkel]: { ...f[nøkkel], [r.key]: e.target.checked } }))
                    }
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ValgGruppe({
  legend, navn, rader, valgt, onVelg, tom,
}: { legend: string; navn: string; rader: GrunnlagRad[]; valgt: string; onVelg: (kode: string) => void; tom: string }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-[0.8125rem] font-semibold text-navy">{legend}</legend>
      {rader.length === 0 ? (
        <p className="text-[0.75rem] text-steel italic">{tom}</p>
      ) : (
        <div className="flex flex-col gap-1">
          {rader.map((r) => (
            <label key={r.id} className="flex min-h-10 sm:min-h-8 cursor-pointer items-start gap-2 rounded-md px-1.5 py-1 text-[0.8125rem] hover:bg-mist">
              <input
                type="radio"
                name={navn}
                value={r.kode}
                checked={valgt === r.kode}
                onChange={() => onVelg(r.kode)}
                className="mt-0.5 accent-navy size-4 shrink-0"
              />
              <span className="text-steel-700">
                <strong className="num text-navy">{r.kode}</strong>
                {r.besk ? ` – ${r.besk}` : ""}
              </span>
            </label>
          ))}
        </div>
      )}
    </fieldset>
  );
}

export default function Fase3Analyse({
  grunnlag, hendelser, fase3, setFase3, fase4Data, onSynkroniser, onLabelClick,
}: {
  grunnlag: Grunnlag;
  hendelser: Hendelse[];
  fase3: Fase3State;
  setFase3: Dispatch<SetStateAction<Fase3State>>;
  fase4Data: Record<string, Fase4Rad>;
  onSynkroniser: () => void;
  onLabelClick: (h: Hendelse) => void;
}) {
  const uniqueProsesser = unikeProsesser(hendelser);
  const gyldigeKTyper = gyldigeKonsekvensTyper(grunnlag);
  const før = byggFase2CellLabels(hendelser, fase3, gyldigeKTyper);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[15rem_minmax(0,1fr)] xl:grid-cols-[15rem_minmax(0,1fr)_17rem] gap-6 items-start">
      <Panel title="Filter" icon="filter_alt" description="Velg hva som plottes i matrisen.">
        <div className="flex flex-col gap-4">
          <FilterTabell
            tittel="Prosess" kolonne={["Nr", "Prosess"]} tom="Ingen prosesser"
            rader={uniqueProsesser.map((name, i) => ({ key: name, nr: String(i + 1), navn: name }))}
            fase3={fase3} nøkkel="plotProsess" setFase3={setFase3}
          />
          <FilterTabell
            tittel="Usikkerhetstype" kolonne={["Kode", "Usikkerhetstype"]} tom="Ingen typer" kodeKlasse="font-semibold"
            rader={gyldigeUsikkerhetsTyper(grunnlag).map((r) => ({ key: r.kode, nr: r.kode, navn: r.besk }))}
            fase3={fase3} nøkkel="plotUsikkerhet" setFase3={setFase3}
          />
          <FilterTabell
            tittel="Konsekvenstype" kolonne={["Kode", "Konsekvenstype"]} tom="Ingen typer" kodeKlasse="font-semibold text-orange-ink"
            rader={konsekvensTyperForFilter(grunnlag).map((r) => ({ key: r.kode, nr: r.kode, navn: r.besk }))}
            fase3={fase3} nøkkel="plotKonsekvens" setFase3={setFase3}
          />
        </div>
      </Panel>

      <Panel
        title="Risikomatrise"
        icon="grid_on"
        description={visteProsesserTekst(uniqueProsesser, fase3)}
        actions={<Button size="sm" variant="secondary" icon="sync" onClick={onSynkroniser}>Synkroniser filter</Button>}
      >
        <ul className="mb-4 flex flex-wrap gap-x-4 gap-y-1" aria-label="Fargeforklaring">
          {RISIKO_LEGENDE.map(({ col, label }) => (
            <li key={label} className="flex items-center gap-1.5 text-[0.75rem] text-steel-700 whitespace-pre">
              <span className="size-3.5 rounded-sm border border-line" style={{ background: col }} aria-hidden />
              {label}
            </li>
          ))}
        </ul>
        {!harFase4Data(fase4Data) ? (
          <RisikoMatrise tittel="Risikomatrise" cellLabels={før} onLabelClick={onLabelClick} />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="min-w-0">
              <p className="mb-2 text-[0.8125rem] font-semibold text-navy">Risikobilde Før Tiltak</p>
              <RisikoMatrise tittel="Risikobilde før tiltak" cellLabels={før} onLabelClick={onLabelClick} />
            </div>
            <div className="min-w-0">
              <p className="mb-2 text-[0.8125rem] font-semibold text-orange-ink">Risikobilde Etter Tiltak</p>
              <RisikoMatrise
                tittel="Risikobilde etter tiltak"
                cellLabels={byggFase4CellLabels(hendelser, fase3, fase4Data, gyldigeKTyper)}
                onLabelClick={onLabelClick}
              />
            </div>
          </div>
        )}
        <p className="mt-3 text-[0.75rem] text-steel">Etikett: prosessnr.:hendelsesnr.-dominerende konsekvenstype. Klikk for å markere raden i Fase 2.</p>
      </Panel>

      <Panel title="Risikoevaluering" icon="fact_check" className="lg:col-span-2 xl:col-span-1">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-5">
          <ValgGruppe
            legend="Evalueringsstrategi" navn="evaluering" rader={grunnlag.evalStrategier} valgt={fase3.evalueringValg}
            tom="Definer strategier i Fase 1 for å aktivere dette."
            onVelg={(kode) => setFase3((f) => ({ ...f, evalueringValg: kode }))}
          />
          <ValgGruppe
            legend="Risikoaversjon" navn="aversjon" rader={grunnlag.aversjonNivaer} valgt={fase3.aversjonValg}
            tom="Definer nivåer i Fase 1 for å aktivere dette."
            onVelg={(kode) => setFase3((f) => ({ ...f, aversjonValg: kode }))}
          />
          <Field label="Begrunnelse" className="sm:col-span-2 xl:col-span-1">
            <Textarea
              rows={3}
              value={fase3.begrunnelse}
              onChange={(e) => setFase3((f) => ({ ...f, begrunnelse: e.target.value }))}
              placeholder="Begrunn risikovurderingen…"
            />
          </Field>
        </div>
      </Panel>
    </div>
  );
}
