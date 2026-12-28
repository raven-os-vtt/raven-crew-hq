import { deckPart, deckStyle } from "./deck.js";
import { MODULE_ID, levelsFor, tallyVote, voteCandidates } from "./rules.js";
import { loadPack } from "./pack.js";
import { linkOf, linkedScenes, readHq, isPrimaryGM } from "./scene.js";
import { getCrew } from "./crews.js";

// Facility vote: advisory only. Players rank a first and second choice for the next HQ purchase; the GM still buys in Crew Tools.
// Public state (who has voted, never how) is a world setting. Ballots live in a GM-only journal. Players send ballots to the primary GM.
const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
const SOCKET = `module.${MODULE_ID}`;
const BALLOT_JOURNAL = "RAVEN HQ Vote (ballots)";
export const NAMES = { evidenceWall: "Evidence Wall", garage: "Garage", lockup: "Lockup", lounge: "Lounge", medbay: "Medbay", moraleBoost: "Morale Boost",
  serverRoom: "Server Room", studio: "Studio", trainingArea: "Training Area", workshop: "Workshop", workstation: "Workstation" };
export const maxLevel = (id) => (id === "moraleBoost" ? 11 : 2);

export function registerVoteSetting() {
  game.settings.register(MODULE_ID, "vote", { scope: "world", config: false, type: Object, default: {}, onChange: () => { refreshVoteUi(); } });
}
/** All votes, keyed by the HQ's Container actor id, so each crew has its own. (An older single-vote shape is ignored.) */
const allVotes = () => { const v = game.settings.get(MODULE_ID, "vote") ?? {}; return v.status ? {} : v; };
export const voteState = (hqId) => allVotes()[hqId] ?? {};
const saveVote = (hqId, value) => { const all = { ...allVotes() }; if (value) all[hqId] = value; else delete all[hqId]; return game.settings.set(MODULE_ID, "vote", all); };
const sceneFor = (hqId) => linkedScenes().find((s) => linkOf(s).hqActorId === hqId) ?? null;
/** HQ ids that have a vote this user should see: GMs see all, players only the ones they're a voter in. */
export const visibleVotes = () => Object.entries(allVotes()).filter(([, v]) => v.id && (game.user.isGM || v.eligible?.includes(game.user.id))).map(([hqId]) => hqId);

/** Players who could plausibly be this HQ's crew: a character assigned and access to the HQ's Container (its stash). Used as the starting suggestion only. */
export function suggestedVoters(hqId) {
  const actor = game.actors.get(hqId);
  return game.users.filter((u) => !u.isGM && u.character && (!actor || actor.testUserPermission(u, "OBSERVER"))).map((u) => u.id);
}
/** Every player account with a character: what the GM picks the crew from. */
export const playerAccounts = () => game.users.filter((u) => !u.isGM && u.character).sort((a, b) => a.name.localeCompare(b.name));
/** This HQ's voters: the named crew assigned to its map. No crew assigned means nobody votes yet. */
export function votersFor(hqId) {
  const crew = getCrew(sceneFor(hqId)?.flags?.[MODULE_ID]?.crewId);
  return (crew?.userIds ?? []).filter((id) => game.users.get(id) && !game.users.get(id).isGM);
}
/** Assign a saved crew to this HQ (GM). Pass null to clear. */
export async function setCrew(hqId, crewId) {
  const scene = sceneFor(hqId); if (!scene) throw new Error("This headquarters has no map yet.");
  return scene.update({ [`flags.${MODULE_ID}.crewId`]: crewId ?? null });
}

async function ballotJournal(create = false) {
  let j = game.journal.find((e) => e.flags?.[MODULE_ID]?.ballots !== undefined || e.name === BALLOT_JOURNAL);
  if (!j && create) j = await JournalEntry.implementation.create({ name: BALLOT_JOURNAL, ownership: { default: 0 }, flags: { [MODULE_ID]: { ballots: {} } } });
  return j;
}

/** Choices this HQ could vote on right now (GM). */
export async function candidateChoices(hqId) {
  const scene = sceneFor(hqId); const link = linkOf(scene);
  if (!link) return [];
  const hq = readHq(hqId); if (!hq) return [];
  const pack = await loadPack(link.pack);
  return voteCandidates(levelsFor(pack, hq.improvements), NAMES, maxLevel);
}

export async function openVote(hqId, choiceIds) {
  if (!game.user.isGM) throw new Error("Only a GM can open a vote.");
  if (voteState(hqId).status === "open") throw new Error("A vote is already open for this headquarters.");
  const all = await candidateChoices(hqId);
  const choices = all.filter((c) => choiceIds.includes(c.id)).map(({ id, label }) => ({ id, label }));
  if (choices.length < 2) throw new Error("Pick at least two choices.");
  const eligible = votersFor(hqId);
  if (!eligible.length) throw new Error("Pick a crew for this headquarters first.");
  const id = foundry.utils.randomID();
  const j = await ballotJournal(true);
  await j.update({ [`flags.${MODULE_ID}.ballots.${id}`]: {} });
  await saveVote(hqId, { id, hqId, hqName: readHq(hqId)?.name ?? "Headquarters", status: "open", choices, eligible, voted: [], opened: Date.now() });
}

export async function closeVote(hqId) {
  if (!game.user.isGM) throw new Error("Only a GM can close a vote.");
  const v = voteState(hqId); if (v.status !== "open") throw new Error("No vote is open.");
  const j = await ballotJournal(); const ballots = j?.flags?.[MODULE_ID]?.ballots?.[v.id] ?? {};
  await saveVote(hqId, { ...v, status: "closed", closed: Date.now(), results: tallyVote(v.choices, ballots), ballotCount: Object.keys(ballots).length });
}

export async function clearVote(hqId) {
  if (!game.user.isGM) throw new Error("Only a GM can clear a vote.");
  const v = voteState(hqId);
  if (v.status === "open") throw new Error("Close the vote first.");
  await saveVote(hqId, null);
  // The ballots go with the vote: nothing is kept once the GM clears it.
  const j = await ballotJournal();
  if (v.id && j?.flags?.[MODULE_ID]?.ballots?.[v.id]) await j.update({ [`flags.${MODULE_ID}.ballots.-=${v.id}`]: null }, { render: false });
}

/** Primary GM: check and save one ballot. Returns { ok, reason }. */
async function recordBallot({ hqId, voteId, userId, first, second }) {
  const v = voteState(hqId);
  if (v.status !== "open" || v.id !== voteId) return { ok: false, reason: "This vote is closed." };
  const user = game.users.get(userId);
  if (!user || user.isGM || !v.eligible.includes(userId)) return { ok: false, reason: "You aren't on the voter list for this vote." };
  const ids = v.choices.map((c) => c.id);
  if (!ids.includes(first) || (second && (!ids.includes(second) || second === first))) return { ok: false, reason: "That ballot isn't valid." };
  const j = await ballotJournal(true);
  await j.update({ [`flags.${MODULE_ID}.ballots.${v.id}.${userId}`]: { first, second: second || null } }, { render: false });
  if (!v.voted.includes(userId)) await saveVote(hqId, { ...v, voted: [...v.voted, userId] });
  return { ok: true };
}

const waiting = new Map();
export function registerVoteSocket() {
  game.socket.on(SOCKET, async (msg) => {
    if (msg?.type === "cast" && isPrimaryGM()) {
      let res; try { res = await recordBallot(msg); } catch (err) { console.error(MODULE_ID, err); res = { ok: false, reason: "The GM's side couldn't save it." }; }
      game.socket.emit(SOCKET, { type: "ack", nonce: msg.nonce, userId: msg.userId, ...res });
    } else if (msg?.type === "ack" && msg.userId === game.user.id) {
      waiting.get(msg.nonce)?.(msg); waiting.delete(msg.nonce);
    }
  });
}

/** Player: send a ballot to the primary GM and wait for the answer. */
export function castBallot(hqId, first, second) {
  const v = voteState(hqId);
  if (!game.users.some((u) => u.active && u.isGM)) return Promise.resolve({ ok: false, reason: "No GM is online, so the vote can't be recorded right now." });
  const nonce = foundry.utils.randomID();
  return new Promise((resolve) => {
    const timer = setTimeout(() => { waiting.delete(nonce); resolve({ ok: false, reason: "No answer from the GM's side. Try again." }); }, 8000);
    waiting.set(nonce, (msg) => { clearTimeout(timer); resolve(msg); });
    game.socket.emit(SOCKET, { type: "cast", nonce, hqId, voteId: v.id, userId: game.user.id, first, second: second || null });
  });
}

const myKey = (id) => `${MODULE_ID}.ballot.${id}.${game.user.id}`;

/** The window players vote in (and everyone reads results in). */
export class VoteApp extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "raven-crew-hq-vote", classes: ["ros", "rhq1"], tag: "div",
    window: { title: "RAVEN//OS — Facility Vote", icon: "fas fa-square-poll-vertical", resizable: true },
    position: { width: 480, height: 560 },
    actions: { pick: VoteApp.#pick, cast: VoteApp.#cast },
  };
  static PARTS = { main: { template: `modules/${MODULE_ID}/templates/vote.hbs` } };
  _onRender(context, options) { super._onRender?.(context, options); deckStyle(this.element?.ownerDocument); }
  _configureRenderParts(options) { return deckPart(super._configureRenderParts(options), "vote", [".rhd-body"]); }
  ui = { status: "", busy: false, first: null, second: null, loadedFor: null, hqId: null };

  async _prepareContext() {
    const seen = visibleVotes();
    if (!seen.includes(this.ui.hqId)) this.ui.hqId = seen[0] ?? this.ui.hqId;
    const v = voteState(this.ui.hqId);
    if (v.id && this.ui.loadedFor !== v.id) {
      let saved = null; try { saved = JSON.parse(localStorage.getItem(myKey(v.id)) ?? "null"); } catch { /* ignore */ }
      Object.assign(this.ui, { first: saved?.first ?? null, second: saved?.second ?? null, loadedFor: v.id, status: "" });
    }
    const eligible = Boolean(v.eligible?.includes(game.user.id));
    const hasVoted = Boolean(v.voted?.includes(game.user.id));
    const name = (id) => game.users.get(id)?.name ?? "Someone";
    return {
      hqName: v.hqName ?? "", none: !v.id, open: v.status === "open", closed: v.status === "closed", isGM: game.user.isGM, eligible, hasVoted,
      choices: (v.choices ?? []).map((c) => ({ ...c, isFirst: this.ui.first === c.id, isSecond: this.ui.second === c.id })),
      canCast: v.status === "open" && eligible && Boolean(this.ui.first) && !this.ui.busy,
      voted: (v.voted ?? []).map(name), waitingOn: (v.eligible ?? []).filter((id) => !v.voted?.includes(id)).map(name),
      votedCount: v.voted?.length ?? 0, eligibleCount: v.eligible?.length ?? 0,
      results: v.results ?? [], ballotCount: v.ballotCount ?? 0, status: this.ui.status,
    };
  }

  static #pick(event, target) {
    const { id, rank } = target.dataset;
    if (rank === "first") { this.ui.first = this.ui.first === id ? null : id; if (this.ui.second === id) this.ui.second = null; }
    else { this.ui.second = this.ui.second === id ? null : id; if (this.ui.first === id) this.ui.first = null; }
    this.ui.status = ""; this.render();
  }

  static async #cast() {
    if (this.ui.busy || !this.ui.first) return;
    this.ui.busy = true; this.ui.status = "Sending your vote…"; this.render();
    const v = voteState(this.ui.hqId); const res = await castBallot(this.ui.hqId, this.ui.first, this.ui.second);
    if (res.ok) { try { localStorage.setItem(myKey(v.id), JSON.stringify({ first: this.ui.first, second: this.ui.second })); } catch { /* ignore */ } }
    this.ui.status = res.ok ? "Your vote is in. You can change it until the vote closes." : (res.reason ?? "The vote wasn't recorded.");
    this.ui.busy = false; this.render();
  }
}

let voteApp = null;
export function openVoteWindow(hqId = null) { voteApp ??= new VoteApp(); if (hqId) voteApp.ui.hqId = hqId; voteApp.render({ force: true }); return voteApp; }

let hudBtn = null, extraRefresh = [];
export function onVoteUi(fn) { extraRefresh.push(fn); }
export function refreshVoteUi({ clearStatus = false } = {}) {
  if (clearStatus && voteApp && !voteApp.ui.busy) voteApp.ui.status = "";
  if (voteApp?.rendered) voteApp.render();
  for (const fn of extraRefresh) { try { fn(); } catch (err) { console.warn(MODULE_ID, err); } }
  // A "Vote" button in the Crew Tools HUD for everyone while there is a vote to see.
  const shortcuts = game.modules.get("pneuma-crewtools")?.api?.hudShortcuts;
  if (!shortcuts?.register) return;
  const seen = visibleVotes();
  if (seen.length) {
    if (!hudBtn) {
      hudBtn = document.createElement("button"); hudBtn.type = "button"; hudBtn.className = "rhq-hudbtn vote";
      hudBtn.addEventListener("click", (ev) => { ev.preventDefault(); openVoteWindow(); });
    }
    hudBtn.textContent = seen.some((id) => voteState(id).status === "open") ? "Vote" : "Vote result"; hudBtn.title = "Facility vote";
    try { shortcuts.register(`${MODULE_ID}-vote`, hudBtn, { after: MODULE_ID }); } catch (err) { console.warn(MODULE_ID, err); }
  } else if (hudBtn) { try { shortcuts.unregister(`${MODULE_ID}-vote`); } catch { /* fine */ } }
}
