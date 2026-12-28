/**
 * deck.js — the Deck look (1.2.0, Interface Core 0.21+). Deck is one player's choice: while it runs, the windows draw templates/deck/*.hbs with
 * the same data-actions as the Classic ones, so every handler is shared, and this module's Deck stylesheet is added (all of it under html.ros-deck).
 * Asked at every draw: when Deck gives up in the middle of a session, the Classic page is back at once.
 */
import { MODULE_ID } from "./rules.js";

const CORE = "raven-os-interface-core", FILE = "styles/hq-deck.css";
/** Bumped with every change to the stylesheet, so no browser keeps an old copy. */
const BUILD = "1";
export const deckOn = () => !!game.modules.get(CORE)?.api?.deck?.on;
export function deckStyle(doc = globalThis.document) {
  if (!deckOn() || !doc?.head || doc.head.querySelector(`link[data-raven-hq="${FILE}"]`)) return;
  const link = doc.createElement("link"); link.rel = "stylesheet"; link.dataset.ravenHq = FILE;
  link.href = `${foundry.utils.getRoute(`modules/${MODULE_ID}/${FILE}`)}?v=${game.modules.get(MODULE_ID).version}-${BUILD}`; doc.head.append(link);
}
/** For _configureRenderParts: the Deck page of a window, or its Classic one. */
export function deckPart(parts, name, scrollable) {
  const main = deckOn() ? { ...parts.main, template: `modules/${MODULE_ID}/templates/deck/${name}.hbs`, scrollable } : parts.main;
  return { ...parts, main };
}
/** Our questions look like our windows on Deck. */
export const dressed = (o) => (deckOn() ? { ...o, classes: [...(o.classes ?? []), "ros"] } : o);
