"use client";
import { useState } from "react";
import { BlockMath } from "react-katex";
import EngineeringLayout, {
  GuideSection,
  GuideFormula,
  GuideExampleButton,
} from "@/components/layout/EngineeringLayout";
import AvansertPERTKalkulator from "@/components/calculators/AvansertPERTKalkulator";

export default function PERTAvansertSide() {
  const [exampleKey, setExampleKey] = useState(0);

  function loadExample() {
    if (typeof window !== "undefined") {
      localStorage.setItem(
        "pert-avansert-example",
        JSON.stringify({ p1: 8, mv: 14, p99: 35 })
      );
    }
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
        <BlockMath math="\sigma = \frac{P_{99} - P_1}{4.65}" />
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

  return (
    <EngineeringLayout
      title="PERT – Avansert P1/P99"
      subtitle="Usikkerhetsstyring med ekstremscenarieestimering"
      standard="NS-ISO 21500"
      category="Prosjektstyring"
      categoryHref="/kalkulatorer"
      guide={guide}
    >
      <AvansertPERTKalkulator key={exampleKey} />
    </EngineeringLayout>
  );
}
