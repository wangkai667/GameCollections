# Arena Grapple 3D — 灰盒钩索 FPS — Steam PC & Steam Deck Release Package

## 1. Local Launch (Electron + Steamworks IPC)
```bash
cd release/steam/arena-grapple-3d
npm install
npm start
```

## 2. Build Distributable Binaries (Windows / macOS / SteamOS Linux)
```bash
npm run dist:win     # Windows x64 (.exe + win-unpacked)
npm run dist:linux   # Steam Deck / SteamOS (AppImage + linux-unpacked)
npm run dist:mac     # macOS (.dmg)
```

## 3. Upload to Steamworks via SteamPipe
1. Replace `steam_appid.txt` and `steamcmd/*.vdf` IDs with your Steamworks Partner AppID/DepotIDs.
2. Import `steam_achievements.json` in Steamworks Partner -> Stats & Achievements.
3. Run: `steamcmd +login <user> +run_app_build steamcmd/app_build.vdf +quit`.
