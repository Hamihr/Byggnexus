import type { Tek17Type } from "@/lib/beregninger/uverdi";
import { TEK17_GRENSER } from "@/lib/beregninger/uverdi";
import Grensesammenligning from "@/components/ui/Grensesammenligning";

/**
 * Nøytral sammenligning av U_korr mot TEK17-grenseverdiene for boliger.
 * Innenfor/over kommer fra tek17Kontroll i beregningsmodulen.
 */
export default function Tek17Sammenligning({
  uKorr, type, innenforMinstekrav, innenforTiltaksmodell,
}: {
  uKorr: number;
  type: Tek17Type;
  innenforMinstekrav: boolean;
  innenforTiltaksmodell: boolean;
}) {
  const g = TEK17_GRENSER[type];
  return (
    <Grensesammenligning
      tittel={`TEK17-grenseverdier · ${g.label.toLowerCase()}`}
      verdi={uKorr}
      grenser={[
        { navn: "§ 14-3 minstekrav", verdi: g.minstekrav, innenfor: innenforMinstekrav },
        { navn: "§ 14-2 tiltaksmodell", verdi: g.tiltaksmodell, innenfor: innenforTiltaksmodell },
      ]}
      merknad="Sammenligningen gjelder denne bygningsdelen alene og er veiledende. Om energikravene i TEK17 er oppfylt, avgjøres for hele bygningen og dokumenteres av ansvarlig prosjekterende."
    />
  );
}
