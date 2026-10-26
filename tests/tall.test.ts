import { test } from "node:test";
import assert from "node:assert/strict";
import { lesTall, tallTilTekst } from "../src/lib/tall.ts";

test("lesTall: komma, punktum, mellomrom og tomme felt", () => {
  assert.equal(lesTall("2,5"), 2.5);
  assert.equal(lesTall("2.5"), 2.5);
  assert.equal(lesTall("1 200"), 1200);
  assert.equal(lesTall("-0,04"), -0.04);
  assert.equal(lesTall(""), null);
  assert.equal(lesTall("   "), null);
  assert.equal(lesTall("abc"), null);
  assert.equal(lesTall("2,5,1"), null);
  assert.equal(lesTall(0), 0);
  assert.equal(lesTall(Number.NaN), null);
});

test("tallTilTekst: komma som desimalskille uten avrunding", () => {
  assert.equal(tallTilTekst(0.036), "0,036");
  assert.equal(tallTilTekst(198), "198");
  assert.equal(tallTilTekst("2.5"), "2,5");
  assert.equal(tallTilTekst(null), "");
  assert.equal(tallTilTekst(Number.NaN), "");
});
