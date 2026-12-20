import { MODULE_ID } from "./rules.js";
import { loadPack } from "./pack.js";
import { linkOf, modeOf, isPrimaryGM } from "./scene.js";
import { announce } from "./chat.js";

// Things in a room players can click: a sound for everyone nearby (a random take, never the same twice in a row),
// something that switches on and off (car lift), whose state the GM's client keeps on the scene, or a padlock on a real door.
// Doors themselves (garage shutter, blast door, cells, cage gates) are Foundry doors with their own sound sets.
const SOCKET = `module.${MODULE_ID}`;
const lastTake = new Map();
const busyUntil = new Map();

export const levelOk = (scene, it) => {
  const level = it.source ? (scene.flags?.[MODULE_ID]?.levels?.[it.source] ?? 0) : 0;
  return level >= (it.min ?? 0) && (it.max == null || level <= it.max);
};

function pick(it) {
  const files = it.files ?? [];
  if (files.length < 2) return files[0];
  let i;
  do { i = Math.floor(Math.random() * files.length); } while (files[i] === lastTake.get(it.key));
  return files[i];
}

function emit(scene, pack, it, file) {
  // Everyone on the scene gets it; Foundry's own wall and distance rules decide who hears it.
  // Not awaited: on a client whose browser hasn't allowed sound yet, local playback waits for a click,
  // but the message to the other players has already gone out.
  const p = scene.flags?.[MODULE_ID]?.spots?.[`int-${it.key}`] ?? it;     // follows the button if the GM moved it
  canvas.sounds.emitAtPosition(pack.base + file, { x: p.x, y: p.y, elevation: 0 }, it.radius ?? 12,
    { volume: it.volume ?? 0.7, walls: true, easing: true }).catch((err) => console.warn(MODULE_ID, "sound", err));
}

/** A click on an interactable (any user). */
export async function interact(scene, key) {
  const link = linkOf(scene); if (!link) return;
  const pack = await loadPack(link.pack);
  const it = (pack.interactables ?? []).find((x) => x.key === key);
  if (!it || !levelOk(scene, it)) return;
  if (it.power && modeOf(scene) === "blackout") { ui.notifications.info("No power."); return; }
  if (Date.now() < (busyUntil.get(key) ?? 0)) return;                   // let the last one finish
  busyUntil.set(key, Date.now() + 1500);
  if (it.kind === "lock") {
    if (game.user.isGM) return padlock(scene, it);
    if (!game.users.some((u) => u.active && u.isGM)) { ui.notifications.info("A GM needs to be online for that."); return; }
    game.socket.emit(SOCKET, { type: "lock", sceneId: scene.id, key, userId: game.user.id });
    return;
  }
  if (it.kind === "toggle") {
    const opening = !scene.flags?.[MODULE_ID]?.toggles?.[it.key];
    const line = it.say?.[opening ? 0 : 1];
    if (game.user.isGM) { announce(scene, "toggle", line ? [line] : []); return flip(scene, pack, it); }
    if (!game.users.some((u) => u.active && u.isGM)) { ui.notifications.info("A GM needs to be online for that."); return; }
    game.socket.emit(SOCKET, { type: "toggle", sceneId: scene.id, key, userId: game.user.id });
    announce(scene, "toggle", line ? [line] : []);
    return;
  }
  announce(scene, "oneshot", it.say);
  const file = pick(it); lastTake.set(key, file);
  return emit(scene, pack, it, file);
}

/** GM: flip an open/shut thing, play its open or shut sound for everyone. Sound only: doors and walls don't change. */
async function flip(scene, pack, it) {
  const open = !scene.flags?.[MODULE_ID]?.toggles?.[it.key];
  await scene.update({ [`flags.${MODULE_ID}.toggles.${it.key}`]: open });
  return emit(scene, pack, it, it.files[open ? 0 : 1] ?? it.files[0]);
}

/** The door a lock button works on (a wall with the same key), or null. */
export const lockDoor = (scene, it) => scene.walls.find((w) => w.door === 1 && w.flags?.[MODULE_ID]?.key === it.door) ?? null;

/** GM: lock the door (shutting it if open) or unlock it. Foundry plays the door's lock or unlock sound for everyone. */
async function padlock(scene, it) {
  const w = lockDoor(scene, it);
  if (!w) return;
  return w.update({ ds: w.ds === 2 ? 0 : 2 });
}

export function registerInteractSocket() {
  game.socket.on(SOCKET, async (msg) => {
    if (!["toggle", "lock"].includes(msg?.type) || !isPrimaryGM()) return;
    const scene = game.scenes.get(msg.sceneId); const link = linkOf(scene);
    if (!link || !game.users.get(msg.userId)) return;
    try {
      const pack = await loadPack(link.pack);
      if (msg.type === "lock") {
        const it = (pack.interactables ?? []).find((x) => x.key === msg.key && x.kind === "lock");
        if (it && levelOk(scene, it)) await padlock(scene, it);
        return;
      }
      const it = (pack.interactables ?? []).find((x) => x.key === msg.key && x.kind === "toggle");
      if (!it || !levelOk(scene, it) || (it.power && modeOf(scene) === "blackout")) return;
      await flip(scene, pack, it);
    } catch (err) { console.warn(MODULE_ID, err.message); }
  });
}
