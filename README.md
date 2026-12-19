# RAVEN//OS — HQ Extension (`raven-crew-hq`)

An upgradable headquarters map for **Cyberpunk RED** (RED-Core) on **Foundry VTT**, built on top of **Pneuma Crew Tools**. The map follows the HQ improvements Crew Tools holds: rooms, lights, hallways and guide lines change as facilities are built, upgraded or removed. It never writes Crew Tools data.

- Foundry V13, RED-Core 0.93.2, Pneuma Crew Tools 2.0.4 or newer (required). Moving effects use JB2A (`jb2a_patreon`) when it is active.
- One map, crew, emblem and facility vote per headquarters. GM window: **RAVEN//OS — HQ Map** (button in the Crew Tools panel).
- Art comes from a swappable art pack (`art-packs/last-haiku`, "Basement HQ"), built by `tools/build_pack.py`.
- Changes: [`docs/CHANGELOG.md`](docs/CHANGELOG.md).

## Install

In Foundry: **Add-on Modules → Install Module**, paste this manifest URL:

```
https://github.com/raven-os-vtt/raven-crew-hq/releases/latest/download/module.json
```

Updates then arrive through Foundry's normal **Update** button.

## Releases (for maintainers)

On GitHub: **Releases → Draft a new release**, new tag `v<version>` matching `version` in `module.json` (`v1.0.0` for `1.0.0`), then **Publish**. The Release workflow attaches `module.zip` and `module.json`. Tick **Set as a pre-release** for anything not yet tested: Foundry's Update button ignores pre-releases; a normal release becomes "latest" and reaches every server on Update.

Part of the RAVEN//OS modules by [raven-os-vtt](https://github.com/raven-os-vtt). MIT licensed.
