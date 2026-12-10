// Checks that the English and Arabic page texts have exactly the same keys, and none is empty.
// LINKED: frontend/src/app/i18n/en.json and ar.json; run by scripts/test-all.ps1
import { readFileSync } from "node:fs";

const dir = new URL("../frontend/src/app/i18n/", import.meta.url);
const en = JSON.parse(readFileSync(new URL("en.json", dir), "utf8"));
const ar = JSON.parse(readFileSync(new URL("ar.json", dir), "utf8"));

const problems = [
  ...Object.keys(en).filter((k) => !(k in ar)).map((k) => `missing in ar.json: ${k}`),
  ...Object.keys(ar).filter((k) => !(k in en)).map((k) => `missing in en.json: ${k}`),
  ...Object.entries(en).filter(([, v]) => !String(v).trim()).map(([k]) => `empty in en.json: ${k}`),
  ...Object.entries(ar).filter(([, v]) => !String(v).trim()).map(([k]) => `empty in ar.json: ${k}`),
];
if (problems.length) {
  console.log(problems.join("\n"));
  process.exit(1);
}
console.log(`ALL OK: ${Object.keys(en).length} texts in both languages`);
