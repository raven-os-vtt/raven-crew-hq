import { MODULE_ID } from "./rules.js";
import { loadPack } from "./pack.js";

// The alarm is a scene flag; every client viewing the scene plays (or stops) the looping sound itself.
let sound = null, starting = false;

export async function applyAlarm() {
  const f = canvas.scene?.flags?.[MODULE_ID];
  const on = Boolean(f?.pack && f?.alarm);
  if (!on) { try { sound?.stop(); } catch { /* already stopped */ } sound = null; return; }
  if (sound || starting) return;
  starting = true;
  try {
    const pack = await loadPack(f.pack);
    if (pack.alarm) sound = await foundry.audio.AudioHelper.play({ src: pack.base + pack.alarm, loop: true, volume: 0.3 }, false);
    if (!canvas.scene?.flags?.[MODULE_ID]?.alarm) { try { sound?.stop(); } catch { /* fine */ } sound = null; }
  } catch (err) { console.warn(MODULE_ID, "alarm sound failed", err); }
  finally { starting = false; }
}
