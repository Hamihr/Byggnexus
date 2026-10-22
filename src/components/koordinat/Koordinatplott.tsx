/**
 * Plott av koordinater i landmålingskonvensjon: X = nord (opp), Y = øst (høyre), lik målestokk på
 * begge akser. Viser stasjoner, målepunkter (med siktelinje fra stasjon) og eventuelt et lukket polygon.
 * Kun presentasjon av koordinater som allerede er angitt eller beregnet.
 */
export interface PlottPunkt {
  navn: string;
  nord: number;
  ost: number;
  type: "stasjon" | "punkt" | "grense";
  /** Navn på stasjonen punktet er målt fra (tegner siktelinje) */
  fra?: string;
}

const B = 640, H = 400, PAD = 44;
const tall = (v: number) => v.toLocaleString("nb-NO", { maximumFractionDigits: 2 });

export default function Koordinatplott({ punkter, polygon = false, areal }: { punkter: PlottPunkt[]; polygon?: boolean; areal?: string }) {
  const gyldige = punkter.filter((p) => Number.isFinite(p.nord) && Number.isFinite(p.ost));
  if (gyldige.length === 0) return null;
  const minN = Math.min(...gyldige.map((p) => p.nord)), maksN = Math.max(...gyldige.map((p) => p.nord));
  const minO = Math.min(...gyldige.map((p) => p.ost)), maksO = Math.max(...gyldige.map((p) => p.ost));
  const spennN = Math.max(maksN - minN, 1e-6), spennO = Math.max(maksO - minO, 1e-6);
  // Lik målestokk: begrenset av den største utstrekningen
  const skala = Math.min((B - 2 * PAD) / spennO, (H - 2 * PAD) / spennN);
  const offX = (B - spennO * skala) / 2, offY = (H - spennN * skala) / 2;
  const sx = (ost: number) => offX + (ost - minO) * skala;
  const sy = (nord: number) => H - (offY + (nord - minN) * skala);
  const stasjoner = new Map(gyldige.filter((p) => p.type === "stasjon").map((p) => [p.navn, p]));
  const grense = gyldige.filter((p) => p.type === "grense");

  // Målestokkstrek med «runde» lengder
  const mål = [0.1, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 5000].find((m) => m * skala >= 60) ?? 1;

  return (
    <svg viewBox={`0 0 ${B} ${H}`} width="100%" role="img" style={{ display: "block", fontFamily: "var(--font-sans), Inter, Arial, sans-serif" }}
      aria-label={`Koordinatplott med ${gyldige.length} punkter${polygon ? `, polygon${areal ? ` med areal ${areal}` : ""}` : ""}. X er nord, Y er øst.`}>
      <rect x={0} y={0} width={B} height={H} fill="#FFFFFF" />
      {/* Rutenett */}
      {Array.from({ length: 9 }, (_, i) => (
        <g key={i} stroke="#EEF2F6">
          <line x1={(B / 8) * i} y1={0} x2={(B / 8) * i} y2={H} />
          <line x1={0} y1={(H / 8) * i} x2={B} y2={(H / 8) * i} />
        </g>
      ))}
      {/* Nordpil */}
      <g transform={`translate(${B - 26} 30)`}>
        <path d="M0 -16L6 6L0 1L-6 6Z" fill="#071B33" />
        <text y={20} textAnchor="middle" fontSize="10" fontWeight="700" fill="#071B33">N (X)</text>
      </g>
      {/* Polygon */}
      {polygon && grense.length >= 3 && (
        <polygon points={grense.map((p) => `${sx(p.ost)},${sy(p.nord)}`).join(" ")} fill="#FF6500" fillOpacity={0.08} stroke="#FF6500" strokeWidth={1.8} strokeLinejoin="round" />
      )}
      {/* Siktelinjer */}
      {gyldige.filter((p) => p.type === "punkt" && p.fra && stasjoner.has(p.fra)).map((p) => {
        const s = stasjoner.get(p.fra!)!;
        return <line key={`l-${p.navn}-${p.fra}`} x1={sx(s.ost)} y1={sy(s.nord)} x2={sx(p.ost)} y2={sy(p.nord)} stroke="#3563F6" strokeWidth={1} strokeDasharray="4 3" />;
      })}
      {/* Punkter */}
      {gyldige.map((p, i) => (
        <g key={`${p.type}-${p.navn}-${i}`} transform={`translate(${sx(p.ost)} ${sy(p.nord)})`}>
          {p.type === "stasjon" ? (
            <path d="M0 -7L6 4H-6Z" fill="#071B33" />
          ) : (
            <circle r={p.type === "grense" ? 3.5 : 3} fill={p.type === "grense" ? "#FF6500" : "#FFFFFF"} stroke={p.type === "grense" ? "#C44A00" : "#071B33"} strokeWidth={1.5} />
          )}
          <text x={7} y={-6} fontSize="10" fontWeight="600" fill="#071B33" paintOrder="stroke" stroke="#FFFFFF" strokeWidth={3}>{p.navn}</text>
        </g>
      ))}
      {/* Målestokk og akser */}
      <g transform={`translate(16 ${H - 18})`}>
        <line x1={0} y1={0} x2={mål * skala} y2={0} stroke="#071B33" strokeWidth={1.5} />
        <line x1={0} y1={-4} x2={0} y2={4} stroke="#071B33" strokeWidth={1.5} />
        <line x1={mål * skala} y1={-4} x2={mål * skala} y2={4} stroke="#071B33" strokeWidth={1.5} />
        <text x={(mål * skala) / 2} y={-7} textAnchor="middle" fontSize="9.5" fill="#071B33" fontFamily="var(--font-mono), monospace">{tall(mål)} m</text>
      </g>
      <text x={B - 12} y={H - 10} textAnchor="end" fontSize="9" fill="#64748B">Y (øst) →</text>
      {areal && <text x={16} y={20} fontSize="11" fontWeight="700" fill="#071B33">A = {areal}</text>}
    </svg>
  );
}
