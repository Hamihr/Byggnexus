"use client";
import { useState, useEffect, useMemo, useCallback } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useFirestoreDraft } from "@/hooks/useFirestoreDraft";
import { BlockMath } from "react-katex";
import EngineeringLayout, {
  GuideSection,
  GuideFormula,
  GuideExampleButton,
} from "@/components/layout/EngineeringLayout";
import HendelsesTreKalkulator from "@/components/calculators/HendelsesTreKalkulator";

export default function ETASide() {
  const [exampleKey, setExampleKey] = useState(0);
  const [user, setUser] = useState<User | null>(null);
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, setUser);
    return () => unsub();
  }, []);
  // Minimal draft — just records that this tool was visited
  const draftData = useMemo(() => ({ visited: true }), []);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const handleDraftLoad = useCallback((_draft: Partial<typeof draftData>) => {}, []);
  useFirestoreDraft("eta-side", user?.uid ?? null, draftData, handleDraftLoad);

  function loadExample() {
    if (typeof window !== "undefined") {
      sessionStorage.setItem("eta-example", JSON.stringify({ trigger: true }));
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
