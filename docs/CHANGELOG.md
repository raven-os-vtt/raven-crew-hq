# Changelog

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
