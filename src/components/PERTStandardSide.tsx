"use client";
import { useState } from "react";
import { BlockMath } from "react-katex";
import {
  GuideSection,
  GuideFormula,
  GuideExampleButton,
} from "@/components/layout/EngineeringLayout";
import StandardPERTKalkulator from "@/components/calculators/StandardPERTKalkulator";
import type { Rad } from "@/lib/beregninger/pert";

export default function PERTStandardSide() {
  const [exampleKey, setExampleKey] = useState(0);
  const [eksempel, setEksempel] = useState<Rad[] | undefined>(undefined);

  // Før skrev knappen til sessionStorage, men ingenting leste nøkkelen — eksempelet ble aldri lastet
  function loadExample() {
    setEksempel([{ id: `eks${exampleKey}`, tiltak: "Betongherding", L: "3", T: "5", H: "10" }]);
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

  // Layouten (tittel fra kalkulatorregisteret) rendres av kalkulatoren, som eier resultatene.
  return <StandardPERTKalkulator key={exampleKey} guide={guide} eksempel={eksempel} />;
}
