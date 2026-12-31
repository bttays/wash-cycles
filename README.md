# Wash Cycles (web app)

A free, installable web app (PWA) that checks hair-product ingredients against a simple 3-wash cycle:
Wash 0 chelating reset -> Wash 1 sulfate shampoo + deep condition -> Wash 2/3 gentle cleanse + conditioner.

- `engine.js` – ingredient parser, rules and recommender (no dependencies).
- `app.js`, `styles.css`, `index.html` – the screens. Everything is saved on the device only.
- `suggestions.json` – products whose ingredient lists were copied from store pages. Formulas change; check the label.
- `node test.mjs` runs the engine tests.

Unofficial helper, not medical advice.
