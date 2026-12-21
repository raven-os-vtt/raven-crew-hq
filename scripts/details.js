import { MODULE_ID } from "./rules.js";
import { loadPack } from "./pack.js";
import { linkOf, modeOf } from "./scene.js";
import { lowEffects } from "./player.js";

// Now and then a room plays one of its small sounds (a pipe knock, the espresso machine, a cell door).
// Each player's own client decides when, and only while one of their tokens is in that room. No GM involved.
let timers = [];

export function stopDetails() { for (const t of timers) clearTimeout(t); timers = []; }

const inside = (p, [x, y, w, h]) => p.x >= x && p.x <= x + w && p.y >= y && p.y <= y + h;

export async function startDetails() {
  stopDetails();
  const scene = canvas.scene; const link = linkOf(scene);
  if (!link) return;
  let pack; try { pack = await loadPack(link.pack); } catch { return; }
  if (canvas.scene !== scene) return;
  for (const d of pack.details ?? []) {
    const files = (d.files ?? []).map((f) => pack.base + f);
    if (!files.length) continue;
    const [lo, hi] = d.every ?? [60, 150];
    const next = (first = false) => {
      // Spread the first sounds out so rooms don't all start at once.
      const wait = (first ? Math.random() * hi : lo + Math.random() * (hi - lo)) * 1000;
      timers.push(setTimeout(() => { play(); next(); }, wait));
    };
    const play = () => {
      if (canvas.scene !== scene || game.audio.locked || lowEffects()) return;
      const f = scene.flags[MODULE_ID] ?? {};
      if (modeOf(scene) === "blackout") return;
      const level = d.source ? (f.levels?.[d.source] ?? 0) : 0;
      if (level < (d.min ?? 0) || (d.max != null && level > d.max)) return;
      const ears = canvas.sounds.getListenerPositions();
      if (!ears.some((p) => inside(p, d.area))) return;
      const src = files[Math.floor(Math.random() * files.length)];
      canvas.sounds.playAtPosition(src, { x: d.x, y: d.y, elevation: 0 }, d.radius ?? 10, { volume: d.volume ?? 0.5, walls: true, easing: true })
        .catch((err) => console.warn(MODULE_ID, "detail sound", err));
    };
    next(true);
  }
}
