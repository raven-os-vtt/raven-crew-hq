import { MODULE_ID } from "./rules.js";

const cache = new Map();

export function packBase(packId) {
  return `modules/${MODULE_ID}/art-packs/${packId}/`;
}

/** Load and sanity-check an art pack. Throws with a plain message if it is unusable. */
export async function loadPack(packId) {
  if (cache.has(packId)) return cache.get(packId);
  const base = packBase(packId);
  const res = await fetch(`${base}pack.json`, { cache: "no-cache" });
  if (!res.ok) throw new Error(`Art pack "${packId}" not found (${res.status}).`);
  const pack = await res.json();
  if (pack.format !== 2) throw new Error(`Art pack "${packId}" has format ${pack.format}; this module needs format 2.`);
  const keys = new Set();
  for (const t of pack.tiles ?? []) {
    if (!t.key || keys.has(`t:${t.key}`)) throw new Error(`Art pack "${packId}": missing or duplicate tile key "${t.key}".`);
    keys.add(`t:${t.key}`);
  }
  for (const l of pack.lights ?? []) {
    if (!l.key || keys.has(`l:${l.key}`)) throw new Error(`Art pack "${packId}": missing or duplicate light key "${l.key}".`);
    keys.add(`l:${l.key}`);
  }
  for (const s of pack.sounds ?? []) {
    if (!s.key || keys.has(`s:${s.key}`)) throw new Error(`Art pack "${packId}": missing or duplicate sound key "${s.key}".`);
    keys.add(`s:${s.key}`);
  }
  pack.base = base;
  registerDoorSounds(pack);
  cache.set(packId, pack);
  return pack;
}

/** The pack's door sounds as Foundry door sound sets ("rhq-<pack>-<key>"). Each client plays a door's sound when it opens or shuts. */
function registerDoorSounds(pack) {
  const path = (x) => [x].flat().map((f) => (f.startsWith("sounds/") ? f : pack.base + f));
  for (const [key, d] of Object.entries(pack.doorSounds ?? {})) {
    const set = { label: `RAVEN HQ: ${d.label ?? key}` };
    for (const i of ["open", "close", "lock", "unlock", "test"]) if (d[i]) set[i] = path(d[i]);
    CONFIG.Wall.doorSounds[`rhq-${pack.id}-${key}`] = set;
  }
}

export function clearPackCache() {
  cache.clear();
}
