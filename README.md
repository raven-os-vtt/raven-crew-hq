# RAVEN//OS — HQ Extension

An upgradable headquarters map for **Cyberpunk RED** (RED-Core) on **Foundry VTT V13**, built on top of **Pneuma's Crew Tools**. Crew Tools keeps the HQ's books; this module draws them. As facilities are built, upgraded or removed in Crew Tools, the map changes: rooms fill in, lights come on, doors unlock. It only reads Crew Tools data and never writes it.

<img src=".github/images/hq-extension-map.png" alt="An HQ map with some rooms built and lit, others still dark and locked" width="49%"> <img src=".github/images/hq-extension-player-window.png" alt="The player HQ window: stashes, built rooms, activities" width="49%">

## What it does

- **A map that follows the HQ:** one picture per room and facility level, with lights, moving effects and boarded-up doors for rooms not built yet. Hallways and the ops floor improve with Morale Boost.
- **Player window** ("HQ" in the Crew Tools HUD): Enter / Leave base, your stashes, built rooms and what they give, room activities, and the facility vote.
- **Things to click:** activity switches and sound buttons in every room, real Foundry doors with their own sounds, a garage shutter and blast door.
- **Power and time:** normal, emergency lights and power out, an alarm, day and night.
- **Room sound** that follows facility level, using Foundry's own ambient sounds, so walls block it.
- **Crews, emblems and votes:** named crews, an emblem per headquarters, more than one headquarters, and an advisory facility vote.
- **GM window** "RAVEN//OS — HQ Map" (button in the Crew Tools panel): build or update the map, preview levels, move buttons.

## Requirements

All three are needed. Install and enable them **before** this module:

| Needs | Version | Get it |
|---|---|---|
| Foundry VTT + Cyberpunk RED-Core | V13 (tested on 13.351) + 0.93.x (tested on 0.93.2) | |
| **Pneuma's Crew Tools** | 2.0.4 or newer | From Pneuma's post in the FVTT Cyberpunk RED Discord |
| **RAVEN//OS — Interface Core** | 0.26.0 or newer | `https://github.com/raven-os-vtt/raven-os-interface-core/releases/latest/download/module.json` |

Interface Core supplies the look of every HQ window, so Foundry will not enable the HQ Extension without it. Moving effects also use JB2A (`jb2a_patreon`) when it is active; without it they are skipped.

## Install

In Foundry: **Add-on Modules → Install Module**, paste this manifest URL, then enable it in your world together with Crew Tools and Interface Core:

```
https://github.com/raven-os-vtt/raven-crew-hq/releases/latest/download/module.json
```

The download is about 60 MB (art and audio). Updates arrive through Foundry's normal **Update** button. After an update, open the HQ Map window and press **Update map**.

## The art pack

The module ships with one art pack, **Basement HQ**, made for our own crew's base, so its preset floor emblem is theirs ("The Last Haiku"). Each headquarters can instead use no emblem (a plain floor) or your own image. Art is swappable: a pack is a folder under `art-packs/` described by `pack.json`, built with `tools/build_pack.py`.

## Known limits

- Built and tested in one long-running campaign world. A fresh world with only the requirements above has not been tested yet.
- A GM and an Assistant GM online at the same time has not been tested.
- Found a bug or have an idea? [Open an issue](https://github.com/raven-os-vtt/raven-crew-hq/issues). Changes: [`docs/CHANGELOG.md`](docs/CHANGELOG.md).

## Credits and licences

- **Code:** MIT ([`LICENSE`](LICENSE)).
- **Audio:** the room loops and sound buttons in `art-packs/last-haiku/audio` are edited mixes of recordings from Wikimedia Commons (public domain, CC0, CC BY and CC BY-SA). The mixes are shared under **CC BY-SA 4.0**, not MIT. Every source is credited in [`art-packs/last-haiku/audio/credits`](art-packs/last-haiku/audio/credits); keep those files if you redistribute. A few sounds are generated in code (`tools/make_synth_sounds.py`) and are MIT.
- **Art:** the room art was made with AI image tools for this pack.
- Built for, and thanks to, **Pneuma's Crew Tools**. This module contains none of its code.

## For maintainers

Releases are made on GitHub: **Releases → Draft a new release**, new tag `v<version>` matching `version` in `module.json`, then **Publish**. The Release workflow attaches `module.zip` and `module.json`. Anything not yet tested goes out as a **pre-release**, which Foundry's Update button ignores.

---

Part of the [RAVEN//OS modules](https://github.com/raven-os-vtt).
Unofficial fan-made module. Not affiliated with or endorsed by R. Talsorian Games, the Cyberpunk RED-Core system team, or Foundry VTT.
