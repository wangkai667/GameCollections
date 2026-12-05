# GameCollections

LayaAir 3.4 Pure Single-Player 3D & Mini-Game Flagships Monorepo (100% offline zero-server playable).

## Flagship 3D Action Roguelite Shooters

### 1. Arena Grapple 3D / 《灰盒钩索 3D》 (`projects/sb-arena-fps`)
- **Core Loop**: High-speed 3D grapple sling-vaulting, aerial bullet-time (`0.38x`), wall-kick crits, Blue Fist energy orb parrying (`[V]`), and Style Rank (`D -> SSS`).
- **Content**: 6 PBR 3D weapons × 3 branches (`18` builds), 5 playable operators (incl. `ECLIPSE`), 8 pre-run dual-slot cyber chips, 12 mods + 6 synergies, 4 sculpted bosses (`OMEGA-09`, `VALKYRIE-07`, `INFERNO-X`, `MIRAGE-ZERO`), 6 Campaign stages + True Ending `ECLIPSE CITADEL (R7)`, 6 hidden 3D Intel Tapes, mid-run 3-choice encounter events, Endless Tower, Weekly Mutator Cups, Custom Share-Code Sandbox, Live DPS 3D Firing Range, 3D Holographic Ghost Racing (`GH-AFPS-...`), and S1 15-Tier Season Pass + Daily Bounties.

### 2. Midnight Rescue / 《暗夜街区双枪》 (`projects/sb-zombie-rescue`)
- **Core Loop**: Top-down 3D cyber-noir twin-stick extraction roguelite — rescue trapped souls, manage parked-vehicle collateral insurance risk, gamble on 30s Blood-Moon Overtime (`1.8x` payout), and trigger Soul Nova.
- **Content**: 8 dual-wield weapons × 3 branches (`24` builds) + 8 super-weapon evolutions, 5 agents (incl. `ZERO-K`), 8 relics, deployable sentry/cryo/wingman gadgets, 6 biomes (incl. True Ending `ZERO REACTOR D6`), 4 sculpted street bosses (incl. spinning-drill `DRILL-REAPER`), 6 hidden 3D Intel Tapes, mid-run encounter events, Boss Rush, Weekly Cups, Custom Share-Code Sandbox, Weapon Lab, 3D Ghost Racing (`GH-ZR-...`), and S1 Season Pass.

### 3. Additional Prototypes & Mini-Games (`projects/`)
- **Flagships**: `pachinko-rogue`, `backpack-forge`, `kingdom-defense`
- **Sandbox Prototypes**: `sb-mosquito-slap`, `sb-rainbow-orbit`, `sb-pixel-vet`, `sb-voxel-tps`
- **Casual Collection**: `wc-gobble`, `wc-hexa-sort`, `wc-level-devil`, `wc-stacktris`, `wc-eggy-car`, `wc-sausage-flip`, `wc-slice-master`, `wc-splashy-merge`, `wc-jelly-run`, `wc-man-runner`, `wc-zhenxie-2048`

## Quick Start (Web Preview)

```bash
# Build web bundles
npm run build:shooters

# Start local static preview server (http://127.0.0.1:4173/)
npm run preview
```

Open in Chrome / Safari / Edge:
- Hub: `http://127.0.0.1:4173/sandbox/`
- Arena Grapple 3D: `http://127.0.0.1:4173/sandbox/sb-arena-fps/`
- Midnight Rescue: `http://127.0.0.1:4173/sandbox/sb-zombie-rescue/`

## Verification & Packaging Scripts

```bash
npm run typecheck       # Strict TypeScript check across all 20 LayaAir projects
npm run test:shooters   # Deterministic unit & store-kit integrity tests (6/6)
npm run package:all     # Export standalone Steam (Electron) & TapTap (Capacitor) kits
npm run build:store-kit # Compose official Steam/TapTap capsules, icons, posters & store copy
```

## Release Artifacts

- `release/steam/` — Standalone Steam / Steam Deck Electron shells + SteamPipe scripts
- `release/taptap/` — Standalone TapTap Android Capacitor shells + Bluetooth gamepad manifest
- `release/store-assets/` — Official-spec Steam & TapTap capsules, 512×512 icons, banners, screenshots & EN/ZH store copy
