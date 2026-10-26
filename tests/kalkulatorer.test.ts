import { test } from "node:test";
import assert from "node:assert/strict";
import { sokKalkulatorer, normaliser, KALKULATORER, KATEGORIER } from "../src/lib/kalkulatorer.ts";

const navn = (q: string) => sokKalkulatorer(q).map((k) => k.navn);

test("normaliser: æøå, aksenter og skilletegn", () => {
  assert.equal(normaliser("Snølast på tak"), "snolast pa tak");
  assert.equal(normaliser("U-verdi"), "u verdi");
  assert.equal(normaliser("  ΔÆRØ-å  "), "aero a");
});

test("søk uten æøå og bindestrek finner riktig kalkulator", () => {
  assert.equal(navn("uverdi")[0], "U-verdi");
  assert.equal(navn("u-verdi")[0], "U-verdi");
  assert.equal(navn("snolast")[0], "Laster og lastkombinasjoner");
  assert.equal(navn("snø")[0], "Laster og lastkombinasjoner");
});

test("søk treffer ordstart, ikke midt i ord («tak» gir ikke «tiltak»)", () => {
  const t = navn("tak");
  assert.ok(t.includes("Laster og lastkombinasjoner"));
  assert.ok(!t.includes("SJA-generator"), t.join(", "));
});

test("søkeord og synonymer", () => {
  assert.ok(navn("kostnad").includes("LCC-kalkulator"));
  assert.ok(navn("isolasjon").includes("U-verdi"));
  assert.ok(navn("nedbør").includes("Overvann"));
  assert.deepEqual(navn("radon"), []);
});

test("treff i navnet sorteres først, tomt søk gir alle", () => {
  assert.equal(navn("risiko")[0], "Risikovurdering");
  assert.equal(sokKalkulatorer("").length, KALKULATORER.length);
});

test("register: alle kalkulatorer har gyldig kategori og unik adresse", () => {
  const kat = new Set(KATEGORIER.map((k) => k.id));
  for (const k of KALKULATORER) assert.ok(kat.has(k.kategori), k.href);
  assert.equal(new Set(KALKULATORER.map((k) => k.href)).size, KALKULATORER.length);
});
