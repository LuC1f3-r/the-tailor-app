// After tsc: the preload must be CommonJS (.cjs) for the sandboxed renderer, and the SQL
// migrations must sit next to the compiled db code — packaged builds read them from there
// (electron/db/index.ts), so without this copy a fresh install has no tables.
import fs from "fs";

fs.copyFileSync("dist/preload/electron/preload.js", "dist/electron/electron/preload.cjs");

const from = "electron/db/migrations";
const to = "dist/electron/electron/db/migrations";
fs.rmSync(to, { recursive: true, force: true });
fs.mkdirSync(to, { recursive: true });
const files = fs.readdirSync(from).filter((f) => f.endsWith(".sql"));
for (const f of files) fs.copyFileSync(`${from}/${f}`, `${to}/${f}`);
console.log(`[build] preload.cjs + ${files.length} migrations copied`);
