"use client";
import { useState } from "react";
import { BlockMath } from "react-katex";
import {
  GuideSection,
  GuideFormula,
  GuideExampleButton,
} from "@/components/layout/EngineeringLayout";
import AvansertPERTKalkulator from "@/components/calculators/AvansertPERTKalkulator";
import type { Rad } from "@/lib/beregninger/pert";

export default function PERTAvansertSide() {
  const [exampleKey, setExampleKey] = useState(0);
  const [eksempel, setEksempel] = useState<Rad[] | undefined>(undefined);

  // Før skrev knappen til sessionStorage, men ingenting leste nøkkelen — eksempelet ble aldri lastet
  function loadExample() {
    setEksempel([{ id: `eks${exampleKey}`, tiltak: "Grunnarbeid", L: "8", T: "14", H: "35" }]);
    setExampleKey((k) => k + 1);
  }

  const guide = (
    <>
      <GuideSection title="P1/P99 metoden">
        I stedet for L/H (±1.28σ), bruker avansert PERT P1 og P99 (±3σ) for å
        fange ekstremscenarier bedre.
      </GuideSection>

      <GuideFormula>
        <BlockMath math="T_e = \frac{P_1 + 2.9M + P_{99}}{4.9}" />
      </GuideFormula>

      <GuideFormula>
        <BlockMath math="\sigma = \frac{P_{99} - P_1}{6}" />
      </GuideFormula>

      <GuideSection title="Når bruke avansert?">
        Grunnarbeider, nye kontraktsformer, høy usikkerhet.
      </GuideSection>

      <GuideExampleButton
        label="Last inn grunnarbeid-case (høy usikkerhet)"
        onClick={loadExample}
      />
    </>
  );

  // Layouten (tittel fra kalkulatorregisteret) rendres av kalkulatoren, som eier resultatene.
  return <AvansertPERTKalkulator key={exampleKey} guide={guide} eksempel={eksempel} />;
}
