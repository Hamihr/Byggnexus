/**
 * Teknisk skisse av bjelken: opplager, laster med etiketter, mål og (etter beregning) opplagerreaksjoner.
 * Fargene er satt direkte (ikke CSS-klasser), slik at skissen blir lik på skjerm og i PDF.
 * Tegnes etter samme mal som figurene i Byggforsk 421.051.
 */
import type { ReactNode } from "react";
import { fmt } from "@/lib/beregninger/snolast";
import type { TilfelleId, Opplager } from "@/lib/beregninger/statikk";

export const FARGE = {
  navy: "#071B33",
  oransje: "#FF6500",
  oransjeTekst: "#C44A00",
  blaa: "#3563F6",
  staal: "#64748B",
  linje: "#C9D3DF",
  ok: "#0F7B4F",
};

export interface SkisseInndata {
  tilfelle: TilfelleId;
  l: number | null;
  q: number | null;
  a: number | null;
  b: number | null;
  F: number | null;
  F1: number | null;
  F2: number | null;
}

const W = 640;
const X0 = 70, X1 = 570;
const YB = 132; // bjelkens overkant
const BH = 7; // bjelkehøyde

/* Enheter i skissen: mm, N, N/mm og Nmm (samme som steg 4) */
const m = (v: number | null) => (v === null ? null : `${fmt(v, 0)} mm`);

function Pil({ x, y1, y2, farge, bredde = 1.6, hode = 6 }: { x: number; y1: number; y2: number; farge: string; bredde?: number; hode?: number }) {
  const ned = y2 > y1;
  const s = ned ? -1 : 1;
  return (
    <g>
      <line x1={x} y1={y1} x2={x} y2={y2 + s * hode * 0.8} stroke={farge} strokeWidth={bredde} />
      <path d={`M ${x} ${y2} L ${x - hode * 0.6} ${y2 + s * hode * 1.4} L ${x + hode * 0.6} ${y2 + s * hode * 1.4} Z`} fill={farge} />
    </g>
  );
}

/** Målelinje med endestreker og tekst under. */
function Maal({ x1, x2, y, tekst, k }: { x1: number; x2: number; y: number; tekst: string; k: number }) {
  if (x2 - x1 < 1) return null;
  return (
    <g>
      <line x1={x1} y1={y} x2={x2} y2={y} stroke={FARGE.staal} strokeWidth={1} />
      <line x1={x1} y1={y - 5} x2={x1} y2={y + 5} stroke={FARGE.staal} strokeWidth={1} />
      <line x1={x2} y1={y - 5} x2={x2} y2={y + 5} stroke={FARGE.staal} strokeWidth={1} />
      <text x={(x1 + x2) / 2} y={y + 6 + 9 * k} textAnchor="middle" fontSize={12 * k} fill={FARGE.staal} fontFamily="Inter, Arial, sans-serif" style={{ fontVariantNumeric: "tabular-nums" }}>{tekst}</text>
    </g>
  );
}

function Leddopplager({ x }: { x: number }) {
  const y = YB + BH;
  return (
    <g>
      <path d={`M ${x} ${y} L ${x - 11} ${y + 18} L ${x + 11} ${y + 18} Z`} fill="#fff" stroke={FARGE.navy} strokeWidth={1.6} />
      <line x1={x - 17} y1={y + 18} x2={x + 17} y2={y + 18} stroke={FARGE.navy} strokeWidth={1.6} />
      {Array.from({ length: 5 }, (_, i) => <line key={i} x1={x - 15 + i * 7} y1={y + 19} x2={x - 20 + i * 7} y2={y + 25} stroke={FARGE.staal} strokeWidth={1} />)}
    </g>
  );
}

function Rulleopplager({ x }: { x: number }) {
  const y = YB + BH;
  return (
    <g>
      <path d={`M ${x} ${y} L ${x - 11} ${y + 14} L ${x + 11} ${y + 14} Z`} fill="#fff" stroke={FARGE.navy} strokeWidth={1.6} />
      <circle cx={x - 6} cy={y + 17} r={2.6} fill="#fff" stroke={FARGE.navy} strokeWidth={1.3} />
      <circle cx={x + 6} cy={y + 17} r={2.6} fill="#fff" stroke={FARGE.navy} strokeWidth={1.3} />
      <line x1={x - 17} y1={y + 20} x2={x + 17} y2={y + 20} stroke={FARGE.navy} strokeWidth={1.6} />
      {Array.from({ length: 5 }, (_, i) => <line key={i} x1={x - 15 + i * 7} y1={y + 21} x2={x - 20 + i * 7} y2={y + 27} stroke={FARGE.staal} strokeWidth={1} />)}
    </g>
  );
}

function Innspenning({ x }: { x: number }) {
  return (
    <g>
      <line x1={x} y1={YB - 30} x2={x} y2={YB + BH + 30} stroke={FARGE.navy} strokeWidth={2} />
      {Array.from({ length: 9 }, (_, i) => <line key={i} x1={x} y1={YB - 28 + i * 8} x2={x + 9} y2={YB - 34 + i * 8} stroke={FARGE.staal} strokeWidth={1} />)}
    </g>
  );
}

/** Jevnt fordelt last: blokk med piler ned mot bjelken. */
function JevnLast({ x1, x2, tekst, k }: { x1: number; x2: number; tekst: string; k: number }) {
  if (x2 - x1 < 2) return null;
  const n = Math.max(2, Math.round((x2 - x1) / 34));
  const topp = YB - 46;
  return (
    <g>
      <rect x={x1} y={topp} width={x2 - x1} height={12} fill={FARGE.blaa} fillOpacity={0.14} stroke={FARGE.blaa} strokeWidth={1.2} />
      {Array.from({ length: n + 1 }, (_, i) => {
        const x = x1 + ((x2 - x1) * i) / n;
        return <Pil key={i} x={x} y1={topp + 12} y2={YB - 1} farge={FARGE.blaa} bredde={1.2} hode={4.5} />;
      })}
      <text x={(x1 + x2) / 2} y={topp - 7} textAnchor="middle" fontSize={13 * k} fontWeight={600} fill={FARGE.blaa} fontFamily="Inter, Arial, sans-serif" style={{ fontVariantNumeric: "tabular-nums" }}>{tekst}</text>
    </g>
  );
}

function Punktlast({ x, tekst, hoyde = 0, k }: { x: number; tekst: string; hoyde?: number; k: number }) {
  const topp = YB - 62 - hoyde;
  return (
    <g>
      <Pil x={x} y1={topp} y2={YB - 1} farge={FARGE.oransje} bredde={2.4} hode={7} />
      <text x={x} y={topp - 7} textAnchor="middle" fontSize={13 * k} fontWeight={600} fill={FARGE.oransjeTekst} fontFamily="Inter, Arial, sans-serif" style={{ fontVariantNumeric: "tabular-nums" }}>{tekst}</text>
    </g>
  );
}

/** tekstSkala > 1 gir større tekst når skissen vises smalt (mobil). */
export default function BjelkeSkisse({
  inn, opplagere, tekstSkala = 1, visVerdier = true,
}: {
  inn: SkisseInndata;
  opplagere?: Opplager[] | null;
  tekstSkala?: number;
  /** false: reaksjonene merkes bare med navn (tallene står i resultattabellen) */
  visVerdier?: boolean;
}) {
  const k = tekstSkala;
  const { tilfelle } = inn;
  const utkraget = tilfelle === "31" || tilfelle === "32" || tilfelle === "33";
  // Ukjent spennvidde: tegn skjematisk med ℓ = 1 og relative plasseringer
  const l = inn.l !== null && inn.l > 0 ? inn.l : null;
  const L = l ?? 1;
  const klem = (v: number) => Math.min(Math.max(v, 0), L);
  const sx = (x: number) => X0 + ((X1 - X0) * klem(x)) / L;
  const vis = (v: number | null, std: number) => (v !== null && l !== null ? v : std * L);

  const qTekst = inn.q !== null ? `q = ${fmt(inn.q, 2)} N/mm` : "q";
  const harReaksjoner = !!opplagere && opplagere.length > 0;
  const hoyde = (harReaksjoner ? 262 : 214) + (k - 1) * 40;
  const maalY = (harReaksjoner ? 236 : 196) + (k - 1) * 30;
  const delMaalY = maalY - 16 - 10 * k;

  let last: ReactNode = null;
  let delmaal: ReactNode = null;
  if (tilfelle === "21" || tilfelle === "31") {
    last = <JevnLast x1={X0} x2={X1} tekst={qTekst} k={k} />;
  } else if (tilfelle === "22") {
    const a = vis(inn.a, 0.2), b = vis(inn.b, 0.45);
    last = <JevnLast x1={sx(a)} x2={sx(a + b)} tekst={qTekst} k={k} />;
    delmaal = (
      <>
        <Maal x1={X0} x2={sx(a)} y={delMaalY} tekst={`a = ${m(inn.a) ?? "?"}`} k={k} />
        <Maal x1={sx(a)} x2={sx(a + b)} y={delMaalY} tekst={`b = ${m(inn.b) ?? "?"}`} k={k} />
        <Maal x1={sx(a + b)} x2={X1} y={delMaalY} tekst={`c = ${l !== null && inn.a !== null && inn.b !== null ? m(l - inn.a - inn.b) : "?"}`} k={k} />
      </>
    );
  } else if (tilfelle === "25" || tilfelle === "33") {
    const a = vis(inn.a, utkraget ? 0.3 : 0.5);
    last = <Punktlast x={sx(a)} tekst={inn.F !== null ? `F = ${fmt(inn.F, 0)} N` : "F"} k={k} />;
    delmaal = (
      <>
        <Maal x1={X0} x2={sx(a)} y={delMaalY} tekst={`a = ${m(inn.a) ?? "?"}`} k={k} />
        <Maal x1={sx(a)} x2={X1} y={delMaalY} tekst={`b = ${l !== null && inn.a !== null ? m(l - inn.a) : "?"}`} k={k} />
      </>
    );
  } else if (tilfelle === "24" || tilfelle === "32") {
    // Fig. 24: midt på (ℓ/2 + ℓ/2). Fig. 32: ytterst på fri ende.
    const Ftekst = inn.F !== null ? `F = ${fmt(inn.F, 0)} N` : "F";
    if (tilfelle === "24") {
      last = <Punktlast x={sx(L / 2)} tekst={Ftekst} k={k} />;
      const halv = l !== null ? m(l / 2) : "ℓ/2";
      delmaal = (
        <>
          <Maal x1={X0} x2={sx(L / 2)} y={delMaalY} tekst={halv ?? "ℓ/2"} k={k} />
          <Maal x1={sx(L / 2)} x2={X1} y={delMaalY} tekst={halv ?? "ℓ/2"} k={k} />
        </>
      );
    } else {
      last = <Punktlast x={X0 + 2} tekst={Ftekst} k={k} />;
    }
  } else if (tilfelle === "26") {
    // Fig. 26: to like laster F, avstand a fra hvert opplager
    const a = vis(inn.a, 0.25);
    const xa = sx(a), xb = sx(L - a);
    const Ftekst = inn.F !== null ? `F = ${fmt(inn.F, 0)} N` : "F";
    last = <><Punktlast x={xa} tekst={Ftekst} k={k} /><Punktlast x={xb} tekst={Ftekst} hoyde={xb - xa < 90 ? 22 : 0} k={k} /></>;
    delmaal = (
      <>
        <Maal x1={X0} x2={xa} y={delMaalY} tekst={`a = ${m(inn.a) ?? "?"}`} k={k} />
        <Maal x1={xb} x2={X1} y={delMaalY} tekst={`a = ${m(inn.a) ?? "?"}`} k={k} />
      </>
    );
  } else if (tilfelle === "27") {
    const a = vis(inn.a, 0.25), b = vis(inn.b, 0.25);
    const xa = sx(a), xb = sx(L - b);
    const naer = xb - xa < 90;
    last = (
      <>
        <Punktlast x={xa} tekst={inn.F1 !== null ? `F₁ = ${fmt(inn.F1, 0)} N` : "F₁"} k={k} />
        <Punktlast x={xb} tekst={inn.F2 !== null ? `F₂ = ${fmt(inn.F2, 0)} N` : "F₂"} hoyde={naer ? 22 : 0} k={k} />
      </>
    );
    delmaal = (
      <>
        <Maal x1={X0} x2={xa} y={delMaalY} tekst={`a = ${m(inn.a) ?? "?"}`} k={k} />
        <Maal x1={xb} x2={X1} y={delMaalY} tekst={`b = ${m(inn.b) ?? "?"}`} k={k} />
      </>
    );
  }

  const beskrivelse = `${utkraget ? "Utkraget" : "Fritt opplagt"} bjelke${l !== null ? ` med spennvidde ${fmt(l, 0)} millimeter` : ""}.`;

  return (
    <svg viewBox={`0 0 ${W} ${hoyde}`} className="w-full h-auto" role="img" aria-label={beskrivelse}>
      {last}
      {/* Bjelke */}
      <rect x={X0} y={YB} width={X1 - X0} height={BH} fill={FARGE.navy} rx={1} />
      {/* Opplager */}
      {utkraget ? <Innspenning x={X1} /> : (<><Leddopplager x={X0} /><Rulleopplager x={X1} /></>)}
      {utkraget && <text x={X0} y={YB + BH + 4 + 11 * k} textAnchor="start" fontSize={11 * k} fill={FARGE.staal}>fri ende</text>}

      {/* Reaksjoner etter beregning */}
      {harReaksjoner && opplagere!.map((o) => {
        const x = o.x <= 0 ? X0 : X1;
        const xr = utkraget ? X1 - 30 : x;
        const venstre = !utkraget && x <= X0;
        const yTopp = YB + BH + (utkraget ? 12 : 34);
        return (
          <g key={o.navn}>
            <Pil x={xr} y1={yTopp + 34} y2={yTopp} farge={FARGE.ok} bredde={2.2} hode={6} />
            {/* Etiketten står innenfor bjelkens ender, så den ikke klippes */}
            <text x={xr + (venstre ? 10 : -10)} y={yTopp + 30} textAnchor={venstre ? "start" : "end"} fontSize={12.5 * k} fontWeight={600} fill={FARGE.ok} fontFamily="Inter, Arial, sans-serif" style={{ fontVariantNumeric: "tabular-nums" }}>
              {visVerdier ? `${o.navn} = ${fmt(o.R, 0)} N` : o.navn}
            </text>
            {o.M !== undefined && (
              <text x={xr - 10} y={yTopp + 30 + 16 * k} textAnchor="end" fontSize={12.5 * k} fontWeight={600} fill={FARGE.ok} fontFamily="Inter, Arial, sans-serif" style={{ fontVariantNumeric: "tabular-nums" }}>{visVerdier ? `M = ${fmt(o.M, 0)} Nmm` : "M"}</text>
            )}
          </g>
        );
      })}

      {delmaal}
      <Maal x1={X0} x2={X1} y={maalY} tekst={`ℓ = ${l !== null ? `${fmt(l, 0)} mm` : "?"}`} k={k} />
    </svg>
  );
}
