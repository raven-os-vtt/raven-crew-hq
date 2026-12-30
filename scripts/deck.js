/**
 * deck.js — the look of our windows (Deck, Interface Core 0.26+). The pages are templates/deck/*.hbs; their stylesheet is added while the game runs,
 * after Interface Core's own, and all of it sits under html.ros-deck.
 */
import { MODULE_ID } from "./rules.js";

const FILE = "styles/hq-deck.css";
/** Bumped with every change to the stylesheet, so no browser keeps an old copy. */
const BUILD = "3";
export const page = (name) => ({ main: { template: `modules/${MODULE_ID}/templates/deck/${name}.hbs`, scrollable: [".rhd-body"] } });
export function deckStyle(doc = globalThis.document) {
  if (!doc?.head || doc.head.querySelector(`link[data-raven-hq="${FILE}"]`)) return;
  const link = doc.createElement("link"); link.rel = "stylesheet"; link.dataset.ravenHq = FILE;
  link.href = `${foundry.utils.getRoute(`modules/${MODULE_ID}/${FILE}`)}?v=${game.modules.get(MODULE_ID).version}-${BUILD}`; doc.head.append(link);
}
/** Our questions look like our windows. */
export const dressed = (o) => ({ ...o, classes: [...(o.classes ?? []), "ros"] });
