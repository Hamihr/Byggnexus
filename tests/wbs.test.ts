import { test } from "node:test";
import assert from "node:assert/strict";
import {
  assignWbsCodes, sumHours, sumBudget, lagNode, hentLøvnoder, hentAlleNoder,
  fremdriftAndel, beregnStatistikk, pdfLøvTabell, oppdaterNode, fjernNode, leggTilBarn,
  computeLayout, erNivå1, STANDARD_TRE, NODE_W, NODE_H, H_GAP, V_GAP,
  type WBSNode, type Status,
} from "../src/lib/beregninger/wbs.ts";

const n = (id: string, hours = 0, budget = 0, status: Status = "todo", children: WBSNode[] = []): WBSNode =>
  ({ id, name: id, wbsCode: "?", hours, budget, status, children });

test("standardtre: struktur og WBS-koder", () => {
  assert.equal(STANDARD_TRE.id, "root");
  assert.equal(STANDARD_TRE.name, "Nytt Prosjekt");
  assert.deepEqual(hentAlleNoder(STANDARD_TRE).map((x) => x.wbsCode), ["0", "1.0", "1.1", "1.2", "2.0", "2.1", "2.2", "3.0"]);
  assert.deepEqual(hentAlleNoder(STANDARD_TRE).map((x) => x.name),
    ["Nytt Prosjekt", "Rigging", "Brakkerigg", "Stillas", "Bygging", "Grunnarbeider", "Råbygg", "Avslutning"]);
  // Løvnoder: Brakkerigg, Stillas, Grunnarbeider, Råbygg, Avslutning = 5
  assert.deepEqual(beregnStatistikk(STANDARD_TRE), { timer: 0, budsjett: 0, pakker: 5, fremdrift: 0 });
});

test("WBS-koder i dype tre: n.0 → n.i → n.i.j → n.i.j.k", () => {
  const t = assignWbsCodes(n("r", 0, 0, "todo", [
    n("a", 0, 0, "todo", [n("a1", 0, 0, "todo", [n("a11", 0, 0, "todo", [n("a111")]), n("a12")])]),
    n("b"),
  ]));
  assert.deepEqual(hentAlleNoder(t).map((x) => x.wbsCode), ["0", "1.0", "1.1", "1.1.1", "1.1.1.1", "1.1.2", "2.0"]);
  // Lagret kode overskrives alltid
  assert.equal(assignWbsCodes({ ...n("x"), wbsCode: "9.9" }).wbsCode, "0");
  assert.equal(erNivå1("2.0", false), true);
  assert.equal(erNivå1("0", true), false);
  assert.equal(erNivå1("2.1", false), false);
  assert.equal(erNivå1("12.0", false), true);
});

test("roll-up: foreldres egne verdier ignoreres, kun løvnoder summeres", () => {
  // løv: 10t/1000 + 5t/250 + 0t/0 + 7.5t/99.5 → 22.5 t, 1349.5 kr
  const t = n("r", 999, 999, "todo", [
    n("a", 100, 100, "todo", [n("a1", 10, 1000), n("a2", 5, 250)]),
    n("b", 0, 0, "todo", [n("b1", 0, 0, "todo", [n("b11", 0, 0), n("b12", 7.5, 99.5)])]),
  ]);
  assert.equal(sumHours(t), 22.5);
  assert.equal(sumBudget(t), 1349.5);
  assert.equal(sumHours(t.children[0]), 15);
  assert.equal(sumBudget(t.children[1]), 99.5);
});

test("tomt tre (kun rot): roten er eneste løvnode og bruker egne verdier", () => {
  const t = n("root", 12, 3400, "done");
  assert.equal(sumHours(t), 12);
  assert.equal(sumBudget(t), 3400);
  assert.deepEqual(hentLøvnoder(t).map((x) => x.id), ["root"]);
  assert.deepEqual(beregnStatistikk(t), { timer: 12, budsjett: 3400, pakker: 1, fremdrift: 100 });
  assert.equal(fremdriftAndel(t), 0); // løvnode viser ingen fremdriftslinje → 0
  const p = pdfLøvTabell(t);
  assert.equal(p.løvnoder.length, 1);
  assert.equal(p.totalH2, 12);
  assert.equal(p.totalB2, 3400);
});

test("0-verdier og fremdrift (avrunding)", () => {
  const t = n("r", 0, 0, "todo", [n("a", 0, 0, "done"), n("b", 0, 0, "doing"), n("c", 0, 0, "todo")]);
  // 1/3 = 33.33 % → Math.round → 33
  assert.deepEqual(beregnStatistikk(t), { timer: 0, budsjett: 0, pakker: 3, fremdrift: 33 });
  assert.equal(fremdriftAndel(t), 1 / 3);
  const t2 = n("r", 0, 0, "todo", [n("a", 0, 0, "done"), n("b", 0, 0, "done"), n("c")]);
  assert.equal(beregnStatistikk(t2).fremdrift, 67); // 66.67 → 67
  const t3 = n("r", 0, 0, "todo", [n("a", 0, 0, "done"), n("b")]);
  assert.equal(beregnStatistikk(t3).fremdrift, 50);
});

test("PDF-tabell: løvnoder i dybde-først rekkefølge og totaler", () => {
  const t = assignWbsCodes(n("r", 0, 0, "todo", [n("a", 50, 50, "todo", [n("a1", 3, 1500.5), n("a2", 4, 0)]), n("b", 2, 200)]));
  const p = pdfLøvTabell(t);
  assert.deepEqual(p.løvnoder.map((x) => x.wbsCode), ["1.1", "1.2", "2.0"]);
  assert.equal(p.totalH2, 9);       // 3 + 4 + 2
  assert.equal(p.totalB2, 1700.5);  // 1500.5 + 0 + 200
  assert.equal(p.totalH2, sumHours(t));
});

test("mutasjoner: oppdater, legg til, fjern (immutabelt)", () => {
  const t = n("r", 0, 0, "todo", [n("a", 0, 0, "todo", [n("a1", 1, 1)])]);
  const u = oppdaterNode(t, "a1", { hours: 8, status: "done" });
  assert.equal(u.children[0].children[0].hours, 8);
  assert.equal(t.children[0].children[0].hours, 1); // original urørt
  const l = leggTilBarn(t, "a", n("a2", 2, 2));
  assert.deepEqual(l.children[0].children.map((x) => x.id), ["a1", "a2"]);
  const f = fjernNode(l, "a1");
  assert.ok(f);
  assert.deepEqual(f.children[0].children.map((x) => x.id), ["a2"]);
  assert.equal(fjernNode(t, "r"), null);
  assert.deepEqual(oppdaterNode(t, "finnes-ikke", { hours: 5 }), t);
});

test("lagNode: standardverdier og unike id-er", () => {
  const a = lagNode();
  const b = lagNode("Stillas");
  assert.equal(a.name, "Ny oppgave");
  assert.equal(b.name, "Stillas");
  assert.deepEqual({ ...a, id: "" }, { id: "", name: "Ny oppgave", wbsCode: "?", hours: 0, budget: 0, status: "todo", children: [] });
  assert.notEqual(a.id, b.id);
});

test("layout: koordinater", () => {
  assert.deepEqual([NODE_W, NODE_H, H_GAP, V_GAP], [184, 84, 32, 88]);
  // Én løvnode
  const l = computeLayout(n("x"));
  assert.deepEqual(l.all.map((i) => [i.x, i.y, i.subtreeW]), [[0, 0, 184]]);
  // Rot + 2 løv: barn x=0 og 216 (184+32), rot x=(0+216+184)/2−92=108, y=84+88=172
  const t = computeLayout(n("r", 0, 0, "todo", [n("a"), n("b")]));
  assert.deepEqual(t.all.map((i) => [i.node.id, i.x, i.y, i.subtreeW]),
    [["r", 108, 0, 400], ["a", 0, 172, 184], ["b", 216, 172, 184]]);
  // Rot + 1 barn: alle på x=0
  const s = computeLayout(n("r", 0, 0, "todo", [n("a")]));
  assert.deepEqual(s.all.map((i) => i.x), [0, 0]);
});

test("escHtml: navn med spesialtegn ødelegger ikke PDF-HTML-en", async () => {
  const { escHtml } = await import("../src/lib/beregninger/wbs.ts");
  assert.equal(escHtml("Riving <før> & rydding \"A\""), "Riving &lt;før&gt; &amp; rydding &quot;A&quot;");
  assert.equal(escHtml("Grunnarbeider"), "Grunnarbeider");
});
