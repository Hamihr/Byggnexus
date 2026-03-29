"use client";
import { useState, useMemo } from "react";
import { InlineMath, BlockMath } from "react-katex";

/* ─── Types ─────────────────────────────────────────────── */
type TGNivå = 0 | 1 | 2 | 3;

interface TGKriterium {
  tg: TGNivå;
  beskrivelse: string;
}

interface Bygningsdel {
  id: string;
  navn: string;
  ikon: string;
  kategoribeskrivelse: string;
  kriterier: TGKriterium[];
  vurderingsspørsmål: string[];
}

interface VurderingsSvar {
  svar: boolean | null;
}

/* ─── TG fargeskala ──────────────────────────────────────── */
const TG_STIL: Record<TGNivå, { bg: string; border: string; text: string; label: string }> = {
  0: { bg: "#dcfce7", border: "#005147", text: "#005147", label: "TG0 — Ingen avvik" },
  1: { bg: "#d1fae5", border: "#059669", text: "#059669", label: "TG1 — Mindre avvik" },
  2: { bg: "#fef3c7", border: "#d97706", text: "#d97706", label: "TG2 — Vesentlige avvik" },
  3: { bg: "#fee2e2", border: "#723521", text: "#723521", label: "TG3 — Store/alvorlige avvik" },
};

/* ─── Bygningsdel-katalog ────────────────────────────────── */
const BYGNINGSDELER: Bygningsdel[] = [
  {
    id: "vinduer",
    navn: "Vinduer",
    ikon: "window",
    kategoribeskrivelse: "Vurdering av vinduer og ytterdører iht. NS 3424 og SINTEF Byggforsk.",
    kriterier: [
      { tg: 0, beskrivelse: "Ingen skader, fullgod funksjon, tett og uten råte. Beslag og hengsler fungerer optimalt." },
      { tg: 1, beskrivelse: "Mindre slitasje på overflate. Tetningslist begynner å eldes. Funksjon ivaretatt." },
      { tg: 2, beskrivelse: "Morkne tetningslister, fukt ved karm, rustne beslag. Redusert termisk og lydmessig funksjon." },
      { tg: 3, beskrivelse: "Råte i karm/ramme, synlig lekkasje, glassforseilingen brutt. Umiddelbar utskifting nødvendig." },
    ],
    vurderingsspørsmål: [
      "Er det synlig råte, sprekker eller deformasjoner i karm eller ramme?",
      "Er det tegn på fuktlekkasje rundt vinduet (innvendig eller utvendig)?",
      "Er tetningslister slitte, morkne eller manglende?",
      "Er beslag, hengsler eller låsemekanismer defekte?",
      "Er glassforseilingen brutt (dugg mellom glasslagene)?",
    ],
  },
  {
    id: "yttervegg",
    navn: "Yttervegger",
    ikon: "foundation",
    kategoribeskrivelse: "Tilstand på fasade, kledning og isolasjon iht. NS 3424.",
    kriterier: [
      { tg: 0, beskrivelse: "Ingen avvik. Kledning hel og tett, maling i god stand, ingen tegn på fukt eller råte." },
      { tg: 1, beskrivelse: "Overflatebehandling nærmer seg vedlikeholdsintervall. Enkeltstående krympe- eller tørkesprekker." },
      { tg: 2, beskrivelse: "Større malingssprekker, fuktskader i kledning, råteflekker i begrenset omfang. Behov for utskifting." },
      { tg: 3, beskrivelse: "Råte i bærende kledning eller stender, kraftige fuktskader eller frost. Konstruktiv svikt." },
    ],
    vurderingsspørsmål: [
      "Er det synlig råte eller misfarging i kledningen?",
      "Er det åpne fuger, sprekker eller hull i fasaden?",
      "Er det tegn på fuktinntrenging (flekker, avskalling, sopp)?",
      "Mangler det beslag eller er beslag deformert?",
      "Er det tegn på fryseskader eller konstruktiv svikt?",
    ],
  },
  {
    id: "tak",
    navn: "Tak / Takkonstruksjon",
    ikon: "roofing",
    kategoribeskrivelse: "Tilstandsvurdering av taktekking og takkonstruksjon iht. NS 3424.",
    kriterier: [
      { tg: 0, beskrivelse: "Taktekking hel, ingen lekkasjer, rennstein og nedløp fungerer optimalt. Innenfor forventet levetid." },
      { tg: 1, beskrivelse: "Eldre taktekking, men uten synlige skader. Nærmer seg teknisk levetid. Anbefalt inspeksjon." },
      { tg: 2, beskrivelse: "Punktvise lekkasjer, skadet tekking, sprekker eller defekter i gesims/rennstein." },
      { tg: 3, beskrivelse: "Store lekkasjer med vannskade, råte i takkonstruksjon. Strakstiltak nødvendig." },
    ],
    vurderingsspørsmål: [
      "Er det tegn på lekkasjer (flekker i himling, fuktige vegger)?",
      "Er taktekkingen skadet, sprukket eller løs?",
      "Er rennstein, nedløp eller gesims defekte?",
      "Er det synlig råte eller svikt i takkonstruksjonen?",
      "Er det mos, alger eller mold på takflaten?",
    ],
  },
  {
    id: "grunnmur",
    navn: "Grunnmur / Fundament",
    ikon: "layers",
    kategoribeskrivelse: "Tilstandsvurdering av grunnmur, fundament og kjeller iht. NS 3424.",
    kriterier: [
      { tg: 0, beskrivelse: "Ingen synlige avvik. Grunnmur tørr og uten sprekker. Dreneringsanlegg fungerer." },
      { tg: 1, beskrivelse: "Svake hårsprekker, noe fukt ved kuldebroer. Ingen konstruktiv risiko." },
      { tg: 2, beskrivelse: "Gjennomgående sprekker, fuktinntrenging i kjeller, korrosjon på armering." },
      { tg: 3, beskrivelse: "Konstruktiv svikt, store sprekker, setningsskader eller undergraving. Umiddelbar stabilisering." },
    ],
    vurderingsspørsmål: [
      "Er det synlige sprekker i grunnmuren (bredde > 2 mm)?",
      "Er det fukt, soppvekst eller saltutslag i kjeller?",
      "Er det tegn på setninger (skjeve dører, gulvsprekker)?",
      "Er dreneringen rundt bygget intakt og funksjonell?",
      "Er det korrosjon på eksponert armering?",
    ],
  },
];

/* ─── TG-referansetabell ─────────────────────────────────── */
function RefTabell() {
  return (
    <div style={{
      backgroundColor: "white",
      border: "1.5px solid rgba(0,81,71,0.12)",
      borderRadius: "1rem",
      overflow: "hidden",
    }}>
      <div style={{ backgroundColor: "#005147", padding: "0.875rem 1.25rem" }}>
        <p style={{ color: "white", fontWeight: 700, fontSize: "0.875rem", margin: 0 }}>
          NS 3424 — Tilstandsgraddefinisjoner
        </p>
      </div>
      {([0, 1, 2, 3] as TGNivå[]).map((tg) => {
        const s = TG_STIL[tg];
        return (
          <div key={tg} style={{
            padding: "0.875rem 1.25rem",
            borderBottom: tg < 3 ? "1px solid rgba(0,81,71,0.08)" : "none",
            backgroundColor: s.bg,
            display: "flex", gap: "0.875rem", alignItems: "flex-start",
          }}>
            <div style={{
              minWidth: "2.25rem", height: "2.25rem", borderRadius: "0.5rem",
              border: `2px solid ${s.border}`,
              display: "flex", alignItems: "center", justifyContent: "center",
              fontWeight: 800, fontSize: "0.9rem", color: s.text,
            }}>
              TG{tg}
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: "0.8125rem", color: s.text, marginBottom: "0.125rem" }}>{s.label}</div>
              <div style={{ fontSize: "0.75rem", color: "#475569" }}>
                {tg === 0 && "Ingen avvik. Bygningsdelen er i god stand uten behov for tiltak."}
                {tg === 1 && "Mindre avvik. Tiltak bør planlegges innen normal vedlikeholdshorisont."}
                {tg === 2 && "Vesentlige avvik. Tiltak bør gjennomføres innen kort tid for å forhindre forverring."}
                {tg === 3 && "Store eller alvorlige avvik. Strakstiltak nødvendig. Kan innebære konstruktiv svikt."}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ─── TG-stepper per bygningsdel ─────────────────────────── */
function TGStepper({ del }: { del: Bygningsdel }) {
  const [svar, setSvar] = useState<(boolean | null)[]>(del.vurderingsspørsmål.map(() => null));
  const [steg, setSteg] = useState(0);
  const [ferdig, setFerdig] = useState(false);

  const svarPå = (val: boolean) => {
    const nyeSvar = [...svar];
    nyeSvar[steg] = val;
    setSvar(nyeSvar);
    if (steg < del.vurderingsspørsmål.length - 1) {
      setSteg(steg + 1);
    } else {
      setFerdig(true);
    }
  };

  const antalJa = svar.filter((s) => s === true).length;
  const tgResultat: TGNivå = antalJa === 0 ? 0 : antalJa === 1 ? 1 : antalJa <= 3 ? 2 : 3;
  const stilResultat = TG_STIL[tgResultat];
  const gjeldendeKriterium = del.kriterier.find((k) => k.tg === tgResultat);

  const nullstill = () => {
    setSvar(del.vurderingsspørsmål.map(() => null));
    setSteg(0);
    setFerdig(false);
  };

  if (ferdig) {
    return (
      <div style={{
        borderRadius: "1rem", border: `2px solid ${stilResultat.border}`,
        backgroundColor: stilResultat.bg, padding: "1.5rem",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "1rem", marginBottom: "1rem" }}>
          <div style={{
            width: "3.5rem", height: "3.5rem", borderRadius: "0.875rem",
            border: `2px solid ${stilResultat.border}`,
            display: "flex", alignItems: "center", justifyContent: "center",
            fontWeight: 800, fontSize: "1.25rem", color: stilResultat.text,
          }}>
            TG{tgResultat}
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: "1.1rem", color: stilResultat.text }}>
              {stilResultat.label}
            </div>
            <div style={{ fontSize: "0.75rem", color: "#475569" }}>
              Basert på {antalJa} av {svar.length} identifiserte avvik
            </div>
          </div>
        </div>
        <p style={{ fontSize: "0.875rem", color: "#1e293b", marginBottom: "1.25rem", lineHeight: 1.6 }}>
          {gjeldendeKriterium?.beskrivelse}
        </p>
        <div style={{
          backgroundColor: "rgba(255,255,255,0.7)", borderRadius: "0.75rem",
          padding: "0.875rem 1rem", marginBottom: "1rem",
          fontSize: "0.8125rem", color: "#1e293b",
        }}>
          <strong>Forslag til rapport-tekst:</strong><br />
          <em>{del.navn} vurderes til {stilResultat.label.split("—")[0].trim()} grunnet {
            antalJa === 0 ? "ingen observerte avvik" :
            `${antalJa} identifiserte avvik ved inspeksjon`
          }. {gjeldendeKriterium?.beskrivelse} Utarbeidet iht. metodikk i NS 3424.</em>
        </div>
        <button onClick={nullstill} style={{
          padding: "0.5rem 1rem", borderRadius: "0.625rem",
          border: `1.5px solid ${stilResultat.border}`,
          backgroundColor: "white", color: stilResultat.text,
          fontWeight: 600, fontSize: "0.8125rem", fontFamily: "Manrope, sans-serif", cursor: "pointer",
        }}>
          Start ny vurdering
        </button>
      </div>
    );
  }

  return (
    <div style={{
      borderRadius: "1rem",
      border: "1.5px solid rgba(0,81,71,0.15)",
      backgroundColor: "white",
      padding: "1.5rem",
    }}>
      {/* Fremdrift */}
      <div style={{ marginBottom: "1.25rem" }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.375rem" }}>
          <span style={{ fontSize: "0.75rem", fontWeight: 600, color: "#64748b" }}>
            Spørsmål {steg + 1} av {del.vurderingsspørsmål.length}
          </span>
          <span style={{ fontSize: "0.75rem", color: "#94a3b8" }}>
            {antalJa} avvik registrert
          </span>
        </div>
        <div style={{ height: "4px", backgroundColor: "#e2e8f0", borderRadius: "2px" }}>
          <div style={{
            height: "100%", borderRadius: "2px",
            backgroundColor: "#005147",
            width: `${((steg) / del.vurderingsspørsmål.length) * 100}%`,
            transition: "width 300ms ease",
          }} />
        </div>
      </div>

      {/* Spørsmål */}
      <p style={{ fontSize: "1rem", fontWeight: 600, color: "#1e293b", marginBottom: "1.5rem", lineHeight: 1.5 }}>
        {del.vurderingsspørsmål[steg]}
      </p>

      {/* Svar-knapper */}
      <div style={{ display: "flex", gap: "0.75rem" }}>
        <button onClick={() => svarPå(true)} style={{
          flex: 1, padding: "0.75rem", borderRadius: "0.75rem",
          border: "2px solid #dc2626", backgroundColor: "#fee2e2",
          color: "#dc2626", fontWeight: 700, fontSize: "0.9375rem",
          fontFamily: "Manrope, sans-serif", cursor: "pointer",
          transition: "transform 100ms",
        }}
          onMouseEnter={(e) => (e.currentTarget.style.transform = "scale(1.03)")}
          onMouseLeave={(e) => (e.currentTarget.style.transform = "")}>
          Ja — Avvik
        </button>
        <button onClick={() => svarPå(false)} style={{
          flex: 1, padding: "0.75rem", borderRadius: "0.75rem",
          border: "2px solid #005147", backgroundColor: "#dcfce7",
          color: "#005147", fontWeight: 700, fontSize: "0.9375rem",
          fontFamily: "Manrope, sans-serif", cursor: "pointer",
          transition: "transform 100ms",
        }}
          onMouseEnter={(e) => (e.currentTarget.style.transform = "scale(1.03)")}
          onMouseLeave={(e) => (e.currentTarget.style.transform = "")}>
          Nei — OK
        </button>
      </div>

      {steg > 0 && (
        <button onClick={() => setSteg(steg - 1)} style={{
          marginTop: "0.875rem", background: "none", border: "none",
          color: "#64748b", fontSize: "0.8125rem", cursor: "pointer",
          fontFamily: "Manrope, sans-serif",
        }}>
          ← Forrige spørsmål
        </button>
      )}
    </div>
  );
}

/* ─── Uldal 20550 kalkulator ─────────────────────────────── */
function Uldal20550() {
  const [bredde, setBredde] = useState(1.2);
  const [høyde, setHøyde] = useState(1.4);
  const [karmBredde, setKarmBredde] = useState(0.1);
  const [visBeregning, setVisBeregning] = useState(false);
  const [tgSvar, setTgSvar] = useState<Record<string, TGNivå>>({
    beslag: 0, tetthet: 0, overflate: 0,
  });

  // Uldal TG 20550 default-verdier
  const Ug = 0.5;   // W/m²K
  const Uf = 1.1;   // W/m²K
  const ψg = 0.04;  // W/mK

  // Beregning
  const Ag = useMemo(() => {
    const lys_b = bredde - 2 * karmBredde;
    const lys_h = høyde - 2 * karmBredde;
    return Math.max(0, lys_b * lys_h);
  }, [bredde, høyde, karmBredde]);

  const Af = useMemo(() => bredde * høyde - Ag, [bredde, høyde, Ag]);

  const lg = useMemo(() => {
    const lys_b = bredde - 2 * karmBredde;
    const lys_h = høyde - 2 * karmBredde;
    return 2 * (lys_b + lys_h);
  }, [bredde, høyde, karmBredde]);

  const Aw = bredde * høyde;

  const Uw = useMemo(() => {
    return (Ug * Ag + Uf * Af + ψg * lg) / Aw;
  }, [Ag, Af, lg, Aw]);

  const TEK17_KRAV = 0.8;
  const oppfyllerTEK17 = Uw <= TEK17_KRAV;
  const prosentAvKrav = (Uw / TEK17_KRAV) * 100;

  const samletTG = Math.max(...Object.values(tgSvar)) as TGNivå;
  const samletStil = TG_STIL[samletTG];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
      {/* Intro */}
      <div style={{
        backgroundColor: "#004038", borderRadius: "1rem", padding: "1.25rem 1.5rem",
        display: "flex", alignItems: "center", gap: "1rem",
      }}>
        <span className="material-symbols-outlined" style={{ fontSize: "2rem", color: "rgba(255,255,255,0.8)" }}>window</span>
        <div>
          <div style={{ fontWeight: 800, color: "white", fontSize: "1rem" }}>Uldal Vinduer — TG 20550</div>
          <div style={{ fontSize: "0.8125rem", color: "rgba(255,255,255,0.75)" }}>
            3-lags isolerglass · Standard produktdata iht. SINTEF TG 20550
          </div>
        </div>
      </div>

      {/* U-verdi kalkulator */}
      <div style={{
        backgroundColor: "white", border: "1.5px solid rgba(0,81,71,0.15)",
        borderRadius: "1rem", padding: "1.5rem",
      }}>
        <h3 style={{ fontSize: "1rem", fontWeight: 800, color: "#005147", marginBottom: "1.25rem" }}>
          U<sub>w</sub>-kalkulator
        </h3>

        {/* Produktdata */}
        <div style={{
          display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "0.75rem",
          marginBottom: "1.25rem",
          backgroundColor: "rgba(0,81,71,0.04)", borderRadius: "0.75rem", padding: "0.875rem",
        }}>
          {[
            { label: "Ug (glass)", val: `${Ug} W/m²K`, tip: "3-lags isolerglass" },
            { label: "Uf (karm)", val: `${Uf} W/m²K`, tip: "Trefiberkarm" },
            { label: "ψg (kant)", val: `${ψg} W/mK`, tip: "Varmkant spacer" },
          ].map((d) => (
            <div key={d.label} style={{ textAlign: "center" }}>
              <div style={{ fontSize: "0.6875rem", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em", fontWeight: 600 }}>{d.label}</div>
              <div style={{ fontWeight: 800, fontSize: "1rem", color: "#005147" }}>{d.val}</div>
              <div style={{ fontSize: "0.6875rem", color: "#94a3b8" }}>{d.tip}</div>
            </div>
          ))}
        </div>

        {/* Mål-input */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "0.875rem", marginBottom: "1.25rem" }}>
          {[
            { lbl: "Bredde (m)", val: bredde, setter: setBredde },
            { lbl: "Høyde (m)", val: høyde, setter: setHøyde },
            { lbl: "Karmbredde (m)", val: karmBredde, setter: setKarmBredde },
          ].map((f) => (
            <label key={f.lbl} style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
              <span style={{ fontSize: "0.6875rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: "#64748b" }}>{f.lbl}</span>
              <input
                type="number" step="0.01" min="0.1" value={f.val}
                onChange={(e) => f.setter(Number(e.target.value))}
                style={{ padding: "0.5rem 0.75rem", borderRadius: "0.5rem", border: "1px solid rgba(0,81,71,0.2)", fontSize: "0.875rem", fontFamily: "Manrope, sans-serif" }}
              />
            </label>
          ))}
        </div>

        {/* Resultat */}
        <div style={{
          borderRadius: "0.875rem",
          border: `2px solid ${oppfyllerTEK17 ? "#005147" : "#dc2626"}`,
          backgroundColor: oppfyllerTEK17 ? "#dcfce7" : "#fee2e2",
          padding: "1rem 1.25rem",
          display: "flex", alignItems: "center", justifyContent: "space-between",
          flexWrap: "wrap", gap: "1rem", marginBottom: "0.875rem",
        }}>
          <div>
            <div style={{ fontSize: "0.75rem", fontWeight: 600, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em" }}>Beregnet U<sub>w</sub></div>
            <div style={{ fontSize: "2rem", fontWeight: 800, color: oppfyllerTEK17 ? "#005147" : "#dc2626" }}>
              {Uw.toFixed(3)} <span style={{ fontSize: "1rem" }}>W/m²K</span>
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: "0.75rem", color: "#64748b" }}>TEK17-krav: ≤ {TEK17_KRAV} W/m²K</div>
            <div style={{ fontWeight: 700, color: oppfyllerTEK17 ? "#005147" : "#dc2626" }}>
              {oppfyllerTEK17 ? "✓ Oppfyller krav" : "✗ Overstiger krav"}
            </div>
          </div>
        </div>

        {/* Energi-skala */}
        <div style={{ marginBottom: "0.75rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.6875rem", color: "#94a3b8", marginBottom: "0.25rem" }}>
            <span>0 W/m²K</span>
            <span>TEK17: {TEK17_KRAV}</span>
            <span>1.6 W/m²K</span>
          </div>
          <div style={{ height: "8px", borderRadius: "4px", backgroundColor: "#e2e8f0", position: "relative", overflow: "hidden" }}>
            <div style={{
              position: "absolute", left: 0, top: 0, bottom: 0,
              width: `${Math.min(100, (Uw / 1.6) * 100)}%`,
              backgroundColor: oppfyllerTEK17 ? "#005147" : "#dc2626",
              borderRadius: "4px", transition: "width 400ms ease",
            }} />
            <div style={{
              position: "absolute", top: 0, bottom: 0,
              left: `${(TEK17_KRAV / 1.6) * 100}%`,
              width: "2px", backgroundColor: "#1e293b",
            }} />
          </div>
        </div>

        {/* Vis beregning */}
        <button
          onClick={() => setVisBeregning(!visBeregning)}
          style={{
            display: "flex", alignItems: "center", gap: "0.5rem",
            padding: "0.5rem 1rem", borderRadius: "0.625rem",
            border: "1.5px solid rgba(0,81,71,0.25)", backgroundColor: "transparent",
            color: "#005147", fontWeight: 600, fontSize: "0.8125rem",
            fontFamily: "Manrope, sans-serif", cursor: "pointer",
          }}
        >
          <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>
            {visBeregning ? "expand_less" : "expand_more"}
          </span>
          Vis beregning
        </button>

        {visBeregning && (
          <div style={{
            marginTop: "1rem", padding: "1.25rem",
            backgroundColor: "rgba(0,81,71,0.04)",
            borderRadius: "0.875rem",
            border: "1px solid rgba(0,81,71,0.15)",
          }}>
            <p style={{ fontSize: "0.75rem", fontWeight: 700, color: "#005147", marginBottom: "0.875rem", textTransform: "uppercase", letterSpacing: "0.06em" }}>
              Faglig dokumentasjon og utregning — iht. NS-EN ISO 10077-1
            </p>

            <p style={{ fontSize: "0.8125rem", color: "#475569", marginBottom: "0.5rem" }}><strong>Steg 1:</strong> Glassflatens areal</p>
            <BlockMath math={`A_g = (B - 2 \\cdot b_k)(H - 2 \\cdot b_k) = (${bredde} - ${2*karmBredde}) \\times (${høyde} - ${2*karmBredde}) = ${Ag.toFixed(4)}\\,m^2`} />

            <p style={{ fontSize: "0.8125rem", color: "#475569", marginBottom: "0.5rem" }}><strong>Steg 2:</strong> Karmflatens areal</p>
            <BlockMath math={`A_f = A_w - A_g = ${Aw.toFixed(4)} - ${Ag.toFixed(4)} = ${Af.toFixed(4)}\\,m^2`} />

            <p style={{ fontSize: "0.8125rem", color: "#475569", marginBottom: "0.5rem" }}><strong>Steg 3:</strong> Glassomkretsens lengde</p>
            <BlockMath math={`l_g = 2(B_g + H_g) = 2(${(bredde - 2*karmBredde).toFixed(3)} + ${(høyde - 2*karmBredde).toFixed(3)}) = ${lg.toFixed(3)}\\,m`} />

            <p style={{ fontSize: "0.8125rem", color: "#475569", marginBottom: "0.5rem" }}><strong>Steg 4:</strong> Total U-verdi for vinduet</p>
            <BlockMath math={`U_w = \\frac{U_g A_g + U_f A_f + \\psi_g l_g}{A_w} = \\frac{${Ug} \\cdot ${Ag.toFixed(3)} + ${Uf} \\cdot ${Af.toFixed(3)} + ${ψg} \\cdot ${lg.toFixed(3)}}{${Aw.toFixed(4)}} = ${Uw.toFixed(3)}\\,W/m^2K`} />

            <p style={{ fontSize: "0.75rem", color: "#94a3b8", marginTop: "0.5rem" }}>
              Beregnet iht. NS-EN ISO 10077-1 · Produktdata fra SINTEF TG 20550 (Uldal Vinduer)
            </p>
          </div>
        )}
      </div>

      {/* TG-vurdering av Uldal-vinduet */}
      <div style={{
        backgroundColor: "white", border: "1.5px solid rgba(0,81,71,0.15)",
        borderRadius: "1rem", padding: "1.5rem",
      }}>
        <h3 style={{ fontSize: "1rem", fontWeight: 800, color: "#005147", marginBottom: "0.25rem" }}>
          Tilstandsvurdering (NS 3424)
        </h3>
        <p style={{ fontSize: "0.8125rem", color: "#64748b", marginBottom: "1.25rem" }}>
          Vurder hvert sjekkpunkt og velg tilstandsgrad
        </p>

        {[
          { id: "beslag", label: "Beslag og funksjon" },
          { id: "tetthet", label: "Tetthet — lister og fuger" },
          { id: "overflate", label: "Overflate og råteskader" },
        ].map((sjekk) => (
          <div key={sjekk.id} style={{
            marginBottom: "0.875rem", display: "flex",
            alignItems: "center", justifyContent: "space-between",
            flexWrap: "wrap", gap: "0.75rem",
          }}>
            <span style={{ fontSize: "0.875rem", color: "#1e293b", fontWeight: 500 }}>{sjekk.label}</span>
            <div style={{ display: "flex", gap: "0.5rem" }}>
              {([0, 1, 2, 3] as TGNivå[]).map((tg) => {
                const s = TG_STIL[tg];
                const aktiv = tgSvar[sjekk.id] === tg;
                return (
                  <button key={tg} onClick={() => setTgSvar((prev) => ({ ...prev, [sjekk.id]: tg }))} style={{
                    width: "2.25rem", height: "2.25rem", borderRadius: "0.5rem",
                    border: aktiv ? `2px solid ${s.border}` : "2px solid #e2e8f0",
                    backgroundColor: aktiv ? s.bg : "white",
                    color: aktiv ? s.text : "#94a3b8",
                    fontWeight: 800, fontSize: "0.75rem",
                    fontFamily: "Manrope, sans-serif", cursor: "pointer",
                    transition: "all 120ms",
                  }}>
                    TG{tg}
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        {/* Samlet konklusjon */}
        <div style={{
          marginTop: "1.25rem", padding: "1rem 1.25rem",
          borderRadius: "0.875rem",
          backgroundColor: samletStil.bg,
          border: `2px solid ${samletStil.border}`,
        }}>
          <div style={{ fontWeight: 700, color: samletStil.text, marginBottom: "0.25rem" }}>
            Samlet vurdering: {samletStil.label}
          </div>
          <div style={{ fontSize: "0.8125rem", color: "#475569" }}>
            {samletTG === 0 && "Vinduet er i god stand. Ingen tiltak nødvendig."}
            {samletTG === 1 && "Vinduet er funksjonelt, men bør planlegges utskiftet innen vedlikeholdshorisont."}
            {samletTG === 2 && "Vinduet har vesentlige avvik. Tiltak bør gjennomføres innen kort tid."}
            {samletTG === 3 && "Vinduet har store avvik. Strakstiltak nødvendig — utskifting anbefales umiddelbart."}
          </div>
          <p style={{ fontSize: "0.75rem", color: "#94a3b8", marginTop: "0.5rem" }}>
            Utarbeidet iht. NS 3424 · SINTEF TG 20550 (Uldal Vinduer)
          </p>
        </div>
      </div>
    </div>
  );
}

/* ─── Hoved-komponent ────────────────────────────────────── */
export default function TGBibliotek() {
  const [valgtDel, setValgtDel] = useState<Bygningsdel | null>(null);
  const [søk, setSøk] = useState("");
  const [visUldal, setVisUldal] = useState(false);

  const filtrerteDeler = BYGNINGSDELER.filter((d) =>
    d.navn.toLowerCase().includes(søk.toLowerCase())
  );

  return (
    <div style={{ maxWidth: "100%", padding: "2rem 2rem 4rem" }}>
      {/* Tittel */}
      <div style={{ marginBottom: "1.75rem" }}>
        <h1 style={{ fontSize: "clamp(1.25rem, 3vw, 1.75rem)", fontWeight: 800, color: "#005147", marginBottom: "0.25rem", letterSpacing: "-0.02em" }}>
          TG-Bibliotek
        </h1>
        <p style={{ fontSize: "0.8125rem", color: "#64748b" }}>
          SINTEF Tilstandsgrader (TG0–TG3) for bygningsdeler · Interaktiv vurdering iht. <strong>NS 3424</strong>
        </p>
      </div>

      {/* Uldal 20550 CTA */}
      <button
        onClick={() => setVisUldal(!visUldal)}
        style={{
          width: "100%", textAlign: "left",
          marginBottom: "1.5rem",
          padding: "1.25rem 1.5rem",
          borderRadius: "1rem",
          background: visUldal ? "linear-gradient(135deg, #004038, #005147)" : "linear-gradient(135deg, rgba(0,64,56,0.08), rgba(0,81,71,0.04))",
          border: `2px solid ${visUldal ? "#005147" : "rgba(0,81,71,0.2)"}`,
          cursor: "pointer", fontFamily: "Manrope, sans-serif",
          display: "flex", alignItems: "center", justifyContent: "space-between",
          transition: "all 200ms",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
          <span className="material-symbols-outlined" style={{ fontSize: "1.75rem", color: visUldal ? "white" : "#005147" }}>
            window
          </span>
          <div>
            <div style={{ fontWeight: 800, color: visUldal ? "white" : "#005147", fontSize: "0.9375rem" }}>
              Uldal Vinduer — TG 20550
            </div>
            <div style={{ fontSize: "0.75rem", color: visUldal ? "rgba(255,255,255,0.75)" : "#64748b" }}>
              U-verdi kalkulator · TG-vurdering · TEK17-kontroll
            </div>
          </div>
        </div>
        <span className="material-symbols-outlined" style={{
          fontSize: "20px", color: visUldal ? "white" : "#005147",
          transform: visUldal ? "rotate(180deg)" : "rotate(0deg)", transition: "transform 200ms",
        }}>expand_more</span>
      </button>

      {visUldal && (
        <div style={{ marginBottom: "2rem" }}>
          <Uldal20550 />
        </div>
      )}

      {/* Søk og layout */}
      <div style={{
        display: "grid",
        gridTemplateColumns: "1fr 260px",
        gap: "1.5rem",
        alignItems: "start",
      }}
        className="tg-grid"
      >
        {/* Venstre: Katalog + stepper */}
        <div>
          {/* Søk */}
          <div style={{ position: "relative", marginBottom: "1.25rem" }}>
            <span className="material-symbols-outlined" style={{
              position: "absolute", left: "0.875rem", top: "50%", transform: "translateY(-50%)",
              fontSize: "18px", color: "#94a3b8",
            }}>search</span>
            <input
              value={søk} onChange={(e) => setSøk(e.target.value)}
              placeholder="Søk etter bygningsdel..."
              style={{
                width: "100%", padding: "0.625rem 0.875rem 0.625rem 2.5rem",
                borderRadius: "0.75rem", border: "1.5px solid rgba(0,81,71,0.2)",
                fontSize: "0.875rem", fontFamily: "Manrope, sans-serif",
                backgroundColor: "white",
              }}
            />
          </div>

          {/* Bygningsdel-valg */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: "0.75rem", marginBottom: "1.5rem" }}>
            {filtrerteDeler.map((del) => {
              const aktiv = valgtDel?.id === del.id;
              return (
                <button
                  key={del.id}
                  onClick={() => setValgtDel(aktiv ? null : del)}
                  style={{
                    textAlign: "left", padding: "1rem",
                    borderRadius: "0.875rem",
                    border: `2px solid ${aktiv ? "#005147" : "rgba(0,81,71,0.15)"}`,
                    backgroundColor: aktiv ? "#dcfce7" : "white",
                    cursor: "pointer", fontFamily: "Manrope, sans-serif",
                    transition: "all 150ms",
                  }}
                >
                  <span className="material-symbols-outlined" style={{
                    fontSize: "1.5rem", color: aktiv ? "#005147" : "#94a3b8",
                    display: "block", marginBottom: "0.5rem",
                  }}>{del.ikon}</span>
                  <div style={{ fontWeight: 700, fontSize: "0.875rem", color: aktiv ? "#005147" : "#1e293b" }}>{del.navn}</div>
                </button>
              );
            })}
          </div>

          {/* TG-stepper for valgt del */}
          {valgtDel && (
            <div>
              <div style={{ marginBottom: "1rem" }}>
                <h2 style={{ fontSize: "1.1rem", fontWeight: 800, color: "#005147", marginBottom: "0.25rem" }}>
                  {valgtDel.navn} — Tilstandsvurdering
                </h2>
                <p style={{ fontSize: "0.8125rem", color: "#64748b" }}>{valgtDel.kategoribeskrivelse}</p>
              </div>

              {/* Kriterier-oversikt */}
              <div style={{
                display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: "0.625rem",
                marginBottom: "1.25rem",
              }}>
                {valgtDel.kriterier.map((k) => {
                  const s = TG_STIL[k.tg];
                  return (
                    <div key={k.tg} style={{
                      padding: "0.75rem", borderRadius: "0.75rem",
                      backgroundColor: s.bg, border: `1.5px solid ${s.border}`,
                    }}>
                      <div style={{ fontWeight: 700, fontSize: "0.75rem", color: s.text, marginBottom: "0.25rem" }}>{s.label}</div>
                      <div style={{ fontSize: "0.75rem", color: "#475569", lineHeight: 1.4 }}>{k.beskrivelse}</div>
                    </div>
                  );
                })}
              </div>

              <h3 style={{ fontSize: "0.9rem", fontWeight: 800, color: "#1e293b", marginBottom: "0.875rem" }}>
                Interaktiv vurdering
              </h3>
              <TGStepper key={valgtDel.id} del={valgtDel} />
            </div>
          )}
        </div>

        {/* Høyre: Referansetabell */}
        <div style={{ position: "sticky", top: "1rem" }}>
          <RefTabell />
        </div>
      </div>
    </div>
  );
}
