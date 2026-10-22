/**
 * Varmetap og energibehov — NS 3031 gradtallsmetode, TEK17 § 14.
 * Ren beregningslogikk flyttet ordrett ut av VarmetapsKalkulator.tsx.
 */

// ─── By-data (NS 3031 graddagtall for T_inne = 17 °C) ────────────────────────
export const NORSKE_BYER: { navn: string; gt: number; heatDays: number }[] = [
  { navn: "Oslo",          gt: 4000, heatDays: 250 },
  { navn: "Bergen",        gt: 3600, heatDays: 240 },
  { navn: "Trondheim",     gt: 4400, heatDays: 260 },
  { navn: "Tromsø",        gt: 5200, heatDays: 290 },
  { navn: "Stavanger",     gt: 3200, heatDays: 230 },
  { navn: "Bodø",          gt: 4800, heatDays: 275 },
  { navn: "Ålesund",       gt: 3900, heatDays: 248 },
  { navn: "Kristiansand",  gt: 3400, heatDays: 232 },
  { navn: "Hamar",         gt: 4200, heatDays: 255 },
  { navn: "Lillehammer",   gt: 4600, heatDays: 265 },
  { navn: "Alta",          gt: 6000, heatDays: 310 },
  { navn: "Kirkenes",      gt: 6500, heatDays: 320 },
  { navn: "Drammen",       gt: 3900, heatDays: 248 },
];

export const TEK17_U: Record<string, number> = {
  vegg: 0.22, tak: 0.18, gulv: 0.18, vindu: 0.80, dor: 0.80,
};
export const TEK17_LABELS: Record<string, string> = {
  vegg: "Yttervegg", tak: "Tak", gulv: "Gulv mot grunn", vindu: "Vindu", dor: "Dør",
};

// ─── Typer ────────────────────────────────────────────────────────────────────
export interface Meta { prosjekt: string; dato: string; ansvarlig: string }
export interface Klima {
  bra: string; volum: string; ute_temp: string; inne_temp: string;
  gt: string; n50: string;
}
export interface BygningsDel {
  uid: number;
  type: "vegg" | "tak" | "gulv" | "vindu" | "dor";
  navn: string; areal: string; u_verdi: string;
}
export interface KuldeBru { uid: number; navn: string; psi: string; lengde: string }
export interface Ventilasjon { q_vent: string; eta: string }
export interface IndreLaster {
  antall_pers: string; timer_dag: string;
  belysning: string;
  g_verdi: string; glass_areal: string; sol_innstraling: string;
}

// ─── Hjelpere ─────────────────────────────────────────────────────────────────
export const pN  = (s: string) => { const n = parseFloat(s.replace(",", ".")); return isNaN(n) ? null : n; };
export const f2  = (n: number) => n.toLocaleString("nb-NO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const f1  = (n: number) => n.toLocaleString("nb-NO", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const f0  = (n: number) => Math.round(n).toLocaleString("nb-NO");
export const f6  = (n: number) => n.toLocaleString("nb-NO", { minimumFractionDigits: 6, maximumFractionDigits: 6 });
export const mkDel = (uid: number): BygningsDel => ({ uid, type: "vegg", navn: "", areal: "", u_verdi: "" });
export const mkBru = (uid: number): KuldeBru   => ({ uid, navn: "", psi: "", lengde: "" });

// ─── Avledede verdier (tidligere inne i komponenten) ─────────────────────────
/** heatDays avledet fra valgtBy */
export const heatDaysForBy = (valgtBy: string) =>
  NORSKE_BYER.find(b => b.navn === valgtBy)?.heatDays ?? 250;

/** Infiltrasjonsfaktor fra tekstfelt */
export const infFaktorFraTekst = (infiltrasjonFaktor: string) => pN(infiltrasjonFaktor) ?? 20;

/** BRA/volum validering: forhold V/BRA eller null */
export const volBraForhold = (bra: string, volum: string) => {
  const b = pN(bra); const v = pN(volum);
  return b && b > 0 && v && v > 0 ? v / b : null;
};
export const volBraAdvarsel = (volBraRatio: number | null) =>
  volBraRatio !== null && (volBraRatio < 2.0 || volBraRatio > 4.5);

/** U-verdi-krav og overskridelse per bygningsdel */
export const uMaxFor = (type: string) => TEK17_U[type] ?? 0.22;
export const delH = (d: BygningsDel) => (pN(d.areal) ?? 0) * (pN(d.u_verdi) ?? 0);
export const kbProd = (b: KuldeBru) => (pN(b.psi) ?? 0) * (pN(b.lengde) ?? 0);

// ─── Beregning ────────────────────────────────────────────────────────────────
export function beregn(
  klima: Klima, deler: BygningsDel[],
  kuldebruModus: "sjablon" | "detaljert", kuldebroer: KuldeBru[],
  vent: Ventilasjon, indre: IndreLaster,
  heatDays: number,
  infiltrasjonFaktor: number,
) {
  const bra     = pN(klima.bra)       ?? 0;
  const vol     = pN(klima.volum)     ?? 0;
  const gt_base = pN(klima.gt)        ?? 0;
  const n50     = pN(klima.n50)       ?? 0;
  const t_inne  = pN(klima.inne_temp) ?? 20;
  const t_ute   = pN(klima.ute_temp)  ?? -15;
  const qv      = pN(vent.q_vent)     ?? 0;
  const eta     = pN(vent.eta)        ?? 0;
  const faktor  = infiltrasjonFaktor > 0 ? infiltrasjonFaktor : 20;

  // Gt-korreksjon for T_inne (referansetemperatur 17 °C per NS 3031)
  const gt_korr = (t_inne - 17) * heatDays;
  const gt      = Math.max(0, gt_base + gt_korr);

  // Transmisjon
  let H_T = 0;
  deler.forEach(d => {
    const a = pN(d.areal); const u = pN(d.u_verdi);
    if (a !== null && u !== null) H_T += a * u;
  });

  // Kuldebroer
  let H_kb = 0;
  if (kuldebruModus === "sjablon") {
    H_kb = 0.03 * bra;
  } else {
    kuldebroer.forEach(b => {
      const psi = pN(b.psi); const l = pN(b.lengde);
      if (psi !== null && l !== null) H_kb += psi * l;
    });
  }

  // Ventilasjon
  const H_vent = 0.33 * qv * (1 - eta / 100);

  // Infiltrasjon: n_inf = n50 / faktor  →  H_inf = 0,33 × n_inf × V
  const n_inf = vol > 0 && n50 > 0 ? n50 / faktor : 0;
  const q_inf = n_inf * vol;
  const H_inf = 0.33 * q_inf;

  // Totalt varmetapstall
  const H_total = H_T + H_kb + H_vent + H_inf;

  // Brutto varmebehov (gradtallsmetode)
  const Q_heat = H_total * gt * 24 / 1000;   // [kWh/år]

  // Komponent-bidrag til Q
  const toQ = (H: number) => H_total > 0 ? (H / H_total) * Q_heat : 0;
  const Q_T     = toQ(H_T);
  const Q_kb    = toQ(H_kb);
  const Q_vent_ = toQ(H_vent);
  const Q_inf_  = toQ(H_inf);
  const pct = (Q: number) => Q_heat > 0 ? Q / Q_heat * 100 : 0;

  // Indre laster & gratisvarme
  const nPers = pN(indre.antall_pers)     ?? 0;
  const tDag  = pN(indre.timer_dag)       ?? 16;
  const belys = pN(indre.belysning)       ?? 0;
  const gVal  = pN(indre.g_verdi)         ?? 0;
  const aGl   = pN(indre.glass_areal)     ?? 0;
  const iSol  = pN(indre.sol_innstraling) ?? 0;

  const Q_pers  = nPers * 80 * tDag * 365 / 1000;
  const Q_equip = belys * bra * tDag * 365 / 1000;
  const Q_sol   = iSol * aGl * gVal;
  const Q_gains = Q_pers + Q_equip + Q_sol;

  // Netto med utnyttelsesfaktor 0,95
  const Q_net  = Math.max(0, Q_heat - 0.95 * Q_gains);
  const q_net  = bra > 0 ? Q_net / bra : 0;

  // TEK17 §14-2 grense (enebolig)
  const q_limit = bra <= 250 ? 95 : 95 + 1400 / bra;

  // Dimensjonerende effektbehov
  const dT    = t_inne - t_ute;
  const P_dim = H_total * dT;
  const p_dim = bra > 0 ? P_dim / bra : 0;

  return {
    H_T, H_kb, H_vent, H_inf, H_total,
    Q_T, Q_kb, Q_vent: Q_vent_, Q_inf: Q_inf_, Q_heat,
    Q_gains, Q_pers, Q_equip, Q_sol, Q_net, q_net,
    q_limit, passed: q_net <= q_limit && q_net > 0,
    pct_T: pct(Q_T), pct_kb: pct(Q_kb), pct_vent: pct(Q_vent_), pct_inf: pct(Q_inf_),
    gt, gt_base, gt_korr,
    P_dim, p_dim, dT,
    n_inf, q_inf, faktor, t_inne, t_ute,
    pieData: [
      { name: "Transmisjon", value: Math.round(Q_T) },
      { name: "Kuldebroer",  value: Math.round(Q_kb) },
      { name: "Infiltrasjon",value: Math.round(Q_inf_) },
      { name: "Ventilasjon", value: Math.round(Q_vent_) },
    ].filter(d => d.value > 0),
  };
}

export type VarmetapResultat = ReturnType<typeof beregn>;

/** Resultat vises når H_total > 0, BRA > 0 og Gt > 0 */
/** Resultat krever også oppgitt graddagstall: korreksjonen alene (f.eks. 750 ved 20 °C) er ikke klimadata. */
export const harResultat = (res: VarmetapResultat, bra: string) =>
  res.H_total > 0 && (pN(bra) ?? 0) > 0 && res.gt > 0 && res.gt_base > 0;

/** Tooltip-tekst i kakediagrammet: [% — kWh/år] */
export const kakeTooltip = (v: number, Q_heat: number) => {
  const pct = Q_heat > 0 ? ((Number(v) / Q_heat) * 100).toFixed(1) : "0";
  return `${pct}% — ${f0(Number(v))} kWh/år`;
};
