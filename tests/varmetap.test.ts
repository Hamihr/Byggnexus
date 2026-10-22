import { test } from "node:test";
import assert from "node:assert/strict";
import {
  NORSKE_BYER, TEK17_U, beregn, pN, f0, f1, f2, f6, heatDaysForBy, infFaktorFraTekst,
  volBraForhold, volBraAdvarsel, uMaxFor, delH, kbProd, harResultat, kakeTooltip,
  type Klima, type BygningsDel, type KuldeBru, type Ventilasjon, type IndreLaster,
} from "../src/lib/beregninger/varmetap.ts";

const near = (a: number, b: number, eps = 1e-9) =>
  assert.ok(Math.abs(a - b) <= eps * Math.max(1, Math.abs(b)), `${a} ≉ ${b}`);

const tomIndre: IndreLaster = { antall_pers: "", timer_dag: "", belysning: "0", g_verdi: "", glass_areal: "", sol_innstraling: "" };
const tomVent: Ventilasjon = { q_vent: "", eta: "80" };
const del = (type: BygningsDel["type"], areal: string, u_verdi: string, uid = 1): BygningsDel => ({ uid, type, navn: "", areal, u_verdi });

/* Scenario A — Oslo (Gt 4000, 250 dager), T_inne 20 °C, T_ute −15 °C.
   Python (uavhengig):
   H_T = 120·0,18 + 150·0,13 + 150·0,15 + 30·0,8 = 87,6
   H_kb = 0,03·150 = 4,5 ; H_vent = 0,33·180·(1−0,8) = 11,88
   n_inf = 1,5/20 = 0,075 ; H_inf = 0,33·0,075·375 = 9,28125
   H_tot = 113,26125 ; Gt = 4000 + 3·250 = 4750 ; Q = H·Gt·24/1000 = 12 911,7825
   gratisvarme = 934,4 + 3504 + 2400 = 6838,4 ; Q_net = 12911,7825 − 0,95·6838,4 = 6415,3025
   q_net = 42,76868 ≤ 95 → bestått ; P_dim = 113,26125·35 = 3964,14375 W ; p_dim = 26,427625 */
const klimaA: Klima = { bra: "150", volum: "375", ute_temp: "-15", inne_temp: "20", gt: "4000", n50: "1.5" };
const delerA: BygningsDel[] = [
  del("vegg", "120", "0.18", 1), del("tak", "150", "0.13", 2), del("gulv", "150", "0,15", 3), del("vindu", "30", "0.8", 4),
];
const indreA: IndreLaster = { antall_pers: "2", timer_dag: "16", belysning: "4", g_verdi: "0.5", glass_areal: "12", sol_innstraling: "400" };

test("Oslo: komplett beregning", () => {
  const r = beregn(klimaA, delerA, "sjablon", [], { q_vent: "180", eta: "80" }, indreA, heatDaysForBy("Oslo"), 20);
  near(r.H_T, 87.6); near(r.H_kb, 4.5); near(r.H_vent, 11.88); near(r.H_inf, 9.28125);
  near(r.H_total, 113.26125);
  assert.equal(r.gt_korr, 750); assert.equal(r.gt, 4750);
  near(r.Q_heat, 12911.7825);
  near(r.pct_T, 77.343310267192); near(r.pct_kb, 3.9731152534516445);
  near(r.pct_inf, 8.194550210244016); near(r.pct_vent, 10.48902426911234);
  near(r.Q_gains, 6838.4); near(r.Q_net, 6415.3025); near(r.q_net, 42.768683333333335);
  assert.equal(r.q_limit, 95); assert.equal(r.passed, true);
  assert.equal(r.dT, 35); near(r.P_dim, 3964.14375); near(r.p_dim, 26.427625);
  assert.deepEqual(r.pieData, [
    { name: "Transmisjon", value: 9986 }, { name: "Kuldebroer", value: 513 },
    { name: "Infiltrasjon", value: 1058 }, { name: "Ventilasjon", value: 1354 },
  ]);
  assert.equal(harResultat(r, klimaA.bra), true);
});

/* Scenario B — Tromsø (Gt 5200), T_inne 17 → ingen korreksjon, detaljerte kuldebroer, η = 0 %, n50 = 0.
   H = 200·0,22 + (0,05·40 + 0,1·20) + 0,33·360 = 44 + 4 + 118,8 = 166,8
   Q = 166,8·5200·24/1000 = 20 816,64 ; q_net = 69,3888 ; grense = 95 + 1400/300 = 99,6667 → bestått
   P_dim = 166,8·(17 − (−20)) = 6171,6 */
test("Tromsø: detaljerte kuldebroer, gjenvinning 0 %, n50 = 0", () => {
  const kb: KuldeBru[] = [{ uid: 1, navn: "", psi: "0.05", lengde: "40" }, { uid: 2, navn: "", psi: "0,1", lengde: "20" }];
  const klima: Klima = { bra: "300", volum: "750", ute_temp: "-20", inne_temp: "17", gt: "5200", n50: "0" };
  const r = beregn(klima, [del("vegg", "200", "0.22")], "detaljert", kb, { q_vent: "360", eta: "0" }, tomIndre, heatDaysForBy("Tromsø"), 20);
  assert.equal(r.gt_korr, 0); assert.equal(r.gt, 5200);
  near(r.H_kb, 4); near(r.H_vent, 118.8); assert.equal(r.n_inf, 0); assert.equal(r.H_inf, 0);
  near(r.H_total, 166.8); near(r.Q_heat, 20816.64);
  assert.equal(r.Q_gains, 0); near(r.q_net, 69.3888);
  near(r.q_limit, 99.66666666666667); assert.equal(r.passed, true);
  near(r.P_dim, 6171.6);
  assert.deepEqual(r.pieData.map(d => d.name), ["Transmisjon", "Kuldebroer", "Ventilasjon"]);
});

test("varmegjenvinning 100 % gir H_vent = 0", () => {
  const r = beregn(klimaA, delerA, "sjablon", [], { q_vent: "180", eta: "100" }, indreA, 250, 20);
  assert.equal(r.H_vent, 0);
  assert.equal(r.pieData.some(d => d.name === "Ventilasjon"), false);
});

test("0 m² / tomme felt: ingen resultat, ingen deling på null", () => {
  const klima: Klima = { bra: "0", volum: "", ute_temp: "", inne_temp: "", gt: "", n50: "" };
  const r = beregn(klima, [del("vegg", "", "")], "sjablon", [], { q_vent: "", eta: "" }, tomIndre, 250, 20);
  assert.equal(r.H_total, 0); assert.equal(r.Q_heat, 0); assert.equal(r.q_net, 0); assert.equal(r.p_dim, 0);
  assert.equal(r.pct_T, 0); assert.equal(r.passed, false); assert.equal(r.q_limit, 95);
  assert.equal(r.t_inne, 20); assert.equal(r.t_ute, -15); // standardverdier ved tomt felt
  near(r.gt, 750); // Gt tom (0) + (20−17)·250
  // Korreksjonen alene er ikke klimadata: uten oppgitt Gt skal det ikke vises resultat
  assert.equal(harResultat({ ...r, H_total: 100 }, "150"), false);
  assert.deepEqual(r.pieData, []);
  assert.equal(harResultat(r, "0"), false);
});

test("Gt kan ikke bli negativ; faktor ≤ 0 faller tilbake til 20", () => {
  const klima: Klima = { ...klimaA, gt: "100", inne_temp: "15" }; // 100 + (−2)·250 = −400 → 0
  const r = beregn(klima, delerA, "sjablon", [], tomVent, tomIndre, 250, 0);
  assert.equal(r.gt, 0); assert.equal(r.Q_heat, 0); assert.equal(r.faktor, 20);
  near(r.n_inf, 0.075);
  assert.equal(harResultat(r, klima.bra), false);
  assert.equal(infFaktorFraTekst(""), 20); assert.equal(infFaktorFraTekst("15"), 15);
});

test("TEK17-grense: 250 m² = 95, 251 m² = 95 + 1400/251, og overskridelse", () => {
  const r250 = beregn({ ...klimaA, bra: "250" }, delerA, "sjablon", [], tomVent, tomIndre, 250, 20);
  assert.equal(r250.q_limit, 95);
  const r251 = beregn({ ...klimaA, bra: "251" }, delerA, "sjablon", [], tomVent, tomIndre, 250, 20);
  near(r251.q_limit, 100.57768924302789);
  // Dårlig klimaskjerm, liten bolig → over grensen
  const r = beregn({ ...klimaA, bra: "50" }, [del("vegg", "200", "1.0")], "sjablon", [], tomVent, tomIndre, 250, 20);
  assert.ok(r.q_net > r.q_limit); assert.equal(r.passed, false);
});

test("tabeller og hjelpere", () => {
  assert.equal(NORSKE_BYER.length, 13);
  assert.deepEqual(NORSKE_BYER.find(b => b.navn === "Bergen"), { navn: "Bergen", gt: 3600, heatDays: 240 });
  assert.equal(heatDaysForBy(""), 250); assert.equal(heatDaysForBy("Kirkenes"), 320);
  assert.equal(TEK17_U.vindu, 0.8); assert.equal(uMaxFor("tak"), 0.18); assert.equal(uMaxFor("ukjent"), 0.22);
  assert.equal(pN("1,5"), 1.5); assert.equal(pN(""), null); assert.equal(pN("abc"), null); assert.equal(pN("-3"), -3);
  near(delH(del("vegg", "10", "0,2")), 2); assert.equal(delH(del("vegg", "", "0.2")), 0);
  near(kbProd({ uid: 1, navn: "", psi: "0.1", lengde: "5" }), 0.5);
  near(volBraForhold("150", "375")!, 2.5); assert.equal(volBraForhold("0", "375"), null);
  assert.equal(volBraAdvarsel(2.5), false); assert.equal(volBraAdvarsel(1.9), true);
  assert.equal(volBraAdvarsel(4.6), true); assert.equal(volBraAdvarsel(2.0), false); assert.equal(volBraAdvarsel(null), false);
});

test("tallformat nb-NO", () => {
  assert.equal(f2(1234.5), "1 234,50");
  assert.equal(f1(3.96414375), "4,0");
  assert.equal(f0(12911.7825), "12 912");
  assert.equal(f6(0.075), "0,075000");
  assert.equal(kakeTooltip(9986, 12911.7825), `77,3 % — ${(9986).toLocaleString("nb-NO")} kWh/år`); // desimalkomma som resten av siden
  assert.equal(kakeTooltip(5, 0), "0 % — 5 kWh/år");
});
