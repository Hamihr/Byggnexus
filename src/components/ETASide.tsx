"use client";
import { useState } from "react";
import { BlockMath } from "react-katex";
import EngineeringLayout, {
  GuideSection,
  GuideFormula,
  GuideExampleButton,
} from "@/components/layout/EngineeringLayout";
import HendelsesTreKalkulator from "@/components/calculators/HendelsesTreKalkulator";

export default function ETASide() {
  const [exampleKey, setExampleKey] = useState(0);

  function loadExample() {
    if (typeof window !== "undefined") {
      localStorage.setItem("eta-example", JSON.stringify({ trigger: true }));
    }
    setExampleKey((k) => k + 1);
  }

  const guide = (
    <>
      <GuideSection title="Hva er ETA?">
        Hendelsestreanalyse (ETA) starter med en initierende hendelse og
        analyserer konsekvensene gjennom barriere-logikk.
      </GuideSection>

      <GuideFormula>
        <BlockMath math="K_n = K_{n-1} \cdot (1 - p_n), \quad K_0 = 1" />
      </GuideFormula>

      <GuideSection title="ALARP-prinsippet">
        Residualrisiko bør reduseres til et nivå som er «As Low As Reasonably
        Practicable» (NS 5814 § 6.2).
      </GuideSection>

      <GuideSection title="Referanse">
        NS 5814:2021 Krav til risikovurderinger
      </GuideSection>

      <GuideExampleButton
        label="Last inn Stillas-case (Fall fra høyde)"
        onClick={loadExample}
      />
    </>
  );

  return (
    <EngineeringLayout
      title="ETA – Hendelsestre"
      subtitle="Barriere-analyse og kumulativ sviktsannsynlighet"
      standard="NS 5814:2021"
      category="Sikkerhet & Tilstand"
      categoryHref="/kalkulatorer"
      guide={guide}
    >
      <HendelsesTreKalkulator key={exampleKey} />
    </EngineeringLayout>
  );
}
