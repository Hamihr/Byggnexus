/**
 * Hero-modell: aksonometrisk snitt av et bygningshjørne.
 * Yttervegger i bindingsverk vises lag for lag («skrellet» tilbake mot enden), med
 * isolert gulv på grunn, kompakt tak og et vindu. Målene er skjematiske (ca. 1,6 × reell
 * tykkelse på tynne sjikt slik at de blir synlige), og brukes kun til illustrasjon.
 *
 * Koordinater: x mot høyre, y opp, z mot betrakteren. Enheten er omtrent meter.
 * Stillbildet i public/hero-bygg.png er en gjengivelse av denne scenen
 * (se scripts/render-hero.cjs) og må lages på nytt når modellen endres.
 */

export type Materiale =
  | "betong" | "xps" | "gips" | "dampsperre" | "mineralull" | "stender" | "vindsperre"
  | "lekt" | "kledning" | "takdekke" | "takisolasjon" | "takbelegg" | "karm" | "glass";

export interface Boks {
  /** Bredde (x), høyde (y), dybde (z) og senterposisjon */
  w: number; h: number; d: number;
  x: number; y: number; z: number;
  m: Materiale;
}

export const FARGE: Record<Materiale, string> = {
  betong: "#D9DEE4",
  xps: "#C8D8E8",
  gips: "#FBFBF9",
  dampsperre: "#8FA6C1",
  mineralull: "#F6C59B",
  stender: "#E8D5B5",
  vindsperre: "#6E7F95",
  lekt: "#D2B184",
  kledning: "#F1F3F5",
  takdekke: "#DDBE92",
  takisolasjon: "#F6C59B",
  takbelegg: "#2A3A4F",
  karm: "#FFFFFF",
  glass: "#BCD3E8",
};

/** Kantfarge og -styrke per materiale (strektegning oppå flatene). */
export const KANT: Partial<Record<Materiale, { farge: number; opasitet: number }>> = {
  mineralull: { farge: 0xc44a00, opasitet: 0.55 },
  takisolasjon: { farge: 0xc44a00, opasitet: 0.55 },
  glass: { farge: 0x071b33, opasitet: 0.25 },
};

const W = 6.6;   // bygningens lengde langs x
const D = 3.8;   // dybde langs z
const H = 2.6;   // vegghøyde
const S = 0.75;  // hvor langt hvert lag trappes tilbake

/** Vegglag fra innside til utside (tykkelse i modellenheter). */
const VEGGLAG: { m: Materiale; t: number; type?: "stendere" | "lekter" | "bord" }[] = [
  { m: "gips", t: 0.035 },
  { m: "dampsperre", t: 0.012 },
  { m: "mineralull", t: 0.3, type: "stendere" },
  { m: "vindsperre", t: 0.022 },
  { m: "lekt", t: 0.045, type: "lekter" },
  { m: "kledning", t: 0.035, type: "bord" },
];
const T = VEGGLAG.reduce((s, l) => s + l.t, 0);

/** Vindu i frontveggen (u langs veggen fra venstre ende, v fra gulv). */
const VINDU = { u0: 4.4, u1: 5.55, v0: 0.85, v1: 2.05 };

type Lokal = { u0: number; u1: number; v0: number; v1: number; n0: number; n1: number; m: Materiale };

/** Bygger én vegg i lokale koordinater: u langs veggen, v opp, n fra innside (0) mot utside. */
function vegg(lengde: number, medVindu: boolean, trinn = S): Lokal[] {
  const ut: Lokal[] = [];
  let n = 0;
  VEGGLAG.forEach((lag, i) => {
    const n0 = n, n1 = n + lag.t;
    n = n1;
    const start = i * trinn; // ytre lag trappes lenger tilbake fra enden u = 0
    const legg = (u0: number, u1: number, v0: number, v1: number, m: Materiale = lag.m) => {
      // Klipp ut vindusåpningen
      if (medVindu && u1 > VINDU.u0 && u0 < VINDU.u1 && v1 > VINDU.v0 && v0 < VINDU.v1) {
        if (u0 < VINDU.u0) ut.push({ u0, u1: VINDU.u0, v0, v1, n0, n1, m });
        if (u1 > VINDU.u1) ut.push({ u0: VINDU.u1, u1, v0, v1, n0, n1, m });
        const a = Math.max(u0, VINDU.u0), b = Math.min(u1, VINDU.u1);
        if (v0 < VINDU.v0) ut.push({ u0: a, u1: b, v0, v1: VINDU.v0, n0, n1, m });
        if (v1 > VINDU.v1) ut.push({ u0: a, u1: b, v0: VINDU.v1, v1, n0, n1, m });
        return;
      }
      ut.push({ u0, u1, v0, v1, n0, n1, m });
    };

    if (lag.type === "stendere") {
      // Stendere c/c 0,6 med mineralull mellom (stendere på hver side av vinduet)
      const B = 0.07;
      let stendere: number[] = [];
      for (let u = start + 0.45; u < lengde - B; u += 0.6) stendere.push(u);
      if (medVindu) {
        stendere = stendere.filter((u) => u + B < VINDU.u0 - 0.05 || u > VINDU.u1 + 0.05);
        stendere.push(VINDU.u0 - B, VINDU.u1);
      }
      stendere.push(lengde - B);
      stendere.sort((a, b) => a - b);
      let forrige = start;
      for (const u of stendere) {
        if (u > forrige) legg(forrige, u, 0, H);
        legg(u, u + B, 0, H, "stender");
        forrige = u + B;
      }
    } else if (lag.type === "lekter") {
      for (let u = start; u < lengde - 0.02; u += 0.6) legg(u, Math.min(u + 0.048, lengde), 0, H);
    } else if (lag.type === "bord") {
      // Stående kledningsbord med smal fuge
      for (let u = start; u < lengde - 0.01; u += 0.16) legg(u, Math.min(u + 0.15, lengde), 0, H);
    } else {
      legg(start, lengde, 0, H);
    }
  });
  return ut;
}

export const BOKSER: Boks[] = (() => {
  const b: Boks[] = [];
  const boks = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: Materiale) =>
    b.push({ w: x1 - x0, h: y1 - y0, d: z1 - z0, x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, m });

  // Gulv på grunn: XPS under betongplate
  boks(-W / 2, W / 2, -0.42, -0.2, -D / 2, D / 2, "xps");
  boks(-W / 2, W / 2, -0.2, 0, -D / 2, D / 2, "betong");

  // Frontvegg (utside mot +z), fra venstre ende x = -W/2 til innsiden av høyre vegg
  const lengdeFront = W - T;
  for (const l of vegg(lengdeFront, true)) {
    boks(-W / 2 + l.u0, -W / 2 + l.u1, l.v0, l.v1, D / 2 - T + l.n0, D / 2 - T + l.n1, l.m);
  }
  // Høyre vegg (utside mot +x), skrellet mot bakre ende z = -D/2, snittet vises i fronten
  for (const l of vegg(D, false, 0.3)) {
    boks(W / 2 - T + l.n0, W / 2 - T + l.n1, l.v0, l.v1, -D / 2 + l.u0, -D / 2 + l.u1, l.m);
  }

  // Vindu: karm og glass midt i veggen
  const vx0 = -W / 2 + VINDU.u0, vx1 = -W / 2 + VINDU.u1, zk = D / 2 - T * 0.45;
  const k = 0.06;
  boks(vx0, vx1, VINDU.v0, VINDU.v0 + k, zk - 0.06, zk + 0.06, "karm");
  boks(vx0, vx1, VINDU.v1 - k, VINDU.v1, zk - 0.06, zk + 0.06, "karm");
  boks(vx0, vx0 + k, VINDU.v0, VINDU.v1, zk - 0.06, zk + 0.06, "karm");
  boks(vx1 - k, vx1, VINDU.v0, VINDU.v1, zk - 0.06, zk + 0.06, "karm");
  boks(vx0 + k, vx1 - k, VINDU.v0 + k, VINDU.v1 - k, zk - 0.012, zk + 0.012, "glass");

  // Kompakt tak: dekke → isolasjon → belegg, trappet tilbake mot venstre
  boks(-W / 2, W / 2, H, H + 0.16, -D / 2, D / 2, "takdekke");
  boks(-W / 2 + S, W / 2, H + 0.16, H + 0.5, -D / 2, D / 2, "takisolasjon");
  boks(-W / 2 + 2 * S, W / 2, H + 0.5, H + 0.54, -D / 2, D / 2, "takbelegg");
  return b;
})();

/** Merknader som følger modellen (punkt i modellens koordinater). Kun betegnelser, ingen tall. */
export const MERKNADER: { tekst: string; p: [number, number, number]; aksent?: boolean }[] = [
  { tekst: "Mineralull", p: [-W / 2 + 2.3 * S, 1.75, D / 2 - T + 0.3], aksent: true },
  { tekst: "Vindsperre", p: [-W / 2 + 3.5 * S, 0.55, D / 2 - 0.05] },
  { tekst: "Trekledning", p: [W / 2 - 0.02, 1.3, -0.2] },
  { tekst: "Isolert tak", p: [-W / 2 + 1.6 * S, H + 0.4, 0.4] },
  { tekst: "Gulv på grunn", p: [W / 2 + 0.02, -0.21, -0.6] },
];

/** Målelinjer (par av punkter) — vegghøyde ved hjørnet og lengde langs fasaden. */
export const MAALELINJER: [number, number, number][] = (() => {
  const l: [number, number, number][] = [];
  const zf = D / 2 + 0.55, xh = W / 2 + 0.55;
  // Lengde langs fronten
  l.push([-W / 2, -0.42, zf], [W / 2, -0.42, zf]);
  for (const x of [-W / 2, W / 2]) l.push([x, -0.42, zf - 0.14], [x, -0.42, zf + 0.14]);
  // Høyde ved hjørnet
  l.push([xh, 0, D / 2], [xh, H, D / 2]);
  for (const y of [0, H]) l.push([xh - 0.14, y, D / 2], [xh + 0.14, y, D / 2]);
  return l;
})();
