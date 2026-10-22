"use client";
import { AnimatePresence, motion } from "framer-motion";
import { Panel, Field, Input, FieldGrid, Button, Alert } from "@/components/ui";
import type { Grunnlag, GrunnlagKey, ProsjektInfo } from "@/lib/beregninger/skaderisiko";
import { CELL, IkonKnapp, RAD_ANIM } from "./felles";

const PROSJEKT_FELT: { field: keyof ProsjektInfo; label: string }[] = [
  { field: "navn", label: "Prosjektnavn" },
  { field: "dato", label: "Dato" },
  { field: "utfortAv", label: "Utført av" },
  { field: "prosjektNr", label: "Prosjektnr." },
  { field: "revisjon", label: "Revisjon" },
];

const TABELLER: { key: GrunnlagKey; title: string; icon: string }[] = [
  { key: "usikkerhetsTyper", title: "Usikkerhetstyper (farekilder)", icon: "report" },
  { key: "konsekvensTyper", title: "Konsekvenstyper (risikoområder)", icon: "crisis_alert" },
  { key: "evalStrategier", title: "Risikoevalueringsstrategier", icon: "rule" },
  { key: "aversjonNivaer", title: "Risikoaversjonsnivåer", icon: "tune" },
];

export default function Fase1Grunnlag({
  grunnlag, prosjektInfo, setProsjektInfo, onAdd, onUpdate, onDelete, onBrukMal, feil, onBekreft,
}: {
  grunnlag: Grunnlag;
  prosjektInfo: ProsjektInfo;
  setProsjektInfo: (fn: (p: ProsjektInfo) => ProsjektInfo) => void;
  onAdd: (key: GrunnlagKey) => void;
  onUpdate: (key: GrunnlagKey, id: string, field: "kode" | "besk", value: string) => void;
  onDelete: (key: GrunnlagKey, id: string) => void;
  onBrukMal: () => void;
  feil: string;
  onBekreft: () => void;
}) {
  return (
    <div className="flex flex-col gap-6">
      <Panel title="Prosjektinformasjon" icon="badge" description="Vises på forsiden og i bunnteksten i rapporten.">
        <FieldGrid cols={3}>
          {PROSJEKT_FELT.map(({ field, label }) => (
            <Field key={field} label={label}>
              <Input
                type={field === "dato" ? "date" : "text"}
                value={prosjektInfo[field]}
                onChange={(e) => setProsjektInfo((p) => ({ ...p, [field]: e.target.value }))}
              />
            </Field>
          ))}
        </FieldGrid>
      </Panel>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <p className="text-[0.8125rem] text-steel max-w-2xl">
          Definer kodene som brukes i resten av vurderingen. Minst én usikkerhetstype og én konsekvenstype må ha både kode og beskrivelse.
        </p>
        <Button variant="secondary" size="md" icon="auto_fix_high" onClick={onBrukMal}>
          Bruk NS 5815:2006-mal
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {TABELLER.map(({ key, title, icon }) => (
          <Panel
            key={key}
            title={title}
            icon={icon}
            bodyClassName="p-0"
            actions={<Button size="sm" variant="secondary" icon="add" onClick={() => onAdd(key)}>Legg til rad</Button>}
          >
            <div className="overflow-x-auto">
              <table className="bn-table">
                <thead>
                  <tr>
                    <th className="w-10 text-center">Nr</th>
                    <th className="w-28">Kode</th>
                    <th>Beskrivelse</th>
                    <th className="w-12"><span className="sr-only">Handlinger</span></th>
                  </tr>
                </thead>
                <tbody>
                  {grunnlag[key].length === 0 && (
                    <tr>
                      <td colSpan={4} className="text-center text-steel italic">Ingen rader ennå</td>
                    </tr>
                  )}
                  <AnimatePresence initial={false}>
                    {grunnlag[key].map((row, idx) => (
                      <motion.tr key={row.id} {...RAD_ANIM}>
                        <td className="text-center num font-semibold">{idx + 1}</td>
                        <td>
                          <input
                            className={CELL}
                            value={row.kode}
                            placeholder="Kode"
                            aria-label={`Kode, rad ${idx + 1}`}
                            onChange={(e) => onUpdate(key, row.id, "kode", e.target.value)}
                          />
                        </td>
                        <td className="min-w-40">
                          <input
                            className={CELL}
                            value={row.besk}
                            placeholder="Beskrivelse"
                            aria-label={`Beskrivelse, rad ${idx + 1}`}
                            onChange={(e) => onUpdate(key, row.id, "besk", e.target.value)}
                          />
                        </td>
                        <td>
                          <IkonKnapp ikon="delete" label={`Slett rad ${idx + 1}`} fare onClick={() => onDelete(key, row.id)} />
                        </td>
                      </motion.tr>
                    ))}
                  </AnimatePresence>
                </tbody>
              </table>
            </div>
          </Panel>
        ))}
      </div>

      {feil && <Alert tone="warn">{feil}</Alert>}

      <div className="flex justify-center sm:justify-end">
        <Button variant="primary" size="lg" iconRight="arrow_forward" onClick={onBekreft} className="whitespace-normal! text-center h-auto! min-h-12 py-2">
          Gå til Fase 2 — Risikoidentifikasjon
        </Button>
      </div>
    </div>
  );
}
