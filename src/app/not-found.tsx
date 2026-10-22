import { ButtonLink } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg px-4 py-20 text-center">
      <p className="num text-[0.8125rem] font-semibold text-orange-ink">404</p>
      <h1 className="mt-2 text-[1.75rem] font-extrabold">Fant ikke siden</h1>
      <p className="mt-2 text-[0.9375rem] text-steel">
        Siden finnes ikke eller er flyttet. Alle kalkulatorene finner du i oversikten.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <ButtonLink href="/kalkulatorer" variant="primary" iconRight="arrow_forward">Alle kalkulatorer</ButtonLink>
        <ButtonLink href="/" variant="secondary">Til forsiden</ButtonLink>
      </div>
    </div>
  );
}
