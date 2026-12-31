// Ingredient engine: a port of the Swift WashEngine package. Keep the two in step.
// Rules follow the Curly Girl Method red flags; heavy oils/butters are judged by list position.

export const VERDICT = { approved: 0, caution: 1, notApproved: 2 };
export const VERDICT_TITLE = ["Approved", "Use with caution", "Not approved"];
export const STAGES = {
  wash0: { title: "Wash 0", blurb: "Chelating reset, every couple of months. Skip to wash 2 afterwards." },
  wash1: { title: "Wash 1", blurb: "Sulfate shampoo plus a deep condition." },
  wash23: { title: "Wash 2 / 3", blurb: "Gentle cleanse and conditioner." },
};
export const CATEGORIES = {
  cleanser: "Shampoo / cleanser",
  conditioner: "Conditioner",
  deepConditioner: "Deep conditioner / mask",
  heatProtectant: "Heat protectant",
  styler: "Mousse / gel",
  leaveIn: "Leave-in / cream",
  other: "Other",
};
export const PROTEIN_TITLE = ["None", "Trace", "Low", "Medium", "High"];

export function inferCategory(name) {
  const n = (name || "").toLowerCase();
  const has = (words) => words.some((w) => n.includes(w));
  if (has(["heat protect", "thermal", "heat shield", "blow dry"])) return "heatProtectant";
  if (has(["leave-in", "leave in", "leave\u2011in"])) return "leaveIn";
  if (has(["mask", "masque", "deep cond", "treatment", "intensive"])) return "deepConditioner";
  if (has(["shampoo", "cleanser", "clarifying", "chelat", "wash"])) return "cleanser";
  if (has(["conditioner", "rinse"])) return "conditioner";
  if (has(["mousse", "gel", "foam", "styling"])) return "styler";
  if (has(["cream", "milk", "serum"])) return "leaveIn";
  return "other";
}

// ---------- parsing ----------

export function normalize(name) {
  return name.toLowerCase().replace(/\s*\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
}

export function parseIngredients(raw) {
  let text = (raw || "").replace(/\u00a0/g, " ");
  const label = /ingredients?\s*[:：]/i.exec(text);
  if (label) text = text.slice(label.index + label[0].length);
  for (const marker of ["may contain", "+/-", "+/−", "(+/-)"]) {
    const i = text.toLowerCase().indexOf(marker);
    if (i >= 0) text = text.slice(0, i);
  }
  text = text.replace(/\(\s*and\s*\)/gi, ",");
  for (const sep of ["•", "·", "|", ";", "\n", "\r", "\u2028"]) text = text.split(sep).join(",");

  const parts = [];
  let depth = 0, cur = "";
  for (const ch of text) {
    if (ch === "(" || ch === "[") { depth++; cur += ch; }
    else if (ch === ")" || ch === "]") { depth = Math.max(0, depth - 1); cur += ch; }
    else if (ch === "," && depth === 0) { parts.push(cur); cur = ""; }
    else cur += ch;
  }
  parts.push(cur);

  const seen = new Set();
  const out = [];
  for (const p of parts) {
    let s = p.trim().replace(/[*†‡]+/g, "");
    s = s.replace(/^[.\s\t\-–—]+|[.\s\t\-–—]+$/g, "").replace(/\s+/g, " ");
    if (s.length < 2) continue;
    const key = normalize(s);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(s);
  }
  return out;
}

// ---------- rules ----------

const m = (s, pattern) => new RegExp(pattern, "i").test(s);

export function tagsFor(rawName) {
  const full = rawName.toLowerCase();
  const n = normalize(rawName);
  const t = new Set();

  if (m(full, "(methicone|dimethiconol|diethicone|siloxane|siloxy|silicone|silsesquioxane|silylate)")) {
    t.add(m(full, "(\\bpeg\\b|peg-|ppg|copolyol|polyglyceryl)") ? "waterSolubleSilicone" : "silicone");
  }
  if (m(full, "silanetriol")) t.add("waterSolubleSilicone");

  if (m(n, "(mineral oil|paraffinum|petrolatum|petroleum|\\bparaffin\\b|ozokerite|ceresin|microcrystalline|cera microcristallina|vaseline|mineral wax)")) t.add("petroleum");

  if (!t.has("petroleum") && m(n, "(\\bwax\\b|\\bcera\\b|beeswax|candelilla|carnauba|euphorbia cerifera|copernicia|lanolin)")) t.add("wax");

  if (
    m(n, "(butyrospermum|shea|\\bbutter\\b|theobroma|mangifera indica seed|murumuru|cupuacu|kokum|babassu|tallow)") ||
    (m(n, "(cocos nucifera|coconut)") && m(n, "oil")) ||
    (m(n, "(ricinus communis|castor)") && m(n, "oil") && !m(n, "hydrogenated|peg-")) ||
    (m(n, "(olea europaea|olive)") && m(n, "oil")) ||
    (m(n, "(persea gratissima|avocado)") && m(n, "oil")) ||
    m(n, "elaeis guineensis|palm oil")
  ) t.add("heavy");

  if (m(n, "^(alcohol|alcohol denat\\.?|denatured alcohol|sd alcohol.*|isopropyl alcohol|ethanol|propanol|methanol)$")) t.add("dryingAlcohol");

  if (m(n, "((lauryl|laureth(-\\d+)?|coco|myreth(-\\d+)?)[ -]sulfate|olefin sulfonate|alkylbenzene sulfonate)")) t.add("sulfate");

  if (m(n, "(edta|glutamate diacetate|phytate|phytic acid|gluconate|ethylenediamine disuccinate|etidronate|dipicolinic)")) t.add("chelator");

  if (m(n, "(protein|keratin|collagen|elastin|\\bsilk\\b|casein|\\bwhey\\b|amino acids|gelatin|sericin|conchiolin|lupin)") && !m(n, "(hyaluron|jojoba)")) t.add("protein");
  return t;
}

// ---------- hair profile ----------

export const STANDARD_PROFILE = {
  thickness: "medium", porosity: "normal", scalp: "normal",
  stretch: "returns", oftenWeighedDown: false, chemicallyTreated: false,
};

export function weightTolerance(p) {
  let score = { fine: 0, medium: 1, thick: 2 }[p.thickness] + { low: 0, normal: 1, high: 2 }[p.porosity] + { oily: 0, normal: 1, dry: 2 }[p.scalp];
  if (p.oftenWeighedDown) score -= 1;
  return score < 3 ? "low" : score <= 4 ? "medium" : "high";
}
export function proteinNeed(p) {
  if (p.stretch === "mushy") return "more";
  if (p.stretch === "snaps") return "less";
  return p.chemicallyTreated ? "more" : "balanced";
}
export const TOLERANCE_TEXT = {
  low: ["Low", "Your hair gets weighed down easily. Keep butters and oils far down the ingredient list."],
  medium: ["Medium", "Your hair handles a little richness. Oils and butters are fine lower on the list."],
  high: ["High", "Your hair can take richer products. Oils and butters are fine unless they lead the list."],
};
export const PROTEIN_TEXT = {
  less: ["Moisture first", "Your hair leans dry or brittle. Favour moisture and keep protein at low or none."],
  balanced: ["Balanced", "Your hair is balanced. A little protein now and then is fine."],
  more: ["Could use protein", "Your hair leans soft or gummy, so some protein can help."],
};
export function profileSummary(p) {
  return `${p.thickness} hair, ${p.porosity} porosity, ${p.scalp} scalp`;
}

// ---------- analyzer ----------

function tiers(category, tolerance) {
  const deep = category === "deepConditioner";
  if (tolerance === "low") return deep ? { hard: 3, soft: 8 } : { hard: 6, soft: 12 };
  if (tolerance === "medium") return deep ? { hard: 2, soft: 6 } : { hard: 4, soft: 9 };
  return deep ? { hard: 1, soft: 4 } : { hard: 2, soft: 6 };
}

export function proteinLevelForScore(score) {
  if (score <= 0) return 0;
  if (score === 1) return 1;
  if (score === 2) return 2;
  if (score <= 4) return 3;
  return 4;
}

export function analyze(raw, category, profile = STANDARD_PROFILE) {
  return analyzeList(parseIngredients(raw), category, profile);
}

export function analyzeList(ingredients, category, profile = STANDARD_PROFILE) {
  const findings = [];
  const notes = [];
  const tier = tiers(category, weightTolerance(profile));

  if (ingredients.length < 3) {
    return {
      category, ingredients, verdict: VERDICT.caution, findings: [], stages: [],
      notes: ["Couldn't read a full ingredient list. Paste the whole list to get a verdict."],
      proteinLevel: 0, proteinIngredients: [],
    };
  }

  let hasSulfate = false, chelatorTop = false, chelatorCount = 0, proteinScore = 0;
  const proteinNames = [];

  ingredients.forEach((name, i) => {
    const pos = i + 1;
    const tags = tagsFor(name);
    if (tags.has("silicone")) findings.push({ ingredient: name, position: pos, severity: VERDICT.notApproved, reason: "Silicone that doesn't rinse out. Builds up on hair." });
    if (tags.has("waterSolubleSilicone")) findings.push({ ingredient: name, position: pos, severity: VERDICT.caution, reason: "Water-soluble silicone. Rinses out with a cleanse but can add some build-up." });
    if (tags.has("petroleum")) findings.push({ ingredient: name, position: pos, severity: VERDICT.notApproved, reason: "Petroleum-derived. Coats hair and builds up." });
    for (const tag of ["wax", "heavy"]) {
      if (!tags.has(tag)) continue;
      const what = tag === "wax" ? "Wax" : "Heavy butter or oil";
      if (pos <= tier.hard) findings.push({ ingredient: name, position: pos, severity: VERDICT.notApproved, reason: `${what} high on the list (#${pos}). Too heavy, likely to build up.` });
      else if (pos <= tier.soft) findings.push({ ingredient: name, position: pos, severity: VERDICT.caution, reason: `${what} fairly high on the list (#${pos}). May weigh hair down.` });
      else notes.push(`${name} is near the end of the list (#${pos}), so it's a trace amount.`);
    }
    if (tags.has("dryingAlcohol")) {
      if (pos <= 10) findings.push({ ingredient: name, position: pos, severity: VERDICT.caution, reason: `Drying alcohol (#${pos}). Can dry hair out.` });
      else notes.push(`${name} is a drying alcohol but only a trace amount (#${pos}).`);
    }
    if (tags.has("sulfate")) {
      if (category === "cleanser") hasSulfate = true;
      else findings.push({ ingredient: name, position: pos, severity: VERDICT.notApproved, reason: "Sulfate cleanser in a product that isn't a shampoo." });
    }
    if (tags.has("protein")) {
      proteinScore += pos <= 5 ? 3 : pos <= 10 ? 2 : 1;
      proteinNames.push(`${name} (#${pos})`);
    }
    if (tags.has("chelator") && category === "cleanser") {
      chelatorCount++;
      if (pos <= 6) chelatorTop = true;
    }
  });

  if (chelatorCount >= 2) chelatorTop = true;
  const verdict = findings.reduce((mx, f) => Math.max(mx, f.severity), VERDICT.approved);

  let stages = [];
  if (verdict !== VERDICT.notApproved) {
    if (category === "cleanser") {
      if (chelatorTop) stages.push("wash0");
      if (hasSulfate) stages.push("wash1");
      if (!stages.length) stages.push("wash23");
      if (hasSulfate) notes.push("Contains sulfates, so it belongs in Wash 1 only.");
      if (chelatorTop) notes.push("Chelating agent high on the list, so it works as a Wash 0 reset.");
    } else if (category === "conditioner") stages = ["wash23"];
    else if (category === "deepConditioner") stages = ["wash1"];
  }

  const level = proteinLevelForScore(proteinScore);
  const need = proteinNeed(profile);
  if (verdict !== VERDICT.notApproved) {
    if (need === "less" && level >= 3) notes.push("Your quiz says your hair leans dry or brittle, so this much protein may be too much.");
    else if (need === "more" && level >= 3) notes.push("Your quiz says your hair leans soft or gummy, so this protein could help.");
  }

  findings.sort((a, b) => b.severity - a.severity || a.position - b.position);
  return { category, ingredients, verdict, findings, stages, notes, proteinLevel: level, proteinIngredients: proteinNames };
}

// ---------- recommendations ----------

export function recommend(profile, products) {
  const recs = [];
  const good = products.filter((p) => p.verdict === VERDICT.approved);
  const has = (cat, stage) => good.some((p) => p.category === cat && p.stages.includes(stage));

  for (const p of products) {
    if (p.verdict === VERDICT.notApproved) {
      recs.push({ id: `swap-${p.name}`, title: `Swap out ${p.name}`, detail: "It isn't approved. Open it in My Products to see which ingredients caused it." });
    }
  }
  const tol = weightTolerance(profile);
  const weight = tol === "low"
    ? "Your hair weighs down easily, so pick a lightweight formula and keep oils and butters well down the list."
    : tol === "medium" ? "Oils and butters are fine as long as they're not near the top." : "Your hair can take a richer formula.";

  if (!has("cleanser", "wash1")) recs.push({ id: "wash1-shampoo", title: "Add a Wash 1 shampoo",
    detail: "A sulfate shampoo (sodium lauryl or coco sulfate near the top) with no silicones. " + (profile.scalp === "oily" ? "Good for an oily scalp." : "It resets your hair at the start of the cycle."),
    searchQuery: "sulfate shampoo silicone free", category: "cleanser", stage: "wash1" });
  if (!has("deepConditioner", "wash1")) {
    const need = proteinNeed(profile);
    const protein = need === "more" ? " Your hair could use some protein, so a low to medium protein level is a good fit." : need === "less" ? " Choose one with little or no protein." : "";
    recs.push({ id: "wash1-deep", title: "Add a deep conditioner for Wash 1", detail: weight + protein, searchQuery: "silicone free deep conditioner", category: "deepConditioner", stage: "wash1" });
  }
  if (!has("cleanser", "wash23")) recs.push({ id: "wash23-shampoo", title: "Add a gentle cleanser for Wash 2 / 3",
    detail: "Sulfate-free, with mild cleansers like cocamidopropyl betaine or isethionates.", searchQuery: "sulfate free gentle shampoo", category: "cleanser", stage: "wash23" });
  if (!has("conditioner", "wash23")) recs.push({ id: "wash23-cond", title: "Add a conditioner for Wash 2 / 3", detail: weight, searchQuery: "silicone free lightweight conditioner", category: "conditioner", stage: "wash23" });
  if (!has("cleanser", "wash0")) recs.push({ id: "wash0", title: "Add a chelating shampoo for Wash 0",
    detail: "Use it every couple of months. Look for a chelating agent high on the list: sodium phytate, tetrasodium glutamate diacetate or EDTA. Go straight to Wash 2 afterwards.",
    searchQuery: "chelating shampoo", category: "cleanser", stage: "wash0" });

  recs.push({ id: "protein", title: `Protein: ${PROTEIN_TEXT[proteinNeed(profile)][0]}`, detail: PROTEIN_TEXT[proteinNeed(profile)][1] });
  if (recs.length === 1) recs.unshift({ id: "all-set", title: "Your routine is covered", detail: "You have an approved product for every wash." });
  return recs;
}
