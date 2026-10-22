"use client";
import { PageHeader } from "@/components/ui/CalculatorLayout";
import { Card } from "@/components/ui/Card";
import { Alert, Badge } from "@/components/ui/Feedback";
import { ButtonLink } from "@/components/ui/Button";
import Icon from "@/components/ui/Icon";

export default function OmSide() {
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
        description="Digital presisjon i byggfag."
      />

      <div className="mx-auto max-w-[48rem] px-4 sm:px-6 py-8 sm:py-10 flex flex-col gap-8">
        <Card className="p-6 sm:p-7">
          <p className="text-[0.9375rem] leading-relaxed text-steel-700">
            ByggNexus er en spesialisert digital verktøykasse utviklet for å forenkle og kvalitetssikre
            beregninger og analyser i byggfaget. Verktøyene dekker bygningsfysikk og energi, risikostyring
            og HMS, prosjektstyring, tilstandsvurdering, overvann og oppmåling.
          </p>
          <p className="mt-4 text-[0.9375rem] leading-relaxed text-steel-700">
            Målet er å gjøre beregningene raskere og mer oversiktlige, med synlige formler,
            forutsetninger og ryddige rapporter — samlet på ett sted, tilgjengelig for studenter
            og fagfolk i en moderne byggehverdag.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            {[
              { ikon: "calculate", label: "Ingeniørkalkulatorer" },
              { ikon: "health_and_safety", label: "NS 5814 / SJA" },
              { ikon: "layers", label: "U-verdi og TEK17" },
              { ikon: "assignment", label: "NS 3424 tilstandsgrad" },
              { ikon: "account_tree", label: "Prosjektstyring" },
              { ikon: "picture_as_pdf", label: "PDF-rapporter" },
            ].map(({ ikon, label }) => (
              <Badge key={label} tone="neutral" icon={ikon}>{label}</Badge>
            ))}
          </div>
        </Card>

        <section aria-labelledby="utvikler">
          <h2 id="utvikler" className="text-[0.75rem] font-semibold uppercase tracking-[0.08em] text-steel font-sans mb-3">
            Utviklet av fagfolk for fremtiden
          </h2>
          <Card className="p-6 sm:p-7 flex flex-col sm:flex-row gap-5">
            <span className="grid place-items-center w-14 h-14 rounded-full bg-navy text-white font-display font-extrabold text-[1.1rem] shrink-0" aria-hidden>
              HI
            </span>
            <div>
              <h3 className="text-[1.125rem] font-extrabold">Hamim Ihrari</h3>
              <p className="text-[0.8125rem] font-semibold text-orange-ink mt-0.5">Byggfagstudent · Fagskolen i Oslo</p>
              <p className="mt-3 text-[0.9375rem] leading-relaxed text-steel-700">
                Med en dyp forståelse for konstruksjon, statikk og norske byggeregler, er ByggNexus
                designet for å være det studenter og fagfolk trenger: Et pålitelig verktøy som fjerner
                tvil, reduserer manuelle feilkilder og genererer klare, faglige rapporter for en moderne
                byggehverdag.
              </p>
              <a href="mailto:hamimihrari@gmail.com" className="mt-4 inline-flex items-center gap-1.5 text-[0.875rem] font-semibold text-blue hover:underline underline-offset-2">
                <Icon name="mail" size={16} /> hamimihrari@gmail.com
              </a>
            </div>
          </Card>
        </section>

        <Alert tone="warn" title="Viktig merknad">
          Dette er et <strong>pedagogisk verktøy</strong> utviklet for studenter. Verktøyet er ment
          som støtte i læringsprosessen og for akademiske oppgaver. Alle kritiske beregninger i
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
