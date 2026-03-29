"use client";
import { useState } from "react";
import { BlockMath } from "react-katex";
import EngineeringLayout, {
  GuideSection,
  GuideFormula,
  GuideExampleButton,
} from "@/components/layout/EngineeringLayout";
import StandardPERTKalkulator from "@/components/calculators/StandardPERTKalkulator";

export default function PERTStandardSide() {
  const [exampleKey, setExampleKey] = useState(0);

  function loadExample() {
    if (typeof window !== "undefined") {
      localStorage.setItem(
        "pert-standard-example",
        JSON.stringify({ lo: 3, tv: 5, hv: 10 })
      );
    }
    setExampleKey((k) => k + 1);
  }

  const guide = (
    <>
      <GuideSection title="Hva er PERT?">
        Beta-distribusjon brukes til å estimere usikkert arbeid ved å vekte tre
        scenarioer: optimistisk, sannsynlig og pessimistisk.
      </GuideSection>

      <GuideFormula>
        <BlockMath math="t_e = \frac{t_o + 4t_m + t_p}{6}" />
      </GuideFormula>

      <GuideFormula>
        <BlockMath math="\sigma = \frac{t_p - t_o}{6}" />
      </GuideFormula>

      <GuideSection title="Risikoavsetning">
        Te minus Tm viser forventet forsinkelse.
      </GuideSection>

      <GuideSection title="Standard (ref)">
        NS-ISO 21500 Veiledning i prosjektledelse
      </GuideSection>

      <GuideExampleButton
        label="Last inn betongherding-case"
        onClick={loadExample}
      />
    </>
  );

  return (
    <EngineeringLayout
      title="PERT – Standard"
      subtitle="Tidsestimering med Beta-distribusjon"
      standard="NS-ISO 21500"
      category="Prosjektstyring"
      categoryHref="/kalkulatorer"
      guide={guide}
    >
      <StandardPERTKalkulator key={exampleKey} />
    </EngineeringLayout>
  );
}
