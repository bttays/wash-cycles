// A small click-through tour: dims the page, highlights one element at a time and
// shows a card with Back / Next / Skip. Steps without a (found) target show centred.

export const TOURS = {
  welcome: {
    title: "Quick tour of the app",
    minutes: "about a minute",
    steps: [
      { tab: "check", title: "Welcome!", text: "Wash Cycles checks a hair product's ingredients for build-up, then tells you which wash it fits. This tour takes about a minute." },
      { tab: "check", target: "#name", title: "Name it", text: "Type the product's name. It's optional, but it helps the app guess the type and lets you find the product later." },
      { tab: "check", target: "#cat", title: "Pick the type", text: "Shampoo, conditioner, mask, and so on. The rules are different for each type, so check this is right." },
      { tab: "check", target: "#ing", title: "Add the ingredients", text: "Paste the ingredient list here. You'll find it on the back of the bottle, or on the product's web page under 'Ingredients'." },
      { tab: "check", target: ".photo-btn", title: "Or use a photo", text: "You can also take a photo of the label and the app will try to read it. Always look over the text it finds." },
      { tab: "check", target: '[data-action="example-pass"]', title: "Not sure yet? Try an example", text: "These fill in made-up ingredient lists so you can see how a good product and a not-so-good one look. Tap one now if you like." },
      { tab: "check", target: '[data-action="check"]', title: "Check it", text: "Tap here to get the verdict." },
      { tab: "check", target: '#tabs [data-tab="wash"]', title: "Wash", text: "Keeps track of which wash you're on, what to use, and how your hair feels. Tap a button after each wash." },
      { tab: "check", target: '#tabs [data-tab="products"]', title: "My Products", text: "Save products you use. They're sorted by which wash they're for." },
      { tab: "check", target: '#tabs [data-tab="hair"]', title: "My Hair", text: "A short quiz that tunes the verdicts to your hair. For example, fine hair is stricter about heavy oils." },
      { tab: "check", target: '#tabs [data-tab="foryou"]', title: "For You", text: "Shows what your routine is missing, plus products that fit." },
      { tab: "check", target: '#tabs [data-tab="guide"]', title: "Guide", text: "Plain-language how-tos for the method, a glossary, and these tours. You can replay any of them." },
    ],
  },
  results: {
    title: "How to read a verdict",
    minutes: "under a minute",
    steps: [
      { tab: "check", before: "example-fail", target: ".verdict", title: "The verdict", text: "This example has a silicone in it, so it's marked Not approved. Green means approved, orange means use with caution, red means not approved." },
      { tab: "check", target: ".why-card", title: "Why", text: "This lists the ingredients behind the verdict, and where each sits on the list. Higher on the list means more of it." },
      { tab: "check", before: "example-pass", target: ".stage-card", title: "Which wash", text: "A good product also tells you which wash it's for. This conditioner fits Wash 2 and 3." },
      { tab: "check", target: ".protein-card", title: "Protein level", text: "Approved products show how much protein they have, from None to High, so you can pick what suits your hair." },
      { tab: "check", target: '[data-action="save"]', title: "Save it", text: "Tap Save to add the product to My Products, sorted by wash." },
    ],
  },
  quiz: {
    title: "Hair quiz",
    minutes: "30 seconds",
    steps: [
      { tab: "hair", title: "Why a quiz?", text: "Your hair type changes what counts as too heavy. Answer these and every verdict is judged for your hair." },
      { tab: "hair", target: '[data-tour="quiz-strand"]', title: "Strand thickness", text: "Roll one strand between your fingers. Barely feel it: fine. Wiry or coarse: thick." },
      { tab: "hair", target: '[data-tour="quiz-porosity"]', title: "Porosity", text: "Low: water beads up and products sit on top. High: hair soaks up water and dries fast." },
      { tab: "hair", target: '[data-tour="quiz-scalp"]', title: "Scalp", text: "How oily or dry your scalp gets. Tick the box if products often leave your hair limp or greasy." },
      { tab: "hair", target: '[data-tour="quiz-stretch"]', title: "Stretch test", text: "Gently stretch a clean, wet strand. It tells you if your hair leans towards needing protein or moisture." },
      { tab: "hair", target: '[data-tour="quiz-results"]', title: "Your results", text: "These update as you answer. They set how strict the app is about oils and butters." },
      { tab: "hair", target: '[data-action="saveprofile"]', title: "Save", text: "Tap Save and your products get re-checked for your hair." },
    ],
  },
  products: {
    title: "My Products",
    minutes: "under a minute",
    steps: [
      { tab: "products", title: "Your product shelf", text: "Products you save show up here, sorted by the wash they're for: Wash 0, Wash 1, Wash 2/3, or any wash day. Anything not approved is kept separate." },
      { tab: "products", target: '[data-tour="first-group"]', title: "Groups", text: "A product can appear in more than one group, for example a shampoo that works as Wash 0 and Wash 1.", optional: true },
      { tab: "products", target: '[data-tour="first-product"]', title: "Open a product", text: "Tap a product to see its verdict, rename it, change its type or delete it.", optional: true },
      { tab: "products", title: "Nothing here yet?", text: "Check a product on the Check tab and tap Save, or save one from the For You tab." },
    ],
  },
  wash: {
    title: "Wash tracker",
    minutes: "under a minute",
    steps: [
      { tab: "wash", target: '[data-tour="wash-next"]', title: "Up next", text: "This shows which wash is due. Tap the button after you wash and the app moves to the next one. Change the date if you forgot to log it." },
      { tab: "wash", target: '[data-tour="wash-products"]', title: "What to use", text: "Your saved products that fit this wash. Save products from the Check tab and they'll show up here." },
      { tab: "wash", target: '[data-tour="wash-feel"]', title: "How does your hair feel?", text: "If your hair feels stiff and brittle, or limp and mushy, tell the app. It suggests what to change and which of your products to use or pause." },
      { tab: "wash", target: '[data-tour="wash-reset"]', title: "Wash 0 reminder", text: "When a reset is due, a reminder appears here.", optional: true },
    ],
  },
  foryou: {
    title: "For You",
    minutes: "under a minute",
    steps: [
      { tab: "foryou", title: "What's missing", text: "This tab looks at the products you've saved and tells you which washes you don't have a product for yet." },
      { tab: "foryou", target: '[data-tour="first-rec"]', title: "Each gap", text: "Each card says what to look for on the label, adjusted to your hair if you've taken the quiz." },
      { tab: "foryou", target: '[data-tour="first-suggestion"]', title: "Products that pass", text: "These products passed the checker for your hair. Tap Save to add one to My Products, or the arrow to see the store page it came from.", optional: true },
      { tab: "foryou", target: '[data-tour="first-search"]', title: "Search the shops", text: "These open a Walmart or Target search. Open a product there, copy its ingredients and paste them on the Check tab.", optional: true },
    ],
  },
};

let current = null;

export function startTour(id, hooks) {
  const tour = TOURS[id];
  if (!tour) return;
  endTour();
  const overlay = document.createElement("div");
  overlay.className = "tour-overlay";
  overlay.innerHTML = `<div class="tour-spot" hidden></div>
    <div class="tour-card" role="dialog" aria-modal="true" aria-labelledby="tour-title" tabindex="-1">
      <button class="tour-x" aria-label="End tour">\u2715</button>
      <p class="tour-count muted small"></p><h3 id="tour-title"></h3><p class="tour-text"></p>
      <div class="tour-nav"><button class="secondary tour-back">Back</button><button class="tour-next">Next</button></div>
    </div>`;
  document.body.appendChild(overlay);
  const spot = overlay.querySelector(".tour-spot"), card = overlay.querySelector(".tour-card");
  const steps = tour.steps;
  let i = 0, applied = null, raf = 0;

  const q = (s) => card.querySelector(s);
  function place(el) {
    const pad = 6;
    if (!el) { spot.hidden = true; card.style.cssText = "left:50%;top:50%;transform:translate(-50%,-50%)"; return; }
    const r = el.getBoundingClientRect();
    spot.hidden = false;
    Object.assign(spot.style, { top: r.top - pad + "px", left: r.left - pad + "px", width: r.width + pad * 2 + "px", height: r.height + pad * 2 + "px" });
    const cw = Math.min(330, window.innerWidth - 24), ch = card.offsetHeight || 170;
    let top = r.bottom + 14;
    if (top + ch > window.innerHeight - 8) top = Math.max(8, r.top - ch - 14);
    let left = Math.min(Math.max(12, r.left + r.width / 2 - cw / 2), window.innerWidth - cw - 12);
    card.style.cssText = `left:${left}px;top:${top}px;width:${cw}px;transform:none`;
  }
  function show(n, dir = 1) {
    i = n;
    const s = steps[i];
    if (s.tab && hooks.getTab() !== s.tab) hooks.goTab(s.tab);
    // make sure the example this step relies on is the one showing (also when stepping back)
    let need = null;
    for (let j = 0; j <= i; j++) if (steps[j].before) need = steps[j].before;
    if (need && applied !== need) { applied = need; hooks.run(need); }
    requestAnimationFrame(() => {
      let el = s.target ? document.querySelector(s.target) : null;
      if (!el && s.optional) { // skip steps whose target isn't on screen, in whichever direction we were heading
        if (dir < 0 && i > 0) return show(i - 1, -1);
        if (dir > 0 && i < steps.length - 1) return show(i + 1, 1);
        if (dir > 0) return finish(true);
      }
      q(".tour-count").textContent = `${i + 1} of ${steps.length}`;
      q("#tour-title").textContent = s.title;
      q(".tour-text").textContent = s.text;
      q(".tour-back").hidden = i === 0;
      q(".tour-next").textContent = i === steps.length - 1 ? "Done" : "Next";
      if (el) el.scrollIntoView({ block: "center", behavior: "instant" });
      place(el);
      q(".tour-next").focus({ preventScroll: true });
      current.reposition = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => place(s.target ? document.querySelector(s.target) : null)); };
    });
  }
  const finish = (completed) => { endTour(); hooks.onEnd?.(completed); };
  q(".tour-next").addEventListener("click", () => (i >= steps.length - 1 ? finish(true) : show(i + 1, 1)));
  q(".tour-back").addEventListener("click", () => i > 0 && show(i - 1, -1));
  q(".tour-x").addEventListener("click", () => finish(false));
  const onKey = (e) => {
    if (e.key === "Escape") finish(false);
    else if (e.key === "ArrowRight") q(".tour-next").click();
    else if (e.key === "ArrowLeft") q(".tour-back").click();
    else if (e.key === "Tab") { // keep focus inside the card
      const f = [...card.querySelectorAll("button:not([hidden])")];
      const idx = f.indexOf(document.activeElement);
      e.preventDefault();
      f[(idx + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus();
    }
  };
  const onResize = () => current?.reposition?.();
  document.addEventListener("keydown", onKey);
  window.addEventListener("resize", onResize);
  window.addEventListener("scroll", onResize, true);
  current = { overlay, cleanup() { document.removeEventListener("keydown", onKey); window.removeEventListener("resize", onResize); window.removeEventListener("scroll", onResize, true); cancelAnimationFrame(raf); } };
  show(0);
}

export function endTour() {
  if (!current) return;
  current.cleanup();
  current.overlay.remove();
  current = null;
}
export const tourActive = () => !!current;
