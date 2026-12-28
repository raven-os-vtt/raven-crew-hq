import { deckPart, deckStyle, dressed } from "./deck.js";
import { MODULE_ID, levelsFor, packSources } from "./rules.js";
import { loadPack } from "./pack.js";
import { voteState, candidateChoices, openVote, closeVote, clearVote, openVoteWindow, votersFor, setCrew, playerAccounts, suggestedVoters } from "./vote.js";
import { crewList, getCrew, saveCrew, deleteCrew } from "./crews.js";
import { crewToolsCheck, buildScene, syncScene, previewLevels, setLink, linkOf, linkedScenes, readHq, upgradeScene, setMode, setAlarm, setDayNight, modeOf, setEmblem, resetSpots } from "./scene.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
const CT = "pneuma-crewtools";
const NAMES = { evidenceWall: "Evidence Wall", garage: "Garage", lockup: "Lockup", lounge: "Lounge", medbay: "Medbay", moraleBoost: "Morale Boost",
  serverRoom: "Server Room", studio: "Studio", trainingArea: "Training Area", workshop: "Workshop", workstation: "Workstation" };
const maxLevel = (id) => (id === "moraleBoost" ? 11 : 2);
const stateText = (id, level) => {
  if (!level) return "Not built";
  if (id === "moraleBoost") return `Level ${level}`;
  return level >= 2 ? "Upgraded" : "Built";
};

/** GM window: see what the HQ map shows, set where its buttons lead, preview upgrades. */
export class HqConsole extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "raven-crew-hq-console",
    classes: ["ros", "rhq1"],
    tag: "div",
    window: { title: "RAVEN//OS — HQ Map", icon: "fas fa-warehouse", resizable: true },
    position: { width: 540, height: 760 },
    actions: {
      viewScene: HqConsole.#viewScene, syncNow: HqConsole.#syncNow, startPreview: HqConsole.#startPreview,
      endPreview: HqConsole.#endPreview, step: HqConsole.#step, build: HqConsole.#build,
      upgrade: HqConsole.#upgrade, crewNew: HqConsole.#crewNew, crewEditOpen: HqConsole.#crewEditOpen, crewCancel: HqConsole.#crewCancel, crewSave: HqConsole.#crewSave, crewDelete: HqConsole.#crewDelete, emblemBrowse: HqConsole.#emblemBrowse, voteOpen: HqConsole.#voteOpen, voteClose: HqConsole.#voteClose, voteClear: HqConsole.#voteClear, voteView: HqConsole.#voteView, mode: HqConsole.#mode, alarm: HqConsole.#alarm, dayNight: HqConsole.#dayNight, resetSpots: HqConsole.#resetSpots,
    },
  };
  static PARTS = { main: { template: `modules/${MODULE_ID}/templates/console.hbs` } };
  _configureRenderParts(options) { return deckPart(super._configureRenderParts(options), "console", [".rhd-body"]); }

  ui = { status: "", busy: false, sceneId: null, crewEdit: null };

  /** The HQ map this window is showing: the one picked here, else the one on screen, else the first. */
  get scene() {
    const all = linkedScenes();
    return all.find((s) => s.id === this.ui.sceneId) ?? all.find((s) => s === canvas.scene) ?? all[0] ?? null;
  }

  /** Crew Tools headquarters that have no map yet. */
  #unmapped() {
    const api = game.modules.get(CT)?.active ? game.modules.get(CT).api : null;
    const hqs = api?.headquarters?.getState?.(false)?.headquarters ?? [];
    const mapped = new Set(linkedScenes().map((s) => linkOf(s).hqActorId));
    return hqs.filter((h) => !mapped.has(h.actorId)).map((h) => ({ actorId: h.actorId, name: h.name }));
  }

  async _prepareContext() {
    const scene = this.scene;
    if (!scene) return { scene: null, hqs: this.#unmapped(), status: this.ui.status };
    const link = linkOf(scene);
    let pack = null, problem = "";
    try { pack = await loadPack(link.pack); } catch (err) { problem = err.message; }
    const hq = readHq(link.hqActorId);
    if (!problem) { const ct = crewToolsCheck(); if (ct.length) problem = `Crew Tools has changed: ${ct[0]} The map may stop following purchases.`; }
    if (!hq && !problem) problem = "Crew Tools HQ not found. The map stays as it is until it is back.";
    const preview = link.preview ?? null;
    const levels = preview ?? (pack && hq ? levelsFor(pack, hq.improvements) : {});
    const ids = pack ? packSources(pack).sort((a, b) => (NAMES[a] ?? a).localeCompare(NAMES[b] ?? b)) : [];
    return {
      scene: { id: scene.id, name: scene.name }, hqName: hq?.name ?? "Headquarters", preview: Boolean(preview), problem,
      rooms: ids.map((id) => ({ id, name: NAMES[id] ?? id, level: levels[id] ?? 0, state: stateText(id, levels[id] ?? 0), atMax: (levels[id] ?? 0) >= maxLevel(id) })),
      links: (pack?.hotspots ?? []).filter((h) => h.action === "scene").map((h) => ({ key: h.key, label: h.label, target: link.links?.[h.key] ?? "" })),
      scenes: game.scenes.filter((s) => s.id !== scene.id).map((s) => ({ id: s.id, name: s.name })).sort((a, b) => a.name.localeCompare(b.name)),
      mode: modeOf(scene), isNormal: modeOf(scene) === "normal", isEmergency: modeOf(scene) === "emergency", isBlackout: modeOf(scene) === "blackout",
      alarm: Boolean(link.alarm), dayNight: link.dayNight !== false, movedSpots: Object.keys(link.spots ?? {}).length,
      outdated: Boolean(pack) && link.packVersion !== pack.version,
      vote: await this.#voteContext(link.hqActorId),
      crews: crewList().map((c) => ({ ...c, selected: c.id === link.crewId })),
      crewNames: votersFor(link.hqActorId).map((id) => game.users.get(id)?.name).join(", "),
      hasCrew: Boolean(getCrew(link.crewId)),
      crewEdit: this.ui.crewEdit ? { ...this.ui.crewEdit, isNew: !this.ui.crewEdit.id,
        players: playerAccounts().map((u) => ({ id: u.id, name: u.name, character: u.character?.name ?? "", on: this.ui.crewEdit.userIds.includes(u.id) })) } : null,
      emblems: [{ id: "none", name: "None (plain Basement HQ)" }, ...(pack?.emblems ?? []).map((e) => ({ id: e.id, name: e.name })), { id: "custom", name: "Custom image…" }]
        .map((e) => ({ ...e, selected: e.id === (link.emblem?.id ?? "none") })),
      emblemCustom: link.emblem?.id === "custom" ? (link.emblem.src ?? "") : null,
      maps: linkedScenes().length > 1 ? linkedScenes().map((s) => ({ id: s.id, name: readHq(linkOf(s).hqActorId)?.name ?? s.name, selected: s === scene })) : null,
      unmapped: this.#unmapped(),
      status: this.ui.status,
    };
  }

  async #voteContext(hqId) {
    const v = voteState(hqId); const name = (id) => game.users.get(id)?.name ?? "Someone";
    if (v.status === "open") return { open: true, votedCount: v.voted.length, eligibleCount: v.eligible.length, waitingOn: v.eligible.filter((id) => !v.voted.includes(id)).map(name).join(", ") };
    if (v.status === "closed") return { closed: true, top: (v.results ?? []).filter((r) => r.tied).map((r) => r.label).join(" / ") || "No votes were cast", ballotCount: v.ballotCount ?? 0 };
    return { none: true, candidates: await candidateChoices(hqId), voters: votersFor(hqId).map(name).join(", ") };
  }

  _onRender() {
    deckStyle(this.element?.ownerDocument);
    this.element.querySelector("select[data-map]")?.addEventListener("change", (ev) => { this.ui.sceneId = ev.target.value; this.ui.status = ""; this.render(); });
    this.element.querySelector("select[data-crew-pick]")?.addEventListener("change", (ev) => this.#run(async () => {
      await setCrew(linkOf(this.scene).hqActorId, ev.target.value || null);
      const crew = getCrew(ev.target.value);
      return crew ? `${crew.name} is now this headquarters' crew.` : "This headquarters has no crew now.";
    }));
    this.element.querySelector("select[data-emblem]")?.addEventListener("change", (ev) => {
      const id = ev.target.value;
      if (id === "custom") return this.#pickEmblem();
      this.#run(async () => { await setEmblem(this.scene, { id }); return id === "none" ? "Emblem removed." : "Emblem set."; });
    });
    this.element.querySelectorAll("select[data-link]").forEach((sel) => sel.addEventListener("change", () => this.#run(async () => {
      const target = sel.value || null;
      await setLink(this.scene, sel.dataset.link, target);
      const label = sel.closest(".rhq-row")?.querySelector(".nm")?.textContent ?? "Button";
      return target ? `${label} now leads to ${game.scenes.get(target).name}.` : `${label} leads nowhere now.`;
    })));
  }

  /** One guarded action at a time; the result (or the error) goes to the status line. */
  async #run(fn) {
    if (this.ui.busy) return;
    this.ui.busy = true;
    try { this.ui.status = (await fn()) ?? ""; }
    catch (err) { console.error(MODULE_ID, err); this.ui.status = `Couldn't do that: ${err.message}`; }
    finally { this.ui.busy = false; this.render(); }
  }

  static #viewScene() { return this.#run(async () => { await this.scene.view(); return ""; }); }

  static #syncNow() {
    return this.#run(async () => {
      const r = await syncScene(this.scene);
      if (!r.ok) return "Map left as it is (see the warning).";
      return r.tiles + r.lights ? `Map updated: ${r.tiles} picture(s), ${r.lights} light(s) changed.` : "Map already matches Crew Tools.";
    });
  }

  static #startPreview() {
    return this.#run(async () => {
      const r = await syncScene(this.scene);
      if (!r.ok) return "Can't preview until the map syncs.";
      await previewLevels(this.scene, r.levels);
      return "Preview on. Use − and + on a room; nothing is bought.";
    });
  }

  static #endPreview() {
    return this.#run(async () => { await previewLevels(this.scene, null); return "Preview ended. The map shows what the crew owns."; });
  }

  static #step(event, target) {
    return this.#run(async () => {
      const id = target.dataset.id, d = Number(target.dataset.d);
      const levels = { ...(linkOf(this.scene).preview ?? {}) };
      levels[id] = Math.max(0, Math.min(maxLevel(id), (levels[id] ?? 0) + d));
      await previewLevels(this.scene, levels);
      return `Preview: ${NAMES[id] ?? id} ${stateText(id, levels[id]).toLowerCase()}.`;
    });
  }

  static #upgrade() {
    return this.#run(async () => {
      const r = await upgradeScene(this.scene);
      return `Map updated to the art pack: ${r.tilesAdded} picture(s) and ${r.lightsAdded} light(s) added, walls and doors reset.`;
    });
  }

  /** Let the GM choose any image as this headquarters' emblem. */
  #pickEmblem() {
    const FP = foundry.applications?.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
    const current = linkOf(this.scene).emblem?.src ?? "";
    new FP({ type: "image", current, callback: (path) => this.#run(async () => { await setEmblem(this.scene, { id: "custom", src: path }); return "Emblem set to your image."; }) }).render(true);
  }
  static #emblemBrowse() { this.#pickEmblem(); }

  static #crewNew() {
    this.ui.crewEdit = { id: null, name: "", userIds: suggestedVoters(linkOf(this.scene).hqActorId) }; this.ui.status = ""; this.render();
  }
  static #crewEditOpen() {
    const crew = getCrew(linkOf(this.scene).crewId); if (!crew) return;
    this.ui.crewEdit = { id: crew.id, name: crew.name, userIds: [...crew.userIds] }; this.ui.status = ""; this.render();
  }
  static #crewCancel() { this.ui.crewEdit = null; this.render(); }
  static #crewSave() {
    return this.#run(async () => {
      const name = this.element.querySelector("input[name=crewName]")?.value ?? "";
      const userIds = [...this.element.querySelectorAll("input[data-crew-member]:checked")].map((i) => i.dataset.crewMember);
      this.ui.crewEdit = { ...this.ui.crewEdit, name, userIds };          // keep what was typed if saving fails
      const id = await saveCrew({ id: this.ui.crewEdit.id, name, userIds });
      await setCrew(linkOf(this.scene).hqActorId, id);
      this.ui.crewEdit = null;
      return `Crew "${name.trim()}" saved with ${userIds.length} player(s).`;
    });
  }
  static #crewDelete() {
    return this.#run(async () => {
      const crew = getCrew(this.ui.crewEdit?.id); if (!crew) return "";
      const ok = await foundry.applications.api.DialogV2.confirm(dressed({ window: { title: "Delete crew" }, content: `<p>Delete the crew <strong>${foundry.utils.escapeHTML(crew.name)}</strong>? Headquarters using it will have no crew.</p>`, rejectClose: false }));
      if (!ok) return "";
      await deleteCrew(crew.id); this.ui.crewEdit = null;
      return `Crew "${crew.name}" deleted.`;
    });
  }

  static #voteOpen() {
    return this.#run(async () => {
      const ids = [...this.element.querySelectorAll("input[data-vote-choice]:checked")].map((i) => i.dataset.voteChoice);
      await openVote(linkOf(this.scene).hqActorId, ids);
      return "Vote is open. Players get a Vote button in the Crew Tools panel.";
    });
  }
  static #voteClose() { return this.#run(async () => { await closeVote(linkOf(this.scene).hqActorId); return "Vote closed. Everyone can see the result."; }); }
  static #voteClear() { return this.#run(async () => { await clearVote(linkOf(this.scene).hqActorId); return "Vote cleared."; }); }
  static #voteView() { openVoteWindow(linkOf(this.scene).hqActorId); }

  static #mode(event, target) {
    return this.#run(async () => {
      const mode = target.dataset.mode;
      await setMode(this.scene, mode);
      return { normal: "Power is back to normal.", emergency: "Emergency lighting is on: red beacons only.", blackout: "Power is out. The base is dark." }[mode];
    });
  }

  static #alarm() {
    return this.#run(async () => {
      const on = !linkOf(this.scene).alarm;
      await setAlarm(this.scene, on);
      return on ? "Alarm is sounding for everyone on the map." : "Alarm is off.";
    });
  }

  static #dayNight() {
    return this.#run(async () => {
      const on = linkOf(this.scene).dayNight === false;
      await setDayNight(this.scene, on);
      return on ? "The lights now dim late at night by the in-game clock." : "The lights stay the same at all hours.";
    });
  }

  static async #resetSpots() {
    const n = Object.keys(linkOf(this.scene)?.spots ?? {}).length;
    if (!n) return;
    const ok = await foundry.applications.api.DialogV2.confirm(dressed({ window: { title: "Reset buttons" },
      content: `<p>Put the ${n} moved button${n === 1 ? "" : "s"} back where the art pack places ${n === 1 ? "it" : "them"}?</p>`, rejectClose: false }));
    if (!ok) return;
    return this.#run(async () => { await resetSpots(this.scene); return `${n} button${n === 1 ? "" : "s"} back in ${n === 1 ? "its" : "their"} original spot.`; });
  }

  static #build() {
    return this.#run(async () => {
      const hqActorId = this.element.querySelector("select[name=hq]")?.value;
      const scene = await buildScene({ hqActorId });
      this.ui.sceneId = scene.id;
      await scene.view();
      return `Built "${scene.name}".`;
    });
  }
}

let app = null;
export function openConsole() {
  if (!game.user.isGM) { ui.notifications.info("Only a GM can open the HQ map console."); return null; }
  app ??= new HqConsole();
  app.render({ force: true });
  return app;
}
export function refreshConsole() {
  if (app?.rendered) app.render();
}
