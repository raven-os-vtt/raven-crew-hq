import { deckStyle } from "./deck.js";
import { MODULE_ID, improvementLevel, levelsFor, desired } from "./rules.js";
import { loadPack, clearPackCache } from "./pack.js";
import { crewToolsCheck, setEmblem, setActivity, resetSpots, upgradeScene, setMode, setAlarm, setDayNight, onWorldTime, rebuildWalls, applyEnvironment, buildScene, syncScene, previewLevels, setLink, linkOf, linkedScenes, readHq, isPrimaryGM, onHqPageChange } from "./scene.js";
import { drawHotspots, refreshButtonVisibility } from "./hotspots.js";
import { openConsole, refreshConsole } from "./console.js";
import { registerRoomInfoKey, hideRoomInfo } from "./labels.js";
import { applyAlarm } from "./alarm.js";
import { registerActivitySocket } from "./activity.js";
import { registerInteractSocket, interact } from "./interact.js";
import { registerChatSetting } from "./chat.js";
import { registerPresenceSocket, enterBase, leaveBase } from "./presence.js";
import { registerEffectsSetting, applyEffects, effectTile, openPlayerConsole, refreshPlayerConsole, addPlayerHudButton } from "./player.js";
import { startDetails, stopDetails } from "./details.js";
import { registerCrewSetting, crewList, saveCrew, deleteCrew } from "./crews.js";
import { registerVoteSetting, registerVoteSocket, refreshVoteUi, onVoteUi, openVoteWindow, openVote, closeVote, clearVote, voteState, votersFor, setCrew } from "./vote.js";

Hooks.once("ready", () => {
  const mod = game.modules.get(MODULE_ID);
  mod.api = {
    buildScene, syncScene, previewLevels, setLink, linkOf, linkedScenes, readHq, loadPack, clearPackCache, openConsole, rebuildWalls, applyEnvironment, upgradeScene, setMode, setAlarm, setDayNight,
    vote: { state: voteState, open: openVote, close: closeVote, clear: clearVote, window: openVoteWindow, votersFor, setCrew },
    crews: { list: crewList, save: saveCrew, remove: deleteCrew },
    setEmblem, setActivity, interact, resetSpots, enterBase, leaveBase, openPlayerConsole,
    rules: { improvementLevel, levelsFor, desired }, crewToolsCheck,
    /** Sync every linked HQ scene now. */
    syncAll: async () => { const out = []; for (const s of linkedScenes()) out.push(await syncScene(s)); return out; },
  };
  // Door sound sets are registered when a pack loads, so load the HQ packs now on every client.
  for (const s of linkedScenes()) loadPack(linkOf(s).pack).catch(() => {});
  // Crew Tools shape check: one plain warning to the GM if the data we read has changed shape.
  if (game.user.isGM && linkedScenes().length) {
    const problems = crewToolsCheck();
    if (problems.length) {
      ui.notifications.warn(`RAVEN//OS HQ: Crew Tools has changed in a way the HQ map may not understand. The map may stop following purchases. ${problems[0]}${problems.length > 1 ? ` (+${problems.length - 1} more in the console)` : ""}`, { permanent: true });
      console.warn(`${MODULE_ID} | Crew Tools check`, problems);
    }
  }
  // One reconcile at start, by the primary GM only.
  if (isPrimaryGM()) for (const s of linkedScenes()) syncScene(s).catch((e) => console.error(MODULE_ID, e));
  addHudButton();
  registerVoteSocket(); registerActivitySocket(); registerInteractSocket(); registerPresenceSocket(); addPlayerHudButton(); onVoteUi(refreshPlayerConsole); onVoteUi(refreshConsole); onVoteUi(drawHotspots); refreshVoteUi();
  console.log(`${MODULE_ID} | ${mod.version} ready`);
});

// GM entry points: Configure Settings → RAVEN//OS HQ, and a button in the Crew Tools HUD.
Hooks.once("init", () => {
  // Our stylesheet loads unlayered (like Interface Core's), so it holds up next to Pneuma Visual Tools' unlayered window skin.
  const mod = game.modules.get(MODULE_ID);
  const link = document.createElement("link");
  link.rel = "stylesheet"; link.href = `${foundry.utils.getRoute(`modules/${MODULE_ID}/styles/hq.css`)}?v=${mod.version}`;
  document.head.append(link);
  registerRoomInfoKey();
  registerChatSetting();
  registerEffectsSetting();
  registerVoteSetting();
  registerCrewSetting(() => { refreshConsole(); refreshVoteUi(); });
  game.settings.registerMenu(MODULE_ID, "console", {
    name: "HQ map console", label: "Open HQ map console", hint: "See what the HQ map shows, set where the stairs lead, preview upgrades.",
    icon: "fas fa-warehouse", restricted: true,
    type: class extends foundry.applications.api.ApplicationV2 { render() { openConsole(); return this; } },
  });
});
function addHudButton() {
  if (!game.user.isGM) return;
  const shortcuts = game.modules.get("pneuma-crewtools")?.api?.hudShortcuts;
  if (!shortcuts?.register) return;
  const btn = document.createElement("button");
  btn.type = "button"; btn.className = "rhq-hudbtn"; btn.textContent = "HQ Map"; btn.title = "Open the HQ map console";
  btn.addEventListener("click", (ev) => { ev.preventDefault(); openConsole(); });
  try { shortcuts.register(MODULE_ID, btn); } catch (err) { console.warn(MODULE_ID, "HUD button not added", err); }
}

// Crew Tools saves every purchase, upgrade, edit and removal to the HQ's journal page.
Hooks.on("updateJournalEntryPage", (page) => { onHqPageChange(page); refreshConsole(); });
Hooks.on("createJournalEntryPage", (page) => { onHqPageChange(page); refreshConsole(); });

// Click spots (stairs, crew stash) on HQ scenes, redrawn when a link changes.
Hooks.on("canvasReady", () => { hideRoomInfo(); drawHotspots(); applyAlarm(); startDetails(); });
Hooks.on("canvasTearDown", () => { hideRoomInfo(); stopDetails(); });
Hooks.on("userConnected", () => refreshVoteUi({ clearStatus: true }));
Hooks.on("updateWorldTime", foundry.utils.debounce(() => onWorldTime(), 500));
Hooks.on("updateScene", (scene, changed) => {
  if (changed.flags?.[MODULE_ID]) drawHotspots();   // also redraws return buttons on the scene a link leads to
  if (scene === canvas.scene && changed.flags?.[MODULE_ID]) applyAlarm();
  if (changed.flags?.[MODULE_ID] || "name" in changed) { refreshConsole(); refreshPlayerConsole(); }
});
// With token vision on, players see a button only where they can see.
Hooks.on("sightRefresh", () => refreshButtonVisibility());
// Enter / Leave base: buttons and the HUD follow the player's own token.
const presenceChanged = (tok) => {
  if (tok.parent === canvas.scene) drawHotspots();
  if (tok.actorId && tok.actorId === game.user.character?.id) { refreshPlayerConsole(); }
};
Hooks.on("createToken", presenceChanged);
Hooks.on("deleteToken", presenceChanged);
Hooks.on("canvasReady", () => { applyEffects(); refreshPlayerConsole(); });
// Effects on this computer: video effect tiles hidden and paused when set to Low.
Hooks.on("refreshTile", (t) => effectTile(t));
Hooks.on("updateUser", (user, changed) => { if (user.isSelf && "character" in changed) { drawHotspots(); refreshPlayerConsole(); } });
// Padlock button labels follow their door.
Hooks.on("updateWall", (wall, changed) => { if (wall.parent === canvas.scene && "ds" in changed && wall.flags?.[MODULE_ID]?.key) drawHotspots(); });
for (const h of ["updateTile", "updateAmbientLight", "createScene", "deleteScene"]) Hooks.on(h, () => refreshConsole());

// Deck (Interface Core 0.21+): its stylesheet before the first window opens, and the Classic pages at once when Deck gives up.
Hooks.once("ready", () => deckStyle());
Hooks.on("raven-os-interface-core.deckStopped", () => { refreshConsole(); refreshVoteUi(); refreshPlayerConsole(); });
