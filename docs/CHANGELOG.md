# Changelog

## 1.3.0 (2026-12-30, clean-up; released with everything since 1.1.0)
- One look: the Classic pages and their styles are gone. The windows look and work as they did on Deck. HQ's lines in chat are unchanged.
- **Now requires Interface Core 0.26.0 or newer.**

## 1.2.1 (2026-12-28, Deck polish, branch `deck`, not released)
- Deck: that Start and Stop are heard by everyone stands above the buttons.

## 1.2.0 (2026-12-28, Deck 04, branch `deck`, not released)
- **Deck pages** for the GM's HQ Map window, the player's HQ window and the facility vote: what needs somebody first (an open vote, a missing crew, a problem with the map), then cards beside each other, one column when it is narrow. Every control of the Classic windows is there (tested). Classic, the map, the rules and the saved data are unchanged.

## 1.1.0 (2026-12-21)

Full release: the 1.1.0-alpha.6 build. New since 1.0.0:
- Enter / Leave base for players (from the HQ window or at the entrance; no GM needed when players may create and delete their own tokens; never a second token).
- Player window "RAVEN//OS — HQ" (the "HQ" button in the Crew Tools HUD): base and crew, Enter / Leave, your stashes, built rooms, activities, the vote, Effects Full / Low.
- All HQ windows use RAVEN//OS Interface Core's look. **Now requires Interface Core 0.6.0 or newer.**
- Crew Tools check: the GM is warned at start-up if Crew Tools' HQ data changes shape.
- Pack 2.7.0 (arrival point). Existing HQ maps: run "Update map" in the HQ Map window after updating.

## 1.1.0-alpha.6 (2026-12-21)

- The separate "Enter HQ" / "Leave HQ" button in the Crew Tools HUD is gone (Lawless): players enter and leave from the "HQ" button's console, or at the entrance on the map.

## 1.1.0-alpha.5 (2026-12-21)

- Crew Tools check: at start-up the GM gets one plain warning if Crew Tools' HQ data no longer looks the way this module reads it (API call, headquarters and improvement shape, the Headquarters journal that triggers syncing); the HQ Map window shows it as a banner. `api.crewToolsCheck()`.

## 1.1.0-alpha.4 (2026-12-21)

- The HQ Map and vote windows use Interface Core's ros kit too (same look; buttons, headings, footer from the kit). Our stylesheet now loads unlayered, so all HQ windows hold up next to Pneuma Visual Tools' window skin.
- Player console: Stashes lists the crew stash and every container on the HQ map that you own (Lawless). Leave base is purple.

## 1.1.0-alpha.3 (2026-12-21)

- Player console "RAVEN//OS — HQ" ("HQ" in the Crew Tools HUD for players): the base and crew, where your character is with Enter / Leave base, open the crew stash and your locker, built rooms and what they give you (unbuilt rooms folded), room activities with Start / Stop, the facility vote, and Effects Full / Low for this computer.
- Effects Low (client setting "HQ map: effects on this computer"): hides and pauses the moving video effects and stops the random room sounds.
- Now requires RAVEN//OS Interface Core 0.6.0 or newer (the console uses its ros kit).

## 1.1.0-alpha.2 (2026-12-21)

- Enter / Leave base no longer need a GM online when players may create and delete their own tokens (Foundry permissions; on in our world). Otherwise it still goes through the GM.

## 1.1.0-alpha.1 (2026-12-21)

- Enter / Leave base: a player with an assigned character presses Enter base (button at the entrance, shown even in the dark, or "Enter HQ" in the Crew Tools HUD) and their token is placed on the nearest free square at the top of the entry stairs; Leave base (same spot, or "Leave HQ" in the HUD) takes it out. Only the HQ's crew (any player if it has no crew), only their own character; done by the GM's client, so a GM must be online. GMs see the arrival point and can drag it. Pack 2.7.0 adds the arrival point.

## 1.0.0 (2026-12-21)

First full release, for the V13 upgrade: the alpha.24 build unchanged. Upgradable HQ map driven by Crew Tools, facility vote and crews, power and day/night, room sound, player buttons and activities, real doors with sound sets, chat cards, token vision with fog exploration. Existing HQ scenes: run "Update map" in the HQ Map window after installing.

## 1.0.0-alpha.24 (2026-12-21)

- New HQ maps start with token vision and fog exploration on (Lawless): players see what their token sees, and places they've been stay visible but dimmed. Existing maps keep their own setting (Scene → Vision). Pack 2.6.3.

## 1.0.0-alpha.23 (2026-12-21)

- With token vision on, players see a map button only where their token can see it right now (like Foundry's door icons). GMs still see all buttons.

## 1.0.0-alpha.22 (2026-12-20)

- The client that does the HQ's shared work (startup sync, votes, player requests) is now Foundry's own active GM: highest role first, so Paul before an Assistant GM. Before, it was the active GM with the lowest user id, which picked the AGM in Paul's world.

## 1.0.0-alpha.21 (2026-12-20)

- Map buttons: the positions Lawless set by dragging are now the defaults (42 buttons). Pack 2.6.2.

## 1.0.0-alpha.20 (2026-12-20)

- Room doors use Foundry's Industrial door sounds instead of Futuristic (fast). Pack 2.6.1; run "Update map" to apply.

## 1.0.0-alpha.19 (2026-12-20)

- Real doors instead of door sound buttons. The garage shutter (new door in the outside wall), the blast door (new, across the top of the entry stairs, with walls down the stairwell), the cell doors (new see-through bars: cell 1 from Lockup level 1, cells 2 and 3 from level 2) and the two cage gates are Foundry doors with their own sound sets ("RAVEN HQ: …" in the wall's door sound list). Every other room door gets Foundry's Futuristic (fast) sound.
- Padlock button locks or unlocks the right-hand cage gate (padlock sounds). Players go through the GM.
- Power cut locks the garage shutter and blast door; power back puts them back as they were.
- Removed the garage door, cell, blast door and cage gate buttons. Car lift stays a button. Chat setting option renamed "Activities and switches".
- Pack 2.6.0. Existing scenes: run "Update map" (walls are rebuilt; door states reset).

## 1.0.0-alpha.18 (2026-12-20)

- Chat cards: using something on the HQ map posts a short line under the character's name ("R0N1N starts sparring practice", "R0N1N rolls the garage door down"). Setting "HQ map: chat cards": Off, Activities only, Activities and doors (default), Everything. Pack 2.5.1 adds the lines.

## 1.0.0-alpha.17 (2026-12-20)

- HQ Map window: "Map buttons · Reset all" puts every dragged button back (asks first).

## 1.0.0-alpha.16 (2026-12-20)

- The GM can drag any button on the HQ map (sounds, activity switches, stairs, crew stash, vote) to a new spot; it is saved on the scene, and the sound plays from where the button now sits. `api.resetSpots(scene)` puts them all back.
- Buttons are fainter (45%) until the mouse is over them.

## 1.0.0-alpha.15 (2026-12-19)

- Pack 2.5.0. Interactables: every room has things to click. A ▶ button plays a sound for everyone nearby (a random take each time); a ⇄ button opens or shuts something (garage door, car lift, cell, cage gate, padlock, blast door): sound only, walls and doors do not change. Ops floor buttons appear as the Morale art adds the object (arcade, pool, bar, TV, ping pong, kitchen). Electrical ones do nothing in a power cut.
- New activity loops from "HQ Audio v2": sparring practice (dojo), busy bar (lounge), machine shop (workshop), cyber clinic (medbay); plus rehearse (studio), interrogation (lockup), laundry (utility).
- Made in code: arcade machine (3 takes), TV switching on.
- Audio v2 credits in `art-packs/last-haiku/audio/credits/Interactions-v2.txt`.

## 1.0.0-alpha.14 (2026-12-19)

- Pack 2.4.0. Room backgrounds at half the volume. The ops floor stops at the Open Bar loop (no kitchen sizzle at high Morale).
- Activity loops: a clickable spot in the garage, workshop, dojo, office, medbay and lounge starts or stops someone working there, for everyone. Players can use them (a GM must be online). Silent during a power cut.
- Room details: now and then a room plays one of its small sounds (pipe knock, espresso, cell door, padlock, tape deck, footsteps on the stairs) for players whose token is in it.
- Made-in-code sounds (ours, no recordings): a netrunner jack-in and data burst in the server room, a "breaking news" sting in the studio. `tools/make_synth_sounds.py`.

## 1.0.0-alpha.13 (2026-12-19)

- Room sounds (pack 2.3.0): every room, the ops floor and the corridors play a looping background that follows facility level, Morale Boost and day or night. Uses Foundry ambient sounds, so walls block them and each player hears where their token is.
- Power out: the breaker is heard, then lights and all room sounds cut. Power back on: breaker, then everything returns.
- Audio: "Last Haiku HQ Audio v1" mixes, CC BY-SA 4.0; source credits in `art-packs/last-haiku/audio/credits`.

## 1.0.0-alpha.12 (2026-12-19)

- Room cards (hold I) no longer stick on screen after a quick tap.
- Clearing a vote also removes its ballots.
- The "Facility vote" button on the ops floor shows only to the crew and GMs.
- The vote window drops its "No GM is online" line when someone connects.
- Switching emblem no longer leaves the old custom image path behind.

## 1.0.0-alpha.11 (2026-12-19)

First version on GitHub. A full rebuild for Foundry V13 on top of Pneuma Crew Tools; it shares no code with 0.4.11.

- HQ map built from an art pack ("Basement HQ", pack 2.2.1); one tile per room, picture swapped by facility level.
- Follows Crew Tools' HQ improvements: room art, lights, moving effects, hallway and ops-floor stages (Morale Boost), guide lines, boarded and locked doors for unbuilt rooms. Unbuilt rooms are dark.
- Stairs up/down between scenes, crew stash button, hold-I room info.
- Power states (normal, emergency lights, power out), alarm, day and night.
- Named crews, an emblem per headquarters, more than one headquarters.
- Advisory facility vote (first choice 2 points, second 1).

Not in this version: the old HQ Ledger, rent and billing windows of 0.4.11 (Crew Tools covers them).
