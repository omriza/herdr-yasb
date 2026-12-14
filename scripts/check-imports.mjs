// Herdr's QuickJS crashes the app on import cycles and on re-exported imports.
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve, dirname } from "node:path";

const dir = resolve(process.argv[2]);
const files = readdirSync(dir).filter((f) => f.endsWith(".js"));
const local = new Map();
const bad = [];
for (const f of files) {
  const src = readFileSync(join(dir, f), "utf8");
  if (/^\s*export\s*(\*|\{[^}]*\}\s*from|\{)/m.test(src)) bad.push(`${f}: re-export or export list`);
  local.set(f, [...src.matchAll(/^\s*import[^"']*["']\.\/([^"']+)["']/gm)].map((m) => m[1]));
}
const seen = new Set();
const visit = (f, path) => {
  if (path.includes(f)) { bad.push(`cycle: ${[...path, f].join(" -> ")}`); return; }
  if (seen.has(f)) return;
  seen.add(f);
  for (const g of local.get(f) ?? []) visit(g, [...path, f]);
};
for (const f of files) visit(f, []);
if (bad.length) { console.error(bad.join("\n")); process.exit(1); }
console.log(`imports ok: ${files.length} modules`);
