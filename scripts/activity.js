import { MODULE_ID } from "./rules.js";
import { linkOf, isPrimaryGM, setActivity } from "./scene.js";
import { loadPack } from "./pack.js";
import { announce } from "./chat.js";

// Players switch a room's activity loop on and off; the primary GM's client makes the change.
const SOCKET = `module.${MODULE_ID}`;

export function registerActivitySocket() {
  game.socket.on(SOCKET, async (msg) => {
    if (msg?.type !== "activity" || !isPrimaryGM()) return;
    const scene = game.scenes.get(msg.sceneId);
    const user = game.users.get(msg.userId);
    if (!scene || !linkOf(scene) || !user) return;
    try { await setActivity(scene, msg.room, msg.on); } catch (err) { console.warn(MODULE_ID, err.message); }
  });
}

/** Toggle a room's activity from any client. Returns false when no GM is online to make the change. */
export async function toggleActivity(scene, room) {
  const on = !scene.flags?.[MODULE_ID]?.activity?.[room];
  if (game.user.isGM) await setActivity(scene, room, on);
  else {
    if (!game.users.some((u) => u.active && u.isGM)) { ui.notifications.info("A GM needs to be online for that."); return false; }
    game.socket.emit(SOCKET, { type: "activity", sceneId: scene.id, room, on, userId: game.user.id });
  }
  try {
    const a = ((await loadPack(linkOf(scene).pack)).activities ?? []).find((x) => x.key === room);
    if (a) announce(scene, "activity", on ? a.sayOn : a.sayOff);
  } catch { /* chat card is extra */ }
  return true;
}
