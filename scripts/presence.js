import { MODULE_ID } from "./rules.js";
import { loadPack } from "./pack.js";
import { linkOf, linkedScenes, isPrimaryGM } from "./scene.js";
import { getCrew } from "./crews.js";

// Enter / Leave base: a player puts their own character's token into the HQ at the arrival point, or takes it out.
// Players who may create / delete tokens (Foundry's "Create New Tokens" / "Delete Own Tokens" permissions; on in our world)
// do it themselves. Otherwise the primary GM's client does it (socket), and then a GM must be online.
// Never a second token: if the character already has a token in this base, Enter just takes you to it.
const SOCKET = `module.${MODULE_ID}`;
const note = (msg) => { ui.notifications.info(msg); return false; };
const gmOnline = () => game.users.some((u) => u.active && u.isGM);

/** True if this user may use this HQ: any player when the HQ has no crew, otherwise its crew (GMs always). */
export function canUseBase(scene, user = game.user) {
  const link = linkOf(scene);
  if (!link) return false;
  if (user.isGM) return true;
  const crew = getCrew(link.crewId);
  return !crew || (crew.userIds ?? []).includes(user.id);
}

/** The user's own character token on this scene, if any. */
export const tokenOf = (scene, actor) => (actor ? scene.tokens.find((t) => t.actorId === actor.id) ?? null : null);

/** The HQ this player uses: the scene being viewed if it is one they may use, else the first one their crew has. */
export function myBase() {
  if (canvas.scene && linkOf(canvas.scene) && canUseBase(canvas.scene)) return canvas.scene;
  const all = linkedScenes().filter((s) => canUseBase(s));
  return all.find((s) => getCrew(linkOf(s).crewId)) ?? all[0] ?? null;
}

/** Where people arrive (scene px): a GM-dragged spot wins over the art pack's. */
export function arrivalOf(scene, pack) {
  const a = pack.arrival; if (!a) return null;
  const spot = linkOf(scene)?.spots?.["hot-arrival"];
  return { ...a, x: spot?.x ?? a.x, y: spot?.y ?? a.y };
}

export async function enterBase(scene = myBase()) {
  if (!scene) return note("You don't have a base to go to.");
  const actor = game.user.character;
  if (!actor) return note("You need a character assigned to you first (Player Configuration).");
  if (!canUseBase(scene)) return note("This base belongs to another crew.");
  if (!tokenOf(scene, actor)) {
    if (game.user.isGM || game.user.can("TOKEN_CREATE")) await placeToken(scene, actor);
    else if (!gmOnline()) return note("A GM needs to be online for that.");
    else game.socket.emit(SOCKET, { type: "enter", sceneId: scene.id, actorId: actor.id, userId: game.user.id });
  }
  if (canvas.scene !== scene) await scene.view();
  // Wait (up to 4 s) for the token, then select it and look at it.
  for (let i = 0; i < 20; i++) {
    const t = canvas.scene === scene ? tokenOf(scene, actor)?.object : null;
    if (t) { t.control({ releaseOthers: true }); canvas.animatePan({ x: t.center.x, y: t.center.y, duration: 400 }); return true; }
    await new Promise((r) => setTimeout(r, 200));
  }
  return true;
}

export async function leaveBase(scene = myBase()) {
  const actor = game.user.character;
  const tok = scene && actor ? tokenOf(scene, actor) : null;
  if (!tok) return note("Your character isn't in the base.");
  if (game.user.isGM || game.user.can("TOKEN_DELETE")) { await tok.delete(); return true; }
  if (!gmOnline()) return note("A GM needs to be online for that.");
  game.socket.emit(SOCKET, { type: "leave", sceneId: scene.id, actorId: actor.id, userId: game.user.id });
  return true;
}

/** Does the straight line a→b cross a wall that blocks movement (closed doors count)? Works on any scene, not just the one on screen. */
function blocked(scene, a, b) {
  for (const w of scene.walls) {
    if (!w.move || (w.door && w.ds === 1)) continue;
    const [x0, y0, x1, y1] = w.c;
    if (foundry.utils.lineSegmentIntersects(a, b, { x: x0, y: y0 }, { x: x1, y: y1 })) return true;
  }
  return false;
}

/** The free grid square nearest the arrival point, inside the arrival area, reachable from it in a straight line. */
function freeSpot(scene, arrival) {
  const g = scene.grid.size;
  const [ax, ay, aw, ah] = arrival.area ?? [arrival.x - 2 * g, arrival.y - 2 * g, 4 * g, 4 * g];
  const inside = (x, y, [rx, ry, rw, rh]) => x >= rx && x < rx + rw && y >= ry && y < ry + rh;
  const taken = (x, y) => scene.tokens.some((t) => x >= t.x && x < t.x + t.width * g && y >= t.y && y < t.y + t.height * g);
  const start = { x: Math.floor(arrival.x / g), y: Math.floor(arrival.y / g) };
  for (let r = 0; r < 8; r++) {
    for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const cx = (start.x + dx) * g + g / 2, cy = (start.y + dy) * g + g / 2;
      if (!inside(cx, cy, [ax, ay, aw, ah]) || (arrival.avoid ?? []).some((z) => inside(cx, cy, z))) continue;
      if (taken(cx, cy) || blocked(scene, { x: arrival.x, y: arrival.y }, { x: cx, y: cy })) continue;
      return { x: cx - g / 2, y: cy - g / 2 };
    }
  }
  return { x: start.x * g, y: start.y * g };
}

/** GM: put the actor's token at the HQ's arrival point (unless it is already there). */
async function placeToken(scene, actor) {
  if (tokenOf(scene, actor)) return;
  const pack = await loadPack(linkOf(scene).pack);
  const arrival = arrivalOf(scene, pack) ?? { x: scene.width / 2, y: scene.height / 2 };
  const at = freeSpot(scene, arrival);
  const doc = await actor.getTokenDocument({ x: at.x, y: at.y }, { parent: scene });
  await scene.createEmbeddedDocuments("Token", [doc.toObject()]);
}

export function registerPresenceSocket() {
  game.socket.on(SOCKET, async (msg) => {
    if (!["enter", "leave"].includes(msg?.type) || !isPrimaryGM()) return;
    const scene = game.scenes.get(msg.sceneId), user = game.users.get(msg.userId), actor = game.actors.get(msg.actorId);
    if (!scene || !user || !actor || !linkOf(scene)) return;
    // Only your own character, and only into a base your crew uses.
    if (user.character?.id !== actor.id || !actor.testUserPermission(user, "OWNER") || !canUseBase(scene, user)) return;
    try {
      if (msg.type === "enter") await placeToken(scene, actor);
      else { const t = tokenOf(scene, actor); if (t) await t.delete(); }
    } catch (err) { console.error(MODULE_ID, "enter/leave", err); }
  });
}

// "Enter HQ" / "Leave HQ" in the Crew Tools HUD for players, from any scene.
let hudBtn = null;
export function refreshPresenceHud() {
  const shortcuts = game.modules.get("pneuma-crewtools")?.api?.hudShortcuts;
  if (!shortcuts?.register || game.user.isGM) return;
  const scene = myBase(), actor = game.user.character;
  if (!scene || !actor) { if (hudBtn) { try { shortcuts.unregister(`${MODULE_ID}-presence`); } catch { /* fine */ } hudBtn = null; } return; }
  if (!hudBtn) {
    hudBtn = document.createElement("button"); hudBtn.type = "button"; hudBtn.className = "rhq-hudbtn presence";
    hudBtn.addEventListener("click", (ev) => { ev.preventDefault(); const s = myBase(); if (!s) return; tokenOf(s, game.user.character) ? leaveBase(s) : enterBase(s); });
  }
  const inside = Boolean(tokenOf(scene, actor));
  hudBtn.textContent = inside ? "Leave HQ" : "Enter HQ";
  hudBtn.title = inside ? `Take ${actor.name} out of the base` : `Put ${actor.name} in the base, at the entrance`;
  try { shortcuts.register(`${MODULE_ID}-presence`, hudBtn, { after: MODULE_ID }); } catch (err) { console.warn(MODULE_ID, err); }
}
