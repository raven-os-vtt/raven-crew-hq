import { MODULE_ID } from "./rules.js";

// Named crews: a GM ticks the players once, names the group, and reuses it (per headquarters, for votes).
export function registerCrewSetting(onChange) {
  game.settings.register(MODULE_ID, "crews", { scope: "world", config: false, type: Object, default: {}, onChange });
}
export const crews = () => game.settings.get(MODULE_ID, "crews") ?? {};
export const crewList = () => Object.entries(crews()).map(([id, c]) => ({ id, name: c.name, userIds: c.userIds ?? [] })).sort((a, b) => a.name.localeCompare(b.name));
export const getCrew = (id) => (id && crews()[id] ? { id, ...crews()[id] } : null);

/** Create or change a crew (GM). Returns its id. */
export async function saveCrew({ id = null, name, userIds }) {
  if (!game.user.isGM) throw new Error("Only a GM can change crews.");
  const clean = String(name ?? "").trim();
  if (!clean) throw new Error("Give the crew a name.");
  const ids = [...new Set(userIds ?? [])].filter((u) => game.users.get(u) && !game.users.get(u).isGM);
  if (!ids.length) throw new Error("Tick at least one player.");
  const all = { ...crews() }; const key = id ?? foundry.utils.randomID();
  all[key] = { name: clean, userIds: ids };
  await game.settings.set(MODULE_ID, "crews", all);
  return key;
}
export async function deleteCrew(id) {
  if (!game.user.isGM) throw new Error("Only a GM can change crews.");
  const all = { ...crews() }; delete all[id];
  await game.settings.set(MODULE_ID, "crews", all);
}
