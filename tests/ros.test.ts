import { test } from "node:test";
import assert from "node:assert/strict";
import {
  lagRad, migrerRader, risikofarge, risikoLabel, statusFarge, statusLabel, hexToRgb,
  radRisiko, STANDARD_RAD, risikoStatistikk, lagPieData, filtrerRader, tellMatrise,
  statusAndel, høyRisikoIkkeGjennomført, pdfDato, pdfNøkkeltall, pdfTabellRader, pdfFilnavn,
  type ROSRad,
} from "../src/lib/beregninger/ros.ts";

// Testsett (forventet regnet for hånd: R = S × K; HØY ≥ 15, MIDDELS 8–14, LAV ≤ 7)
//  A 5×5=25 HØY  gjennomført
//  B 3×5=15 HØY  planlagt
//  C 2×4= 8 MIDDELS pågår
//  D 3×3= 9 MIDDELS gjennomført
//  E 2×3= 6 LAV  planlagt
const A = lagRad({ id: "A", s: 5, k: 5, status: "gjennomført", faremoment: "Ras" });
const B = lagRad({ id: "B", s: 3, k: 5, status: "planlagt", faremoment: "Fall" });
const C = lagRad({ id: "C", s: 2, k: 4, status: "pågår" });
const D = lagRad({ id: "D", s: 3, k: 3, status: "gjennomført" });
const E = lagRad({ id: "E", s: 2, k: 3, status: "planlagt" });
const SETT: ROSRad[] = [A, B, C, D, E];

test("risikoLabel: terskler 7/8 og 14/15", () => {
  assert.equal(risikoLabel(1), "LAV");
  assert.equal(risikoLabel(7), "LAV");
  assert.equal(risikoLabel(8), "MIDDELS");
  assert.equal(risikoLabel(14), "MIDDELS");
  assert.equal(risikoLabel(15), "HØY");
  assert.equal(risikoLabel(25), "HØY");
  // Grensetilfeller: 0, negativ og NaN faller i LAV (ingen sammenligning er sann)
  assert.equal(risikoLabel(0), "LAV");
  assert.equal(risikoLabel(-5), "LAV");
  assert.equal(risikoLabel(NaN), "LAV");
});

test("risikofarge: samme terskler og farger som før", () => {
  assert.deepEqual(risikofarge(7), { bg: "#dcfce7", text: "#16a34a" });
  assert.deepEqual(risikofarge(8), { bg: "#fef3c7", text: "#d97706" });
  assert.deepEqual(risikofarge(14), { bg: "#fef3c7", text: "#d97706" });
  assert.deepEqual(risikofarge(15), { bg: "#fee2e2", text: "#dc2626" });
  for (let s = 1; s <= 5; s++) for (let k = 1; k <= 5; k++) {
    const r = s * k;
    const forventet = r >= 15 ? "#dc2626" : r >= 8 ? "#d97706" : "#16a34a";
    assert.equal(risikofarge(r).text, forventet, `S=${s} K=${k}`);
  }
});

test("status: etikett og farge", () => {
  assert.equal(statusLabel("planlagt"), "Planlagt");
  assert.equal(statusLabel("pågår"), "Pågår");
  assert.equal(statusLabel("gjennomført"), "Gjennomført");
  assert.equal(statusFarge("gjennomført").text, "#16a34a");
  assert.equal(statusFarge("pågår").text, "#d97706");
  assert.equal(statusFarge("planlagt").text, "#1d4ed8");
});

test("hexToRgb", () => {
  assert.deepEqual(hexToRgb("#dc2626"), [220, 38, 38]);
  assert.deepEqual(hexToRgb("#071B33"), [7, 27, 51]);
});

test("standardrad: R før = 2×5 = 10 (MIDDELS), R etter = 1×2 = 2 (LAV)", () => {
  assert.deepEqual(radRisiko(STANDARD_RAD), { risk: 10, riskNy: 2 });
  assert.equal(risikoLabel(10), "MIDDELS");
  assert.equal(STANDARD_RAD.status, "planlagt");
  assert.equal(STANDARD_RAD.frist, "");
});

test("lagRad / migrerRader: standardverdier og overstyring", () => {
  const r = lagRad();
  assert.equal(r.s, 1); assert.equal(r.k, 1); assert.equal(r.s_ny, 1); assert.equal(r.k_ny, 1);
  assert.equal(r.status, "planlagt");
  assert.ok(r.id.length > 0 && r.id.length <= 7);
  const [m] = migrerRader([{ id: "gammel", aktivitet: "Graving", s: 4 }]);
  assert.equal(m.id, "gammel");
  assert.equal(m.aktivitet, "Graving");
  assert.equal(m.s, 4);
  assert.equal(m.k, 1);
  assert.equal(m.tiltak, "");
  assert.equal(m.s_ny, 1);
  assert.deepEqual(migrerRader([]), []);
});

test("risikoStatistikk og pie-data", () => {
  assert.deepEqual(risikoStatistikk(SETT), { høyRisiko: 2, middelRisiko: 2, lavRisiko: 1, gjennomført: 2 });
  assert.deepEqual(risikoStatistikk([]), { høyRisiko: 0, middelRisiko: 0, lavRisiko: 0, gjennomført: 0 });
  assert.deepEqual(lagPieData(2, 2, 1), [
    { name: "HØY", value: 2 }, { name: "MIDDELS", value: 2 }, { name: "LAV", value: 1 },
  ]);
  // Null-verdier filtreres bort
  assert.deepEqual(lagPieData(0, 3, 1), [{ name: "MIDDELS", value: 3 }, { name: "LAV", value: 1 }]);
  assert.deepEqual(lagPieData(0, 0, 0), []);
});

test("filtrerRader", () => {
  assert.equal(filtrerRader(SETT, "alle"), SETT);
  assert.deepEqual(filtrerRader(SETT, "høy").map(r => r.id), ["A", "B"]);
  assert.deepEqual(filtrerRader(SETT, "middels").map(r => r.id), ["C", "D"]);
  assert.deepEqual(filtrerRader(SETT, "lav").map(r => r.id), ["E"]);
  assert.deepEqual(filtrerRader([], "høy"), []);
});

test("tellMatrise teller per (S, K) inkl. duplikater", () => {
  assert.deepEqual(tellMatrise(SETT), { "5-5": 1, "3-5": 1, "2-4": 1, "3-3": 1, "2-3": 1 });
  assert.deepEqual(tellMatrise([A, A, E]), { "5-5": 2, "2-3": 1 });
  assert.deepEqual(tellMatrise([]), {});
});

test("statusAndel: avrunding med Math.round og tom liste", () => {
  assert.deepEqual(statusAndel(SETT, "gjennomført"), { count: 2, pct: 40 });
  assert.deepEqual(statusAndel(SETT, "planlagt"), { count: 2, pct: 40 });
  assert.deepEqual(statusAndel(SETT, "pågår"), { count: 1, pct: 20 });
  assert.deepEqual(statusAndel([A, B, C], "pågår"), { count: 1, pct: 33 }); // 33,33 → 33
  assert.deepEqual(statusAndel([A, B, C], "planlagt"), { count: 1, pct: 33 });
  assert.deepEqual(statusAndel([B, C, E], "planlagt"), { count: 2, pct: 67 }); // 66,67 → 67
  assert.deepEqual(statusAndel([], "planlagt"), { count: 0, pct: 0 });
});

test("HØY risiko som ikke er gjennomført", () => {
  assert.deepEqual(høyRisikoIkkeGjennomført(SETT).map(r => r.id), ["B"]);
  assert.deepEqual(høyRisikoIkkeGjennomført([A, D]), []);
});

test("PDF: dato, nøkkeltall, tabellrader og filnavn", () => {
  assert.equal(pdfDato("2026-10-22"), "22.10.2026");
  assert.equal(pdfDato(""), new Date().toLocaleDateString("nb-NO"));
  assert.deepEqual(pdfNøkkeltall(SETT).map(s => s.value), [5, 2, 2, 1, 2]);
  assert.deepEqual(pdfNøkkeltall(SETT).map(s => s.label), ["Totalt", "HØY risiko", "MIDDELS", "LAV risiko", "Gjennomført"]);
  assert.deepEqual(pdfTabellRader([STANDARD_RAD]), [[
    1, "Arbeid i høyden", "Fall fra stillas", 2, 5, 10,
    "Fallsikring, sikkerhetsnett, verneutstyr", "Arbeidsleder", "—", "Planlagt", 1, 2, 2,
  ]]);
  assert.deepEqual(pdfTabellRader([lagRad({ s: 3, k: 5, s_ny: 2, k_ny: 2, status: "pågår", frist: "2026-11-01" })])[0],
    [1, "—", "—", 3, 5, 15, "—", "—", "2026-11-01", "Pågår", 2, 2, 4]);
  assert.equal(pdfFilnavn("Nybygg Storgata 14", "22.10.2026"), "ByggNexus_ROS_Nybygg_Storgata_14_22-10-2026.pdf");
  assert.equal(pdfFilnavn("", "01.02.2026"), "ByggNexus_ROS_Ukjent_01-02-2026.pdf");
  assert.equal(pdfFilnavn("Bø/Ås", "01.02.2026"), "ByggNexus_ROS_Bø_Ås_01-02-2026.pdf");
  assert.equal(pdfFilnavn("x".repeat(40), "1.1.2026"), `ByggNexus_ROS_${"x".repeat(30)}_1-1-2026.pdf`);
});
