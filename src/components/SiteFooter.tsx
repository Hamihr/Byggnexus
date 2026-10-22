import Link from "next/link";
import Logo from "@/components/Logo";
import { KATEGORIER } from "@/lib/kalkulatorer";
import { VisSnarveierKnapp } from "@/components/Snarveier";

export default function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-line bg-paper">
      <div className="mx-auto max-w-[80rem] 2xl:max-w-[88rem] px-4 sm:px-6 lg:px-8 py-10 grid gap-8 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Logo height="1.875rem" />
          <p className="mt-3 text-[0.8125rem] text-steel leading-relaxed max-w-sm">
            Kalkulatorer for bygg og anlegg. Beregningene er veiledende og må kontrolleres mot gjeldende standarder av ansvarlig prosjekterende.
          </p>
        </div>
        <nav aria-label="Kategorier">
          <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-steel mb-3">Kategorier</p>
          <ul className="flex flex-col gap-2 text-[0.8125rem]">
            {KATEGORIER.map((k) => (
              <li key={k.id}>
                <Link href={`/kalkulatorer?kategori=${k.id}`} className="text-navy hover:text-blue">{k.navn}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="ByggNexus">
          <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-steel mb-3">ByggNexus</p>
          <ul className="flex flex-col gap-2 text-[0.8125rem]">
            <li><Link href="/kalkulatorer" className="text-navy hover:text-blue">Alle kalkulatorer</Link></li>
            <li><Link href="/dashboard" className="text-navy hover:text-blue">Dashbord</Link></li>
            <li><Link href="/om" className="text-navy hover:text-blue">Om ByggNexus</Link></li>
            <li>
              <a href="https://www.linkedin.com/in/hamim-ihrari-527816390/" target="_blank" rel="noopener noreferrer" className="text-navy hover:text-blue">
                LinkedIn
              </a>
            </li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-line">
        <div className="mx-auto max-w-[80rem] 2xl:max-w-[88rem] px-4 sm:px-6 lg:px-8 h-12 flex items-center justify-between text-[0.75rem] text-steel">
          <span>© 2026 Hamim Ihrari</span>
          <span className="flex items-center gap-5">
            <VisSnarveierKnapp />
            <span className="num">byggnexus.com</span>
          </span>
        </div>
      </div>
    </footer>
  );
}
