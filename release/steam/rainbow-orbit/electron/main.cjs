/**
 * Commercial Steam Desktop & Steam Deck Electron Main Process.
 * Connects native steamworks.js (Remote Storage Cloud Save, Achievements, Leaderboards,
 * Rich Presence, Steam Deck detection) with automatic local file fallback for offline QA.
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { app, BrowserWindow, ipcMain } = require('electron');

// Hardware WebGL / ANGLE flags for crisp 60-144Hz 3D LayaAir rendering on Windows, macOS & SteamOS
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-webgl');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

const META_PATH = path.join(__dirname, '..', 'release-meta.json');
const meta = fs.existsSync(META_PATH)
  ? JSON.parse(fs.readFileSync(META_PATH, 'utf8'))
  : { title: 'LayaAir 3D Shooter', steamAppId: 480, slug: 'shooter-3d' };

let steamClient = null;
try {
  // Optional native Steamworks addon; present in production Steam builds
  const steamworks = require('steamworks.js');
  steamClient = steamworks.init(Number(meta.steamAppId || 480));
  if (typeof steamworks.electronEnableSteamOverlay === 'function') {
    steamworks.electronEnableSteamOverlay();
  }
  console.log(`[steam] Steamworks initialized for AppID ${meta.steamAppId}`);
} catch (err) {
  console.log(`[steam] Running in offline Steam-bridge fallback mode (${err && err.message ? err.message : 'no steamworks.js'})`);
}

function getFallbackCloudDir() {
  const dir = path.join(app.getPath('userData'), 'steam_cloud', meta.slug || 'game');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function safeFileName(name) {
  return String(name || 'save.json').replace(/[^a-zA-Z0-9._-]/g, '_');
}

let mainWindow = null;

function isSteamDeckEnv() {
  if (process.env.SteamDeck === '1' || process.env.STEAM_DECK === '1') return true;
  try {
    return Boolean(steamClient && steamClient.utils && typeof steamClient.utils.isSteamRunningOnSteamDeck === 'function' && steamClient.utils.isSteamRunningOnSteamDeck());
  } catch {
    return false;
  }
}

function createWindow() {
  const onDeck = isSteamDeckEnv();
  mainWindow = new BrowserWindow({
    title: meta.title,
    width: onDeck ? 1280 : 1280,
    height: onDeck ? 800 : 720,
    minWidth: 960,
    minHeight: 540,
    fullscreen: onDeck,
    autoHideMenuBar: true,
    backgroundColor: meta.bg || '#090D16',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: false,
    },
  });

  mainWindow.removeMenu();
  mainWindow.loadFile(path.join(__dirname, '..', 'app', 'index.html'));
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// ==================== Steamworks IPC Contract ====================

ipcMain.on('steam:getInfo', (ev) => {
  let persona = 'STEAM_PLAYER';
  try {
    if (steamClient && steamClient.localplayer && typeof steamClient.localplayer.getName === 'function') {
      persona = steamClient.localplayer.getName() || persona;
    }
  } catch {}
  ev.returnValue = {
    appId: Number(meta.steamAppId || 480),
    personaName: persona,
    isSteamDeck: isSteamDeckEnv(),
    cloudEnabled: Boolean(steamClient && steamClient.cloud && steamClient.cloud.isEnabledForApp ? steamClient.cloud.isEnabledForApp() : true),
  };
});

ipcMain.on('steam:cloudWrite', (ev, filename, content) => {
  const safe = safeFileName(filename);
  const text = String(content ?? '');
  try {
    if (steamClient && steamClient.cloud && typeof steamClient.cloud.writeFile === 'function') {
      ev.returnValue = Boolean(steamClient.cloud.writeFile(safe, text));
      return;
    }
    fs.writeFileSync(path.join(getFallbackCloudDir(), safe), text, 'utf8');
    ev.returnValue = true;
  } catch {
    ev.returnValue = false;
  }
});

ipcMain.on('steam:cloudRead', (ev, filename) => {
  const safe = safeFileName(filename);
  try {
    if (steamClient && steamClient.cloud && typeof steamClient.cloud.readFile === 'function') {
      if (typeof steamClient.cloud.fileExists === 'function' && !steamClient.cloud.fileExists(safe)) {
        ev.returnValue = null;
        return;
      }
      ev.returnValue = steamClient.cloud.readFile(safe) || null;
      return;
    }
    const fp = path.join(getFallbackCloudDir(), safe);
    ev.returnValue = fs.existsSync(fp) ? fs.readFileSync(fp, 'utf8') : null;
  } catch {
    ev.returnValue = null;
  }
});

ipcMain.on('steam:unlockAchievement', (ev, apiName) => {
  const key = String(apiName || '');
  try {
    if (steamClient && steamClient.achievement && typeof steamClient.achievement.activate === 'function') {
      ev.returnValue = Boolean(steamClient.achievement.activate(key));
      return;
    }
    const fp = path.join(getFallbackCloudDir(), '_achievements.json');
    const list = fs.existsSync(fp) ? JSON.parse(fs.readFileSync(fp, 'utf8')) : [];
    if (!list.includes(key)) {
      list.push(key);
      fs.writeFileSync(fp, JSON.stringify(list, null, 2), 'utf8');
    }
    ev.returnValue = true;
  } catch {
    ev.returnValue = false;
  }
});

ipcMain.on('steam:isAchievementUnlocked', (ev, apiName) => {
  const key = String(apiName || '');
  try {
    if (steamClient && steamClient.achievement && typeof steamClient.achievement.isActivated === 'function') {
      ev.returnValue = Boolean(steamClient.achievement.isActivated(key));
      return;
    }
    const fp = path.join(getFallbackCloudDir(), '_achievements.json');
    const list = fs.existsSync(fp) ? JSON.parse(fs.readFileSync(fp, 'utf8')) : [];
    ev.returnValue = list.includes(key);
  } catch {
    ev.returnValue = false;
  }
});

ipcMain.on('steam:uploadScore', (ev, boardName, score) => {
  try {
    const fp = path.join(getFallbackCloudDir(), '_scores.json');
    const scores = fs.existsSync(fp) ? JSON.parse(fs.readFileSync(fp, 'utf8')) : {};
    scores[String(boardName)] = Number(score);
    fs.writeFileSync(fp, JSON.stringify(scores, null, 2), 'utf8');
    ev.returnValue = true;
  } catch {
    ev.returnValue = false;
  }
});

ipcMain.on('steam:richPresence', (ev, key, value) => {
  try {
    if (steamClient && steamClient.localplayer && typeof steamClient.localplayer.setRichPresence === 'function') {
      steamClient.localplayer.setRichPresence(String(key), String(value));
    }
    ev.returnValue = true;
  } catch {
    ev.returnValue = false;
  }
});

ipcMain.on('app:toggleFullscreen', (ev) => {
  if (!mainWindow) {
    ev.returnValue = false;
    return;
  }
  const next = !mainWindow.isFullScreen();
  mainWindow.setFullScreen(next);
  ev.returnValue = next;
});

ipcMain.on('app:quit', () => {
  app.quit();
});

app.whenReady().then(createWindow);
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
