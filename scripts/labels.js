import { MODULE_ID } from "./rules.js";
import { loadPack } from "./pack.js";
import { linkOf } from "./scene.js";

// Hold a key to see every room's name and state on the HQ map. Nothing to click, so it never gets in the way of play.
let overlay = null, seq = 0;
const srcOf = (pack, src) => (/^(modules|systems|worlds|https?:)/.test(src) ? src : pack.base + src);

export async function showRoomInfo() {
  hideRoomInfo();
  const mine = seq;                      // a key release (or a second press) while the pack loads cancels this draw
  const scene = canvas.scene; const link = linkOf(scene);
  if (!link || !canvas.interface) return;
  let pack; try { pack = await loadPack(link.pack); } catch { return; }
  if (canvas.scene !== scene || mine !== seq) return;
  const box = new PIXI.Container(); box.eventMode = "none";
  const size = Math.round(canvas.grid.size * 0.2);
  // Keep the text readable when zoomed out: grow the cards as the view shrinks (up to 2.4x).
  const zoom = Math.max(1, Math.min(2.4, 0.62 / (canvas.stage.scale.x || 1)));
  for (const t of pack.tiles ?? []) {
    if (!t.label) continue;
    const doc = scene.tiles.find((d) => d.flags?.[MODULE_ID]?.key === t.key);
    const state = doc ? (t.states ?? []).find((s) => srcOf(pack, s.src) === doc.texture.src) : null;
    const built = !t.source || (state && state.min > 0);
    const wrap = Math.round(Math.min(t.rect[2] * 0.86, canvas.grid.size * 5.4) / zoom);
    const name = new PIXI.Text(t.label.toUpperCase(), { fontFamily: "Rajdhani, Signika, Arial", fontSize: size * 1.25, fontWeight: "700", fill: 0xff4655, letterSpacing: 2 });
    const lines = [name];
    if (t.states.length > 1 && state?.label) lines.push(new PIXI.Text(state.label, { fontFamily: "Signika, Arial", fontSize: size, fill: built ? 0x3fffa8 : 0xc98d96 }));
    // What the room does: what you have now in white, what the next step would add in muted text.
    const info = t.info ?? [], body = { fontFamily: "Signika, Arial", fontSize: size * 0.92, wordWrap: true, wordWrapWidth: wrap, lineHeight: size * 1.2 };
    const idx = !t.source ? 2 : (t.states ?? []).indexOf(state);          // 0 = not built, 1 = built, 2+ = upgraded
    const has = idx <= 0 ? [] : idx === 1 && t.source !== "moraleBoost" ? info.slice(0, 1) : info;
    const next = !t.source ? null : idx <= 0 ? (info[0] ? `If built: ${info[0]}` : null) : idx === 1 && t.source !== "moraleBoost" && info[1] ? `Upgrade adds: ${info[1]}` : null;
    for (const line of has) lines.push(new PIXI.Text(line, { ...body, fill: 0xf5e9ea }));
    if (next) lines.push(new PIXI.Text(next, { ...body, fill: 0xc98d96 }));
    const pad = Math.round(size * 0.5); let y = pad, w = 0;
    const card = new PIXI.Container(); const bg = new PIXI.Graphics(); card.addChild(bg);
    for (const [i, line] of lines.entries()) { line.position.set(pad, y); y += line.height + (i === 0 ? 2 : 4); w = Math.max(w, line.width); card.addChild(line); }
    w += pad * 2; const h = y + pad - 4;
    bg.lineStyle(2, 0xff4655, 0.9).beginFill(0x0b0608, 0.9).drawRect(0, 0, w, h).endFill();
    const k = Math.max(0.6, Math.min(zoom, (t.rect[2] * 0.96) / w, (t.rect[3] * 0.96) / h));   // never spill out of the room
    card.scale.set(k);
    card.position.set(Math.round(t.rect[0] + t.rect[2] / 2 - (w * k) / 2), Math.round(t.rect[1] + t.rect[3] / 2 - (h * k) / 2));
    box.addChild(card);
  }
  overlay = box; canvas.interface.addChild(box);
}

export function hideRoomInfo() {
  seq += 1;
  overlay?.destroy({ children: true }); overlay = null;
}

export function registerRoomInfoKey() {
  game.keybindings.register(MODULE_ID, "roomInfo", {
    name: "HQ map: show room info (hold)", hint: "Hold to see each room's name and state on the HQ map.",
    editable: [{ key: "KeyI" }],
    onDown: () => { if (!linkOf(canvas.scene)) return false; showRoomInfo(); return true; },
    onUp: () => { hideRoomInfo(); return false; },
    repeat: false,
  });
}
