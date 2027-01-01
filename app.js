import * as E from "./engine.js";
import { APP_VERSION } from "./version.js";
import { GUIDES, GLOSSARY } from "./guides.js";
import { startTour, endTour, TOURS } from "./tour.js";

const KEY = "washcycles.v1";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const safeUrl = (u) => (/^https?:\/\//i.test(u || "") ? u : "#");

// ---------- storage ----------
const store = (() => {
  let data = { products: [], profile: { ...E.STANDARD_PROFILE }, hasProfile: false, washes: [], hairCheck: null };
  try { const raw = JSON.parse(localStorage.getItem(KEY)); if (raw) data = { ...data, ...raw }; } catch {}
  return {
    get: () => data,
    save() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch {} },
  };
})();

let suggestions = [];
const DRAFT_KEY = "washcycles.draft";
function saveDraft() { try { const { name, category, touched, ingredients } = ui.draft; sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ name, category, touched, ingredients })); } catch {} }
function restoreDraft() { try { Object.assign(ui.draft, JSON.parse(sessionStorage.getItem(DRAFT_KEY)) || {}); } catch {} }
fetch("suggestions.json").then((r) => r.json()).then((j) => { suggestions = j; render(); }).catch(() => {});

// ---------- state ----------
const ui = {
  tab: (store.get().washes || []).length ? "wash" : "check",
  washDate: "",
  washMsg: null,
  showAllWashes: false,
  detailId: null,
  guideId: null,
  draft: { name: "", category: "conditioner", touched: false, ingredients: "", result: null, saved: false, message: "", busy: false },
  quiz: null,
  confirmDelete: false,
};

// A product's own wash choice (stageOverride) beats the app's suggestion.
const analysisOf = (p) => {
  const a = E.analyze(p.ingredients, p.category, store.get().profile, p.name);
  return Array.isArray(p.stageOverride) ? { ...a, autoStages: a.stages, stages: p.stageOverride, overridden: true } : a;
};
const sugAnalysis = (s) => E.analyze(s.ingredients, s.category, store.get().profile);
const sugName = (s) => `${s.brand} ${s.name}`;

restoreDraft();

// ---------- views ----------
const ICONS = {
  wash: '<path d="M12 3s6 6.5 6 11a6 6 0 01-12 0c0-4.5 6-11 6-11z"/><path d="M9.5 15a2.5 2.5 0 002.5 2.5"/>',
  check: '<path d="M5 13l4 4L19 7"/><circle cx="12" cy="12" r="10"/>',
  products: '<path d="M8 6h12M8 12h12M8 18h12M3 6h.01M3 12h.01M3 18h.01"/>',
  foryou: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 17l.7 1.8L21.5 19.5l-1.8.7L19 22l-.7-1.8-1.8-.7 1.8-.7z"/>',
  guide: '<path d="M4 5a2 2 0 012-2h13v15H6a2 2 0 00-2 2z"/><path d="M4 20a2 2 0 012-2h13v3H6a2 2 0 01-2-1z"/><path d="M9 8h6"/>',
  hair: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
};
function tabsHTML() {
  const t = [["wash", "Wash"], ["check", "Check"], ["products", "My Products"], ["foryou", "For You"], ["hair", "My Hair"], ["guide", "Guide"]];
  return t.map(([id, label]) => `<button data-action="tab" data-tab="${id}" ${ui.tab === id ? 'aria-current="page"' : ""}><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[id]}</svg>${label}</button>`).join("");
}

function resultHTML(r, { showProtein = true } = {}) {
  const prof = store.get();
  const mark = ["\u2713", "!", "\u2715"][r.verdict];
  let h = `<div class="verdict v${r.verdict}" role="status"><span aria-hidden="true">${mark}</span> ${E.VERDICT_TITLE[r.verdict]}</div><div class="card stage-card">`;
  if (r.stages.length) {
    h += r.stages.map((s) => `<p style="margin:0 0 8px"><strong>Works for ${E.STAGES[s].title}</strong><br><span class="muted">${E.STAGES[s].blurb}</span></p>`).join("");
  } else if (r.verdict !== E.VERDICT.notApproved && !["cleanser", "conditioner", "deepConditioner"].includes(r.category)) {
    h += `<p class="muted" style="margin:0">Fine to use on any wash day.</p>`;
  }
  h += `<p class="muted small" style="margin:8px 0 0">${prof.hasProfile ? `Judged for ${esc(E.profileSummary(prof.profile))}.` : "Take the quiz on the My Hair tab to judge this for your hair."}</p>
    <p class="small" style="margin:8px 0 0"><button class="linkbtn" data-action="guide" data-id="verdicts">What does this mean?</button></p></div>`;
  if (showProtein && r.verdict === E.VERDICT.approved) {
    h += `<h2>Protein</h2><div class="card protein-card"><strong>${E.PROTEIN_TITLE[r.proteinLevel]}</strong><br><span class="muted">${r.proteinLevel === 0 ? "No protein ingredients found." : esc(r.proteinIngredients.join(", "))}</span></div>`;
  }
  if (r.findings.length) {
    h += `<h2>Why</h2><div class="card why-card">${r.findings.map((f) => `<div class="finding"><strong>${esc(f.ingredient)}</strong><br><span class="muted">${esc(f.reason)}</span></div>`).join("")}</div>`;
  }
  if (r.notes.length) h += `<h2>Notes</h2><div class="card">${r.notes.map((n) => `<p style="margin:0 0 6px">${esc(n)}</p>`).join("")}</div>`;
  return h;
}

const catOptions = (sel) => Object.entries(E.CATEGORIES).map(([k, v]) => `<option value="${k}" ${k === sel ? "selected" : ""}>${v}</option>`).join("");

function checkView() {
  const d = ui.draft;
  let h = `<h1>Wash Cycles</h1>`;
  if (!store.get().seenTour) h += `<div class="card banner"><strong>New here?</strong><p class="muted" style="margin:4px 0 0">Take a one-minute tour to see how it works.</p><div class="row"><button data-action="tour" data-id="welcome">Start the tour</button><button class="secondary" data-action="dismiss-banner">Not now</button></div></div>`;
  h += `<div class="card">
    <label for="name">Product name</label><input type="text" id="name" data-field="name" value="${esc(d.name)}" autocomplete="off">
    <label for="cat">Type</label><select id="cat" data-field="category">${catOptions(d.category)}</select>
    <label for="ing">Ingredients</label>
    <textarea id="ing" data-field="ingredients" placeholder="Paste the ingredient list">${esc(d.ingredients)}</textarea>
    <div class="row"><label class="btn secondary photo-btn" style="margin:0">Read label photo (beta)<input type="file" accept="image/*" data-action="photo" hidden></label></div>
    <p class="muted small" style="margin:8px 0 0">Tip: on iPhone you can also touch and hold the ingredient text in a photo, tap Copy, and paste it here.</p>
    <button class="block" data-action="check">Check product</button>
    <p class="muted small" style="margin:12px 0 4px">Just exploring? Try an example:</p>
    <div class="row" style="margin-top:0"><button class="secondary" data-action="example-pass">A product that passes</button><button class="secondary" data-action="example-fail">One that doesn't</button></div></div>`;
  if (d.busy) h += `<p class="muted">${esc(d.message || "Working…")}</p>`;
  else if (d.message) h += `<p class="muted">${esc(d.message)}</p>`;
  if (d.result) {
    h += `<h2>Verdict</h2>${resultHTML(d.result)}`;
    h += d.saved
      ? `<div class="card"><strong style="color:var(--ok)">\u2713 Saved to My Products</strong></div>`
      : `<button class="block secondary" data-action="save">Save to My Products</button>`;
  }
  h += `<p class="muted small" style="margin-top:24px">Unofficial helper, not medical advice. Product formulas change, so always check the label on your bottle.</p>`;
  return h;
}

function groupProducts() {
  const g = { wash0: [], wash1: [], wash23: [], any: [], no: [] };
  for (const p of store.get().products) {
    const a = analysisOf(p);
    if (a.verdict === E.VERDICT.notApproved) { g.no.push(p); continue; }
    if (!a.stages.length) g.any.push(p);
    for (const s of a.stages) g[s].push(p);
  }
  return g;
}

const STAGE_CHOICES = [["wash0", "Wash 0 (chelating / clarifying)"], ["wash1", "Wash 1"], ["wash23", "Wash 2 / 3"]];
const stageLabel = (list) => (list.length ? list.map((s) => E.STAGES[s].title).join(" and ") : "any wash day");
function stageChooserHTML(p, a) {
  const auto = a.overridden ? a.autoStages : a.stages;
  return `<h2>Which wash?</h2><div class="card" data-tour="stage-choice">
    <p class="muted small" style="margin:0 0 8px">${a.overridden ? `You chose: <strong>${esc(stageLabel(a.stages))}</strong>. The app suggested ${esc(stageLabel(auto))}.` : `The app suggests: <strong>${esc(stageLabel(auto))}</strong>. Tick different washes if you know better.`}</p>
    ${STAGE_CHOICES.map(([k, l]) => `<label class="check"><input type="checkbox" data-field="pstage" data-stage="${k}" ${a.stages.includes(k) ? "checked" : ""}> ${l}</label>`).join("")}
    ${a.overridden ? `<button class="secondary" data-action="stage-auto" style="margin-top:8px">Let the app decide</button>` : ""}</div>`;
}
function productsView() {
  const prods = store.get().products;
  if (ui.detailId) {
    const p = prods.find((x) => x.id === ui.detailId);
    if (!p) { ui.detailId = null; return productsView(); }
    const a = analysisOf(p);
    return `<button class="back" data-action="back">\u2039 My Products</button>
      <div class="card"><label for="pname">Name</label><input type="text" id="pname" data-field="pname" value="${esc(p.name)}">
      <label for="pcat">Type</label><select id="pcat" data-field="pcat">${catOptions(p.category)}</select></div>
      ${stageChooserHTML(p, a)}
      <h2>Verdict</h2>${resultHTML(a)}
      ${p.link ? `<p><a href="${esc(safeUrl(p.link))}" target="_blank" rel="noopener noreferrer">Open product page</a></p>` : ""}
      <h2>Ingredients</h2><div class="card small">${esc(p.ingredients)}</div>
      <button class="block secondary" data-action="delete" style="color:var(--bad)">${ui.confirmDelete ? "Tap again to delete" : "Delete product"}</button>`;
  }
  let h = `<h1>My Products</h1>`;
  if (!prods.length) return h + `<div class="card"><strong>No products yet</strong><p class="muted">Check a product, then tap Save to My Products. They'll be sorted by wash here.</p></div>`;
  const g = groupProducts();
  const titles = { wash0: "Wash 0", wash1: "Wash 1", wash23: "Wash 2 / 3", any: "Any wash day", no: "Not approved" };
  for (const k of ["wash0", "wash1", "wash23", "any", "no"]) {
    if (!g[k].length) continue;
    const first = !h.includes('data-tour="first-group"');
    h += `<h2 ${first ? 'data-tour="first-group"' : ""}>${titles[k]}</h2><div class="card">${g[k].map((p, idx) => {
      const a = analysisOf(p);
      const prot = a.verdict === 0 && a.proteinLevel > 0 ? ` \u00b7 Protein: ${E.PROTEIN_TITLE[a.proteinLevel]}` : "";
      return `<div class="item"><button class="main" data-action="open" data-id="${p.id}" ${idx === 0 && first ? 'data-tour="first-product"' : ""}><span class="dot v${a.verdict}" aria-label="${E.VERDICT_TITLE[a.verdict]}"></span><span><span class="t">${esc(p.name)}</span><span class="muted small">${E.CATEGORIES[p.category]}${prot}</span></span></button></div>`;
    }).join("")}</div>`;
  }
  return h;
}

function sugRow(s, tourMark = false) {
  const a = sugAnalysis(s);
  const saved = store.get().products.some((p) => p.name === sugName(s));
  return `<div class="item" ${tourMark ? 'data-tour="first-suggestion"' : ""}><span><span class="t">${esc(sugName(s))}</span><br><span class="muted small">${esc(s.size || "")}${s.size ? " \u00b7 " : ""}Protein: ${E.PROTEIN_TITLE[a.proteinLevel]}</span></span>
    <span class="row" style="margin:0"><a class="btn secondary" style="padding:8px 12px" href="${esc(safeUrl(s.sourceURL))}" target="_blank" rel="noopener noreferrer" aria-label="Open source page">\u2197</a>
    <button style="padding:8px 14px" data-action="addsug" data-id="${s.id}" ${saved ? "disabled" : ""}>${saved ? "Saved" : "Save"}</button></span></div>`;
}

function forYouView() {
  const { profile, hasProfile, products } = store.get();
  const summaries = products.map((p) => { const a = analysisOf(p); return { name: p.name, category: p.category, stages: a.stages, verdict: a.verdict }; });
  let h = `<h1>For You</h1>`;
  if (!hasProfile) h += `<div class="card muted">Take the hair quiz on the My Hair tab to tune these to your hair.</div>`;
  let ri = 0;
  for (const r of E.recommend(profile, summaries)) {
    h += `<div class="card" ${ri === 0 ? 'data-tour="first-rec"' : ""}><strong>${esc(r.title)}</strong><p class="muted" style="margin:4px 0 0">${esc(r.detail)}</p>`;
    if (r.category) {
      const matches = suggestions.filter((s) => s.category === r.category && (() => { const a = sugAnalysis(s); return a.verdict === 0 && a.stages.includes(r.stage); })());
      h += matches.map((s, mi) => sugRow(s, !h.includes('data-tour="first-suggestion"') && mi === 0)).join("");
    }
    if (r.searchQuery) {
      const q = encodeURIComponent(r.searchQuery);
      h += `<div class="row" ${!h.includes('data-tour="first-search"') ? 'data-tour="first-search"' : ""}><a class="btn secondary" target="_blank" rel="noopener noreferrer" href="https://www.walmart.com/search?q=${q}">Search Walmart</a><a class="btn secondary" target="_blank" rel="noopener noreferrer" href="https://www.target.com/s?searchTerm=${q}">Search Target</a></div>
        <p class="muted small" style="margin:6px 0 0">Open a product, copy its ingredients, and paste them on the Check tab.</p>`;
    }
    h += `</div>`;
    ri++;
  }
  const extras = suggestions.filter((s) => ["heatProtectant", "styler", "leaveIn"].includes(s.category) && sugAnalysis(s).verdict === 0);
  if (extras.length) h += `<h2>Styling products that pass</h2><div class="card">${extras.map(sugRow).join("")}<p class="muted small" style="margin:8px 0 0">Ingredient lists were copied from store pages. Formulas change, so check the label.</p></div>`;
  return h;
}

const seg = (name, opts, val, col = false) => `<div class="seg ${col ? "col" : ""}">${opts.map(([v, l]) => `<label><input type="radio" name="${name}" value="${v}" data-field="q-${name}" ${val === v ? "checked" : ""}><span>${l}</span></label>`).join("")}</div>`;

function hairView() {
  if (!ui.quiz) ui.quiz = { ...store.get().profile };
  const q = ui.quiz;
  const tol = E.TOLERANCE_TEXT[E.weightTolerance(q)], pro = E.PROTEIN_TEXT[E.proteinNeed(q)];
  const same = store.get().hasProfile && JSON.stringify(q) === JSON.stringify(store.get().profile);
  return `<h1>My Hair</h1>
  <div class="card" data-tour="quiz-strand"><label>Thickness of a single strand</label>${seg("thickness", [["fine", "Fine"], ["medium", "Medium"], ["thick", "Thick"]], q.thickness)}
    <p class="muted small">Fine strands are thin and weigh down easily. Thick strands are wiry and can take more.</p></div>
  <div class="card" data-tour="quiz-porosity"><label>Porosity</label>${seg("porosity", [["low", "Low"], ["normal", "Normal"], ["high", "High"]], q.porosity)}
    <p class="muted small">Low: water beads up and products sit on top. High: hair soaks up water fast and dries fast.</p></div>
  <div class="card" data-tour="quiz-scalp"><label>Scalp</label>${seg("scalp", [["dry", "Dry"], ["normal", "Normal"], ["oily", "Oily"]], q.scalp)}
    <label class="check"><input type="checkbox" data-field="q-weighed" ${q.oftenWeighedDown ? "checked" : ""}> Products often leave my hair limp or greasy</label></div>
  <div class="card" data-tour="quiz-stretch"><label>Stretch test: gently stretch a wet strand</label>${seg("stretch", [["returns", "Stretches a little, then bounces back"], ["mushy", "Stretches a lot and stays stretched (gummy)"], ["snaps", "Snaps or breaks quickly"]], q.stretch, true)}
    <label class="check"><input type="checkbox" data-field="q-treated" ${q.chemicallyTreated ? "checked" : ""}> My hair is bleached, coloured or heat-damaged</label></div>
  <h2>Your results</h2><div class="card" data-tour="quiz-results"><p class="muted" style="margin:0 0 8px">${esc(E.profileSummary(q))}</p>
    <p style="margin:0 0 8px"><strong>How much richness it takes: ${tol[0]}</strong><br><span class="muted">${tol[1]}</span></p>
    <p style="margin:0"><strong>Protein: ${pro[0]}</strong><br><span class="muted">${pro[1]}</span></p></div>
  <button class="block" data-action="saveprofile" ${same ? "disabled" : ""}>${store.get().hasProfile ? "Update my results" : "Save my results"}</button>
  <p class="muted small">Saving re-checks every product in My Products against your hair.</p>`;
}

function blocksHTML(blocks) {
  return blocks.map((b) => {
    if (b.h) return `<h2>${esc(b.h)}</h2>`;
    if (b.p) return `<p>${esc(b.p)}</p>`;
    if (b.ul) return `<ul>${b.ul.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
    if (b.ol) return `<ol>${b.ol.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>`;
    if (b.tip) return `<div class="note tip"><strong>Tip</strong> ${esc(b.tip)}</div>`;
    if (b.warn) return `<div class="note warn"><strong>Note</strong> ${esc(b.warn)}</div>`;
    return "";
  }).join("");
}

function guideView() {
  if (ui.guideId) {
    const g = GUIDES.find((x) => x.id === ui.guideId);
    if (g) {
      const i = GUIDES.indexOf(g), next = GUIDES[i + 1];
      return `<button class="back" data-action="guide-back">\u2039 Guide</button><article class="prose"><h1>${esc(g.title)}</h1>${blocksHTML(g.blocks)}</article>
        ${g.tour ? `<button class="block" data-action="tour" data-id="${g.tour}">Take the tour</button>` : ""}
        ${next ? `<button class="block secondary" data-action="guide" data-id="${next.id}">Next: ${esc(next.title)}</button>` : ""}`;
    }
  }
  let h = `<h1>Guide</h1><h2>Tours</h2><div class="card">${Object.entries(TOURS).map(([id, t]) => `<div class="item"><span><span class="t">${esc(t.title)}</span><br><span class="muted small">${esc(t.minutes)}</span></span><button style="padding:8px 14px" data-action="tour" data-id="${id}">Start</button></div>`).join("")}</div>`;
  h += `<h2>How-to guides</h2><div class="card">${GUIDES.map((g) => `<div class="item"><button class="main" data-action="guide" data-id="${g.id}"><span><span class="t">${esc(g.title)}</span><span class="muted small">${esc(g.summary)}</span></span></button><span aria-hidden="true" class="muted">\u203a</span></div>`).join("")}</div>`;
  h += `<h2>Glossary</h2><div class="card"><dl class="gloss">${GLOSSARY.map(([t, d]) => `<dt>${esc(t)}</dt><dd>${esc(d)}</dd>`).join("")}</dl></div>`;
  h += `<h2>About</h2><div class="card"><p class="muted small" style="margin:0 0 8px">Version ${esc(APP_VERSION)}. ${esc(ui.updateMsg || "")}</p><button class="secondary" data-action="check-update">Check for updates</button></div>`;
  h += `<p class="muted small">Unofficial helper, not medical advice.</p>`;
  return h;
}

// ---------- wash tracker ----------
const prettyDate = (key) => new Date(key + "T00:00:00").toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
function ago(key) {
  const n = E.daysBetween(key, E.dateKey());
  return n <= 0 ? "today" : n === 1 ? "yesterday" : `${n} days ago`;
}
function hairCheckHTML(analysed) {
  const hc = store.get().hairCheck, info = hc && E.HAIR_FEEL[hc.kind];
  let h = `<h2>How does your hair feel?</h2><div class="card" data-tour="wash-feel"><div class="row" style="flex-wrap:wrap">
    <button class="secondary" data-action="feel" data-kind="protein" ${hc?.kind === "protein" ? 'aria-pressed="true"' : ""}>Stiff or brittle</button>
    <button class="secondary" data-action="feel" data-kind="moisture" ${hc?.kind === "moisture" ? 'aria-pressed="true"' : ""}>Limp or mushy</button>
    <button class="secondary" data-action="feel" data-kind="fine" ${!hc ? 'aria-pressed="true"' : ""}>Feels fine</button></div>`;
  if (!info) return h + `<p class="muted small" style="margin:8px 0 0">Tell the app if your hair feels off and it will suggest what to change. <button class="linkbtn" data-action="guide" data-id="balance">Not sure which?</button></p></div>`;
  const { use, pause } = E.hairFeelProducts(hc.kind, analysed);
  const list = (items) => items.map((p) => `<button class="linkbtn" data-action="open" data-id="${esc(p.id)}" data-back="wash">${esc(p.name)}</button>`).join(", ");
  h += `<h3 style="margin:14px 0 4px">${info.title}</h3><p class="muted small" style="margin:0 0 8px">Checked ${ago(hc.date)}. ${esc(info.signs)}</p>
    <ol class="prose" style="margin:0 0 8px">${info.steps.map((t) => `<li>${esc(t)}</li>`).join("")}</ol>`;
  h += use.length ? `<p style="margin:0 0 6px"><strong>From your saved products, lean on:</strong> ${list(use)}</p>` : `<p class="muted small" style="margin:0 0 6px">None of your saved products fit yet. See the For You tab for ideas.</p>`;
  if (pause.length) h += `<p style="margin:0 0 6px"><strong>Pause for now:</strong> ${list(pause)}</p>`;
  h += `<p class="muted small" style="margin:8px 0 0">If your hair is breaking a lot, shedding, or your scalp is sore or very flaky, see a hairdresser or doctor. <button class="linkbtn" data-action="guide" data-id="balance">Read more</button></p></div>`;
  return h;
}
function washView() {
  const st = store.get(), list = E.sortWashes(st.washes || []);
  const today = E.dateKey(), next = E.nextWash(list), last = list[0], reset = E.resetStatus(list, today);
  if (!ui.washDate) ui.washDate = today;
  let h = `<h1>Wash Tracker</h1>`;
  if (ui.washMsg) h += `<div class="card banner" role="status"><span>${esc(ui.washMsg.text)}</span> <button class="linkbtn" data-action="undo-wash">Undo</button></div>`;

  h += `<div class="card wash-next" data-tour="wash-next"><div class="muted small">Up next</div><div class="wash-big">${E.WASH_NAMES[next]}</div>
    <p style="margin:0 0 6px">${esc(E.WASH_BLURB[next])}</p>
    <p class="muted small" style="margin:0 0 12px">${last ? `Last wash: ${E.WASH_NAMES[last.wash]}, ${ago(last.date)} (${esc(prettyDate(last.date))}).` : "Nothing logged yet. Wash 1 is the start of the cycle."}</p>
    <button class="block" data-action="log-wash" data-wash="${next}">I did ${E.WASH_NAMES[next]}</button>
    <label for="washdate" class="small" style="margin-top:12px">Date</label>
    <input type="date" id="washdate" data-field="washdate" value="${esc(ui.washDate)}" max="${today}"></div>`;

  if (reset.due) {
    h += `<div class="card banner" data-tour="wash-reset"><strong>Time for a Wash 0?</strong><p class="muted" style="margin:4px 0 8px">${reset.never ? "You haven't logged a reset yet." : `Your last reset was ${reset.days} days ago.`} A chelating wash every couple of months clears build-up. Afterwards, go straight to Wash 2.</p>
      <button class="secondary" data-action="log-wash" data-wash="wash0">I did Wash 0</button></div>`;
  }

  const analysed = st.products.map((p) => ({ ...analysisOf(p), id: p.id, name: p.name }));
  h += `<h2>Use these for ${E.WASH_NAMES[next]}</h2><div class="card" data-tour="wash-products">`;
  const hc = st.hairCheck, paused = new Set(hc ? E.hairFeelProducts(hc.kind, analysed).pause.map((p) => p.id) : []);
  for (const slot of E.productsForWash(next, analysed)) {
    slot.items = slot.items.filter((p) => !paused.has(p.id));
    h += `<p style="margin:0 0 4px"><strong>${slot.label}</strong></p>`;
    h += slot.items.length
      ? slot.items.map((p) => `<p style="margin:0 0 10px"><button class="linkbtn" data-action="open" data-id="${esc(p.id)}" data-back="wash">${esc(p.name)}</button></p>`).join("")
      : `<p class="muted small" style="margin:0 0 10px">None saved yet. <button class="linkbtn" data-action="tab" data-tab="foryou">See ideas</button></p>`;
  }
  if (paused.size) h += `<p class="muted small" style="margin:0">Some products are hidden while you rebalance your hair (see below).</p>`;
  h += `</div>`;

  h += hairCheckHTML(analysed);

  h += `<h2>Did a different wash?</h2><div class="card"><div class="row" style="flex-wrap:wrap">${["wash0", "wash1", "wash2", "wash3"].map((w) => `<button class="secondary" data-action="log-wash" data-wash="${w}">${E.WASH_NAMES[w]}</button>`).join("")}</div>
    <p class="muted small" style="margin:8px 0 0">Logs it for the date above, and the next wash follows on from it.</p></div>`;

  h += `<h2>History</h2>`;
  if (!list.length) h += `<div class="card"><p class="muted" style="margin:0">Your washes will show up here.</p></div>`;
  else {
    const shown = ui.showAllWashes ? list : list.slice(0, 8);
    h += `<div class="card">${shown.map((w) => `<div class="item"><span><strong>${E.WASH_NAMES[w.wash]}</strong><br><span class="muted small">${esc(prettyDate(w.date))} \u00b7 ${ago(w.date)}</span></span><button class="linkbtn" data-action="del-wash" data-id="${esc(w.id)}" aria-label="Remove ${E.WASH_NAMES[w.wash]} on ${esc(prettyDate(w.date))}">Remove</button></div>`).join("")}</div>`;
    if (list.length > 8) h += `<button class="block secondary" data-action="toggle-washes">${ui.showAllWashes ? "Show fewer" : `Show all ${list.length}`}</button>`;
  }
  return h;
}

function render() {
  const app = document.getElementById("app");
  const scroll = window.scrollY;
  app.innerHTML = { wash: washView, check: checkView, products: productsView, foryou: forYouView, hair: hairView, guide: guideView }[ui.tab]();
  document.getElementById("tabs").innerHTML = tabsHTML();
  window.scrollTo(0, scroll);
}

// ---------- actions ----------
const EXAMPLES = {
  pass: { name: "Example: gentle conditioner", category: "conditioner", ingredients: "Water, Cetearyl Alcohol, Glycerin, Behentrimonium Chloride, Panthenol, Hydrolyzed Rice Protein, Phenoxyethanol, Fragrance" },
  fail: { name: "Example: smoothing conditioner", category: "conditioner", ingredients: "Water, Cetearyl Alcohol, Dimethicone, Glycerin, Behentrimonium Chloride, Shea Butter, Fragrance" },
};
function runExample(kind) {
  const ex = EXAMPLES[kind], d = ui.draft;
  Object.assign(d, { name: ex.name, category: ex.category, touched: true, ingredients: ex.ingredients, message: "", saved: false });
  d.result = E.analyze(d.ingredients, d.category, store.get().profile, d.name);
  ui.tab = "check"; render();
}
const tourHooks = {
  getTab: () => ui.tab,
  goTab: (t) => { ui.tab = t; ui.detailId = null; ui.guideId = null; ui.quiz = null; render(); window.scrollTo(0, 0); },
  run: (name) => runExample(name === "example-fail" ? "fail" : "pass"),
  onEnd: () => { store.get().seenTour = true; store.save(); render(); },
};
function loadTesseract() {
  if (window.Tesseract) return Promise.resolve();
  return new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";
    s.onload = res; s.onerror = () => rej(new Error("load"));
    document.head.appendChild(s);
  });
}

async function readPhoto(file) {
  const d = ui.draft;
  d.busy = true; d.message = "Loading the label reader (first time only)…"; render();
  try {
    await loadTesseract();
    const { data } = await window.Tesseract.recognize(file, "eng", {
      logger: (m) => { if (m.status === "recognizing text") { d.message = `Reading label… ${Math.round(m.progress * 100)}%`; const el = document.querySelector("#app > p.muted"); if (el) el.textContent = d.message; } },
    });
    d.ingredients = data.text.replace(/\s*\n\s*/g, " ").trim();
    d.message = d.ingredients ? "Read from the photo. Check it over, fix any mistakes, then tap Check product." : "Couldn't read any text. Try a sharper, closer photo of the ingredient list.";
    d.result = null;
  } catch {
    d.message = "The label reader couldn't load (it needs an internet connection). Paste the ingredients instead.";
  }
  d.busy = false; render();
}

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-action]");
  if (!el) return;
  const a = el.dataset.action, d = ui.draft, st = store.get();
  if (a === "tab") { ui.tab = el.dataset.tab; ui.detailId = null; ui.guideId = null; ui.confirmDelete = false; ui.quiz = null; ui.washMsg = null; render(); window.scrollTo(0, 0); }
  else if (a === "check") {
    if (!d.ingredients.trim()) { d.message = "Paste an ingredient list first."; d.result = null; }
    else { d.result = E.analyze(d.ingredients, d.category, st.profile, d.name); d.saved = false; d.message = ""; }
    render();
  } else if (a === "save") {
    st.products.unshift({ id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()), name: d.name.trim() || "Untitled product", category: d.category, ingredients: d.ingredients, link: null });
    store.save(); d.saved = true; render();
  } else if (a === "log-wash") {
    const date = ui.washDate && ui.washDate <= E.dateKey() ? ui.washDate : E.dateKey();
    const entry = { id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()), date, wash: el.dataset.wash, at: Date.now() };
    (st.washes ||= []).push(entry); store.save();
    ui.washMsg = { id: entry.id, text: `Logged ${E.WASH_NAMES[entry.wash]} for ${prettyDate(date)}.` };
    ui.washDate = ""; render(); window.scrollTo(0, 0);
  } else if (a === "undo-wash") {
    st.washes = (st.washes || []).filter((w) => w.id !== ui.washMsg?.id); store.save(); ui.washMsg = null; render();
  } else if (a === "del-wash") {
    st.washes = (st.washes || []).filter((w) => w.id !== el.dataset.id); store.save(); ui.washMsg = null; render();
  } else if (a === "toggle-washes") { ui.showAllWashes = !ui.showAllWashes; render(); }
  else if (a === "stage-auto") { const p = st.products.find((x) => x.id === ui.detailId); if (p) { delete p.stageOverride; store.save(); } render(); }
  else if (a === "feel") { st.hairCheck = el.dataset.kind === "fine" ? null : { kind: el.dataset.kind, date: E.dateKey() }; store.save(); render(); }
  else if (a === "tour") startTour(el.dataset.id, tourHooks);
  else if (a === "example-pass") runExample("pass");
  else if (a === "example-fail") runExample("fail");
  else if (a === "dismiss-banner") { st.seenTour = true; store.save(); render(); }
  else if (a === "guide") { ui.tab = "guide"; ui.guideId = el.dataset.id; render(); window.scrollTo(0, 0); }
  else if (a === "check-update") { ui.updateMsg = "Checking…"; render(); checkForUpdate(true); }
  else if (a === "guide-back") { ui.guideId = null; render(); window.scrollTo(0, 0); }
  else if (a === "open") { if (el.dataset.back === "wash") ui.tab = "products"; ui.detailId = el.dataset.id; ui.confirmDelete = false; render(); window.scrollTo(0, 0); }
  else if (a === "back") { ui.detailId = null; ui.confirmDelete = false; render(); }
  else if (a === "delete") {
    if (!ui.confirmDelete) { ui.confirmDelete = true; render(); return; }
    st.products = st.products.filter((p) => p.id !== ui.detailId); store.save(); ui.detailId = null; ui.confirmDelete = false; render();
  } else if (a === "addsug") {
    const s = suggestions.find((x) => String(x.id) === el.dataset.id);
    if (s && !st.products.some((p) => p.name === sugName(s))) {
      st.products.unshift({ id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()), name: sugName(s), category: s.category, ingredients: s.ingredients, link: s.sourceURL });
      store.save(); render();
    }
  } else if (a === "saveprofile") { st.profile = { ...ui.quiz }; st.hasProfile = true; store.save(); render(); }
});

document.addEventListener("input", (e) => {
  const f = e.target.dataset.field, d = ui.draft, st = store.get();
  if (!f) return;
  if (f === "washdate") { ui.washDate = e.target.value; return; }
  if (f === "name" || f === "ingredients") queueMicrotask(saveDraft);
  if (f === "name") { d.name = e.target.value; if (!d.touched) { d.category = E.inferCategory(d.name); const sel = document.getElementById("cat"); if (sel) sel.value = d.category; } }
  else if (f === "ingredients") d.ingredients = e.target.value;
  else if (f === "pname" || f === "pcat") {
    const p = st.products.find((x) => x.id === ui.detailId);
    if (p) { if (f === "pname") p.name = e.target.value; else { p.category = e.target.value; store.save(); render(); return; } store.save(); }
  }
});

document.addEventListener("change", (e) => {
  const f = e.target.dataset.field, a = e.target.dataset.action, d = ui.draft;
  if (a === "photo" && e.target.files[0]) { readPhoto(e.target.files[0]); e.target.value = ""; return; }
  if (!f) return;
  if (f === "pstage") {
    const p = store.get().products.find((x) => x.id === ui.detailId);
    if (p) {
      const boxes = [...document.querySelectorAll('[data-field="pstage"]')];
      p.stageOverride = boxes.filter((b) => b.checked).map((b) => b.dataset.stage);
      store.save(); render();
    }
    return;
  }
  if (f === "category") { d.category = e.target.value; d.touched = true; d.result = null; saveDraft(); render(); }
  else if (f.startsWith("q-")) {
    const q = ui.quiz;
    if (f === "q-weighed") q.oftenWeighedDown = e.target.checked;
    else if (f === "q-treated") q.chemicallyTreated = e.target.checked;
    else q[f.slice(2)] = e.target.value;
    render();
  }
});

render();

// ---------- updates ----------
// 1. The service worker notices a new version and downloads it quietly.
// 2. If the app was only just opened and untouched, we switch to it straight away.
// 3. Otherwise a banner asks. 4. If the worker didn't notice at all, version.json catches it.
const updateEl = document.getElementById("update");
let reg = null, refreshing = false, touched = false;
["pointerdown", "keydown", "input"].forEach((ev) => addEventListener(ev, () => { touched = true; }, { capture: true, passive: true }));

function showBanner(apply, message) {
  updateEl.hidden = false;
  updateEl.innerHTML = `<div class="update-card" role="status"><span>${esc(message)}</span><span class="row" style="margin:0"><button data-u="now">Update</button><button class="secondary" data-u="later">Later</button></span></div>`;
  updateEl.querySelector('[data-u="now"]').onclick = () => { updateEl.querySelector('[data-u="now"]').disabled = true; apply(); };
  updateEl.querySelector('[data-u="later"]').onclick = () => { updateEl.hidden = true; };
}
function applyWaiting(w) { refreshing = true; w.postMessage({ type: "SKIP_WAITING" }); setTimeout(() => location.reload(), 4000); }
async function hardRefresh() {
  refreshing = true;
  try { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k); } catch {}
  location.reload();
}
function onWaiting(w) {
  if (!touched && performance.now() < 15000) applyWaiting(w);
  else showBanner(() => applyWaiting(w), "A new version of Wash Cycles is ready. Your saved products and quiz answers are kept.");
}
async function checkForUpdate(manual = false) {
  try { await reg?.update(); } catch {}
  try {
    const { version } = await (await fetch("version.json?" + Date.now(), { cache: "no-store" })).json();
    if (version === APP_VERSION) { if (manual) { ui.updateMsg = "You're up to date."; if (ui.tab === "guide") render(); } return; }
    if (reg?.waiting) { onWaiting(reg.waiting); return; }
    // The worker hasn't picked it up yet. Give it a few seconds, then offer a manual refresh.
    setTimeout(() => { if (updateEl.hidden && !refreshing) showBanner(hardRefresh, "A new version of Wash Cycles is available."); }, manual ? 0 : 5000);
  } catch { if (manual) { ui.updateMsg = "Couldn't check (are you offline?)."; if (ui.tab === "guide") render(); } }
}

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").then((r) => {
    reg = r;
    if (r.waiting && navigator.serviceWorker.controller) onWaiting(r.waiting);
    r.addEventListener("updatefound", () => {
      const w = r.installing;
      w.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) onWaiting(w); });
    });
    checkForUpdate();
  }).catch(() => {});
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (refreshing) location.reload(); });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") checkForUpdate(); });
  addEventListener("online", () => checkForUpdate());
  setInterval(checkForUpdate, 30 * 60 * 1000);
} else {
  checkForUpdate();
}
