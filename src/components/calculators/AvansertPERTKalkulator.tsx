"use client";
import type { ReactNode } from "react";
import { InlineMath, BlockMath } from "react-katex";
import { PERTKalkulator, type PERTOppsett } from "./StandardPERTKalkulator";
import { beregnTeAvansert, type Rad } from "@/lib/beregninger/pert";

// ── Avansert P₁/P₉₉ (samme tabell og totaler som standard, annen tₑ-formel) ───
const AVANSERT: PERTOppsett = {
  draftKey: "pert-avansert",
  ids: { next: 200 },
  beregnTe: beregnTeAvansert,
  kolonner: ["TILTAK / ELEMENT", "P₁ (1-PERSENTIL)", "M (MODUS)", "P₉₉ (99-PERSENTIL)"],
  korte: ["P₁", "M", "P₉₉"],
  formel: "T_e = \\frac{P_1 + 2{,}9M + P_{99}}{4{,}9}",
  formelTekst: "Tₑ = (P₁ + 2,9 · M + P₉₉) / 4,9",
  pdfTitle: "Trippelanslag Avansert P₁/P₉₉",
  pdfStandard: "NS-EN ISO 21500:2021 · NS 5815 · P1/P99 ±3σ",
  pdfFilnavn: "ByggNexus_PERT_Avansert_",
  gradId: "normGradAdv",
  fotnote: "NS-EN ISO 21500:2021 · NS 5815 · P1/P99-metoden · ±3σ-persentiler",
  steg: [
    <div key="1">
      <p className="font-semibold text-navy">Kolonnene P₁, M og P₉₉</p>
      <ul className="list-disc pl-5 mt-2">
        <li><strong>P₁</strong> — 1-persentil: ≈ −3σ, fanger 99 % nedre</li>
        <li><strong>M</strong> — Modus: mest sannsynlig verdi</li>
        <li><strong>P₉₉</strong> — 99-persentil: ≈ +3σ</li>
      </ul>
      <p className="text-[0.75rem] text-steel mt-2">
        Metode: <strong>Avansert P₁/P₉₉</strong> — ±3σ-persentiler
      </p>
    </div>,
    <div key="2">
      <p className="font-semibold text-navy">Formel for <InlineMath math="T_e" /> (Avansert P₁/P₉₉)</p>
      <div className="my-2">
        <BlockMath math="T_e = \frac{P_1 + 2{,}9 \cdot M + P_{99}}{4{,}9}" />
      </div>
      <p className="text-steel">P1/P99 (±3σ) fanger 98 % av usikkerheten — anbefalt for store, usikre prosjekter.</p>
    </div>,
    <div key="3">
      <p className="font-semibold text-navy">Total varians og standardavvik</p>
      <div className="my-2">
        <BlockMath math="\sigma_i = \frac{H_i - L_i}{6}, \quad \sigma_{tot} = \sqrt{\sum_i \sigma_i^2}" />
      </div>
      <p className="text-steel">
        Summering av uavhengige varianser (sentralgrenseteoremet). Totalfordelingen nærmer seg Normal.
      </p>
    </div>,
  ],
};

export default function AvansertPERTKalkulator({ guide, eksempel }: { guide: ReactNode; eksempel?: Rad[] }) {
  return <PERTKalkulator oppsett={AVANSERT} guide={guide} eksempel={eksempel} />;
}
