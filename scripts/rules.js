// Pure rules: no Foundry calls, so they can be tested on their own.
export const MODULE_ID = "raven-crew-hq";

/** Level of one improvement on an HQ. Same rule as Crew Tools 2.0.4 (hq-benefits.ts improvementLevel). */
export function improvementLevel(improvements, id) {
  const normalized = String(id).toLowerCase();
  let level = 0;
  for (const i of improvements ?? []) {
    const match = i.catalogId === id ||
      (!i.catalogId && String(i.name ?? "").toLowerCase().replace(/[^a-z]/g, "") === normalized);
    if (match) level = Math.max(level, i.level ?? 1);
  }
  return level;
}

/** Every Crew Tools catalog id the pack listens to. */
export function packSources(pack) {
  const ids = new Set();
  for (const e of [...(pack.tiles ?? []), ...(pack.lights ?? []), ...(pack.sounds ?? [])]) if (e.source) ids.add(e.source);
  return [...ids];
}

/** Level per catalog id for one HQ record. */
export function levelsFor(pack, improvements) {
  return Object.fromEntries(packSources(pack).map((id) => [id, improvementLevel(improvements, id)]));
}

export function inRange(entry, level) {
  return level >= (entry.min ?? 0) && (entry.max == null || level <= entry.max);
}

/**
 * What the scene should show for these levels.
 * ctx.mode: "normal" | "emergency" | "blackout". ctx.modules: ids of active modules (for tiles that need one).
 * Tiles: one tile per key; `src` is the picture to show, or null to show nothing (alpha 0, never "hidden").
 * Lights: on or off. Normal lights go out in an emergency or blackout; emergency lights only come on in an emergency.
 * Sounds: which loop a room plays, and whether it plays at all (silent in a blackout). ctx.activity: { room: true } for activity loops switched on.
 */
export function desired(pack, levels, ctx = {}) {
  const mode = ctx.mode ?? "normal";
  const modules = ctx.modules ?? null;
  const tiles = {};
  for (const t of pack.tiles ?? []) {
    const level = t.source ? (levels[t.source] ?? 0) : 0;
    const usable = !t.requires || !modules || modules.has(t.requires);
    const state = usable ? (t.states ?? []).find((s) => inRange(s, level)) : null;
    // An "image" tile shows a picture chosen per headquarters (e.g. the crew emblem); with none chosen it shows nothing.
    const src = !state ? null : t.image ? (ctx.images?.[t.image] ?? null) : state.src;
    tiles[t.key] = { src, alpha: state?.alpha ?? t.alpha ?? 1 };
  }
  const lights = {};
  for (const l of pack.lights ?? []) {
    const level = l.source ? (levels[l.source] ?? 0) : 0;
    const wanted = (l.mode ?? "normal") === mode;
    lights[l.key] = { on: wanted && inRange(l, level) };
  }
  // Room sounds: one looping sound per key, file chosen by level. A power cut silences everything.
  const sounds = {};
  for (const s of pack.sounds ?? []) {
    const level = s.source ? (levels[s.source] ?? 0) : 0;
    const state = (s.states ?? []).find((x) => inRange(x, level));
    // An activity loop (someone working in the room) plays only while that room's activity is switched on.
    const wanted = !s.activity || Boolean(ctx.activity?.[s.activity]);
    sounds[s.key] = { src: state?.src ?? null, on: Boolean(state) && wanted && mode !== "blackout" };
  }
  return { tiles, lights, sounds };
}

/** Scene darkness for a mode and time of day. The base is a basement: no daylight, but the house lights dim late at night. */
export function darknessFor(env = {}, mode = "normal", hour = null) {
  const base = env.darknessLevel ?? 0;
  if (mode === "blackout") return env.blackout ?? 0.97;
  if (mode === "emergency") return env.emergency ?? 0.85;
  if (hour == null) return base;
  const night = env.night ?? 0;
  let k = 0;                                  // 0 = day, 1 = deep night
  if (hour >= 23 || hour < 5) k = 1;
  else if (hour >= 21) k = (hour - 21) / 2;   // 21:00 to 23:00 dims
  else if (hour < 7) k = 1 - (hour - 5) / 2;  // 05:00 to 07:00 brightens
  return Math.min(1, Math.round((base + night * k) * 50) / 50);
}

/**
 * Facility vote tally. Each ballot: { first, second? }. First choice 2 points, second 1.
 * Returns rows sorted by points then first choices; `tied` marks rows level with the leader.
 */
export function tallyVote(choices, ballots) {
  const rows = new Map(choices.map((c) => [c.id, { id: c.id, label: c.label, points: 0, firsts: 0, seconds: 0 }]));
  for (const b of Object.values(ballots ?? {})) {
    if (rows.has(b?.first)) { rows.get(b.first).points += 2; rows.get(b.first).firsts += 1; }
    if (b?.second && b.second !== b.first && rows.has(b.second)) { rows.get(b.second).points += 1; rows.get(b.second).seconds += 1; }
  }
  const out = [...rows.values()].sort((a, b) => b.points - a.points || b.firsts - a.firsts || a.label.localeCompare(b.label));
  const top = out[0];
  for (const r of out) r.tied = Boolean(top) && top.points > 0 && r.points === top.points && r.firsts === top.firsts;
  if (out.filter((r) => r.tied).length === 1) out[0].winner = true;
  return out;
}

/** What the HQ could buy next: unbuilt rooms and available upgrades. */
export function voteCandidates(levels, names, maxLevel) {
  const out = [];
  for (const [id, level] of Object.entries(levels)) {
    if (level >= maxLevel(id)) continue;
    const name = names[id] ?? id;
    const label = id === "moraleBoost" ? `Morale Boost level ${level + 1}` : level === 0 ? `Build the ${name}` : `Upgrade the ${name}`;
    out.push({ id, label, level });
  }
  return out.sort((a, b) => a.label.localeCompare(b.label));
}
