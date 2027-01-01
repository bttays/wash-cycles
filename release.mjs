// Stamps a version into the site so installed copies know when something changed.
// Runs automatically before every commit (see .git/hooks/pre-commit). Run by hand: node release.mjs
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));
const skip = new Set(["sw.js", "version.js", "version.json", "test.mjs", "release.mjs", "README.md", ".nojekyll", ".git", ".DS_Store"]);
const files = [];
(function walk(dir) {
  for (const name of readdirSync(dir).sort()) {
    if (skip.has(name)) continue;
    const p = join(dir, name);
    statSync(p).isDirectory() ? walk(p) : files.push(p);
  }
})(root);

const h = createHash("sha256");
for (const f of files) { h.update(relative(root, f)); h.update(readFileSync(f)); }
const version = h.digest("hex").slice(0, 10);

writeFileSync(join(root, "version.js"), `// Written by release.mjs. Do not edit.\nexport const APP_VERSION = "${version}";\n`);
writeFileSync(join(root, "version.json"), JSON.stringify({ version }) + "\n");
const swPath = join(root, "sw.js");
const sw = readFileSync(swPath, "utf8");
const next = sw.replace(/const VERSION = "[^"]*";/, `const VERSION = "${version}";`);
if (next !== sw) writeFileSync(swPath, next);
console.log("version", version);
