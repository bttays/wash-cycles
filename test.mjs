// Run with: node web/test.mjs
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import * as E from "./engine.js";
const V = E.VERDICT;
let n = 0;
const t = (name, fn) => { fn(); n++; };

t("parses messy list", () => assert.deepEqual(
  E.parseIngredients("INGREDIENTS: Aqua (Water), Cetearyl Alcohol, Dimethicone (and) Fragrance*. May contain: x"),
  ["Aqua (Water)", "Cetearyl Alcohol", "Dimethicone", "Fragrance"]));
t("fatty alcohols fine", () => { const r = E.analyze("Water, Cetearyl Alcohol, Behentrimonium Chloride, Cetyl Alcohol, Glycerin, Panthenol, Phenoxyethanol", "conditioner"); assert.equal(r.verdict, V.approved); assert.deepEqual(r.stages, ["wash23"]); });
t("silicone not approved", () => assert.equal(E.analyze("Water, Cetearyl Alcohol, Amodimethicone, Glycerin, Fragrance", "conditioner").verdict, V.notApproved));
t("water-soluble silicone caution", () => assert.equal(E.analyze("Water, Glycerin, PEG-12 Dimethicone, Panthenol, Fragrance", "heatProtectant").verdict, V.caution));
t("petrolatum", () => assert.equal(E.analyze("Water, Petrolatum, Glycerin, Cetyl Alcohol", "leaveIn").verdict, V.notApproved));
t("heavy by position", () => {
  assert.equal(E.analyze("Water, Shea Butter, Cetyl Alcohol, Glycerin", "conditioner").verdict, V.notApproved);
  assert.equal(E.analyze("Water, Cetyl Alcohol, Glycerin, Behentrimonium Chloride, Panthenol, Phenoxyethanol, Butyrospermum Parkii (Shea) Butter, Fragrance", "conditioner").verdict, V.caution);
  assert.equal(E.analyze("Water, Cetyl Alcohol, Glycerin, Behentrimonium Chloride, Panthenol, Phenoxyethanol, Citric Acid, Fragrance, Sodium Benzoate, Potassium Sorbate, Linalool, Limonene, Shea Butter", "conditioner").verdict, V.approved);
});
t("deep conditioner more forgiving", () => { const r = E.analyze("Water, Cetearyl Alcohol, Glycerin, Shea Butter, Panthenol", "deepConditioner"); assert.equal(r.verdict, V.caution); assert.deepEqual(r.stages, ["wash1"]); });
t("sulfate shampoo wash 1", () => { const r = E.analyze("Water, Sodium Lauryl Sulfate, Cocamidopropyl Betaine, Glycerin, Fragrance", "cleanser"); assert.equal(r.verdict, V.approved); assert.deepEqual(r.stages, ["wash1"]); });
t("gentle shampoo wash 2/3", () => assert.deepEqual(E.analyze("Water, Sodium Cocoyl Isethionate, Cocamidopropyl Betaine, Glycerin, Fragrance", "cleanser").stages, ["wash23"]));
t("chelating wash 0", () => assert.deepEqual(E.analyze("Water, Sodium Cocoyl Isethionate, Tetrasodium Glutamate Diacetate, Sodium Phytate, Glycerin", "cleanser").stages, ["wash0"]));
t("two chelators wash 0", () => assert.ok(E.analyze("Water, Sodium C14-16 Olefin Sulfonate, Cocamidopropyl Betaine, Glycerin, Fragrance, Phenoxyethanol, Limonene, Disodium EDTA, Citric Acid, Panthenol, Sodium Gluconate", "cleanser").stages.includes("wash0")));
t("sulfate in conditioner", () => assert.equal(E.analyze("Water, Sodium Lauryl Sulfate, Cetyl Alcohol, Glycerin", "conditioner").verdict, V.notApproved));
t("mineral sulfates fine", () => assert.equal(E.analyze("Water, Cetyl Alcohol, Magnesium Sulfate, Glycerin", "conditioner").verdict, V.approved));
t("drying alcohol", () => assert.equal(E.analyze("Water, Alcohol Denat., Glycerin, Panthenol", "styler").verdict, V.caution));
t("empty list", () => assert.equal(E.analyze("", "other").verdict, V.caution));
t("infer category", () => { assert.equal(E.inferCategory("Intensive Repair Hair Mask"), "deepConditioner"); assert.equal(E.inferCategory("Clarifying Shampoo"), "cleanser"); assert.equal(E.inferCategory("Thermal Heat Protect Spray"), "heatProtectant"); });
t("protein levels", () => {
  assert.equal(E.analyze("Water, Cetearyl Alcohol, Glycerin, Panthenol, Phenoxyethanol", "conditioner").proteinLevel, 0);
  assert.equal(E.analyze("Water, Cetearyl Alcohol, Hydrolyzed Wheat Protein, Glycerin, Panthenol, Phenoxyethanol", "conditioner").proteinLevel, 3);
  assert.equal(E.analyze("Water, Hydrolyzed Keratin, Hydrolyzed Wheat Protein, Silk Amino Acids, Hydrolyzed Soy Protein, Glycerin", "deepConditioner").proteinLevel, 4);
  assert.equal(E.analyze("Water, Hydrolyzed Hyaluronic Acid, Glycerin, Cetyl Alcohol", "conditioner").proteinLevel, 0);
});
t("tolerance changes verdict", () => {
  const list = "Water, Cetearyl Alcohol, Glycerin, Cocos Nucifera (Coconut) Oil, Panthenol, Phenoxyethanol, Fragrance";
  const fine = { thickness: "fine", porosity: "low", scalp: "oily", stretch: "returns", oftenWeighedDown: true, chemicallyTreated: false };
  const thick = { thickness: "thick", porosity: "high", scalp: "dry", stretch: "returns", oftenWeighedDown: false, chemicallyTreated: false };
  assert.equal(E.weightTolerance(fine), "low"); assert.equal(E.weightTolerance(thick), "high");
  assert.equal(E.analyze(list, "conditioner", fine).verdict, V.notApproved);
  assert.equal(E.analyze(list, "conditioner", thick).verdict, V.caution);
  const late = "Water, Cetearyl Alcohol, Glycerin, Panthenol, Phenoxyethanol, Fragrance, Citric Acid, Cocos Nucifera (Coconut) Oil, Linalool";
  assert.equal(E.analyze(late, "conditioner", thick).verdict, V.approved);
});
t("recommender", () => {
  const ids = E.recommend(E.STANDARD_PROFILE, [{ name: "A", category: "cleanser", stages: ["wash1"], verdict: V.approved }]).map((r) => r.id);
  assert.ok(!ids.includes("wash1-shampoo") && ids.includes("wash0"));
});

// Parity with the Swift engine: print verdicts for every bundled product.
if (process.argv[2] === "parity") {
  for (const p of JSON.parse(readFileSync(new URL("./suggestions.json", import.meta.url)))) {
    const r = E.analyze(p.ingredients, p.category);
    console.log(`${E.VERDICT_TITLE[r.verdict]} | ${r.stages.map((s) => E.STAGES[s].title).join(",")} | prot ${E.PROTEIN_TITLE[r.proteinLevel]} | ${p.brand} ${p.name}`);
  }
} else console.log(`${n} engine tests passed`);

// Guides and tours are well-formed
if (process.argv[2] !== "parity") {
  const { GUIDES, GLOSSARY } = await import("./guides.js");
  const { TOURS } = await import("./tour.js");
  const ids = new Set();
  for (const g of GUIDES) {
    assert.ok(g.id && g.title && g.summary && g.blocks.length, `guide ${g.id}`);
    assert.ok(!ids.has(g.id), `duplicate guide ${g.id}`); ids.add(g.id);
    if (g.tour) assert.ok(TOURS[g.tour], `guide ${g.id} points at missing tour ${g.tour}`);
  }
  assert.ok(ids.has("verdicts"), "verdicts guide exists (linked from results)");
  for (const [id, t] of Object.entries(TOURS)) for (const s of t.steps) assert.ok(s.title && s.text, `tour ${id} step`);
  assert.ok(GLOSSARY.every(([t, d]) => t && d));
  console.log(`${GUIDES.length} guides, ${Object.keys(TOURS).length} tours, ${GLOSSARY.length} glossary terms OK`);
}

// Wash tracker
if (process.argv[2] !== "parity") {
  const W = (date, wash, at = 0) => ({ date, wash, at });
  assert.equal(E.nextWash([]), "wash1");
  assert.equal(E.nextWash([W("2026-01-01", "wash1")]), "wash2");
  assert.equal(E.nextWash([W("2026-01-01", "wash1"), W("2026-01-08", "wash2")]), "wash3");
  assert.equal(E.nextWash([W("2026-01-01", "wash3")]), "wash1");
  assert.equal(E.nextWash([W("2026-01-01", "wash2"), W("2026-01-08", "wash0")]), "wash2", "reset skips to wash 2");
  assert.equal(E.nextWash([W("2026-01-08", "wash1", 2), W("2026-01-08", "wash3", 1)]), "wash2", "same day: latest log wins");
  assert.equal(E.daysBetween("2026-01-01", "2026-01-08"), 7);
  assert.equal(E.daysBetween("2026-03-07", "2026-03-09"), 2, "across a DST change");
  assert.equal(E.dateKey(new Date(2026, 0, 5)), "2026-01-05");
  assert.deepEqual(E.resetStatus([], "2026-01-10"), { due: false, days: null, never: true });
  assert.equal(E.resetStatus([W("a", "wash1"), W("b", "wash2"), W("c", "wash3")].map((w, i) => ({ ...w, date: `2026-01-0${i + 1}` })), "2026-01-10").due, true);
  assert.equal(E.resetStatus([W("2026-01-01", "wash0")], "2026-02-15").due, false);
  assert.equal(E.resetStatus([W("2026-01-01", "wash0")], "2026-03-05").due, true);
  const prods = [
    { name: "A", category: "cleanser", verdict: 0, stages: ["wash23"] },
    { name: "B", category: "conditioner", verdict: 1, stages: ["wash23"] },
    { name: "C", category: "conditioner", verdict: 2, stages: [] },
    { name: "D", category: "deepConditioner", verdict: 0, stages: ["wash1"] },
  ];
  const w2 = E.productsForWash("wash2", prods);
  assert.deepEqual(w2.map((s) => s.items.map((p) => p.name)), [["A"], ["B"]]);
  assert.deepEqual(E.productsForWash("wash1", prods).map((s) => s.items.map((p) => p.name)), [[], ["D"]]);
  console.log("wash tracker tests passed");
}

{
  const ps = [
    { name: "A", verdict: 0, category: "conditioner", proteinLevel: 0 },
    { name: "B", verdict: 0, category: "deepConditioner", proteinLevel: 4 },
    { name: "C", verdict: 1, category: "deepConditioner", proteinLevel: 1 },
    { name: "D", verdict: 2, category: "conditioner", proteinLevel: 0 },
    { name: "E", verdict: 0, category: "conditioner", proteinLevel: 2 },
  ];
  const n = (l) => l.map((p) => p.name).join("");
  const pr = E.hairFeelProducts("protein", ps), mo = E.hairFeelProducts("moisture", ps);
  assert.equal(n(pr.use), "AC"); assert.equal(n(pr.pause), "B");
  assert.equal(n(mo.use), "BE"); assert.equal(n(mo.pause), "C");
  console.log("hair check-in tests passed");
}

{
  const sulf = "Water, Sodium Lauryl Sulfate, Cocamidopropyl Betaine, Glycerin, Fragrance, Citric Acid, Disodium EDTA";
  assert.deepEqual(E.analyze(sulf, "cleanser").stages, ["wash1"], "one low chelator, no name: Wash 1 only");
  assert.deepEqual(E.analyze(sulf, "cleanser", E.STANDARD_PROFILE, "Clarifying Shampoo").stages, ["wash0", "wash1"]);
  assert.deepEqual(E.analyze(sulf, "cleanser", E.STANDARD_PROFILE, "Hard Water Chelating Wash").stages, ["wash0", "wash1"]);
  assert.deepEqual(E.analyze("Water, Cocamidopropyl Betaine, Glycerin, Panthenol", "cleanser", E.STANDARD_PROFILE, "Detox Shampoo").stages, ["wash0"]);
  assert.deepEqual(E.analyze("Water, Cetearyl Alcohol, Glycerin, Panthenol", "conditioner", E.STANDARD_PROFILE, "Clarifying Conditioner").stages, ["wash23"], "name only affects shampoos");
  const ov = [{ name: "X", category: "conditioner", verdict: 0, stages: ["wash1"], overridden: true }];
  assert.equal(E.productsForWash("wash1", ov)[1].items.length, 1, "overridden conditioner can fill the deep conditioner slot");
  console.log("wash 0 detection + override tests passed");
}
