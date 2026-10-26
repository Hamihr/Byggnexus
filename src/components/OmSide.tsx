"use client";
import { PageHeader } from "@/components/ui/CalculatorLayout";
import { Card } from "@/components/ui/Card";
import { Alert, Badge } from "@/components/ui/Feedback";
import { ButtonLink } from "@/components/ui/Button";
import Icon from "@/components/ui/Icon";
import { KALKULATORER, KATEGORIER } from "@/lib/kalkulatorer";

const PRINSIPPER: { ikon: string; tittel: string; tekst: string }[] = [
  { ikon: "functions", tittel: "Synlige formler", tekst: "Hver kalkulator viser formlene og mellomregningene, slik at resultatet kan etterprøves." },
  { ikon: "menu_book", tittel: "Kilder og forutsetninger", tekst: "Standarder, anvisninger og forutsetninger oppgis i verktøyet og i PDF-rapporten." },
  { ikon: "warning", tittel: "Tydelige begrensninger", tekst: "Det som ikke er med, eller som bygger på eldre grunnlag, er merket i verktøyet." },
];

export default function OmSide() {
  const omrader = KATEGORIER.map((k) => k.navn.toLocaleLowerCase("nb").replace("hms", "HMS"));
  return (
    <div>
      <PageHeader
        crumbs={[{ label: "Hjem", href: "/" }, { label: "Om ByggNexus" }]}
        title={
          <span className="inline-flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-ikon.png" alt="" className="h-10 w-auto shrink-0" style={{ aspectRatio: "411 / 351" }} />
            Om ByggNexus
          </span>
        }
        description="Hva ByggNexus er, hvordan verktøyene er bygget opp, og hvem som står bak."
      />

      <div className="mx-auto max-w-[48rem] px-4 sm:px-6 py-8 sm:py-10 flex flex-col gap-8">
        <Card className="p-6 sm:p-7">
          <p className="text-[0.9375rem] leading-relaxed text-steel-700">
            ByggNexus samler {KALKULATORER.length} digitale fagverktøy for bygg og anlegg på ett sted. Verktøyene dekker{" "}
            {omrader.slice(0, -1).join(", ")} og {omrader[omrader.length - 1]}.
          </p>
          <p className="mt-4 text-[0.9375rem] leading-relaxed text-steel-700">
            Målet er å gjøre beregninger og analyser raskere og mer oversiktlige for studenter og fagfolk — med
            synlige formler, forutsetninger og ryddige rapporter.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            {KATEGORIER.map((k) => <Badge key={k.id} tone="neutral" icon={k.ikon}>{k.navn}</Badge>)}
            <Badge tone="neutral" icon="picture_as_pdf">PDF-rapporter</Badge>
          </div>
        </Card>

        <section aria-labelledby="prinsipper">
          <h2 id="prinsipper" className="text-[0.75rem] font-semibold uppercase tracking-[0.08em] text-steel font-sans mb-3">
            Slik er verktøyene bygget
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {PRINSIPPER.map((p) => (
              <Card key={p.tittel} className="p-5">
                <Icon name={p.ikon} size={20} className="text-orange-ink" />
                <h3 className="mt-2 text-[0.9375rem] font-bold">{p.tittel}</h3>
                <p className="mt-1 text-[0.8125rem] leading-relaxed text-steel-700">{p.tekst}</p>
              </Card>
            ))}
          </div>
        </section>

        <section aria-labelledby="utvikler">
          <h2 id="utvikler" className="text-[0.75rem] font-semibold uppercase tracking-[0.08em] text-steel font-sans mb-3">
            Hvem står bak
          </h2>
          <Card className="p-6 sm:p-7 flex flex-col sm:flex-row gap-5">
            <span className="grid place-items-center w-14 h-14 rounded-full bg-navy text-white font-display font-extrabold text-[1.1rem] shrink-0" aria-hidden>
              HI
            </span>
            <div>
              <h3 className="text-[1.125rem] font-extrabold">Hamim Ihrari</h3>
              <p className="text-[0.8125rem] font-semibold text-orange-ink mt-0.5">Byggfagstudent · Fagskolen i Oslo</p>
              <p className="mt-3 text-[0.9375rem] leading-relaxed text-steel-700">
                ByggNexus er utviklet ved siden av studiet, med utgangspunkt i beregningene byggfagstudenter og
                fagfolk møter i praksis. Verktøyene utvides og kontrolleres fortløpende. Tilbakemeldinger og
                rettelser er velkomne.
              </p>
              <a href="mailto:hamimihrari@gmail.com" className="mt-4 inline-flex items-center gap-1.5 text-[0.875rem] font-semibold text-blue hover:underline underline-offset-2">
                <Icon name="mail" size={16} /> hamimihrari@gmail.com
              </a>
            </div>
          </Card>
        </section>

        <Alert tone="warn" title="Viktig merknad">
          ByggNexus er et beregnings- og dokumentasjonsverktøy for studenter og fagfolk. Resultatene
          er beslutningsstøtte og erstatter ikke faglig kontroll. Alle kritiske beregninger i
          reelle prosjekter må kontrolleres mot gjeldende standarder (NS, Eurokoder, NS&nbsp;5814
          osv.) og skal alltid utføres og godkjennes av ansvarlig prosjekterende i henhold til{" "}
          <em>plan- og bygningsloven</em>.
        </Alert>

        <section aria-labelledby="utforsk">
          <h2 id="utforsk" className="text-[0.75rem] font-semibold uppercase tracking-[0.08em] text-steel font-sans mb-3">Utforsk også</h2>
          <Card className="p-5 sm:p-6 flex items-start gap-4">
            <span className="grid place-items-center w-10 h-10 rounded-lg bg-navy-100 text-navy shrink-0"><Icon name="straighten" size={22} /></span>
            <div>
              <h3 className="text-[1rem] font-bold">ByggKalk Pro</h3>
              <p className="mt-1 text-[0.875rem] text-steel-700 leading-relaxed">
                For arealoppmåling (BRA/BYA) i henhold til NS&nbsp;3940:2023, besøk gjerne søsterplattformen{" "}
                <a href="https://byggkalk.pro/" target="_blank" rel="noopener noreferrer" className="font-semibold text-blue hover:underline underline-offset-2">
                  ByggKalk Pro
                </a>.
              </p>
            </div>
          </Card>
        </section>

        <div>
          <ButtonLink href="/" variant="ghost" size="sm" icon="arrow_back">Tilbake til forsiden</ButtonLink>
        </div>
      </div>
    </div>
  );
}
