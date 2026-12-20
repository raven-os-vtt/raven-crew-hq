import { MODULE_ID } from "./rules.js";

// Small chat cards when someone uses something on the HQ map ("R0N1N starts sparring practice").
// GM setting decides which kinds post: off, activities, activities and doors (default), everything.
const LEVELS = { off: [], activities: ["activity"], doors: ["activity", "toggle"], all: ["activity", "toggle", "oneshot"] };
const ICON = { activity: "\u266A", toggle: "\u21C4", oneshot: "\u25B6" };

export function registerChatSetting() {
  game.settings.register(MODULE_ID, "chatCards", {
    name: "HQ map: chat cards",
    hint: "Post a short line in chat when someone uses something on the HQ map, e.g. \"R0N1N starts sparring practice\".",
    scope: "world", config: true, type: String, default: "doors",
    choices: { off: "Off", activities: "Activities only (♪)", doors: "Activities and switches (♪ ⇄)", all: "Everything, including one-off sounds (▶)" },
  });
}

/** Who is acting: the token this user controls on the scene, else their assigned character, else the user. */
function actor(scene) {
  const tok = canvas.scene === scene ? canvas.tokens.controlled.find((t) => t.document.isOwner) : null;
  if (tok) return { name: tok.document.name, speaker: ChatMessage.getSpeaker({ token: tok.document }) };
  const ch = game.user.character;
  if (ch) return { name: ch.prototypeToken?.name || ch.name, speaker: ChatMessage.getSpeaker({ actor: ch }) };
  return { name: game.user.name, speaker: ChatMessage.getSpeaker({ user: game.user }) };
}

/** Post a card for `kind` ("activity", "toggle", "oneshot") using one of `lines` ({n} = name). */
export async function announce(scene, kind, lines) {
  let mode; try { mode = game.settings.get(MODULE_ID, "chatCards"); } catch { mode = "doors"; }
  if (!(LEVELS[mode] ?? []).includes(kind) || !lines?.length) return;
  const who = actor(scene);
  const line = lines[Math.floor(Math.random() * lines.length)].replaceAll("{n}", who.name);
  const html = `<div class="rhq-chat rhq-chat-${kind}"><span class="rhq-chat-ico">${ICON[kind]}</span><span class="rhq-chat-txt">${foundry.utils.escapeHTML(line)}</span></div>`;
  try { await ChatMessage.create({ content: html, speaker: who.speaker, flags: { [MODULE_ID]: { card: kind } } }); }
  catch (err) { console.warn(MODULE_ID, "chat card", err); }
}
