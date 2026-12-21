import { MODULE_ID, levelsFor, desired, darknessFor } from "./rules.js";
import { loadPack } from "./pack.js";

const CT = "pneuma-crewtools";

/** The one client that does the HQ's shared work: Foundry's own pick (active GM with the highest role, so Paul before an AGM). */
export function isPrimaryGM() {
  return game.users?.activeGM?.isSelf === true;
}

export function linkOf(scene) {
  const f = scene?.flags?.[MODULE_ID];
  return f?.pack && f?.hqActorId ? f : null;
}

export function linkedScenes() {
  return game.scenes.filter((s) => linkOf(s));
}

/** Read one HQ from Crew Tools. Returns null (never throws) when it can't be read. */
export function readHq(hqActorId) {
  const api = game.modules.get(CT)?.active ? game.modules.get(CT).api : null;
  const state = api?.headquarters?.getState?.(false);
  if (!state || !Array.isArray(state.headquarters)) return null;
  return state.headquarters.find((h) => h.actorId === hqActorId || h.id === hqActorId) ?? null;
}

/**
 * Does Crew Tools still look the way this module reads it? Returns a list of problems (empty = fine).
 * Checked: the API call we use, the shape of each headquarters and improvement, and the "Headquarters" journal whose page
 * changes tell us to sync. Pneuma updates often; this turns a silent "map stopped following" into a plain GM warning.
 */
export function crewToolsCheck() {
  const mod = game.modules.get(CT);
  if (!mod?.active) return ["Crew Tools is not active."];
  const out = [];
  const get = mod.api?.headquarters?.getState;
  if (typeof get !== "function") return [`Crew Tools ${mod.version}: api.headquarters.getState is missing.`];
  let state;
  try { state = get(false); } catch (err) { return [`Crew Tools ${mod.version}: getState failed (${err.message}).`]; }
  if (!state || !Array.isArray(state.headquarters)) return [`Crew Tools ${mod.version}: getState no longer returns a headquarters list.`];
  for (const h of state.headquarters) {
    if (typeof (h.actorId ?? h.id) !== "string") out.push("a headquarters has no actor id");
    if (!Array.isArray(h.improvements)) out.push(`"${h.name ?? "?"}" has no improvements list`);
    else for (const i of h.improvements) {
      if (typeof i.name !== "string" && typeof i.catalogId !== "string") out.push(`"${h.name}" has an improvement with neither name nor catalogId`);
      if (i.level != null && typeof i.level !== "number") out.push(`"${h.name}": improvement level is not a number`);
    }
  }
  const journal = game.journal?.find((j) => j.flags?.[CT]?.headquarters);
  if (state.headquarters.length && !journal) out.push("the \"Headquarters\" journal (flag headquarters) is gone, so the map won't follow purchases by itself");
  else if (journal && state.headquarters.length && !journal.pages.some((p) => p.flags?.[CT]?.recordKey === "hq")) out.push("no Headquarters page has recordKey \"hq\", so the map won't follow purchases by itself");
  return [...new Set(out)].map((p) => `Crew Tools ${mod.version}: ${p}.`);
}

let warned = false;
function warnOnce(message) {
  if (warned) return;
  warned = true;
  if (game.user?.isGM) ui.notifications.warn(`RAVEN//OS HQ: ${message}`);
  console.warn(`${MODULE_ID} | ${message}`);
}

const managed = (doc) => doc.flags?.[MODULE_ID]?.key;
const srcOf = (pack, src) => (/^(modules|systems|worlds|https?:)/.test(src) ? src : pack.base + src);
const activeModules = () => new Set(game.modules.filter((m) => m.active).map((m) => m.id));
/** The emblem pictures chosen for this HQ: { floor, entry } paths, or {} for none. */
export function emblemImages(scene, pack) {
  const e = scene?.flags?.[MODULE_ID]?.emblem;
  if (!e || e.id === "none") return {};
  if (e.id === "custom") return e.src ? { floor: e.src, entry: e.src } : {};
  const preset = (pack.emblems ?? []).find((p) => p.id === e.id);
  return preset ? { floor: preset.floor, entry: preset.entry } : {};
}
export const modeOf = (scene) => scene.flags?.[MODULE_ID]?.mode ?? "normal";
const hourNow = () => { const c = game.time?.components; return c ? c.hour + (c.minute ?? 0) / 60 : null; };

/** The darkness an HQ scene should have right now. */
export function targetDarkness(scene, pack) {
  const f = scene.flags[MODULE_ID];
  return darknessFor(pack.environment, modeOf(scene), f.dayNight === false ? null : hourNow());
}

function tileData(pack, t, w) {
  const first = t.states?.[0]?.src;
  const src = srcOf(pack, w.src ?? (t.requires || t.image ? "blank.webp" : first));
  const video = /\.(webm|mp4)$/i.test(src) ? { video: { loop: true, autoplay: true, volume: 0 } } : {};
  return { x: t.rect[0], y: t.rect[1], width: t.rect[2], height: t.rect[3], sort: t.sort ?? 0, locked: true,
    alpha: w.src ? w.alpha : 0, texture: { src, ...(t.image ? { fit: "contain" } : {}) }, ...video, flags: { [MODULE_ID]: { key: t.key, pack: pack.id } } };
}
function lightData(pack, l, w) {
  return { x: l.x, y: l.y, walls: true, hidden: !w.on,
    config: { dim: l.config.dim, bright: l.config.bright ?? 0, color: l.config.color, alpha: l.config.alpha ?? 0.3,
      animation: { type: l.config.animation?.type ?? null, speed: l.config.animation?.speed ?? 5, intensity: l.config.animation?.intensity ?? 5 } },
    flags: { [MODULE_ID]: { key: l.key, pack: pack.id } } };
}

function soundData(pack, s, w) {
  const first = s.states?.[0]?.src;
  return { x: s.x, y: s.y, radius: s.radius, path: srcOf(pack, w?.src ?? first), repeat: true, volume: s.volume ?? 0.5,
    walls: s.walls ?? true, easing: s.easing ?? true, hidden: !(w?.on ?? false),
    darkness: { min: s.darkness?.min ?? 0, max: s.darkness?.max ?? 1 },
    flags: { [MODULE_ID]: { key: s.key, pack: pack.id } } };
}

/**
 * Bring one linked scene in line with Crew Tools (or with preview levels).
 * Changes only: tile picture + alpha, light on/off, room sound file + on/off, darkness, and the lock on doors of unbuilt rooms.
 * Only on documents this module created. Fail closed: if anything doesn't add up, change nothing.
 */
export async function syncScene(scene, { levels = null, quiet = true } = {}) {
  const link = linkOf(scene);
  if (!link) return { ok: false, reason: "not-linked" };
  if (!game.user.isGM) return { ok: false, reason: "not-gm" };
  let pack;
  try { pack = await loadPack(link.pack); } catch (err) { warnOnce(err.message); return { ok: false, reason: "pack" }; }

  const preview = levels ?? link.preview ?? null;
  let use = preview;
  if (!use) {
    const hq = readHq(link.hqActorId);
    if (!hq) { warnOnce("Crew Tools HQ not found; the HQ map was left as it is."); return { ok: false, reason: "no-hq" }; }
    use = levelsFor(pack, hq.improvements);
  }
  const want = desired(pack, use, { mode: modeOf(scene), modules: activeModules(), images: emblemImages(scene, pack), activity: link.activity ?? {} });

  // Every pack key must have exactly one document on the scene.
  const tiles = new Map(), lights = new Map();
  for (const t of scene.tiles) { const k = managed(t); if (!k) continue; if (tiles.has(k)) { warnOnce(`Duplicate HQ tile "${k}"; map left as it is. Use "Update map" in the HQ Map window.`); return { ok: false, reason: "duplicate" }; } tiles.set(k, t); }
  for (const l of scene.lights) { const k = managed(l); if (!k) continue; if (lights.has(k)) { warnOnce(`Duplicate HQ light "${k}"; map left as it is. Use "Update map" in the HQ Map window.`); return { ok: false, reason: "duplicate" }; } lights.set(k, l); }
  const sounds = new Map();
  for (const s of scene.sounds) { const k = managed(s); if (!k) continue; if (sounds.has(k)) { warnOnce(`Duplicate HQ sound "${k}"; map left as it is. Use "Update map" in the HQ Map window.`); return { ok: false, reason: "duplicate" }; } sounds.set(k, s); }
  const missing = [...Object.keys(want.tiles).filter((k) => !tiles.has(k)), ...Object.keys(want.lights).filter((k) => !lights.has(k)), ...Object.keys(want.sounds).filter((k) => !sounds.has(k))];
  if (missing.length) { warnOnce(`The HQ map is missing ${missing.length} piece(s) from its art pack; it was left as it is. Use "Update map" in the HQ Map window.`); return { ok: false, reason: "missing", missing }; }

  const tileUpdates = [];
  for (const [key, w] of Object.entries(want.tiles)) {
    const doc = tiles.get(key);
    const u = { _id: doc.id };
    if (w.src) {
      const src = srcOf(pack, w.src);
      if (doc.texture.src !== src) u["texture.src"] = src;
      if (Math.abs(doc.alpha - w.alpha) > 0.001) u.alpha = w.alpha;
    } else if (doc.alpha !== 0) u.alpha = 0;
    if (doc.hidden) u.hidden = false;
    if (Object.keys(u).length > 1) tileUpdates.push(u);
  }
  const lightUpdates = [];
  for (const [key, w] of Object.entries(want.lights)) {
    const doc = lights.get(key);
    if (doc.hidden === w.on) lightUpdates.push({ _id: doc.id, hidden: !w.on });
  }
  const soundUpdates = [];
  for (const [key, w] of Object.entries(want.sounds)) {
    const doc = sounds.get(key); const u = { _id: doc.id };
    if (w.src && doc.path !== srcOf(pack, w.src)) u.path = srcOf(pack, w.src);
    if (doc.hidden === w.on) u.hidden = !w.on;
    if (Object.keys(u).length > 1) soundUpdates.push(u);
  }
  // Walls that come with a room level (cell bars) switch on and off with it.
  // Doors of unbuilt rooms are locked; they unlock when the room is built. A door the GM unlocked by hand stays unlocked.
  const wallUpdates = [];
  for (const wall of scene.walls) {
    const f = wall.flags?.[MODULE_ID];
    if (!f) continue;
    const u = {};
    if (f.min != null && f.on) {
      const want = (use[f.room] ?? 0) >= f.min ? f.on : WALL_OFF;
      for (const k of WALL_KEYS) if (wall[k] !== want[k]) u[k] = want[k];
      if (!want.door && wall.ds === 1) u.ds = 0;
    }
    if (f.room && (u.door ?? wall.door) === 1) {
      const built = (use[f.room] ?? 0) > 0;
      if (!built && !f.autoLocked) Object.assign(u, { ds: 2, [`flags.${MODULE_ID}.autoLocked`]: true });
      else if (built && f.autoLocked) Object.assign(u, wall.ds === 2 && f.powerHeld == null ? { ds: 0 } : {}, { [`flags.${MODULE_ID}.autoLocked`]: false });
    }
    if (Object.keys(u).length) wallUpdates.push({ _id: wall.id, ...u });
  }

  // Load new pictures first so rooms don't flash empty while they change.
  const load = foundry.canvas?.loadTexture ?? globalThis.loadTexture;
  if (load) await Promise.allSettled(tileUpdates.filter((u) => u["texture.src"] && !/\.(webm|mp4)$/i.test(u["texture.src"])).map((u) => load(u["texture.src"])));

  if (tileUpdates.length) await scene.updateEmbeddedDocuments("Tile", tileUpdates);
  if (lightUpdates.length) await scene.updateEmbeddedDocuments("AmbientLight", lightUpdates);
  if (wallUpdates.length) await scene.updateEmbeddedDocuments("Wall", wallUpdates);
  if (soundUpdates.length) await scene.updateEmbeddedDocuments("AmbientSound", soundUpdates);
  // Players can't read Crew Tools, so the levels the map shows are kept on the scene for their room details and activity buttons.
  if (JSON.stringify(link.levels ?? null) !== JSON.stringify(use)) await scene.update({ [`flags.${MODULE_ID}.-=levels`]: null }).then(() => scene.update({ [`flags.${MODULE_ID}.levels`]: use }));
  const dark = targetDarkness(scene, pack);
  if (Math.abs(scene.environment.darknessLevel - dark) > 0.005) await scene.update({ "environment.darknessLevel": dark }, { animateDarkness: 1500 });
  warned = false;
  const result = { ok: true, tiles: tileUpdates.length, lights: lightUpdates.length, doors: wallUpdates.length, sounds: soundUpdates.length, levels: use, preview: Boolean(preview) };
  if (!quiet) ui.notifications.info(`RAVEN//OS HQ: map synced (${result.tiles} room pictures, ${result.lights} lights changed).`);
  return result;
}

// "terrain" = chain-link fence: blocks movement, only limits sight, light and sound. "bars" = cell bars: block movement only.
const SENSES = { terrain: { sight: 10, light: 10, sound: 10, move: 20 }, bars: { sight: 0, light: 0, sound: 0, move: 20 } };
const WALL_OFF = { door: 0, sight: 0, light: 0, sound: 0, move: 0 };
const WALL_KEYS = Object.keys(WALL_OFF);
/** Door sound set name in CONFIG.Wall.doorSounds: "rhq:<key>" = the pack's own set, anything else = one of Foundry's. */
export const doorSoundKey = (pack, s) => (s?.startsWith("rhq:") ? `rhq-${pack.id}-${s.slice(4)}` : s);

/**
 * Wall documents for a pack. Optional 8th field: { sound, key, power, min }. A wall with "min" (cell bars) only exists
 * in the art from that room level; below it the wall is switched off (no door, blocks nothing) and syncScene switches it on.
 */
function wallData(pack, levels = {}) {
  return pack.walls.map(([x0, y0, x1, y1, door, kind, room, meta = {}]) => {
    const on = { door: door ? 1 : 0, sight: 20, light: 20, sound: 20, move: 20, ...(SENSES[kind] ?? {}) };
    const active = meta.min == null || (levels[room] ?? 0) >= meta.min;
    return {
      c: [x0, y0, x1, y1], ...(active ? on : WALL_OFF),
      ...(meta.sound ? { doorSound: doorSoundKey(pack, meta.sound) } : {}),
      flags: { [MODULE_ID]: { pack: pack.id, ...(room ? { room } : {}), ...(meta.key ? { key: meta.key } : {}),
        ...(meta.power ? { power: true } : {}), ...(meta.min != null ? { min: meta.min, on } : {}) } },
    };
  });
}

/** Power cut: doors marked "power" (garage shutter, blast door) lock and remember how they were; power back: they go back (GM). */
async function powerDoors(scene, cut) {
  const ups = [];
  for (const w of scene.walls) {
    const f = w.flags?.[MODULE_ID];
    if (!f?.power || w.door !== 1) continue;
    if (cut && w.ds !== 2 && f.powerHeld == null) ups.push({ _id: w.id, ds: 2, [`flags.${MODULE_ID}.powerHeld`]: w.ds });
    else if (!cut && f.powerHeld != null) ups.push({ _id: w.id, ds: f.autoLocked ? 2 : f.powerHeld, [`flags.${MODULE_ID}.-=powerHeld`]: null });
  }
  if (ups.length) await scene.updateEmbeddedDocuments("Wall", ups);
  return ups.length;
}

/** Replace this module's walls and doors on an HQ scene with the pack's (GM). Walls the GM drew by hand are left alone. */
export async function rebuildWalls(scene) {
  const link = linkOf(scene);
  if (!link) throw new Error("This scene is not an HQ scene.");
  const pack = await loadPack(link.pack);
  const old = scene.walls.filter((w) => w.flags?.[MODULE_ID]).map((w) => w.id);
  if (old.length) await scene.deleteEmbeddedDocuments("Wall", old);
  const made = await scene.createEmbeddedDocuments("Wall", wallData(pack, link.levels ?? {}));
  return { removed: old.length, created: made.length };
}

/** Set the scene's darkness and global light to the pack's values for the current mode and hour (GM). */
export async function applyEnvironment(scene) {
  const link = linkOf(scene);
  if (!link) throw new Error("This scene is not an HQ scene.");
  const pack = await loadPack(link.pack);
  return scene.update({ environment: { darknessLevel: targetDarkness(scene, pack), globalLight: { enabled: pack.environment?.globalLight ?? true } } });
}

/**
 * Bring an existing HQ scene up to its art pack after the pack changed (GM): adds missing pieces, removes ones the pack dropped,
 * resets this module's lights, tile positions, walls and doors. Hand-made walls, lights, tiles and tokens are left alone.
 */
export async function upgradeScene(scene) {
  const link = linkOf(scene);
  if (!link) throw new Error("This scene is not an HQ scene.");
  const pack = await loadPack(link.pack);
  const off = { src: null, alpha: 1 };
  const tKeys = new Map(pack.tiles.map((t) => [t.key, t])), lKeys = new Map(pack.lights.map((l) => [l.key, l]));
  const sKeys = new Map((pack.sounds ?? []).map((s) => [s.key, s]));
  const out = { tilesAdded: 0, tilesRemoved: 0, lightsAdded: 0, lightsRemoved: 0 };
  const seenT = new Set(), seenL = new Set(), delT = [], delL = [], updT = [], updL = [];
  for (const d of scene.tiles) { const k = managed(d); if (!k) continue; if (!tKeys.has(k) || seenT.has(k)) delT.push(d.id); else { seenT.add(k); const t = tKeys.get(k); updT.push({ _id: d.id, x: t.rect[0], y: t.rect[1], width: t.rect[2], height: t.rect[3], sort: t.sort ?? 0, ...(t.image ? { "texture.fit": "contain" } : {}) }); } }
  for (const d of scene.lights) { const k = managed(d); if (!k) continue; if (!lKeys.has(k) || seenL.has(k)) delL.push(d.id); else { seenL.add(k); const l = lightData(pack, lKeys.get(k), { on: !d.hidden }); updL.push({ _id: d.id, x: l.x, y: l.y, config: l.config }); } }
  const seenS = new Set(), delS = [], updS = [];
  for (const d of scene.sounds) { const k = managed(d); if (!k) continue; if (!sKeys.has(k) || seenS.has(k)) delS.push(d.id); else { seenS.add(k); const s = soundData(pack, sKeys.get(k), { on: !d.hidden }); updS.push({ _id: d.id, x: s.x, y: s.y, radius: s.radius, volume: s.volume, walls: s.walls, easing: s.easing, darkness: s.darkness, repeat: true }); } }
  if (delS.length) await scene.deleteEmbeddedDocuments("AmbientSound", delS);
  if (updS.length) await scene.updateEmbeddedDocuments("AmbientSound", updS);
  const newS = (pack.sounds ?? []).filter((s) => !seenS.has(s.key)).map((s) => soundData(pack, s, { on: false }));
  if (newS.length) await scene.createEmbeddedDocuments("AmbientSound", newS);
  Object.assign(out, { soundsAdded: newS.length, soundsRemoved: delS.length });
  if (delT.length) await scene.deleteEmbeddedDocuments("Tile", delT);
  if (delL.length) await scene.deleteEmbeddedDocuments("AmbientLight", delL);
  if (updT.length) await scene.updateEmbeddedDocuments("Tile", updT);
  if (updL.length) await scene.updateEmbeddedDocuments("AmbientLight", updL);
  const newT = pack.tiles.filter((t) => !seenT.has(t.key)).map((t) => tileData(pack, t, off));
  const newL = pack.lights.filter((l) => !seenL.has(l.key)).map((l) => lightData(pack, l, { on: false }));
  if (newT.length) await scene.createEmbeddedDocuments("Tile", newT);
  if (newL.length) await scene.createEmbeddedDocuments("AmbientLight", newL);
  Object.assign(out, { tilesAdded: newT.length, tilesRemoved: delT.length, lightsAdded: newL.length, lightsRemoved: delL.length });
  out.walls = await rebuildWalls(scene);
  await scene.update({ [`flags.${MODULE_ID}.packVersion`]: pack.version, "environment.globalLight.enabled": pack.environment?.globalLight ?? true });
  out.sync = await syncScene(scene);
  return out;
}

/** Choose this HQ's emblem (GM): { id: "none" }, { id: "<preset id>" } or { id: "custom", src: "<image path>" }. */
export async function setEmblem(scene, emblem) {
  if (!linkOf(scene)) throw new Error("This scene is not an HQ scene.");
  await scene.update({ [`flags.${MODULE_ID}.-=emblem`]: null });
  await scene.update({ [`flags.${MODULE_ID}.emblem`]: emblem });
  return syncScene(scene);
}

/** Put every HQ button back where the art pack places it (undo the GM's drags). */
export async function resetSpots(scene) {
  if (!linkOf(scene)) throw new Error("This scene is not an HQ scene.");
  await scene.update({ [`flags.${MODULE_ID}.-=spots`]: null });
}

/** Switch a room's activity loop on or off (GM; players ask through the socket). Refused for rooms not built yet. */
export async function setActivity(scene, room, on) {
  const link = linkOf(scene);
  if (!link) throw new Error("This scene is not an HQ scene.");
  const pack = await loadPack(link.pack);
  const act = (pack.activities ?? []).find((a) => a.key === room);
  if (!act) throw new Error(`No activity for "${room}".`);
  if (on && (link.levels?.[act.source] ?? 0) < (act.min ?? 1)) throw new Error("That room isn't built yet.");
  await scene.update({ [`flags.${MODULE_ID}.activity.${room}`]: Boolean(on) });
  return syncScene(scene);
}

/** Power state of the base: "normal", "emergency" (red beacons only) or "blackout" (GM). */
export async function setMode(scene, mode) {
  if (!["normal", "emergency", "blackout"].includes(mode)) throw new Error("Unknown mode.");
  const before = modeOf(scene);
  await scene.update({ [`flags.${MODULE_ID}.mode`]: mode });
  // Cutting or restoring power: everyone on the map hears the breaker, then the lights and room sounds follow.
  if ((before === "blackout") !== (mode === "blackout")) {
    try {
      const pack = await loadPack(linkOf(scene).pack); const p = pack.power;
      if (p?.sound && canvas.scene?.id === scene.id) {
        canvas.sounds.emitAtPosition(srcOf(pack, p.sound), { x: p.x, y: p.y }, p.radius ?? 100, { volume: p.volume ?? 0.8, walls: false, easing: false, gmAlways: true });
        await new Promise((r) => setTimeout(r, p.delayMs ?? 600));
      }
    } catch (err) { console.warn(MODULE_ID, err); }
  }
  const out = await syncScene(scene);
  if ((before === "blackout") !== (mode === "blackout")) out.powerDoors = await powerDoors(scene, mode === "blackout");
  return out;
}
/** Alarm sound on or off for everyone on the scene (GM). */
export async function setAlarm(scene, on) {
  return scene.update({ [`flags.${MODULE_ID}.alarm`]: Boolean(on) });
}
/** Dim the base late at night by the in-game clock, or not (GM). */
export async function setDayNight(scene, on) {
  await scene.update({ [`flags.${MODULE_ID}.dayNight`]: Boolean(on) });
  return syncScene(scene);
}
/** In-game time moved: adjust darkness on HQ scenes if the hour calls for it (primary GM only). */
export async function onWorldTime() {
  if (!isPrimaryGM()) return;
  for (const scene of linkedScenes()) {
    try {
      const pack = await loadPack(linkOf(scene).pack);
      const dark = targetDarkness(scene, pack);
      if (Math.abs(scene.environment.darknessLevel - dark) > 0.005) await scene.update({ "environment.darknessLevel": dark }, { animateDarkness: 3000 });
    } catch (err) { console.warn(MODULE_ID, err); }
  }
}

/** Build a new scene from an art pack and link it to a Crew Tools HQ. Creates one scene; touches nothing else. */
export async function buildScene({ packId = "last-haiku", hqActorId, name, emblem = { id: "none" } } = {}) {
  if (!game.user.isGM) throw new Error("Only a GM can build the HQ scene.");
  const pack = await loadPack(packId);
  const hq = readHq(hqActorId);
  if (!hq) throw new Error("That Crew Tools HQ was not found.");
  if (linkedScenes().some((s) => linkOf(s).hqActorId === hq.actorId)) throw new Error("This HQ already has a linked scene.");
  const startLevels = levelsFor(pack, hq.improvements);
  const want = desired(pack, startLevels, { mode: "normal", modules: activeModules(), images: emblemImages({ flags: { [MODULE_ID]: { emblem } } }, pack) });
  const env = pack.environment ?? {};
  const tiles = pack.tiles.map((t) => tileData(pack, t, want.tiles[t.key]));
  const lights = pack.lights.map((l) => lightData(pack, l, want.lights[l.key]));
  const walls = wallData(pack, startLevels);
  const sounds = (pack.sounds ?? []).map((s) => soundData(pack, s, want.sounds[s.key]));

  // Indoor scene: keep the Night City weather module's rain and clouds off it (same flag the old HQ scene carries).
  const indoor = game.modules.get("simple-weather-night-city")?.active ? { "simple-weather-night-city": { "swr-fxActive": false } } : {};

  return Scene.implementation.create({
    name: name ?? `${hq.name} — HQ`,
    width: pack.width, height: pack.height, padding: 0, backgroundColor: "#0a0a0c",
    grid: { type: 1, size: pack.grid.size, distance: pack.grid.distance, units: pack.grid.units, alpha: 0.12 },
    tokenVision: env.tokenVision ?? false, fog: { exploration: env.fogExploration ?? false },
    environment: { darknessLevel: darknessFor(env, "normal", hourNow()), globalLight: { enabled: env.globalLight ?? true } },
    navigation: false,
    tiles, lights, walls, sounds,
    flags: { ...indoor, [MODULE_ID]: { pack: pack.id, packVersion: pack.version, hqActorId: hq.actorId, links: {}, mode: "normal", dayNight: true, emblem } },
  });
}

/** Preview any levels without buying (GM). Pass null to go back to the real levels. */
export async function previewLevels(scene, levels) {
  if (!linkOf(scene)) throw new Error("This scene is not an HQ scene.");
  await scene.update({ [`flags.${MODULE_ID}.preview`]: levels ?? null });
  return syncScene(scene);
}

/** Point a click spot (e.g. "stairs") at another scene. Pass null to clear. */
export async function setLink(scene, key, targetSceneId) {
  if (!linkOf(scene)) throw new Error("This scene is not an HQ scene.");
  if (targetSceneId && !game.scenes.get(targetSceneId)) throw new Error("That scene does not exist.");
  // A new destination forgets where the old scene's return button sat.
  return scene.update({ [`flags.${MODULE_ID}.links.${key}`]: targetSceneId ?? null, [`flags.${MODULE_ID}.returns.-=${key}`]: null });
}

/** Crew Tools saved an HQ page: sync the scenes linked to that HQ (primary GM only, debounced). */
let timer = null;
export function onHqPageChange(page) {
  const f = page?.flags?.[CT];
  if (f?.recordKey !== "hq" || !f.hqActorId) return;
  if (!isPrimaryGM()) return;
  clearTimeout(timer);
  timer = setTimeout(() => {
    for (const s of linkedScenes()) if (linkOf(s).hqActorId === f.hqActorId) syncScene(s).catch((e) => console.error(MODULE_ID, e));
  }, 250);
}
