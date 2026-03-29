"use client";
import dynamic from "next/dynamic";
import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { BlockMath, InlineMath } from "react-katex";
import EngineeringLayout, { GuideSection, GuideFormula } from "@/components/layout/EngineeringLayout";
import "katex/dist/katex.min.css";

// ─── Types ───────────────────────────────────────────────────────────────────

interface RisikoRad {
  id: string;
  fase: string;
  hendelse: string;
  usikkerhetsTpyer: string[];
  usikkerhetsAnnet: string;
  sFor: number;
  khFor: number;
  kpFor: number;
  konsBesk: string;
  tiltak: string;
  sEtter: number;
  khEtter: number;
  kpEtter: number;
}

interface Fase {
  id: string;
  navn: string;
  builtIn: boolean;
}

// ─── Constants ───────────────────────────────────────────────────────────────

const USIKKERHETS_TYPER: { kode: string; label: string }[] = [
  { kode: "EL", label: "Elektrisk (EL)" },
  { kode: "KJ", label: "Kjemisk (KJ)" },
  { kode: "MK", label: "Mekanisk (MK)" },
  { kode: "SY", label: "Systemsvikt (SY)" },
  { kode: "SG", label: "Sikkerhet/Gravitas (SG)" },
  { kode: "MA", label: "Menneskelig/Admin (MA)" },
  { kode: "RG", label: "Regulatorisk (RG)" },
];

const DEFAULT_FASER: Fase[] = [
  { id: "prosjektering", navn: "Prosjektering", builtIn: true },
  { id: "utforelse", navn: "Utførelse", builtIn: true },
  { id: "nedrigg", navn: "Nedrigg", builtIn: true },
];

function genId(): string {
  return Math.random().toString(36).slice(2, 10);
}

function risikoFarge(sum: number): { bg: string; text: string; label: string } {
  if (sum <= 3) return { bg: "#00B050", text: "#ffffff", label: "Lav" };
  if (sum <= 5) return { bg: "#92D050", text: "#1a2a1a", label: "Akseptabel" };
  if (sum === 6) return { bg: "#FFFF00", text: "#3a3a00", label: "Moderat" };
  if (sum <= 8) return { bg: "#FFC000", text: "#3a2000", label: "Høy" };
  return { bg: "#FF0000", text: "#ffffff", label: "Kritisk" };
}

function kMax(kh: number, kp: number): number {
  return Math.max(kh, kp);
}

// ─── Preloaded data ───────────────────────────────────────────────────────────

const DEFAULT_RADER: RisikoRad[] = [
  // Prosjektering
  {
    id: genId(), fase: "prosjektering",
    hendelse: "Feil/manglende type utstyr for pigging",
    usikkerhetsTpyer: ["SY", "MA"], usikkerhetsAnnet: "",
    sFor: 1, khFor: 1, kpFor: 0,
    konsBesk: "Tap av tid og økonomi/forskjøvet fremdriftsplan",
    tiltak: "Kvalitetsjekke utstyrsliste for gjeldende prosjekt",
    sEtter: 0, khEtter: 0, kpEtter: 0,
  },
  {
    id: genId(), fase: "prosjektering",
    hendelse: "Ikke bestilt trillebår/utstyr for frakt av stein",
    usikkerhetsTpyer: ["MA"], usikkerhetsAnnet: "",
    sFor: 3, khFor: 4, kpFor: 0,
    konsBesk: "Utførelse tar lengre tid og ergonomiske skader på person",
    tiltak: "Kvalitetsjekke utstyrsliste for gjeldende prosjekt",
    sEtter: 0, khEtter: 0, kpEtter: 0,
  },
  {
    id: genId(), fase: "prosjektering",
    hendelse: "Skjulte installasjoner ikke kartlagt",
    usikkerhetsTpyer: ["EL"], usikkerhetsAnnet: "",
    sFor: 3, khFor: 0, kpFor: 4,
    konsBesk: "Merkostnad",
    tiltak: "Kontrollere dokumentasjon, evt. befaring",
    sEtter: 0, khEtter: 0, kpEtter: 0,
  },
  {
    id: genId(), fase: "prosjektering",
    hendelse: "Vegg bærende/ikke-bærende",
    usikkerhetsTpyer: ["MK"], usikkerhetsAnnet: "",
    sFor: 2, khFor: 0, kpFor: 5,
    konsBesk: "Katastrofale følger for person og firma. Kan bli byggestopp",
    tiltak: "Kontrollere dokumentasjon, evt. befaring",
    sEtter: 0, khEtter: 0, kpEtter: 0,
  },
  {
    id: genId(), fase: "prosjektering",
    hendelse: "Ikke kartlagt farlige materialer (Asbest ol.)",
    usikkerhetsTpyer: ["KJ"], usikkerhetsAnnet: "",
    sFor: 3, khFor: 5, kpFor: 0,
    konsBesk: "Langsiktige helseplager",
    tiltak: "Kontrollere dokumentasjon, evt. befaring",
    sEtter: 0, khEtter: 0, kpEtter: 0,
  },
  // Utførelse
  {
    id: genId(), fase: "utforelse",
    hendelse: "Støt",
    usikkerhetsTpyer: ["EL"], usikkerhetsAnnet: "",
    sFor: 5, khFor: 0, kpFor: 4,
    konsBesk: "Kan føre til brannskader eller muskelskader",
    tiltak: "",
    sEtter: 0, khEtter: 0, kpEtter: 0,
  },
  {
    id: genId(), fase: "utforelse",
    hendelse: "Eksplosjon",
    usikkerhetsTpyer: ["EL"], usikkerhetsAnnet: "",
    sFor: 1, khFor: 0, kpFor: 5,
    konsBesk: "Alvorlig skade eller død",
    tiltak: "",
    sEtter: 0, khEtter: 0, kpEtter: 0,
  },
  {
    id: genId(), fase: "utforelse",
    hendelse: "Brann",
    usikkerhetsTpyer: ["KJ", "SY"], usikkerhetsAnnet: "",
    sFor: 2, khFor: 0, kpFor: 4,
    konsBesk: "Kan føre til alvorlig brannskader og store skader på bygningen",
    tiltak: "",
    sEtter: 0, khEtter: 0, kpEtter: 0,
  },
  {
    id: genId(), fase: "utforelse",
    hendelse: "Innånding av støv",
    usikkerhetsTpyer: ["KJ"], usikkerhetsAnnet: "",
    sFor: 5, khFor: 4, kpFor: 0,
    konsBesk: "Kan gi irritasjon i luftveiene, og langsiktig lungesykdom",
    tiltak: "",
    sEtter: 0, khEtter: 0, kpEtter: 0,
  },
  {
    id: genId(), fase: "utforelse",
    hendelse: "Utførende mangler sertifikat",
    usikkerhetsTpyer: ["MA"], usikkerhetsAnnet: "",
    sFor: 1, khFor: 0, kpFor: 3,
    konsBesk: "Økt risiko for feil arbeid som kan føre til personskader",
    tiltak: "",
    sEtter: 0, khEtter: 0, kpEtter: 0,
  },
  {
    id: genId(), fase: "utforelse",
    hendelse: "Skade på vannrør",
    usikkerhetsTpyer: ["EL", "KJ"], usikkerhetsAnnet: "",
    sFor: 2, khFor: 1, kpFor: 0,
    konsBesk: "Vannlekkasje som kan skade bygget",
    tiltak: "",
    sEtter: 0, khEtter: 0, kpEtter: 0,
  },
  {
    id: genId(), fase: "utforelse",
    hendelse: "Hørselskade og hvite fingre",
    usikkerhetsTpyer: ["SY", "MA"], usikkerhetsAnnet: "",
    sFor: 3, khFor: 3, kpFor: 0,
    konsBesk: "Vibrasjonsskader i hender eller hørselsskader",
    tiltak: "",
    sEtter: 0, khEtter: 0, kpEtter: 0,
  },
  {
    id: genId(), fase: "utforelse",
    hendelse: "Snubling",
    usikkerhetsTpyer: ["MK", "MA"], usikkerhetsAnnet: "",
    sFor: 5, khFor: 0, kpFor: 2,
    konsBesk: "Kan føre til fallskader, brudd eller kutt",
    tiltak: "",
    sEtter: 0, khEtter: 0, kpEtter: 0,
  },
  {
    id: genId(), fase: "utforelse",
    hendelse: "Fallende murstein i hodet",
    usikkerhetsTpyer: ["MK", "SG"], usikkerhetsAnnet: "",
    sFor: 5, khFor: 0, kpFor: 5,
    konsBesk: "Kan føre til alvorlig hodeskader",
    tiltak: "",
    sEtter: 0, khEtter: 0, kpEtter: 0,
  },
  {
    id: genId(), fase: "utforelse",
    hendelse: "Fall fra gardintrapp",
    usikkerhetsTpyer: ["MA"], usikkerhetsAnnet: "",
    sFor: 3, khFor: 0, kpFor: 4,
    konsBesk: "Kan føre til hodeskader, bruddskader eller andre personlige skader",
    tiltak: "",
    sEtter: 0, khEtter: 0, kpEtter: 0,
  },
  // Nedrigg
  {
    id: genId(), fase: "nedrigg",
    hendelse: "Avfall ikke sortert riktig",
    usikkerhetsTpyer: ["KJ"], usikkerhetsAnnet: "",
    sFor: 3, khFor: 1, kpFor: 0,
    konsBesk: "Kan føre til miljøskader eller kostnader for virksomheten",
    tiltak: "",
    sEtter: 0, khEtter: 0, kpEtter: 0,
  },
  {
    id: genId(), fase: "nedrigg",
    hendelse: "Opprydding prioriteres lavt",
    usikkerhetsTpyer: ["KJ", "RG"], usikkerhetsAnnet: "",
    sFor: 4, khFor: 0, kpFor: 3,
    konsBesk: "Økt risiko for snubling, fall og rotete arbeidsplass",
    tiltak: "",
    sEtter: 0, khEtter: 0, kpEtter: 0,
  },
  {
    id: genId(), fase: "nedrigg",
    hendelse: "Ikke bestilt riktig antall søppelkonteinere",
    usikkerhetsTpyer: ["RG"], usikkerhetsAnnet: "",
    sFor: 4, khFor: 2, kpFor: 0,
    konsBesk: "Søppel hoper seg opp",
    tiltak: "",
    sEtter: 0, khEtter: 0, kpEtter: 0,
  },
  {
    id: genId(), fase: "nedrigg",
    hendelse: "Mellomlagring av avfall",
    usikkerhetsTpyer: ["KJ", "SG", "MA"], usikkerhetsAnnet: "",
    sFor: 5, khFor: 0, kpFor: 3,
    konsBesk: "Fare for personskade ved velt o.l., skade på miljø",
    tiltak: "",
    sEtter: 0, khEtter: 0, kpEtter: 0,
  },
];

// ─── Sub-components ───────────────────────────────────────────────────────────

function RisikoChip({ sum }: { sum: number }) {
  const { bg, text, label } = risikoFarge(sum);
  const score = sum; // in this context sum is actually S*K (product), passed correctly
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: "0.25rem",
      backgroundColor: bg, color: text,
      padding: "2px 8px", borderRadius: "999px",
      fontSize: "0.75rem", fontWeight: 700,
      whiteSpace: "nowrap",
    }}>
      {score} – {label}
    </span>
  );
}

function RisikoChipSum({ sum, score }: { sum: number; score: number }) {
  const { bg, text, label } = risikoFarge(sum);
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: "0.25rem",
      backgroundColor: bg, color: text,
      padding: "2px 8px", borderRadius: "999px",
      fontSize: "0.75rem", fontWeight: 700,
      whiteSpace: "nowrap",
    }}>
      R={score} – {label}
    </span>
  );
}

// ─── 5×5 Risk Matrix SVG ─────────────────────────────────────────────────────

interface MatrixPoint {
  nr: number;
  s: number;
  k: number;
  sEtter: number;
  kEtter: number;
  hendelse: string;
  rFor: number;
  rEtter: number;
}

function RisikomatriseSVG({ points }: { points: MatrixPoint[] }) {
  const [tooltip, setTooltip] = useState<{ x: number; y: number; text: string } | null>(null);

  const LEFT = 36;
  const TOP = 10;
  const CELL = 52;
  const W = LEFT + 5 * CELL + 20;
  const H = TOP + 5 * CELL + 30;

  function cellX(k: number) { return LEFT + (k - 1) * CELL + CELL / 2; }
  function cellY(s: number) { return TOP + (5 - s) * CELL + CELL / 2; }

  // Group points by cell to offset duplicates
  const cellMap = new Map<string, MatrixPoint[]>();
  for (const pt of points) {
    const key = `${pt.s}-${pt.k}`;
    if (!cellMap.has(key)) cellMap.set(key, []);
    cellMap.get(key)!.push(pt);
  }

  return (
    <div style={{ position: "relative", display: "inline-block" }}>
      <svg width={W} height={H} style={{ display: "block", overflow: "visible" }}>
        {/* Grid cells */}
        {[1, 2, 3, 4, 5].map((s) =>
          [1, 2, 3, 4, 5].map((k) => {
            const sum = s + k;
            const { bg } = risikoFarge(sum);
            return (
              <rect
                key={`${s}-${k}`}
                x={LEFT + (k - 1) * CELL}
                y={TOP + (5 - s) * CELL}
                width={CELL}
                height={CELL}
                fill={bg}
                stroke="white"
                strokeWidth={1}
                opacity={0.7}
              />
            );
          })
        )}

        {/* Y-axis labels (S) */}
        {[1, 2, 3, 4, 5].map((s) => (
          <text
            key={`sl-${s}`}
            x={LEFT - 6}
            y={cellY(s) + 4}
            textAnchor="end"
            fontSize={11}
            fontFamily="Manrope, sans-serif"
            fontWeight={600}
            fill="#334155"
          >
            {s}
          </text>
        ))}

        {/* X-axis labels (K) */}
        {[1, 2, 3, 4, 5].map((k) => (
          <text
            key={`kl-${k}`}
            x={cellX(k)}
            y={TOP + 5 * CELL + 18}
            textAnchor="middle"
            fontSize={11}
            fontFamily="Manrope, sans-serif"
            fontWeight={600}
            fill="#334155"
          >
            {k}
          </text>
        ))}

        {/* Axis labels */}
        <text x={LEFT - 6} y={TOP - 2} textAnchor="end" fontSize={9} fill="#64748b" fontFamily="Manrope, sans-serif">S</text>
        <text x={LEFT + 5 * CELL + 14} y={TOP + 5 * CELL + 18} textAnchor="middle" fontSize={9} fill="#64748b" fontFamily="Manrope, sans-serif">K</text>

        {/* Arrows from before to after */}
        {points.map((pt) => {
          if (pt.sEtter === 0) return null;
          const x1 = cellX(pt.k);
          const y1 = cellY(pt.s);
          const x2 = cellX(pt.kEtter);
          const y2 = cellY(pt.sEtter);
          if (x1 === x2 && y1 === y2) return null;
          const dx = x2 - x1;
          const dy = y2 - y1;
          const len = Math.sqrt(dx * dx + dy * dy);
          const ux = dx / len;
          const uy = dy / len;
          const r = 14;
          return (
            <line
              key={`arrow-${pt.nr}`}
              x1={x1 + ux * r}
              y1={y1 + uy * r}
              x2={x2 - ux * r}
              y2={y2 - uy * r}
              stroke="#005147"
              strokeWidth={1.5}
              strokeDasharray="4 3"
              markerEnd="url(#arrowhead)"
            />
          );
        })}

        <defs>
          <marker id="arrowhead" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto">
            <path d="M0,0 L6,3 L0,6 Z" fill="#005147" />
          </marker>
        </defs>

        {/* "Before" circles */}
        {points.map((pt) => {
          const grouped = cellMap.get(`${pt.s}-${pt.k}`) ?? [];
          const idx = grouped.indexOf(pt);
          const offsetX = idx % 2 === 0 ? 0 : 6;
          const offsetY = Math.floor(idx / 2) * 8;
          const cx = cellX(pt.k) + offsetX - (grouped.length > 1 ? 3 : 0);
          const cy = cellY(pt.s) + offsetY - (grouped.length > 1 ? 4 : 0);
          return (
            <g
              key={`pt-${pt.nr}`}
              style={{ cursor: "pointer" }}
              onMouseEnter={(e) => setTooltip({ x: cx, y: cy - 18, text: `${pt.nr}. ${pt.hendelse} | R=${pt.rFor}` })}
              onMouseLeave={() => setTooltip(null)}
            >
              <circle cx={cx} cy={cy} r={13} fill="#005147" stroke="white" strokeWidth={1.5} />
              <text x={cx} y={cy + 4} textAnchor="middle" fontSize={10} fontWeight={700} fill="white" fontFamily="Manrope, sans-serif">
                {pt.nr}
              </text>
            </g>
          );
        })}

        {/* "After" dashed circles */}
        {points.map((pt) => {
          if (pt.sEtter === 0) return null;
          const cx = cellX(pt.kEtter);
          const cy = cellY(pt.sEtter);
          return (
            <g
              key={`pt-after-${pt.nr}`}
              style={{ cursor: "pointer" }}
              onMouseEnter={(e) => setTooltip({ x: cx, y: cy - 18, text: `${pt.nr}'. ${pt.hendelse} etter tiltak | R'=${pt.rEtter}` })}
              onMouseLeave={() => setTooltip(null)}
            >
              <circle cx={cx} cy={cy} r={13} fill="white" stroke="#005147" strokeWidth={2} strokeDasharray="4 3" />
              <text x={cx} y={cy + 4} textAnchor="middle" fontSize={10} fontWeight={700} fill="#005147" fontFamily="Manrope, sans-serif">
                {pt.nr}'
              </text>
            </g>
          );
        })}
      </svg>

      {/* Tooltip */}
      {tooltip && (
        <div style={{
          position: "absolute",
          left: tooltip.x,
          top: tooltip.y - 10,
          backgroundColor: "#1e293b",
          color: "white",
          padding: "4px 8px",
          borderRadius: "6px",
          fontSize: "0.7rem",
          whiteSpace: "nowrap",
          pointerEvents: "none",
          zIndex: 100,
          transform: "translate(-50%, -100%)",
          maxWidth: "240px",
          textOverflow: "ellipsis",
          overflow: "hidden",
        }}>
          {tooltip.text}
        </div>
      )}
    </div>
  );
}

// ─── Usikkerhetstype dropdown ─────────────────────────────────────────────────

function UsikkerhetsTypeCell({
  value,
  annet,
  onChange,
}: {
  value: string[];
  annet: string;
  onChange: (types: string[], annet: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  function toggle(kode: string) {
    if (value.includes(kode)) onChange(value.filter((k) => k !== kode), annet);
    else onChange([...value, kode], annet);
  }

  return (
    <div ref={ref} style={{ position: "relative", minWidth: "80px" }}>
      <div
        onClick={() => setOpen((o) => !o)}
        style={{
          display: "flex", flexWrap: "wrap", gap: "2px",
          cursor: "pointer", minHeight: "28px", alignItems: "center",
          padding: "2px",
        }}
      >
        {value.length === 0 && !annet && (
          <span style={{ color: "#94a3b8", fontSize: "0.7rem" }}>–</span>
        )}
        {value.map((k) => (
          <span key={k} style={{
            backgroundColor: "rgba(0,81,71,0.12)", color: "#005147",
            padding: "1px 5px", borderRadius: "4px", fontSize: "0.65rem", fontWeight: 700,
          }}>{k}</span>
        ))}
        {annet && (
          <span style={{
            backgroundColor: "rgba(0,81,71,0.08)", color: "#005147",
            padding: "1px 5px", borderRadius: "4px", fontSize: "0.65rem", fontWeight: 700,
          }}>+</span>
        )}
      </div>

      {open && (
        <div style={{
          position: "absolute", top: "100%", left: 0, zIndex: 200,
          backgroundColor: "white", border: "1px solid #e2e8f0",
          borderRadius: "8px", boxShadow: "0 4px 16px rgba(0,0,0,0.12)",
          padding: "8px", minWidth: "200px",
        }}>
          {USIKKERHETS_TYPER.map((t) => (
            <label key={t.kode} style={{
              display: "flex", alignItems: "center", gap: "6px",
              padding: "3px 4px", cursor: "pointer", borderRadius: "4px",
              fontSize: "0.775rem", color: "#334155",
            }}>
              <input
                type="checkbox"
                checked={value.includes(t.kode)}
                onChange={() => toggle(t.kode)}
                style={{ accentColor: "#005147" }}
              />
              {t.label}
            </label>
          ))}
          <div style={{ marginTop: "6px", borderTop: "1px solid #f1f5f9", paddingTop: "6px" }}>
            <label style={{ fontSize: "0.7rem", color: "#64748b", display: "block", marginBottom: "2px" }}>Annet</label>
            <input
              type="text"
              value={annet}
              onChange={(e) => onChange(value, e.target.value)}
              placeholder="Fritekst..."
              style={{
                width: "100%", padding: "3px 6px", border: "1px solid #cbd5e1",
                borderRadius: "4px", fontSize: "0.775rem", fontFamily: "Manrope, sans-serif",
                boxSizing: "border-box",
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Score select ─────────────────────────────────────────────────────────────

const S_BESKRIVELSER: Record<number, string> = {
  1: "< 0,1% per år",
  2: "0,1–1% per år",
  3: "1–3% per år",
  4: "3–10% per år",
  5: "> 10% per år",
};

const K_BESKRIVELSER: Record<number, string> = {
  0: "Ikke relevant",
  1: "Ufarlig: Skader uten fravær",
  2: "Farlig: Fravær < 10 dager",
  3: "Kritisk: Fravær > 10 dager",
  4: "Meget kritisk: Alvorlige skader",
  5: "Katastrofal: Dødsfall",
};

function ScoreSelect({
  value,
  onChange,
  min = 1,
  max = 5,
  isBold,
  zeroLabel = "–",
  isWinner,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  isBold?: boolean;
  zeroLabel?: string;
  isWinner?: boolean;
}) {
  const options: number[] = [];
  for (let i = min; i <= max; i++) options.push(i);
  if (min > 0) options.unshift(0);

  return (
    <select
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      style={{
        padding: "3px 4px",
        border: "1px solid #cbd5e1",
        borderRadius: "6px",
        fontSize: "0.775rem",
        fontFamily: "Manrope, sans-serif",
        fontWeight: isBold ? 800 : 500,
        textDecoration: isWinner ? "underline" : "none",
        color: isWinner ? "#005147" : "#334155",
        backgroundColor: "white",
        cursor: "pointer",
        width: "52px",
      }}
      title={value === 0 ? zeroLabel : min === 1 && max === 5 && value > 0 ? S_BESKRIVELSER[value] : K_BESKRIVELSER[value]}
    >
      {options.map((o) => (
        <option key={o} value={o} title={min === 1 && max === 5 && o > 0 ? S_BESKRIVELSER[o] : K_BESKRIVELSER[o]}>
          {o === 0 ? zeroLabel : o}
        </option>
      ))}
    </select>
  );
}

// ─── Accordion (utregning) ────────────────────────────────────────────────────

function UtregningAccordion({ rad, nr }: { rad: RisikoRad; nr: number }) {
  const km = kMax(rad.khFor, rad.kpFor);
  const rFor = rad.sFor * km;
  const sumFor = rad.sFor + km;
  const { bg: bgFor, text: txtFor, label: lblFor } = risikoFarge(sumFor);

  const hasEtter = rad.sEtter > 0;
  const kmEtter = kMax(rad.khEtter, rad.kpEtter);
  const rEtter = hasEtter ? rad.sEtter * kmEtter : 0;
  const sumEtter = hasEtter ? rad.sEtter + kmEtter : 0;
  const etterFarge = hasEtter ? risikoFarge(sumEtter) : null;

  const deltaR = hasEtter ? rFor - rEtter : 0;
  const pct = rFor > 0 && hasEtter ? ((deltaR / rFor) * 100).toFixed(1) : "0";

  const khWinner = rad.khFor >= rad.kpFor;

  return (
    <div style={{
      backgroundColor: "rgba(0,81,71,0.03)",
      border: "1px solid rgba(0,81,71,0.1)",
      borderRadius: "8px",
      padding: "14px 16px",
      fontSize: "0.8rem",
      color: "#334155",
      lineHeight: 1.7,
    }}>
      {/* Steg 1 */}
      <p style={{ fontWeight: 700, color: "#005147", marginBottom: "4px" }}>Steg 1 — Dimensjonerende konsekvens</p>
      <p style={{ marginBottom: "6px" }}>
        K<sub>h</sub> = <strong>{rad.khFor > 0 ? rad.khFor : "–"}</strong>, K<sub>p</sub> = <strong>{rad.kpFor > 0 ? rad.kpFor : "–"}</strong>
        {" → "}
        <InlineMath math={`K_{max} = \\max(${rad.khFor}, ${rad.kpFor}) = ${km}`} />
      </p>
      <p style={{ marginBottom: "10px", color: "#64748b", fontStyle: "italic", fontSize: "0.775rem" }}>
        Vi velger den høyeste konsekvensen ({khWinner ? "helseskade" : "personskade"}) etter worst-case-prinsippet.
      </p>

      {/* Steg 2 */}
      <p style={{ fontWeight: 700, color: "#005147", marginBottom: "4px" }}>Steg 2 — Risikoscore før tiltak</p>
      <div style={{ marginBottom: "6px" }}>
        <BlockMath math={`R = S \\times K_{max} = ${rad.sFor} \\times ${km} = ${rFor}`} />
      </div>
      <p style={{ marginBottom: "4px" }}>
        S + K = {rad.sFor} + {km} = {sumFor}
        {" → "}
        <span style={{
          backgroundColor: bgFor, color: txtFor,
          padding: "1px 8px", borderRadius: "999px",
          fontWeight: 700, fontSize: "0.75rem", marginLeft: "4px",
        }}>
          {lblFor}
        </span>
      </p>

      {/* Steg 3 */}
      <p style={{ fontWeight: 700, color: "#005147", marginTop: "10px", marginBottom: "4px" }}>Steg 3 — Risikoscore etter tiltak</p>
      {hasEtter ? (
        <>
          <div style={{ marginBottom: "6px" }}>
            <BlockMath math={`R' = S' \\times K'_{max} = ${rad.sEtter} \\times ${kmEtter} = ${rEtter}`} />
          </div>
          <p style={{ marginBottom: "4px" }}>
            S' + K' = {rad.sEtter} + {kmEtter} = {sumEtter}
            {" → "}
            <span style={{
              backgroundColor: etterFarge!.bg, color: etterFarge!.text,
              padding: "1px 8px", borderRadius: "999px",
              fontWeight: 700, fontSize: "0.75rem", marginLeft: "4px",
            }}>
              {etterFarge!.label}
            </span>
          </p>
          <div style={{ marginTop: "6px" }}>
            <BlockMath math={`\\Delta R = ${rFor} - ${rEtter} = ${deltaR} \\quad (\\text{reduksjon} = ${pct}\\%)`} />
          </div>
        </>
      ) : (
        <p style={{ color: "#94a3b8", fontStyle: "italic", fontSize: "0.775rem" }}>
          Etter-tiltak-verdier ikke registrert.
        </p>
      )}
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function SkaderisikoKalkulator() {
  const [rader, setRader] = useState<RisikoRad[]>(DEFAULT_RADER);
  const [faser, setFaser] = useState<Fase[]>(DEFAULT_FASER);
  const [aktivFase, setAktivFase] = useState<string>("alle");
  const [visUtregning, setVisUtregning] = useState<Record<string, boolean>>({});
  const [prosjektNavn, setProsjektNavn] = useState<string>("ByggNexus-prosjekt");
  const [hydrated, setHydrated] = useState(false);

  // localStorage load
  useEffect(() => {
    try {
      const saved = localStorage.getItem("skaderisiko-data");
      if (saved) {
        const parsed = JSON.parse(saved) as { rader: RisikoRad[]; faser: Fase[] };
        if (parsed.rader) setRader(parsed.rader);
        if (parsed.faser) setFaser(parsed.faser);
      }
    } catch {
      // ignore
    }
    setHydrated(true);
  }, []);

  // localStorage save
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem("skaderisiko-data", JSON.stringify({ rader, faser }));
    } catch {
      // ignore
    }
  }, [rader, faser, hydrated]);

  const filteredRader = useMemo(() => {
    if (aktivFase === "alle") return rader;
    return rader.filter((r) => r.fase === aktivFase);
  }, [rader, aktivFase]);

  const faseTelling = useMemo(() => {
    const map: Record<string, number> = { alle: rader.length };
    for (const f of faser) {
      map[f.id] = rader.filter((r) => r.fase === f.id).length;
    }
    return map;
  }, [rader, faser]);

  const matrisePunkter = useMemo((): MatrixPoint[] => {
    return filteredRader.map((rad, idx) => {
      const km = kMax(rad.khFor, rad.kpFor);
      const kmE = kMax(rad.khEtter, rad.kpEtter);
      return {
        nr: idx + 1,
        s: rad.sFor,
        k: km > 0 ? km : 1,
        sEtter: rad.sEtter,
        kEtter: kmE > 0 ? kmE : 1,
        hendelse: rad.hendelse,
        rFor: rad.sFor * km,
        rEtter: rad.sEtter * kmE,
      };
    });
  }, [filteredRader]);

  const updateRad = useCallback((id: string, updates: Partial<RisikoRad>) => {
    setRader((prev) => prev.map((r) => (r.id === id ? { ...r, ...updates } : r)));
  }, []);

  const deleteRad = useCallback((id: string) => {
    setRader((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const addRad = useCallback(() => {
    const newRad: RisikoRad = {
      id: genId(),
      fase: aktivFase === "alle" ? "prosjektering" : aktivFase,
      hendelse: "",
      usikkerhetsTpyer: [],
      usikkerhetsAnnet: "",
      sFor: 1, khFor: 0, kpFor: 0,
      konsBesk: "",
      tiltak: "",
      sEtter: 0, khEtter: 0, kpEtter: 0,
    };
    setRader((prev) => [...prev, newRad]);
  }, [aktivFase]);

  const addFase = useCallback(() => {
    const navn = window.prompt("Skriv inn navn på ny fase:");
    if (!navn || !navn.trim()) return;
    const id = navn.trim().toLowerCase().replace(/\s+/g, "-") + "-" + genId();
    setFaser((prev) => [...prev, { id, navn: navn.trim(), builtIn: false }]);
  }, []);

  const deleteFase = useCallback((id: string) => {
    setFaser((prev) => prev.filter((f) => f.id !== id));
    setRader((prev) => prev.filter((r) => r.fase !== id));
    if (aktivFase === id) setAktivFase("alle");
  }, [aktivFase]);

  function toggleUtregning(id: string) {
    setVisUtregning((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  // PDF export
  async function handleExportPDF() {
    const { default: jsPDF } = await import("jspdf");
    const { default: autoTable } = await import("jspdf-autotable");

    const doc = new jsPDF({ orientation: "landscape", format: "a4" });
    const today = new Date().toLocaleDateString("nb-NO");
    const pageW = doc.internal.pageSize.getWidth();

    // Header
    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.setTextColor(0, 81, 71);
    doc.text("SKADERISIKO-RAPPORT", pageW / 2, 18, { align: "center" });

    doc.setFontSize(10);
    doc.setTextColor(80, 80, 80);
    doc.setFont("helvetica", "normal");
    doc.text(`Prosjekt: ${prosjektNavn}   |   Dato: ${today}   |   Standard: NS 5814:2021`, pageW / 2, 26, { align: "center" });

    // Legend box
    doc.setFillColor(245, 248, 250);
    doc.roundedRect(14, 30, pageW - 28, 16, 2, 2, "F");
    doc.setFontSize(8);
    const legendItems = [
      { label: "≤3 Lav", bg: [0, 176, 80] as [number, number, number], tx: [255, 255, 255] as [number, number, number] },
      { label: "4–5 Akseptabel", bg: [146, 208, 80] as [number, number, number], tx: [26, 42, 26] as [number, number, number] },
      { label: "6 Moderat", bg: [255, 255, 0] as [number, number, number], tx: [58, 58, 0] as [number, number, number] },
      { label: "7–8 Høy", bg: [255, 192, 0] as [number, number, number], tx: [58, 32, 0] as [number, number, number] },
      { label: "≥9 Kritisk", bg: [255, 0, 0] as [number, number, number], tx: [255, 255, 255] as [number, number, number] },
    ];
    let lx = 20;
    for (const item of legendItems) {
      doc.setFillColor(...item.bg);
      doc.roundedRect(lx, 33, 38, 9, 1, 1, "F");
      doc.setTextColor(...item.tx);
      doc.setFont("helvetica", "bold");
      doc.text(item.label, lx + 19, 38.5, { align: "center" });
      lx += 44;
    }

    let y = 52;

    for (const fase of faser) {
      const faseRader = rader.filter((r) => r.fase === fase.id);
      if (faseRader.length === 0) continue;

      if (y > doc.internal.pageSize.getHeight() - 30) {
        doc.addPage();
        y = 16;
      }

      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.setTextColor(0, 81, 71);
      doc.text(fase.navn, 14, y);
      y += 4;

      const tableData = faseRader.map((rad, idx) => {
        const km = kMax(rad.khFor, rad.kpFor);
        const kmE = kMax(rad.khEtter, rad.kpEtter);
        const rFor = rad.sFor * km;
        const rEtter = rad.sEtter > 0 ? rad.sEtter * kmE : 0;
        return [
          idx + 1,
          rad.hendelse,
          rad.usikkerhetsTpyer.join(", ") + (rad.usikkerhetsAnnet ? ` + ${rad.usikkerhetsAnnet}` : ""),
          rad.sFor,
          rad.khFor > 0 ? rad.khFor : "–",
          rad.kpFor > 0 ? rad.kpFor : "–",
          km > 0 ? km : "–",
          rFor > 0 ? rFor : "–",
          rad.tiltak,
          rad.sEtter > 0 ? rad.sEtter : "–",
          rad.khEtter > 0 ? rad.khEtter : "–",
          rad.kpEtter > 0 ? rad.kpEtter : "–",
          rad.sEtter > 0 ? (kmE > 0 ? kmE : "–") : "–",
          rEtter > 0 ? rEtter : "–",
        ];
      });

      function hexToRgb(hex: string): [number, number, number] {
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        return [r, g, b];
      }

      autoTable(doc, {
        startY: y,
        head: [["Nr", "Hendelse", "Type", "S", "Kh", "Kp", "K", "R", "Tiltak", "S'", "Kh'", "Kp'", "K'", "R'"]],
        body: tableData,
        styles: { fontSize: 7, cellPadding: 2, font: "helvetica", overflow: "linebreak" },
        headStyles: { fillColor: [0, 81, 71], textColor: 255, fontStyle: "bold" },
        columnStyles: {
          0: { cellWidth: 8 },
          1: { cellWidth: 40 },
          2: { cellWidth: 20 },
          7: { cellWidth: 12 },
          13: { cellWidth: 12 },
        },
        didParseCell: (data) => {
          const col = data.column.index;
          if ((col === 7 || col === 13) && data.section === "body") {
            const val = data.cell.raw;
            if (typeof val === "number" && val > 0) {
              const row = faseRader[data.row.index];
              if (!row) return;
              if (col === 7) {
                const km = kMax(row.khFor, row.kpFor);
                const sum = row.sFor + km;
                const { bg } = risikoFarge(sum);
                const [r, g, b] = hexToRgb(bg);
                data.cell.styles.fillColor = [r, g, b];
                const { text: textColor } = risikoFarge(sum);
                data.cell.styles.textColor = textColor === "#ffffff" ? [255, 255, 255] : [50, 50, 50];
              } else if (col === 13 && row.sEtter > 0) {
                const kmE = kMax(row.khEtter, row.kpEtter);
                const sum = row.sEtter + kmE;
                const { bg } = risikoFarge(sum);
                const [r, g, b] = hexToRgb(bg);
                data.cell.styles.fillColor = [r, g, b];
                const { text: textColor } = risikoFarge(sum);
                data.cell.styles.textColor = textColor === "#ffffff" ? [255, 255, 255] : [50, 50, 50];
              }
            }
          }
        },
      });

      y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
    }

    // Summary
    if (y > doc.internal.pageSize.getHeight() - 40) { doc.addPage(); y = 16; }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(0, 81, 71);
    doc.text("Beregningsmetodikk", 14, y);
    y += 5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(60, 60, 60);
    const metodikk = `Risikoscore beregnes som R = S × K_max, der K_max = max(K_helse, K_personskade) etter worst-case-prinsippet (NS 5814:2021). Fargekoding baseres på S + K-summen: ≤3 Lav, 4–5 Akseptabel, 6 Moderat, 7–8 Høy, ≥9 Kritisk.`;
    const lines = doc.splitTextToSize(metodikk, pageW - 28);
    doc.text(lines, 14, y);

    doc.save(`skaderisiko-rapport-${today.replace(/\./g, "-")}.pdf`);
  }

  // ─── Guide content ────────────────────────────────────────────────────────

  const guide = (
    <>
      <GuideSection title="Om Skaderisiko (NS 5814)">
        <p>
          Skaderisiko er sannsynligheten for at en uønsket hendelse inntreffer, multiplisert med konsekvensen av hendelsen.
          NS 5814:2021 krever systematisk identifikasjon, analyse og evaluering av alle risikoer i et prosjekt.
        </p>
      </GuideSection>

      <GuideSection title="Risikoscore">
        <GuideFormula>
          <BlockMath math="R = S \times K_{max}" />
        </GuideFormula>
        <p>S = Sannsynlighet (1–5), K = Konsekvens (1–5)</p>
      </GuideSection>

      <GuideSection title="Worst-case-prinsipp">
        <GuideFormula>
          <BlockMath math="K_{max} = \max(K_{helse},\, K_{personskade})" />
        </GuideFormula>
        <p>
          Når én hendelse har flere konsekvenstyper velges alltid den høyeste verdien.
          Dette forhindrer at livstruende farer maskeres av mildere utfall.
        </p>
      </GuideSection>

      <GuideSection title="Fargekoding (S + K)">
        <div style={{ display: "flex", flexDirection: "column", gap: "4px", marginBottom: "6px" }}>
          {[
            { sum: 2, label: "≤3 Lav" },
            { sum: 4, label: "4–5 Akseptabel" },
            { sum: 6, label: "6 Moderat" },
            { sum: 7, label: "7–8 Høy" },
            { sum: 9, label: "≥9 Kritisk" },
          ].map(({ sum, label }) => {
            const { bg, text } = risikoFarge(sum);
            return (
              <span key={label} style={{
                backgroundColor: bg, color: text,
                padding: "2px 10px", borderRadius: "999px",
                fontSize: "0.75rem", fontWeight: 700,
                display: "inline-block", width: "fit-content",
              }}>
                {label}
              </span>
            );
          })}
        </div>
        <p>Fargene følger Excel-malen og NS 5814-diagonalbånd.</p>
      </GuideSection>

      <GuideSection title="Sannsynlighetsskala (S)">
        <ul style={{ paddingLeft: "16px", margin: 0 }}>
          <li><strong>S=1:</strong> &lt; 0,1% per år</li>
          <li><strong>S=2:</strong> 0,1–1% per år</li>
          <li><strong>S=3:</strong> 1–3% per år</li>
          <li><strong>S=4:</strong> 3–10% per år</li>
          <li><strong>S=5:</strong> &gt; 10% per år</li>
        </ul>
      </GuideSection>

      <GuideSection title="Konsekvensskala (K)">
        <ul style={{ paddingLeft: "16px", margin: 0 }}>
          <li><strong>K=1:</strong> Ufarlig – Skader uten fravær</li>
          <li><strong>K=2:</strong> Farlig – Fravær &lt; 10 dager</li>
          <li><strong>K=3:</strong> Kritisk – Fravær &gt; 10 dager</li>
          <li><strong>K=4:</strong> Meget kritisk – Alvorlige skader</li>
          <li><strong>K=5:</strong> Katastrofal – Dødsfall</li>
        </ul>
      </GuideSection>

      <GuideSection title="Tiltakstyper">
        <p>
          <strong>Sannsynlighetsreduserende:</strong> hindrer hendelsen (S↓).{" "}
          <strong>Konsekvensreduserende:</strong> begrenser skaden om hendelsen skjer (K↓).
        </p>
      </GuideSection>
    </>
  );

  // ─── Render ───────────────────────────────────────────────────────────────

  const tabStyle = (active: boolean): React.CSSProperties => ({
    padding: "6px 14px",
    borderRadius: "999px",
    border: active ? "1.5px solid #005147" : "1.5px solid #e2e8f0",
    backgroundColor: active ? "#005147" : "white",
    color: active ? "white" : "#334155",
    fontWeight: 600,
    fontSize: "0.775rem",
    cursor: "pointer",
    fontFamily: "Manrope, sans-serif",
    whiteSpace: "nowrap" as const,
    display: "flex",
    alignItems: "center",
    gap: "5px",
  });

  return (
    <EngineeringLayout
      title="Skaderisiko-kalkulator"
      subtitle="Systematisk risikovurdering etter NS 5814:2021"
      standard="NS 5814:2021"
      category="HMS & Risiko"
      guide={guide}
    >
      {/* Prosjektnavn */}
      <div className="card" style={{ marginBottom: "1rem", padding: "12px 16px" }}>
        <label style={{ fontSize: "0.775rem", fontWeight: 600, color: "#64748b", display: "block", marginBottom: "4px" }}>
          Prosjektnavn (brukes i PDF)
        </label>
        <input
          className="input-field"
          type="text"
          value={prosjektNavn}
          onChange={(e) => setProsjektNavn(e.target.value)}
          placeholder="Skriv inn prosjektnavn..."
          style={{ maxWidth: "360px" }}
        />
      </div>

      {/* Phase tabs */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginBottom: "1rem", alignItems: "center" }}>
        <button style={tabStyle(aktivFase === "alle")} onClick={() => setAktivFase("alle")}>
          Alle <span style={{ opacity: 0.7 }}>({faseTelling["alle"]})</span>
        </button>
        {faser.map((f) => (
          <div key={f.id} style={{ display: "flex", alignItems: "center", gap: "2px" }}>
            <button style={tabStyle(aktivFase === f.id)} onClick={() => setAktivFase(f.id)}>
              {f.navn} <span style={{ opacity: 0.7 }}>({faseTelling[f.id] ?? 0})</span>
            </button>
            {!f.builtIn && (
              <button
                onClick={() => deleteFase(f.id)}
                title="Slett fase"
                style={{
                  border: "none", background: "transparent", cursor: "pointer",
                  color: "#ef4444", fontSize: "0.75rem", padding: "2px 4px",
                }}
              >
                ×
              </button>
            )}
          </div>
        ))}
        <button
          onClick={addFase}
          style={{
            padding: "6px 12px", borderRadius: "999px",
            border: "1.5px dashed #cbd5e1", backgroundColor: "transparent",
            color: "#64748b", fontWeight: 600, fontSize: "0.775rem",
            cursor: "pointer", fontFamily: "Manrope, sans-serif",
          }}
        >
          +
        </button>
      </div>

      {/* Risk matrix */}
      <div className="card" style={{ marginBottom: "1rem", padding: "16px", overflowX: "auto" }}>
        <p style={{ fontSize: "0.6875rem", fontWeight: 700, letterSpacing: "0.07em", textTransform: "uppercase", color: "#64748b", marginBottom: "10px" }}>
          5×5 Risikomatrise
        </p>
        <div style={{ display: "flex", gap: "20px", alignItems: "flex-start", flexWrap: "wrap" }}>
          <div>
            <div style={{ fontSize: "0.7rem", color: "#64748b", marginBottom: "4px", textAlign: "center" }}>
              ↑ S (Sannsynlighet)
            </div>
            <RisikomatriseSVG points={matrisePunkter} />
            <div style={{ fontSize: "0.7rem", color: "#64748b", marginTop: "2px", textAlign: "right" }}>
              K (Konsekvens) →
            </div>
          </div>
          <div style={{ fontSize: "0.75rem", color: "#334155", lineHeight: 1.8 }}>
            <p style={{ fontWeight: 700, marginBottom: "4px", color: "#005147" }}>Forklaring</p>
            <p>● Fylte sirkler = risiko <em>før</em> tiltak</p>
            <p>○ Stiplede sirkler = risiko <em>etter</em> tiltak</p>
            <p>⟶ Pil = retning av tiltaket</p>
            <div style={{ marginTop: "8px" }}>
              {[
                { sum: 2, label: "≤3 Lav" },
                { sum: 4, label: "4–5 Akseptabel" },
                { sum: 6, label: "6 Moderat" },
                { sum: 7, label: "7–8 Høy" },
                { sum: 9, label: "≥9 Kritisk" },
              ].map(({ sum, label }) => {
                const { bg, text } = risikoFarge(sum);
                return (
                  <div key={label} style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "2px" }}>
                    <div style={{ width: "14px", height: "14px", backgroundColor: bg, borderRadius: "3px", border: "1px solid rgba(0,0,0,0.1)" }} />
                    <span style={{ fontSize: "0.7rem" }}>{label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Risk table */}
      <div className="card" style={{ padding: "0", overflow: "hidden" }}>
        <div style={{ overflowX: "auto" }}>
          <table style={{
            width: "100%", borderCollapse: "collapse",
            fontSize: "0.775rem", fontFamily: "Manrope, sans-serif",
          }}>
            <thead>
              <tr style={{ backgroundColor: "#005147", color: "white" }}>
                <th style={th()}>Nr</th>
                <th style={{ ...th(), minWidth: "190px" }}>Hendelse</th>
                <th style={{ ...th(), minWidth: "80px" }}>Type</th>
                <th style={th()} title="Sannsynlighet (1–5)">S</th>
                <th style={th()} title="Konsekvens helse (0–5, 0=ikke relevant)">Kh</th>
                <th style={th()} title="Konsekvens personskade (0–5, 0=ikke relevant)">Kp</th>
                <th style={th()} title="K_max = max(Kh, Kp)">K</th>
                <th style={th()} title="Risikoscore R = S × K">R</th>
                <th style={{ ...th(), minWidth: "150px" }}>Tiltak</th>
                <th style={th()} title="Sannsynlighet etter tiltak">S'</th>
                <th style={th()} title="Kh etter tiltak">Kh'</th>
                <th style={th()} title="Kp etter tiltak">Kp'</th>
                <th style={th()}>K'</th>
                <th style={th()}>R'</th>
                <th style={{ ...th(), minWidth: "90px" }}>Handlinger</th>
              </tr>
            </thead>
            <tbody>
              {filteredRader.map((rad, idx) => {
                const km = kMax(rad.khFor, rad.kpFor);
                const kmE = kMax(rad.khEtter, rad.kpEtter);
                const rFor = rad.sFor * km;
                const rEtter = rad.sEtter > 0 ? rad.sEtter * kmE : 0;
                const sumFor = rad.sFor + km;
                const sumEtter = rad.sEtter > 0 ? rad.sEtter + kmE : 0;
                const khIsWinner = rad.khFor >= rad.kpFor && rad.khFor > 0;
                const kpIsWinner = rad.kpFor > rad.khFor;
                const khEWinner = rad.khEtter >= rad.kpEtter && rad.khEtter > 0;
                const kpEWinner = rad.kpEtter > rad.khEtter;
                const isExpanded = visUtregning[rad.id] ?? false;
                const rowBg = idx % 2 === 0 ? "white" : "#f8fafc";

                return [
                  <tr key={rad.id} style={{ backgroundColor: rowBg, borderBottom: "1px solid #f1f5f9" }}>
                    {/* Nr */}
                    <td style={td()}><span style={{ color: "#94a3b8", fontWeight: 600 }}>{idx + 1}</span></td>

                    {/* Hendelse */}
                    <td style={td()}>
                      <textarea
                        value={rad.hendelse}
                        onChange={(e) => updateRad(rad.id, { hendelse: e.target.value })}
                        rows={2}
                        style={{
                          width: "100%", resize: "vertical", border: "1px solid #e2e8f0",
                          borderRadius: "6px", padding: "4px 6px", fontSize: "0.775rem",
                          fontFamily: "Manrope, sans-serif", color: "#334155",
                          minWidth: "180px",
                        }}
                      />
                    </td>

                    {/* Type */}
                    <td style={td()}>
                      <UsikkerhetsTypeCell
                        value={rad.usikkerhetsTpyer}
                        annet={rad.usikkerhetsAnnet}
                        onChange={(types, annet) => updateRad(rad.id, { usikkerhetsTpyer: types, usikkerhetsAnnet: annet })}
                      />
                    </td>

                    {/* S */}
                    <td style={td()}>
                      <ScoreSelect value={rad.sFor} onChange={(v) => updateRad(rad.id, { sFor: v })} min={1} max={5} />
                    </td>

                    {/* Kh */}
                    <td style={td()}>
                      <ScoreSelect
                        value={rad.khFor}
                        onChange={(v) => updateRad(rad.id, { khFor: v })}
                        min={0} max={5}
                        isBold={khIsWinner}
                        isWinner={khIsWinner}
                        zeroLabel="–"
                      />
                    </td>

                    {/* Kp */}
                    <td style={td()}>
                      <ScoreSelect
                        value={rad.kpFor}
                        onChange={(v) => updateRad(rad.id, { kpFor: v })}
                        min={0} max={5}
                        isBold={kpIsWinner}
                        isWinner={kpIsWinner}
                        zeroLabel="–"
                      />
                    </td>

                    {/* K (auto) */}
                    <td style={td()}>
                      <span style={{
                        fontWeight: 800, color: "#005147",
                        fontSize: "0.875rem",
                      }}>
                        {km > 0 ? km : "–"}
                      </span>
                    </td>

                    {/* R */}
                    <td style={td()}>
                      {km > 0 ? (
                        <RisikoChipSum sum={sumFor} score={rFor} />
                      ) : <span style={{ color: "#94a3b8" }}>–</span>}
                    </td>

                    {/* Tiltak */}
                    <td style={td()}>
                      <textarea
                        value={rad.tiltak}
                        onChange={(e) => updateRad(rad.id, { tiltak: e.target.value })}
                        rows={2}
                        style={{
                          width: "100%", resize: "vertical", border: "1px solid #e2e8f0",
                          borderRadius: "6px", padding: "4px 6px", fontSize: "0.775rem",
                          fontFamily: "Manrope, sans-serif", color: "#334155",
                          minWidth: "140px",
                        }}
                      />
                    </td>

                    {/* S' */}
                    <td style={td()}>
                      <ScoreSelect
                        value={rad.sEtter}
                        onChange={(v) => updateRad(rad.id, { sEtter: v })}
                        min={0} max={5}
                        zeroLabel="–"
                      />
                    </td>

                    {/* Kh' */}
                    <td style={td()}>
                      <ScoreSelect
                        value={rad.khEtter}
                        onChange={(v) => updateRad(rad.id, { khEtter: v })}
                        min={0} max={5}
                        isBold={khEWinner}
                        isWinner={khEWinner}
                        zeroLabel="–"
                      />
                    </td>

                    {/* Kp' */}
                    <td style={td()}>
                      <ScoreSelect
                        value={rad.kpEtter}
                        onChange={(v) => updateRad(rad.id, { kpEtter: v })}
                        min={0} max={5}
                        isBold={kpEWinner}
                        isWinner={kpEWinner}
                        zeroLabel="–"
                      />
                    </td>

                    {/* K' (auto) */}
                    <td style={td()}>
                      <span style={{ fontWeight: 800, color: "#005147", fontSize: "0.875rem" }}>
                        {rad.sEtter > 0 && kmE > 0 ? kmE : "–"}
                      </span>
                    </td>

                    {/* R' */}
                    <td style={td()}>
                      {rad.sEtter > 0 && kmE > 0 ? (
                        <RisikoChipSum sum={sumEtter} score={rEtter} />
                      ) : <span style={{ color: "#94a3b8" }}>–</span>}
                    </td>

                    {/* Actions */}
                    <td style={td()}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "4px", alignItems: "flex-start" }}>
                        <button
                          onClick={() => toggleUtregning(rad.id)}
                          style={{
                            padding: "3px 8px", borderRadius: "6px",
                            border: "1px solid #e2e8f0", backgroundColor: isExpanded ? "rgba(0,81,71,0.08)" : "white",
                            color: "#005147", fontWeight: 600, fontSize: "0.7rem",
                            cursor: "pointer", fontFamily: "Manrope, sans-serif",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {isExpanded ? "▲ Skjul" : "▼ Utregning"}
                        </button>
                        <button
                          onClick={() => deleteRad(rad.id)}
                          style={{
                            padding: "3px 8px", borderRadius: "6px",
                            border: "1px solid #fee2e2", backgroundColor: "white",
                            color: "#ef4444", fontWeight: 600, fontSize: "0.7rem",
                            cursor: "pointer", fontFamily: "Manrope, sans-serif",
                          }}
                          title="Slett rad"
                        >
                          <span className="material-symbols-outlined" style={{ fontSize: "13px", verticalAlign: "middle" }}>delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>,
                  isExpanded && (
                    <tr key={`${rad.id}-utregning`} style={{ backgroundColor: rowBg }}>
                      <td colSpan={15} style={{ padding: "8px 16px 12px" }}>
                        <UtregningAccordion rad={rad} nr={idx + 1} />
                      </td>
                    </tr>
                  ),
                ].filter(Boolean);
              })}
            </tbody>
          </table>
        </div>

        {/* Table buttons */}
        <div style={{ padding: "12px 16px", borderTop: "1px solid #f1f5f9", display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <button
            onClick={addRad}
            style={{
              padding: "8px 16px", borderRadius: "8px",
              border: "1.5px solid #005147", backgroundColor: "#005147",
              color: "white", fontWeight: 600, fontSize: "0.8rem",
              cursor: "pointer", fontFamily: "Manrope, sans-serif",
              display: "flex", alignItems: "center", gap: "6px",
            }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>add</span>
            Legg til rad
          </button>

          <button
            onClick={handleExportPDF}
            style={{
              padding: "8px 16px", borderRadius: "8px",
              border: "1.5px solid rgba(0,81,71,0.3)", backgroundColor: "white",
              color: "#005147", fontWeight: 600, fontSize: "0.8rem",
              cursor: "pointer", fontFamily: "Manrope, sans-serif",
              display: "flex", alignItems: "center", gap: "6px",
            }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>picture_as_pdf</span>
            Generer PDF
          </button>
        </div>
      </div>
    </EngineeringLayout>
  );
}

// ─── Style helpers ────────────────────────────────────────────────────────────

function th(): React.CSSProperties {
  return {
    padding: "8px 10px",
    textAlign: "left",
    fontWeight: 700,
    fontSize: "0.7rem",
    letterSpacing: "0.04em",
    textTransform: "uppercase",
    whiteSpace: "nowrap",
    borderRight: "1px solid rgba(255,255,255,0.15)",
  };
}

function td(): React.CSSProperties {
  return {
    padding: "8px 10px",
    verticalAlign: "top",
    borderRight: "1px solid #f1f5f9",
  };
}
