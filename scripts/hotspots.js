import { dressed } from "./deck.js";
import { MODULE_ID } from "./rules.js";
import { loadPack } from "./pack.js";
import { linkOf, linkedScenes } from "./scene.js";
import { voteState, visibleVotes, openVoteWindow } from "./vote.js";
import { toggleActivity } from "./activity.js";
import { interact, levelOk, lockDoor } from "./interact.js";
import { canUseBase, tokenOf, arrivalOf, enterBase, leaveBase } from "./presence.js";

// Small round buttons on the map (like door icons) that do something when clicked.
const ICON = { scene: "\u21C5", hqActor: "\u25A3", back: "\u21C5", vote: "\u2713", activity: "\u266A", activityOn: "\u25A0", oneshot: "\u25B6", toggle: "\u21C4", enter: "\u2193", leave: "\u2191", arrival: "\u2193" };
let layer = null;

/**
 * One round map button. `onDrop(x, y)` (GM only) makes it draggable: a drag saves the new spot, a plain click runs onClick.
 */
function button({ x, y, icon, label, onClick, onDrop = null, small = false, always = false }) {
  const c = new PIXI.Container();
  c.position.set(x, y);
  c.rhqAlways = always;   // shown even where the player's token can't see (Enter base)
  const r = Math.round(canvas.grid.size * (small ? 0.17 : 0.24));
  const bg = new PIXI.Graphics();
  const draw = (hot) => {
    bg.clear();
    bg.lineStyle(3, hot ? 0xff3b4e : 0x00e5ff, 1).beginFill(0x05080c, hot ? 0.95 : 0.8).drawCircle(0, 0, r).endFill();
  };
  draw(false);
  const glyph = new PIXI.Text(ICON[icon] ?? "?", { fontFamily: "Arial", fontSize: r * 1.2, fill: 0xeafcff, fontWeight: "bold" });
  glyph.anchor.set(0.5);
  const tip = new PIXI.Text(onDrop ? `${label} (drag to move)` : label, { fontFamily: "Signika, Arial", fontSize: Math.max(18, r * 0.75), fill: 0xeafcff, stroke: 0x000000, strokeThickness: 4 });
  tip.anchor.set(0.5, 1); tip.position.set(0, -r - 6); tip.visible = false;
  c.addChild(bg, glyph, tip);
  // Faint until the mouse is over it, so the art shows through (Lawless: slightly more transparent).
  const IDLE = 0.45;
  c.alpha = IDLE;
  c.eventMode = "static"; c.cursor = "pointer"; c.hitArea = new PIXI.Circle(0, 0, r + 4);
  c.on("pointerover", () => { draw(true); tip.visible = true; c.alpha = 1; });
  c.on("pointerout", () => { draw(false); tip.visible = false; c.alpha = IDLE; });
  c.on("pointerdown", (event) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    if (!onDrop) { onClick(); return; }
    const start = event.getLocalPosition(c.parent); let moved = false;
    const move = (ev) => {
      const p = ev.getLocalPosition(c.parent);
      if (!moved && Math.hypot(p.x - start.x, p.y - start.y) < 6) return;
      moved = true; c.position.set(Math.round(p.x), Math.round(p.y));
    };
    const up = () => {
      canvas.stage.off("pointermove", move); canvas.stage.off("pointerup", up); canvas.stage.off("pointerupoutside", up);
      if (moved) onDrop(c.position.x, c.position.y); else onClick();
    };
    canvas.stage.on("pointermove", move); canvas.stage.on("pointerup", up); canvas.stage.on("pointerupoutside", up);
  });
  return c;
}

async function confirmGo(target, title) {
  const name = foundry.utils.escapeHTML(target.navName || target.name);
  const go = await foundry.applications.api.DialogV2.confirm(dressed({
    window: { title }, content: `<p>Go to <strong>${name}</strong>?</p>`, rejectClose: false,
  }));
  if (go) await target.view();
}

async function goToScene(scene, key, label) {
  const targetId = scene.flags?.[MODULE_ID]?.links?.[key];
  const target = targetId ? game.scenes.get(targetId) : null;
  if (!target) {
    ui.notifications.info(game.user.isGM
      ? `RAVEN//OS HQ: "${label}" isn't linked to a scene yet. Open the HQ Map window to pick one.`
      : `"${label}" doesn't lead anywhere yet.`);
    return;
  }
  return confirmGo(target, label);
}

function openHqActor(scene) {
  const actor = game.actors.get(linkOf(scene)?.hqActorId);
  if (!actor || !actor.testUserPermission(game.user, "OBSERVER")) { ui.notifications.info("You can't open the crew stash."); return; }
  actor.sheet.render(true);
}

/** Buttons on an HQ scene itself (stairs, crew stash). */
async function ownButtons(scene, out) {
  const link = linkOf(scene);
  if (!link) return;
  let pack; try { pack = await loadPack(link.pack); } catch { return; }
  // The GM can drag any of these buttons; the new spot is kept on the scene (flags.spots) and wins over the art pack.
  const at = (key, d) => link.spots?.[key] ?? { x: d.x, y: d.y };
  const drop = (key) => game.user.isGM ? (x, y) => scene.update({ [`flags.${MODULE_ID}.spots.${key}`]: { x, y } }) : null;
  const add = (key, d, opts) => { const p = at(key, d); out.push(button({ ...opts, x: p.x, y: p.y, onDrop: drop(key) })); };
  // Activity switches: anyone can start or stop someone working in a built room (silent during a power cut).
  for (const a of pack.activities ?? []) {
    if ((link.levels?.[a.source] ?? 0) < (a.min ?? 1)) continue;
    const on = Boolean(link.activity?.[a.key]);
    add(`act-${a.key}`, a, { icon: on ? "activityOn" : "activity", label: on ? `Stop: ${a.label}` : `Start: ${a.label}`, onClick: () => toggleActivity(scene, a.key) });
  }
  // Interactables: click for a sound (pool, bar, drill…) or to open/shut something (garage door, cell, gate).
  for (const it of pack.interactables ?? []) {
    if (!levelOk(scene, it)) continue;
    let label = it.label;
    if (it.kind === "toggle") label = it.labels?.[link.toggles?.[it.key] ? 1 : 0] ?? it.label;
    if (it.kind === "lock") { const d = lockDoor(scene, it); if (!d) continue; label = it.labels?.[d.ds === 2 ? 0 : 1] ?? it.label; }
    add(`int-${it.key}`, it, { icon: it.kind === "oneshot" ? "oneshot" : "toggle", label, small: true, onClick: () => interact(scene, it.key) });
  }
  // Enter / Leave base at the arrival point. Players: Enter shows even in the dark (no token yet); Leave only where they can see.
  const arrival = arrivalOf(scene, pack);
  if (arrival && game.user.isGM) add("hot-arrival", arrival, { icon: "arrival", label: "Arrival point: players enter the base here", onClick: () => ui.notifications.info("Players who press Enter base arrive here. Drag to move it.") });
  else if (arrival && game.user.character && canUseBase(scene)) {
    const inside = tokenOf(scene, game.user.character);
    if (inside) add("hot-arrival", arrival, { icon: "leave", label: "Leave base", onClick: () => leaveBase(scene) });
    else add("hot-arrival", arrival, { icon: "enter", label: "Enter base", always: true, onClick: () => enterBase(scene) });
  }
  for (const spot of pack.hotspots ?? []) {
    const k = `hot-${spot.key}`;
    if (spot.action === "scene") add(k, spot, { icon: "scene", label: spot.label, onClick: () => goToScene(scene, spot.key, spot.label) });
    else if (spot.action === "hqActor") add(k, spot, { icon: "hqActor", label: spot.label, onClick: () => openHqActor(scene) });
    else if (spot.action === "vote" && visibleVotes().includes(link.hqActorId)) add(k, spot, { icon: "vote", label: voteState(link.hqActorId).status === "open" ? spot.label : `${spot.label} result`, onClick: () => openVoteWindow(link.hqActorId) });
  }
}

/** Return buttons: any scene an HQ button leads to gets a way back. The GM drags it into place; the spot is kept on the HQ scene. */
async function returnButtons(scene, out) {
  for (const hq of linkedScenes()) {
    if (hq === scene) continue;
    const flags = hq.flags[MODULE_ID];
    const keys = Object.entries(flags.links ?? {}).filter(([, id]) => id === scene.id).map(([k]) => k);
    if (!keys.length) continue;
    let pack; try { pack = await loadPack(flags.pack); } catch { continue; }
    keys.forEach((key, i) => {
      const spot = (pack.hotspots ?? []).find((h) => h.key === key);
      const label = spot?.returnLabel ?? "Back to HQ";
      const rect = canvas.dimensions.sceneRect;
      const pos = flags.returns?.[key] ?? { x: Math.round(rect.x + rect.width / 2 + i * canvas.grid.size), y: Math.round(rect.y + rect.height / 2) };
      out.push(button({ x: pos.x, y: pos.y, icon: "back", label, onClick: () => confirmGo(hq, label),
        onDrop: game.user.isGM ? (x, y) => hq.update({ [`flags.${MODULE_ID}.returns.${key}`]: { x, y } }) : null }));
    });
  }
}

export async function drawHotspots() {
  layer?.destroy({ children: true }); layer = null;
  const scene = canvas.scene;
  if (!scene || !canvas.controls) return;
  const buttons = [];
  await ownButtons(scene, buttons);
  await returnButtons(scene, buttons);
  if (canvas.scene !== scene || !buttons.length) { buttons.forEach((b) => b.destroy({ children: true })); return; }
  layer?.destroy({ children: true });
  layer = new PIXI.Container(); layer.eventMode = "passive";
  layer.addChild(...buttons);
  canvas.controls.addChild(layer);
  refreshButtonVisibility();
}

/**
 * With token vision on, a player only sees the buttons where their tokens can see right now, the way Foundry shows
 * door icons. GMs always see them all.
 */
export function refreshButtonVisibility() {
  if (!layer || layer.destroyed) return;
  const limit = !game.user.isGM && canvas.visibility?.tokenVision;
  for (const b of layer.children) b.visible = !limit || b.rhqAlways || canvas.visibility.testVisibility({ x: b.x, y: b.y }, { tolerance: 4 });
}
