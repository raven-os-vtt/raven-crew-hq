/** Deck 1.2.0: the Deck pages lose nothing the Classic ones can do. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const rd = (f) => readFileSync(new URL(`../templates/${f}.hbs`, import.meta.url), "utf8");
const all = (s, re) => new Set([...s.matchAll(re)].map((m) => m[1]));
for (const page of ["console", "player", "vote"]) test(`${page}: every action, value and field of the Classic page is on the Deck page`, () => {
  const c = rd(page), d = rd(`deck/${page}`);
  for (const re of [/data-action="([^"]+)"/g, /data-(?!action)([a-z-]+)(?==)/g, /name="([^"]+)"/g, /data-mode="([^"]+)"/g, /data-value="([^"]+)"/g, /data-rank="([^"]+)"/g]) assert.deepEqual([...all(c, re)].filter((x) => !all(d, re).has(x)), [], String(re));
  assert.equal((d.match(/\{\{#/g) ?? []).length, (d.match(/\{\{\//g) ?? []).length, "every block is closed");
});
test("the Deck stylesheet cannot touch Classic", () => {
  const css = readFileSync(new URL("../styles/hq-deck.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  for (const m of css.matchAll(/(?:^|[}{])\s*([^{}@]+)\{/g)) for (const sel of [m[1].trim()]) if (sel) assert.ok(sel.startsWith("html.ros-deck"), sel);
});
