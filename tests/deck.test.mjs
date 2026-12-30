/** The pages of our windows: everything they could do before 1.3.0 (when the Classic pages went) they can do still. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const rd = (f) => readFileSync(new URL(`../templates/deck/${f}.hbs`, import.meta.url), "utf8");
const all = (s, re) => new Set([...s.matchAll(re)].map((m) => m[1]));
const LOOK = { action: /data-action="([^"]+)"/g, data: /data-(?!action)([a-z-]+)(?==)/g, name: /name="([^"]+)"/g, mode: /data-mode="([^"]+)"/g, value: /data-value="([^"]+)"/g, rank: /data-rank="([^"]+)"/g };
const ALWAYS = {
  console: {"action": ["alarm", "build", "crewCancel", "crewDelete", "crewEditOpen", "crewNew", "crewSave", "dayNight", "emblemBrowse", "endPreview", "mode", "resetSpots", "startPreview", "step", "syncNow", "upgrade", "viewScene", "voteClear", "voteClose", "voteOpen", "voteView"], "data": ["crew-member", "d", "id", "link", "mode", "vote-choice"], "name": ["crewName", "hq"], "mode": ["blackout", "emergency", "normal"]},
  player: {"action": ["activity", "effects", "enter", "fold", "leave", "show", "stash", "vote"], "data": ["id", "key", "label", "value"], "value": ["full", "low"]},
  vote: {"action": ["cast", "pick"], "data": ["id", "rank"], "rank": ["first", "second"]}
};
for (const page of Object.keys(ALWAYS)) test(`${page}: every action, value and field is on the page, and every action is one the window knows`, () => {
  const d = rd(page), code = readFileSync(new URL(`../scripts/${page}.js`, import.meta.url), "utf8");
  for (const [k, list] of Object.entries(ALWAYS[page])) assert.deepEqual(list.filter((x) => !all(d, LOOK[k]).has(x)), [], k);
  for (const a of all(d, LOOK.action)) assert.match(code, new RegExp(`\\b${a}: \\w+\\.#`), a);
  assert.equal((d.match(/\{\{#/g) ?? []).length, (d.match(/\{\{\//g) ?? []).length, "every block is closed");
});
test("our stylesheet reaches only what is ours", () => {
  const css = readFileSync(new URL("../styles/hq-deck.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  for (const m of css.matchAll(/(?:^|[}{])\s*([^{}@]+)\{/g)) for (const sel of [m[1].trim()]) if (sel) assert.ok(sel.startsWith("html.ros-deck"), sel);
});
test("the lines the map writes in chat keep their look, for every kind", () => {
  const css = readFileSync(new URL("../styles/hq.css", import.meta.url), "utf8"), kinds = [...readFileSync(new URL("../scripts/chat.js", import.meta.url), "utf8").match(/const ICON = \{([^}]*)\}/)[1].matchAll(/(\w+):/g)].map((m) => m[1]);
  assert.deepEqual(kinds, ["activity", "toggle", "oneshot"]); for (const c of ["rhq-chat {", "rhq-chat-toggle {", "rhq-chat-oneshot {", "rhq-chat-toggle .rhq-chat-ico {", "rhq-chat-oneshot .rhq-chat-ico {"]) assert.ok(css.includes(`.chat-message .${c}`), c);
});
