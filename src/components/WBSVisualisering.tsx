"use client";
import { useState, useEffect, useCallback, useMemo, useRef, type KeyboardEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useFirestoreDraft, type DraftStatus } from "@/hooks/useFirestoreDraft";
import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";
import { CalculatorLayout, Panel, Field, Input, Select, Button, StatGrid, Stat, Badge, Icon } from "@/components/ui";
import {
  type Status, type WBSNode, NODE_W, NODE_H, V_GAP,
  assignWbsCodes, erNivå1, sumHours, sumBudget, lagNode, hentAlleNoder,
  fremdriftAndel, beregnStatistikk, pdfLøvTabell, oppdaterNode, fjernNode, leggTilBarn,
  computeLayout, STANDARD_TRE, escHtml,
} from "@/lib/beregninger/wbs";

/* ─── Farger (SVG/PDF trenger faste verdier – html2canvas løser ikke CSS-variabler i SVG) ─── */
const C = {
  navy: "#071B33", navy100: "#E6ECF4", orange: "#FF6500", orangeInk: "#C44A00", orange50: "#FFF3EA",
  steel: "#64748B", line: "#DFE6F0", lineStrong: "#C9D3E1", mist: "#F3F6FA", blue: "#3563F6",
};

// Semantiske statusfarger (samme betydning som før: grå = ikke startet, gul/brun = pågår, grønn = fullført)
const STATUS_FARGE: Record<Status, { bg: string; label: string }> = {
  todo:  { bg: "#64748B", label: "Ikke startet" },
  doing: { bg: "#A15C00", label: "Pågår"        },
  done:  { bg: "#0F7B4F", label: "Fullført"      },
};

const SVG_FONT = "Inter, Arial, Helvetica, sans-serif";

/* ─── EditModal ──────────────────────────────────────────── */
function EditModal({ node, onSave, onClose, onAddChild, onDelete }: {
  node: WBSNode;
  onSave: (u: Partial<WBSNode>) => void;
  onClose: () => void;
  onAddChild: () => void;
  onDelete: () => void;
}) {
  const [name,   setName]   = useState(node.name);
  const [hours,  setHours]  = useState(node.hours);
  const [budget, setBudget] = useState(node.budget);
  const [status, setStatus] = useState<Status>(node.status);
  const isParent     = node.children.length > 0;
  const rolledHours  = sumHours(node);
  const rolledBudget = sumBudget(node);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const tittel = isParent ? "Rediger fase" : "Rediger arbeidspakke";

  return (
    <motion.div
      className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-navy/45 backdrop-blur-sm"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}
    >
      <motion.div
        role="dialog" aria-modal="true" aria-labelledby="wbs-modal-tittel"
        className="w-full max-w-md max-h-[calc(100vh-2rem)] overflow-y-auto bg-paper rounded-xl border border-line shadow-pop"
        initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.18 }}
      >
        <header className="flex items-center gap-2.5 px-5 pt-5 pb-4 border-b border-line">
          <Badge tone="orange" mono>{node.wbsCode}</Badge>
          <h3 id="wbs-modal-tittel" className="text-[1.05rem] font-extrabold">{tittel}</h3>
          <button type="button" onClick={onClose} aria-label="Lukk"
            className="ml-auto grid place-items-center w-10 h-10 -mr-2 rounded-md text-steel hover:bg-navy-100 hover:text-navy">
            <Icon name="close" size={20} />
          </button>
        </header>

        <div className="flex flex-col gap-4 px-5 py-4">
          <Field label="Navn">
            <Input type="text" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          </Field>

          <Field label="Estimerte timer" hint={isParent ? "Sum fra under-oppgaver" : undefined}>
            <Input type="number" unit="t" value={isParent ? rolledHours : hours} disabled={isParent}
              onChange={(e) => !isParent && setHours(Math.max(0, Number(e.target.value)))} />
          </Field>

          <Field label="Budsjett" hint={isParent ? "Sum fra under-oppgaver" : undefined}>
            <Input type="number" unit="NOK" value={isParent ? rolledBudget : budget} disabled={isParent}
              onChange={(e) => !isParent && setBudget(Math.max(0, Number(e.target.value)))} />
          </Field>

          {!isParent && (
            <Field label="Status">
              <Select value={status} onChange={(e) => setStatus(e.target.value as Status)}>
                <option value="todo">Ikke startet</option>
                <option value="doing">Pågår</option>
                <option value="done">Fullført</option>
              </Select>
            </Field>
          )}
        </div>

        <footer className="flex flex-wrap gap-2 px-5 pb-5">
          <Button variant="primary" icon="check" className="flex-1"
            onClick={() => { onSave({ name, hours: isParent ? node.hours : hours, budget: isParent ? node.budget : budget, status: isParent ? node.status : status }); onClose(); }}>
            Lagre
          </Button>
          <Button variant="secondary" icon="add" onClick={() => { onAddChild(); onClose(); }}>Under-oppgave</Button>
          {node.id !== "root" && <Button variant="danger" icon="delete" onClick={() => { onDelete(); onClose(); }}>Slett</Button>}
          <Button variant="ghost" onClick={onClose}>Avbryt</Button>
        </footer>
      </motion.div>
    </motion.div>
  );
}

/* ─── SVG-tre ────────────────────────────────────────────── */
function aktiver(e: KeyboardEvent, fn: () => void) {
  if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); fn(); }
}

function WBSTre({ root, onNodeClick, onAddChild }: {
  root: WBSNode;
  onNodeClick: (node: WBSNode) => void;
  onAddChild: (parentId: string) => void;
}) {
  const { all: allNodes } = computeLayout(root);
  const minX = Math.min(...allNodes.map((n) => n.x)) - 28;
  const maxX = Math.max(...allNodes.map((n) => n.x + NODE_W)) + 28;
  const maxY = Math.max(...allNodes.map((n) => n.y + NODE_H)) + 40;
  const svgW = maxX - minX;
  const svgH = maxY;

  const nodeMap = new Map<string, (typeof allNodes)[number]>();
  for (const ln of allNodes) nodeMap.set(ln.node.id, ln);

  const edges: { x1: number; y1: number; x2: number; y2: number }[] = [];
  function buildEdges(node: WBSNode) {
    const parentLn = nodeMap.get(node.id);
    if (!parentLn) return;
    for (const child of node.children) {
      const childLn = nodeMap.get(child.id);
      if (!childLn) continue;
      edges.push({ x1: parentLn.x - minX + NODE_W / 2, y1: parentLn.y + NODE_H, x2: childLn.x - minX + NODE_W / 2, y2: childLn.y });
      buildEdges(child);
    }
  }
  buildEdges(root);

  return (
    <svg width={svgW} height={svgH} style={{ display: "block", overflow: "visible", fontFamily: SVG_FONT }}
      role="group" aria-label="WBS-tre">
      <defs>
        <filter id="wbs-shadow" x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow dx="0" dy="2" stdDeviation="3.5" floodColor="rgba(7,27,51,0.09)" />
        </filter>
      </defs>

      {/* Kanter tegnes bak nodene */}
      {edges.map((e, i) => {
        const segY = e.y1 + Math.round(V_GAP * 0.42);
        return (
          <path key={i}
            d={`M ${e.x1} ${e.y1} L ${e.x1} ${segY} L ${e.x2} ${segY} L ${e.x2} ${e.y2}`}
            fill="none" stroke={C.lineStrong} strokeWidth={1.5}
            strokeLinecap="round" strokeLinejoin="round"
          />
        );
      })}

      {allNodes.map(({ node, x, y }) => {
        const nx          = x - minX;
        const totalH      = sumHours(node);
        const totalB      = sumBudget(node);
        const st          = STATUS_FARGE[node.status];
        const isRoot      = node.id === root.id;
        const isLevel1    = erNivå1(node.wbsCode, isRoot);
        const nodeFill    = isRoot ? C.navy : isLevel1 ? C.navy100 : "white";
        const nodeBorder  = isRoot ? C.navy : isLevel1 ? C.lineStrong : "rgba(7,27,51,0.16)";
        const nameColor   = isRoot ? "white" : C.navy;
        const codeColor   = isRoot ? "rgba(255,255,255,0.72)" : C.orangeInk;
        const statColor   = isRoot ? "rgba(255,255,255,0.72)" : C.steel;
        const donePct     = fremdriftAndel(node);
        const barW        = NODE_W - 22;
        const åpne        = () => onNodeClick(node);
        const leggTil     = () => onAddChild(node.id);

        return (
          <g key={node.id} className="group outline-none" role="button" tabIndex={0}
            aria-label={`${node.wbsCode} ${node.name}, ${st.label}. Rediger`}
            onClick={åpne} onKeyDown={(e) => aktiver(e, åpne)} style={{ cursor: "pointer" }}>
            <rect x={nx} y={y} width={NODE_W} height={NODE_H} rx={10} ry={10}
              fill={nodeFill} stroke={nodeBorder} strokeWidth={isRoot ? 0 : isLevel1 ? 1.5 : 1}
              filter="url(#wbs-shadow)" />
            {/* Tastaturfokus */}
            <rect x={nx - 3} y={y - 3} width={NODE_W + 6} height={NODE_H + 6} rx={12}
              fill="none" stroke={C.blue} strokeWidth={2}
              className="opacity-0 group-focus-visible:opacity-100" pointerEvents="none" />

            {/* WBS-kode */}
            <text x={nx + 10} y={y + 19} fontSize={8.5} fill={codeColor} fontWeight={700} style={{ userSelect: "none" }}>
              {node.wbsCode}
            </text>

            {/* Status-badge */}
            <rect x={nx + NODE_W - 64} y={y + 7} width={56} height={15} rx={7.5} fill={st.bg} />
            <text x={nx + NODE_W - 36} y={y + 17.5} fontSize={7.5} fill="white" textAnchor="middle"
              fontWeight={700} style={{ userSelect: "none" }}>
              {st.label}
            </text>

            {/* Navn */}
            <text x={nx + 10} y={y + 37} fontSize={11} fill={nameColor} fontWeight={700} style={{ userSelect: "none" }}>
              {node.name.length > 20 ? node.name.slice(0, 19) + "…" : node.name}
            </text>

            {/* Timer + budsjett */}
            {(totalH > 0 || totalB > 0) && (
              <>
                <text x={nx + 10} y={y + 53} fontSize={8} fill={statColor} style={{ userSelect: "none" }}>
                  {totalH}t
                </text>
                {totalB > 0 && (
                  <text x={nx + 48} y={y + 53} fontSize={8} fill={statColor} style={{ userSelect: "none" }}>
                    NOK {totalB.toLocaleString("no")}
                  </text>
                )}
              </>
            )}

            {/* Fremdriftslinje */}
            {node.children.length > 0 && (
              <>
                <rect x={nx + 10} y={y + 65} width={barW} height={4} rx={2}
                  fill={isRoot ? "rgba(255,255,255,0.2)" : "rgba(7,27,51,0.1)"} />
                <rect x={nx + 10} y={y + 65} width={barW * donePct} height={4} rx={2} fill={C.orange} />
              </>
            )}

            {/* «+» — skjult i PDF via klassen wbs-plus-btn */}
            <g className="wbs-plus-btn group/plus outline-none" role="button" tabIndex={0}
              aria-label={`Legg til under-oppgave under ${node.name}`}
              onClick={(e) => { e.stopPropagation(); leggTil(); }}
              onKeyDown={(e) => aktiver(e, leggTil)}>
              {/* Større usynlig trykkflate */}
              <circle cx={nx + NODE_W - 13} cy={y + NODE_H - 13} r={18} fill="transparent" />
              <circle cx={nx + NODE_W - 13} cy={y + NODE_H - 13} r={10}
                fill={isRoot ? "rgba(255,255,255,0.18)" : C.orange50}
                stroke={isRoot ? "rgba(255,255,255,0.5)" : C.orange} strokeWidth={1} />
              <circle cx={nx + NODE_W - 13} cy={y + NODE_H - 13} r={13} fill="none" stroke={C.blue} strokeWidth={2}
                className="opacity-0 group-focus-visible/plus:opacity-100" pointerEvents="none" />
              <text x={nx + NODE_W - 13} y={y + NODE_H - 9}
                fontSize={13} fill={isRoot ? "white" : C.orangeInk}
                textAnchor="middle" fontWeight={700} style={{ userSelect: "none" }}>
                +
              </text>
            </g>
          </g>
        );
      })}
    </svg>
  );
}

/* ═══════════════════════════════════════════════════════════
   PDF-HJELPER: rendrer HTML til canvas via html2canvas
   — nettleseren håndterer UTF-8 (æ/ø/å) perfekt
   ═══════════════════════════════════════════════════════════ */
async function htmlTilCanvas(html: string, bredde: number): Promise<HTMLCanvasElement> {
  const html2canvas = (await import("html2canvas")).default;
  const container = document.createElement("div");
  container.style.cssText = `
    position:fixed; left:-9999px; top:0; z-index:-1;
    width:${bredde}px; font-family:var(--font-manrope),-apple-system,sans-serif;
    background:white;
  `;
  container.innerHTML = html;
  document.body.appendChild(container);
  const canvas = await html2canvas(container, {
    backgroundColor: "white", scale: 2, useCORS: true, logging: false,
  });
  document.body.removeChild(container);
  return canvas;
}

/* ─── Hoved-komponent ────────────────────────────────────── */
export default function WBSVisualisering() {
  const [tre, setTre]                   = useState<WBSNode>(STANDARD_TRE);
  const [valgtNode, setValgtNode]       = useState<WBSNode | null>(null);
  const [prosjektNavn, setProsjektNavn] = useState("Nytt Prosjekt");
  const [eksporterer, setEksporterer]   = useState(false);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, setUser);
    return () => unsub();
  }, []);

  const draftData = useMemo(() => tre, [tre]);

  const handleDraftLoad = useCallback((draft: Partial<WBSNode>) => {
    if (draft.id !== undefined) {
      setTre(assignWbsCodes(draft as WBSNode));
      if ((draft as WBSNode).name) setProsjektNavn((draft as WBSNode).name);
    }
  }, []);

  const draftStatus: DraftStatus = useFirestoreDraft("wbs", user?.uid ?? null, draftData, handleDraftLoad);

  // pdfCaptureRef: wrapper med padding → unngår avkutting av kanter
  const pdfCaptureRef  = useRef<HTMLDivElement>(null);
  const svgContainerRef = useRef<HTMLDivElement>(null);

  /* sessionStorage */
  useEffect(() => {
    const lagret = sessionStorage.getItem("bn-wbs-data");
    if (lagret) {
      try {
        const parsed: WBSNode = JSON.parse(lagret);
        setTre(assignWbsCodes(parsed));
        if (parsed.name) setProsjektNavn(parsed.name);
      } catch { /* ignorer */ }
    }
  }, []);

  useEffect(() => {
    sessionStorage.setItem("bn-wbs-data", JSON.stringify(tre));
  }, [tre]);

  /* Mutasjon-wrapper — reberegner alltid WBS-koder */
  const muterTre = useCallback((fn: (prev: WBSNode) => WBSNode | null) => {
    setTre((prev) => { const r = fn(prev); return r ? assignWbsCodes(r) : prev; });
  }, []);

  const oppdater        = useCallback((id: string, u: Partial<WBSNode>) => muterTre((t) => oppdaterNode(t, id, u)), [muterTre]);
  const fjern           = useCallback((id: string) => { if (id !== "root") muterTre((t) => fjernNode(t, id)); }, [muterTre]);
  const leggTilBarnNode = useCallback((parentId: string) => muterTre((t) => leggTilBarn(t, parentId, lagNode())), [muterTre]);
  const lukkModal       = useCallback(() => setValgtNode(null), []);

  /* ─ PDF-EKSPORT (ren html2canvas — ingen jsPDF.text() med norske bokstaver) ─ */
  const eksporterPDF = useCallback(async () => {
    if (!pdfCaptureRef.current || !svgContainerRef.current) return;
    setEksporterer(true);

    try {
      const html2canvas = (await import("html2canvas")).default;
      const { jsPDF }   = await import("jspdf");
      const { PDF_FARGER } = await import("@/lib/pdfUtils");
      const NAVY = `rgb(${PDF_FARGER.navy.join(",")})`;
      const ORANGE = `rgb(${PDF_FARGER.orange.join(",")})`;
      const ORANGE_INK = `rgb(${PDF_FARGER.orangeInk.join(",")})`;
      const MIST = `rgb(${PDF_FARGER.mist.join(",")})`;

      /* ── 1. Skjul «+»-knapper midlertidig (SVG DOM-manipulasjon) ── */
      const plusEls = svgContainerRef.current.querySelectorAll<SVGElement>(".wbs-plus-btn");
      plusEls.forEach((el) => el.setAttribute("visibility", "hidden"));

      /* ── 2. Fang SVG-treet med padding-wrapper ── */
      const treeCanvas = await html2canvas(pdfCaptureRef.current, {
        backgroundColor: "#ffffff", scale: 2, useCORS: true, logging: false,
      });

      /* ── 3. Gjenopprett «+»-knapper ── */
      plusEls.forEach((el) => el.removeAttribute("visibility"));

      const treeW       = treeCanvas.width  / 2;
      const treeH       = treeCanvas.height / 2;
      const isLandscape = treeW > treeH * 1.2;
      // A4: portrait=794px, landscape=1123px (ved 96dpi)
      const pdfBreddePx = isLandscape ? 1060 : 754;

      /* ── 4. Bygg side 1 HTML: header + tre-bilde ── */
      const today  = new Date().toLocaleDateString("no-NO", { year: "numeric", month: "long", day: "numeric" });
      const { timer: totH, budsjett: totB, pakker: løvAnt } = beregnStatistikk(tre);
      const treeImgSrc = treeCanvas.toDataURL("image/png");

      const { PDF_LOGO_DATA } = await import("@/lib/pdfLogo");
      const side1Html = `
        <div style="background:${NAVY};color:white;padding:18px 24px 14px;border-bottom:3px solid ${ORANGE};">
          <div style="display:flex;align-items:center;gap:10px;margin-bottom:4px;">
            <img src="${PDF_LOGO_DATA}" style="width:40px;height:34px;flex-shrink:0;box-sizing:content-box;background:white;border-radius:6px;padding:4px;" />
            <div style="font-size:22px;font-weight:800;letter-spacing:-0.02em;">ByggNexus — WBS-rapport</div>
          </div>
          <div style="font-size:12px;opacity:0.9;">Prosjekt: ${escHtml(prosjektNavn)} &nbsp;·&nbsp; Generert: ${today}</div>
          <div style="font-size:10px;opacity:0.75;margin-top:3px;">${løvAnt} arbeidspakker &nbsp;·&nbsp; ${totH} timer &nbsp;·&nbsp; NOK ${totB.toLocaleString("no")}</div>
        </div>
        <div style="background:#ffffff;padding:20px;">
          <img src="${treeImgSrc}" style="width:100%;display:block;border-radius:8px;" />
        </div>
      `;
      const side1Canvas = await htmlTilCanvas(side1Html, pdfBreddePx);

      /* ── 5. Bygg side 2 HTML: detaljert arbeidspakke-tabell ── */
      const { løvnoder, totalH2, totalB2 } = pdfLøvTabell(tre);

      const raderHtml = løvnoder.map((n, idx) => `
        <tr style="background:${idx % 2 === 0 ? "white" : "#f8fafc"};">
          <td style="padding:7px 10px;border:1px solid #e2e8f0;color:${ORANGE_INK};font-weight:700;white-space:nowrap;width:70px;">${n.wbsCode}</td>
          <td style="padding:7px 10px;border:1px solid #e2e8f0;">${escHtml(n.name)}</td>
          <td style="padding:7px 10px;border:1px solid #e2e8f0;width:110px;text-align:center;">
            <span style="background:${STATUS_FARGE[n.status].bg};color:white;padding:2px 8px;border-radius:20px;font-size:10px;font-weight:700;">${STATUS_FARGE[n.status].label}</span>
          </td>
          <td style="padding:7px 10px;border:1px solid #e2e8f0;text-align:right;font-variant-numeric:tabular-nums;width:70px;">${n.hours}</td>
          <td style="padding:7px 10px;border:1px solid #e2e8f0;text-align:right;font-variant-numeric:tabular-nums;width:130px;">${n.budget.toLocaleString("no")}</td>
        </tr>
      `).join("");

      const side2Html = `
        <div style="background:${NAVY};color:white;padding:18px 24px 14px;border-bottom:3px solid ${ORANGE};">
          <div style="font-size:20px;font-weight:800;letter-spacing:-0.02em;margin-bottom:4px;">WBS — Arbeidspakker (detaljert)</div>
          <div style="font-size:11px;opacity:0.9;">Prosjekt: ${escHtml(prosjektNavn)} &nbsp;·&nbsp; ${today}</div>
        </div>
        <div style="padding:16px;">
          <table style="width:100%;border-collapse:collapse;font-size:12px;">
            <thead>
              <tr style="background:${NAVY};color:white;">
                <th style="padding:9px 10px;text-align:left;font-weight:700;width:70px;">WBS-kode</th>
                <th style="padding:9px 10px;text-align:left;font-weight:700;">Arbeidspakke</th>
                <th style="padding:9px 10px;text-align:center;font-weight:700;width:110px;">Status</th>
                <th style="padding:9px 10px;text-align:right;font-weight:700;width:70px;">Timer</th>
                <th style="padding:9px 10px;text-align:right;font-weight:700;width:130px;">Budsjett (NOK)</th>
              </tr>
            </thead>
            <tbody>
              ${raderHtml}
              <tr style="background:${MIST};border-top:2px solid ${NAVY};">
                <td style="padding:9px 10px;border:1px solid #e2e8f0;"></td>
                <td style="padding:9px 10px;border:1px solid #e2e8f0;font-weight:800;color:${NAVY};">TOTALT</td>
                <td style="padding:9px 10px;border:1px solid #e2e8f0;"></td>
                <td style="padding:9px 10px;border:1px solid #e2e8f0;text-align:right;font-weight:800;font-variant-numeric:tabular-nums;color:${ORANGE_INK};">${totalH2}</td>
                <td style="padding:9px 10px;border:1px solid #e2e8f0;text-align:right;font-weight:800;font-variant-numeric:tabular-nums;color:${ORANGE_INK};">${totalB2.toLocaleString("no")}</td>
              </tr>
            </tbody>
          </table>
        </div>
      `;
      const side2Canvas = await htmlTilCanvas(side2Html, 754); // alltid portrait for tabell

      /* ── 6. Sett sammen PDF ── */
      const pdf  = new jsPDF({ orientation: isLandscape ? "landscape" : "portrait", unit: "mm", format: "a4" });
      const pW   = pdf.internal.pageSize.getWidth();
      const pH   = pdf.internal.pageSize.getHeight();

      // Side 1: skaler til paginert side
      const s1AR   = side1Canvas.height / side1Canvas.width;
      const s1H    = Math.min(pW * s1AR, pH);
      pdf.addImage(side1Canvas.toDataURL("image/jpeg", 0.9), "JPEG", 0, 0, pW, s1H, undefined, "FAST");

      // Side 2: alltid A4 portrait
      pdf.addPage("a4", "portrait");
      const pW2  = pdf.internal.pageSize.getWidth();
      const pH2  = pdf.internal.pageSize.getHeight();
      const s2AR = side2Canvas.height / side2Canvas.width;
      const s2H  = Math.min(pW2 * s2AR, pH2);
      pdf.addImage(side2Canvas.toDataURL("image/jpeg", 0.9), "JPEG", 0, 0, pW2, s2H, undefined, "FAST");

      // Filnavn: ByggNexus_WBS_[Prosjektnavn]_[Dato].pdf
      const dato = new Date().toLocaleDateString("sv-SE") /* lokal dato ÅÅÅÅ-MM-DD (toISOString gir UTC) */;
      pdf.save(`ByggNexus_WBS_${prosjektNavn.replace(/\s+/g, "_")}_${dato}.pdf`);

    } catch (err) {
      console.error("PDF-eksport feilet:", err);
      alert("Kunne ikke generere PDF. Se konsoll for detaljer.");
    } finally {
      setEksporterer(false);
    }
  }, [tre, prosjektNavn]);

  const nullstill = useCallback(() => {
    if (confirm("Nullstille WBS-treet? All data slettes.")) {
      setTre(STANDARD_TRE);
      setProsjektNavn("Nytt Prosjekt");
      sessionStorage.removeItem("bn-wbs-data");
    }
  }, []);

  /* Sanntids-statistikk */
  const stats = useMemo(() => beregnStatistikk(tre), [tre]);

  const actions = (
    <>
      {user && draftStatus !== "idle" && (
        <Badge tone={draftStatus === "saved" ? "ok" : "neutral"} icon={draftStatus === "saved" ? "cloud_done" : "cloud_sync"}>
          {draftStatus === "saving" ? "Lagrer kladd…" : "Kladd lagret"}
        </Badge>
      )}
      <Button variant="danger" icon="restart_alt" onClick={nullstill}>Nullstill</Button>
      <Button variant="primary" icon={eksporterer ? "hourglass_top" : "picture_as_pdf"} onClick={eksporterPDF}
        disabled={eksporterer} aria-busy={eksporterer}>
        {eksporterer ? "Genererer PDF…" : "Last ned PDF"}
      </Button>
    </>
  );

  const result = (
    <StatGrid>
      <Stat label="Totale timer"  value={`${stats.timer}t`}                            icon="schedule" />
      <Stat label="Totalbudsjett" value={`NOK ${stats.budsjett.toLocaleString("no")}`} icon="payments" tone="primary" />
      <Stat label="Arbeidspakker" value={`${stats.pakker} stk`}                        icon="account_tree" />
      <Stat label="Fremdrift"     value={`${stats.fremdrift}%`}                        icon="task_alt" tone={stats.fremdrift === 100 ? "ok" : "default"} />
    </StatGrid>
  );

  const guide = (
    <ul className="list-disc pl-5 space-y-1.5">
      <li>Klikk (eller trykk Enter på) en node for å redigere navn, timer, budsjett og status.</li>
      <li>Trykk «+» på en node for å legge til en under-oppgave. WBS-kodene nummereres automatisk (1.0, 1.1, 1.1.1 …).</li>
      <li>Timer og budsjett registreres på arbeidspakkene (nodene uten under-oppgaver). Faser og prosjektroten viser summen av alle arbeidspakker under seg.</li>
      <li>Fremdrift = andel fullførte arbeidspakker. Dra for å panorere, bruk zoomknappene eller rullehjulet for å zoome.</li>
      <li>Treet lagres i nettleserfanen, og som kladd når du er innlogget.</li>
    </ul>
  );

  return (
    <>
      <AnimatePresence>
        {valgtNode && (
          <EditModal key={valgtNode.id} node={valgtNode}
            onSave={(u) => oppdater(valgtNode.id, u)}
            onClose={lukkModal}
            onAddChild={() => leggTilBarnNode(valgtNode.id)}
            onDelete={() => fjern(valgtNode.id)}
          />
        )}
      </AnimatePresence>

      <CalculatorLayout wide actions={actions} result={result} guide={guide}>
        <Panel title="Prosjektstruktur" icon="device_hub"
          description="Interaktiv WBS · Klikk node for å redigere · «+» for å legge til under-oppgave">
          <Field label="Prosjektnavn" className="max-w-md mb-4">
            <Input value={prosjektNavn}
              onChange={(e) => { setProsjektNavn(e.target.value); oppdater("root", { name: e.target.value }); }} />
          </Field>

          {/* ── SVG-tre med pan/zoom ── */}
          <div className="relative h-[60vh] sm:h-[70vh] min-h-[22rem] overflow-hidden rounded-lg border border-line bg-mist blueprint-grid">
            <TransformWrapper initialScale={0.85} minScale={0.2} maxScale={2.5} centerOnInit>
              {({ zoomIn, zoomOut, resetTransform }) => (
                <>
                  <TransformComponent wrapperStyle={{ width: "100%", height: "100%" }} contentStyle={{ padding: "2.5rem" }}>
                    {/*
                      pdfCaptureRef: wrapper med 24px padding — hindrer at kant-bokser kuttes i PDF
                      svgContainerRef: brukes til å finne og skjule «+»-knapper midlertidig
                    */}
                    <div ref={pdfCaptureRef} style={{ display: "inline-block", padding: "24px", backgroundColor: "#ffffff", borderRadius: "6px", border: "1px solid #DCE3EA" }}>
                      <div ref={svgContainerRef} style={{ display: "inline-block" }}>
                        <WBSTre root={tre}
                          onNodeClick={(node) => {
                            const fersk = hentAlleNoder(tre).find((n) => n.id === node.id);
                            if (fersk) setValgtNode(fersk);
                          }}
                          onAddChild={leggTilBarnNode}
                        />
                      </div>
                    </div>
                  </TransformComponent>

                  {/* Zoom-kontroller */}
                  <div className="absolute bottom-3 right-3 z-10 flex flex-col gap-1.5">
                    {([
                      { fn: () => zoomIn(),         ikon: "add",                 title: "Zoom inn"     },
                      { fn: () => zoomOut(),        ikon: "remove",              title: "Zoom ut"      },
                      { fn: () => resetTransform(), ikon: "center_focus_strong", title: "Tilbakestill visning" },
                    ] as const).map((ctrl) => (
                      <button key={ctrl.ikon} type="button" onClick={ctrl.fn} title={ctrl.title} aria-label={ctrl.title}
                        className="grid place-items-center w-10 h-10 rounded-md border border-line-strong bg-paper text-navy shadow-card hover:border-navy hover:bg-mist transition-colors">
                        <Icon name={ctrl.ikon} size={18} />
                      </button>
                    ))}
                  </div>
                </>
              )}
            </TransformWrapper>
          </div>

          {/* ── Forklaring ── */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-3 text-[0.75rem] text-steel">
            {Object.entries(STATUS_FARGE).map(([k, v]) => (
              <span key={k} className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-[2px]" style={{ backgroundColor: v.bg }} aria-hidden />
                {v.label}
              </span>
            ))}
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-2 rounded-[2px] bg-navy" aria-hidden />Prosjektrot
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-2 rounded-[2px] bg-navy-100 border border-line-strong" aria-hidden />Fasemål
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-2 rounded-[2px] bg-paper border border-line-strong" aria-hidden />Arbeidspakke
            </span>
          </div>
        </Panel>
      </CalculatorLayout>
    </>
  );
}
