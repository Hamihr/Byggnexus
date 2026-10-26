/**
 * Teknisk skisse av bjelken: opplager, laster med etiketter, mål og (etter beregning) opplagerreaksjoner.
 * Fargene er satt direkte (ikke CSS-klasser), slik at skissen blir lik på skjerm og i PDF.
 * Tegnes etter samme mal som figurene i Byggforsk 421.051.
 */
import type { ReactNode } from "react";
import { fmt } from "@/lib/beregninger/snolast";
import { finnTilfelle, geometri, MODELLER, type TilfelleId, type Opplager, type Geometri } from "@/lib/beregninger/statikk";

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
  l2: number | null;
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

/** Skjematisk geometri når lengdene ikke er fylt inn ennå (relative lengder). */
function skjematisk(tilfelle: TilfelleId): Geometri {
  const t = finnTilfelle(tilfelle);
  const g = geometri({ tilfelle, l: t.modell === "utkragning" ? 0.75 : t.modell === "kontinuerlig" ? 0.5 : 1, l2: 0.5, a: 0.25 })!;
  return { ...g, maal: g.maal.map((m) => ({ ...m })) };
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
  const t = finnTilfelle(tilfelle);
  const utkraget = t.modell === "utkraget";
  // Geometrien (lengde, opplagere, mål) kommer fra beregningsmodulen; mangler lengder tegnes skjematisk
  const ekte = geometri({ tilfelle, l: inn.l, l2: inn.l2, a: inn.a });
  const G = ekte ?? skjematisk(tilfelle);
  const L = G.L;
  const klem = (v: number) => Math.min(Math.max(v, 0), L);
  const sx = (x: number) => X0 + ((X1 - X0) * klem(x)) / L;
  /** Spennet ℓ (første felt) i modellens lengdeenhet, også skjematisk */
  const lFelt = G.opplagere.length > 1 ? G.opplagere[1].x - G.opplagere[0].x : L;
  /** Bruk oppgitt verdi når geometrien er kjent, ellers en relativ plassering */
  const vis = (v: number | null, std: number) => (v !== null && ekte ? v : std * lFelt);

  const qTekst = inn.q !== null ? `q = ${fmt(inn.q, 2)} N/mm` : "q";
  const Ftekst = (v: number | null, n = "F") => (v !== null ? `${n} = ${fmt(v, 0)} N` : n);
  const harReaksjoner = !!opplagere && opplagere.length > 0;
  const hoyde = (harReaksjoner ? 262 : 214) + (k - 1) * 40;
  const maalY = (harReaksjoner ? 236 : 196) + (k - 1) * 30;
  const delMaalY = maalY - 16 - 10 * k;
  const mm = (v: number | null) => (ekte ? m(v) : null);

  let last: ReactNode = null;
  let delmaal: ReactNode = null;
  const toPiler = (xa: number, xb: number, ta: string, tb: string) => (
    <><Punktlast x={sx(xa)} tekst={ta} k={k} /><Punktlast x={sx(xb)} tekst={tb} hoyde={sx(xb) - sx(xa) < 90 ? 22 : 0} k={k} /></>
  );
  switch (tilfelle) {
    case "21": case "31": case "51": case "71": case "81":
      last = <JevnLast x1={sx(0)} x2={sx(L)} tekst={qTekst} k={k} />;
      break;
    case "52": // last bare på utkragningen
      last = <JevnLast x1={sx(lFelt)} x2={sx(L)} tekst={qTekst} k={k} />;
      break;
    case "72": // last bare i venstre felt
      last = <JevnLast x1={sx(0)} x2={sx(lFelt)} tekst={qTekst} k={k} />;
      break;
    case "22": {
      const a = vis(inn.a, 0.2), b = vis(inn.b, 0.45);
      last = <JevnLast x1={sx(a)} x2={sx(a + b)} tekst={qTekst} k={k} />;
      delmaal = (
        <>
          <Maal x1={sx(0)} x2={sx(a)} y={delMaalY} tekst={`a = ${mm(inn.a) ?? "?"}`} k={k} />
          <Maal x1={sx(a)} x2={sx(a + b)} y={delMaalY} tekst={`b = ${mm(inn.b) ?? "?"}`} k={k} />
          <Maal x1={sx(a + b)} x2={sx(L)} y={delMaalY} tekst={`c = ${ekte && inn.a !== null && inn.b !== null ? m(L - inn.a - inn.b) : "?"}`} k={k} />
        </>
      );
      break;
    }
    case "24":
      last = <Punktlast x={sx(L / 2)} tekst={Ftekst(inn.F)} k={k} />;
      delmaal = (
        <>
          <Maal x1={sx(0)} x2={sx(L / 2)} y={delMaalY} tekst={ekte ? m(L / 2)! : "ℓ/2"} k={k} />
          <Maal x1={sx(L / 2)} x2={sx(L)} y={delMaalY} tekst={ekte ? m(L / 2)! : "ℓ/2"} k={k} />
        </>
      );
      break;
    case "25": case "33": case "73": {
      // a fra venstre opplager (25, 73) eller fra fri ende (33); b er resten av feltet
      const a = vis(inn.a, utkraget ? 0.3 : 0.5);
      last = <Punktlast x={sx(a)} tekst={Ftekst(inn.F)} k={k} />;
      delmaal = (
        <>
          <Maal x1={sx(0)} x2={sx(a)} y={delMaalY} tekst={`a = ${mm(inn.a) ?? "?"}`} k={k} />
          <Maal x1={sx(a)} x2={sx(lFelt)} y={delMaalY} tekst={`b = ${ekte && inn.a !== null ? m(lFelt - inn.a) : "?"}`} k={k} />
        </>
      );
      break;
    }
    case "32":
      last = <Punktlast x={sx(0) + 2} tekst={Ftekst(inn.F)} k={k} />;
      break;
    case "26": {
      const a = vis(inn.a, 0.25);
      last = toPiler(a, L - a, Ftekst(inn.F), Ftekst(inn.F));
      delmaal = (
        <>
          <Maal x1={sx(0)} x2={sx(a)} y={delMaalY} tekst={`a = ${mm(inn.a) ?? "?"}`} k={k} />
          <Maal x1={sx(L - a)} x2={sx(L)} y={delMaalY} tekst={`a = ${mm(inn.a) ?? "?"}`} k={k} />
        </>
      );
      break;
    }
    case "27": {
      const a = vis(inn.a, 0.25), b = vis(inn.b, 0.25);
      last = toPiler(a, L - b, Ftekst(inn.F1, "F₁"), Ftekst(inn.F2, "F₂"));
      delmaal = (
        <>
          <Maal x1={sx(0)} x2={sx(a)} y={delMaalY} tekst={`a = ${mm(inn.a) ?? "?"}`} k={k} />
          <Maal x1={sx(L - b)} x2={sx(L)} y={delMaalY} tekst={`b = ${mm(inn.b) ?? "?"}`} k={k} />
        </>
      );
      break;
    }
    case "74": // F midt i hvert felt
      last = toPiler(lFelt / 2, lFelt * 1.5, Ftekst(inn.F), Ftekst(inn.F));
      break;
    case "82": { // F₁ midt i ℓ₁, F₂ midt i ℓ₂
      const l2 = L - lFelt;
      last = toPiler(lFelt / 2, lFelt + l2 / 2, Ftekst(inn.F1, "F₁"), Ftekst(inn.F2, "F₂"));
      break;
    }
  }

  const modellNavn = MODELLER.find((x) => x.id === t.modell)?.navn ?? "";
  const beskrivelse = `${modellNavn} bjelke, ${t.navn.toLowerCase()}${ekte ? `, total lengde ${fmt(L, 0)} millimeter` : ""}.`;

  return (
    <svg viewBox={`0 0 ${W} ${hoyde}`} className="w-full h-auto" role="img" aria-label={beskrivelse}>
      {last}
      {/* Bjelke */}
      <rect x={X0} y={YB} width={X1 - X0} height={BH} fill={FARGE.navy} rx={1} />
      {/* Opplager fra geometrien */}
      {G.opplagere.map((o) => {
        const x = sx(o.x);
        return o.type === "innspent" ? <Innspenning key={o.navn} x={x} /> : o.type === "ledd" ? <Leddopplager key={o.navn} x={x} /> : <Rulleopplager key={o.navn} x={x} />;
      })}
      {utkraget && <text x={X0} y={YB + BH + 4 + 11 * k} textAnchor="start" fontSize={11 * k} fill={FARGE.staal}>fri ende</text>}
      {t.modell === "utkragning" && <text x={X1} y={YB + BH + 4 + 11 * k} textAnchor="end" fontSize={11 * k} fill={FARGE.staal}>fri ende</text>}

      {/* Reaksjoner etter beregning: pil opp ved positiv reaksjon, ned ved negativ (bjelken holdes ned) */}
      {harReaksjoner && opplagere!.map((o) => {
        const x = sx(o.x);
        const innspent = o.type === "innspent";
        const xr = innspent ? x - 30 : x;
        const hoyreEnde = x >= X1 - 1;
        const yTopp = YB + BH + (innspent ? 12 : 34);
        const opp = o.R >= 0;
        return (
          <g key={o.navn}>
            {opp
              ? <Pil x={xr} y1={yTopp + 34} y2={yTopp} farge={FARGE.ok} bredde={2.2} hode={6} />
              : <Pil x={xr} y1={yTopp} y2={yTopp + 34} farge={FARGE.oransjeTekst} bredde={2.2} hode={6} />}
            {/* Etiketten står innenfor bjelkens ender, så den ikke klippes */}
            <text x={xr + (hoyreEnde || innspent ? -10 : 10)} y={yTopp + 30} textAnchor={hoyreEnde || innspent ? "end" : "start"} fontSize={12.5 * k} fontWeight={600} fill={opp ? FARGE.ok : FARGE.oransjeTekst} fontFamily="Inter, Arial, sans-serif" style={{ fontVariantNumeric: "tabular-nums" }}>
              {visVerdier ? `${o.navn} = ${fmt(o.R, 0)} N` : o.navn}{!opp && !visVerdier ? " (ned)" : ""}
            </text>
            {o.M !== undefined && (
              <text x={xr - 10} y={yTopp + 30 + 16 * k} textAnchor="end" fontSize={12.5 * k} fontWeight={600} fill={FARGE.ok} fontFamily="Inter, Arial, sans-serif" style={{ fontVariantNumeric: "tabular-nums" }}>{visVerdier ? `M = ${fmt(o.M, 0)} Nmm` : "M"}</text>
            )}
          </g>
        );
      })}

      {delmaal}
      {G.maal.map((d, i) => (
        <Maal key={i} x1={sx(d.x0)} x2={sx(d.x1)} y={maalY} tekst={`${d.navn} = ${ekte ? `${fmt(d.x1 - d.x0, 0)} mm` : "?"}`} k={k} />
      ))}
    </svg>
  );
}
