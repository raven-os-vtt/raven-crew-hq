import { deckPart, deckStyle } from "./deck.js";
import { MODULE_ID } from "./rules.js";
import { loadPack } from "./pack.js";
import { linkOf } from "./scene.js";
import { getCrew } from "./crews.js";
import { voteState, visibleVotes, openVoteWindow } from "./vote.js";
import { toggleActivity } from "./activity.js";
import { myBase, tokenOf, enterBase, leaveBase } from "./presence.js";

// Player console "RAVEN//OS — HQ": the player's base at a glance (stashes, rooms, what's running, vote, effects).
// Built on Interface Core's ros kit (required). Opens from the HQ button in the Crew Tools HUD or api.openPlayerConsole().
const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
const NAMES = { evidenceWall: "Evidence Wall", garage: "Garage", lockup: "Lockup", lounge: "Lounge", medbay: "Medbay", moraleBoost: "Operations Floor",
  serverRoom: "Server Room", studio: "Studio", trainingArea: "Training Area", workshop: "Workshop", workstation: "Workstation", utility: "Utility" };

/** Effects on this computer: "full" or "low" (no moving video effects, no random room sounds). */
export function registerEffectsSetting() {
  game.settings.register(MODULE_ID, "effects", {
    name: "HQ map: effects on this computer", hint: "Low turns off the moving video effects and the random room sounds on HQ maps, on this computer only.",
    scope: "client", config: true, type: String, default: "full", choices: { full: "Full", low: "Low" },
    onChange: () => { applyEffects(); Hooks.callAll(`${MODULE_ID}.effects`); app?.render(); },
  });
}
export const lowEffects = () => { try { return game.settings.get(MODULE_ID, "effects") === "low"; } catch { return false; } };

/** Show or hide (and pause or play) this module's video effect tiles on the scene on screen, for this computer only. */
export function applyEffects() {
  if (!canvas?.ready || !linkOf(canvas.scene)) return;
  for (const t of canvas.tiles.placeables) {
    if (!String(t.document.flags?.[MODULE_ID]?.key ?? "").startsWith("fx-")) continue;
    effectTile(t);
  }
}
export function effectTile(t) {
  if (!String(t.document?.flags?.[MODULE_ID]?.key ?? "").startsWith("fx-") || !t.mesh) return;
  const low = lowEffects();
  const video = t.mesh.texture?.baseTexture?.resource?.source;
  if (low) { t.mesh.visible = false; t.rhqHidden = true; if (video instanceof HTMLVideoElement) video.pause(); return; }
  if (!t.rhqHidden) return;           // Full and never hidden by us: leave Foundry's own visibility alone
  t.rhqHidden = false;
  t.renderFlags.set({ refresh: true });
  if (video instanceof HTMLVideoElement && video.paused) video.play().catch(() => {});
}

/** The player's own stashes at this base: every container on the HQ map that they own (Lawless: any stash they own on the map). */
function stashesOf(scene, user, hqActorId) {
  const out = new Map();
  for (const t of scene.tokens) {
    const a = t.actor;
    if (a?.type === "container" && a.id !== hqActorId && (a.ownership?.[user.id] ?? 0) >= 3 && !out.has(a.id)) out.set(a.id, { id: a.id, name: a.name });
  }
  return [...out.values()].sort((x, y) => x.name.localeCompare(y.name));
}

let app = null;
export function openPlayerConsole() { app ??= new HqPlayerConsole(); app.render({ force: true }); return app; }
export function refreshPlayerConsole() { if (app?.rendered) app.render(); }

export class HqPlayerConsole extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "raven-crew-hq-player", classes: ["ros", "rhq-player"], tag: "div",
    window: { title: "RAVEN//OS — HQ", icon: "fas fa-warehouse", resizable: true },
    position: { width: 480, height: 760 },
    actions: {
      enter: HqPlayerConsole.#enter, leave: HqPlayerConsole.#leave, show: HqPlayerConsole.#show, vote: HqPlayerConsole.#vote,
      stash: HqPlayerConsole.#stash, activity: HqPlayerConsole.#activity, effects: HqPlayerConsole.#effects, fold: HqPlayerConsole.#fold,
    },
  };
  static PARTS = { main: { template: `modules/${MODULE_ID}/templates/player.hbs` } };
  _onRender(context, options) { super._onRender?.(context, options); deckStyle(this.element?.ownerDocument); }
  _configureRenderParts(options) { return deckPart(super._configureRenderParts(options), "player", [".rhd-body"]); }

  ui = { status: "", unbuiltOpen: false };

  async _prepareContext() {
    const scene = myBase();
    const actor = game.user.character;
    if (!scene) return { none: true, status: this.ui.status };
    const link = linkOf(scene);
    let pack; try { pack = await loadPack(link.pack); } catch { pack = { tiles: [], activities: [] }; }
    const levels = link.levels ?? {};
    const crew = getCrew(link.crewId);
    const hq = game.actors.get(link.hqActorId);
    const inside = Boolean(actor && tokenOf(scene, actor));
    // Rooms: one card per catalog room (the art pack's room tiles carry the text shown when holding I).
    const seen = new Set(), built = [], unbuilt = [];
    for (const t of pack.tiles ?? []) {
      if (!t.source || !t.info || seen.has(t.source)) continue;
      seen.add(t.source);
      const level = levels[t.source] ?? 0, name = NAMES[t.source] ?? t.label ?? t.source;
      if (level > 0) built.push({ name, level, state: t.source === "moraleBoost" ? `Morale ${level}` : level >= 2 ? `Upgraded · ${level}` : `Built · ${level}`,
        now: t.info[0], more: level >= 2 && t.source !== "moraleBoost" ? t.info[1] : (t.source === "moraleBoost" && level >= 2 ? t.info[1] : null) });
      else unbuilt.push({ name, ifBuilt: t.info[0] });
    }
    const activities = (pack.activities ?? []).filter((a) => (levels[a.source] ?? 0) >= (a.min ?? 1)).map((a) => ({
      key: a.key, room: NAMES[a.source ?? a.key] ?? a.key, label: a.label, on: Boolean(link.activity?.[a.key]),
    }));
    const vote = visibleVotes().includes(link.hqActorId) ? voteState(link.hqActorId) : null;
    const voteOpen = vote?.status === "open";
    const own = game.user.isGM ? [] : stashesOf(scene, game.user, link.hqActorId);
    return {
      none: false, hqName: hq?.name ?? scene.name, crewName: crew?.name ?? null, morale: levels.moraleBoost ?? 0,
      charName: actor?.name ?? null, inside, outside: Boolean(actor) && !inside, noChar: !actor, sceneName: canvas.scene?.name,
      vote: vote ? { open: voteOpen, closed: vote.status === "closed", hasVoted: vote.voted?.includes(game.user.id), in: vote.voted?.length ?? 0, of: vote.eligible?.length ?? 0 } : null,
      primaryEnter: Boolean(actor) && !inside, primaryVote: Boolean(actor) && inside && voteOpen && !vote.voted?.includes(game.user.id),
      crewStash: hq && hq.testUserPermission(game.user, "OBSERVER") ? { id: hq.id, name: hq.name } : null,
      own, anyStash: Boolean(own.length || (hq && hq.testUserPermission(game.user, "OBSERVER"))),
      built, unbuilt, unbuiltOpen: this.ui.unbuiltOpen, activities, low: lowEffects(), status: this.ui.status,
    };
  }

  #say(msg) { this.ui.status = msg; this.render(); }

  static async #enter() { const s = myBase(); if (await enterBase(s)) this.#say(`${game.user.character?.name ?? "You"} arrived at the top of the entry stairs.`); }
  static async #leave() { const s = myBase(); if (await leaveBase(s)) this.#say(`${game.user.character?.name ?? "You"} left the base.`); }
  static #show() {
    const s = myBase(), t = s && game.user.character ? tokenOf(s, game.user.character) : null;
    if (!t) return this.#say("Your character isn't in the base.");
    const go = async () => { if (canvas.scene !== s) await s.view(); const o = t.object; if (o) { o.control({ releaseOthers: true }); canvas.animatePan({ x: o.center.x, y: o.center.y, duration: 400 }); } };
    go(); this.#say(`Showing ${t.name}.`);
  }
  static #vote() { const s = myBase(); openVoteWindow(s ? linkOf(s).hqActorId : null); }
  static #stash(event, target) {
    const a = game.actors.get(target.dataset.id);
    if (!a || !a.testUserPermission(game.user, "OBSERVER")) return this.#say("You can't open that.");
    a.sheet.render(true); this.#say(`Opened ${a.name}.`);
  }
  static async #activity(event, target) {
    const s = myBase(); if (!s) return;
    const key = target.dataset.key, on = Boolean(linkOf(s).activity?.[key]);
    if (await toggleActivity(s, key)) this.#say(`${on ? "Stopped" : "Started"}: ${target.dataset.label}.`);
  }
  static async #effects(event, target) { await game.settings.set(MODULE_ID, "effects", target.dataset.value); this.#say(target.dataset.value === "low" ? "Effects: low on this computer." : "Effects: full."); }
  static #fold() { this.ui.unbuiltOpen = !this.ui.unbuiltOpen; this.render(); }
}

// "HQ" in the Crew Tools HUD for players: opens this window.
let hudBtn = null;
export function addPlayerHudButton() {
  if (game.user.isGM) return;
  const shortcuts = game.modules.get("pneuma-crewtools")?.api?.hudShortcuts;
  if (!shortcuts?.register || hudBtn) return;
  hudBtn = document.createElement("button"); hudBtn.type = "button"; hudBtn.className = "rhq-hudbtn"; hudBtn.textContent = "HQ"; hudBtn.title = "Your base: enter or leave, stashes, rooms (RAVEN//OS — HQ)";
  hudBtn.addEventListener("click", (ev) => { ev.preventDefault(); openPlayerConsole(); });
  try { shortcuts.register(`${MODULE_ID}-player`, hudBtn, { after: MODULE_ID }); } catch (err) { console.warn(MODULE_ID, err); }
}
