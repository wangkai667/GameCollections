/**
 * Secure Electron Preload Bridge exposing window.__STEAMWORKS__ to LayaAir 3.4 runtime.
 * Matches ISteamworksNativeApi in packages/framework/mvp/Stage6Commercial.ts 1:1.
 */
'use strict';

const { contextBridge, ipcRenderer } = require('electron');

const info = ipcRenderer.sendSync('steam:getInfo') || {
  appId: 480,
  personaName: 'STEAM_PLAYER',
  isSteamDeck: false,
  cloudEnabled: true,
};

contextBridge.exposeInMainWorld('__STEAMWORKS__', {
  getAppId: () => info.appId,
  getPersonaName: () => info.personaName,
  isSteamDeck: () => Boolean(info.isSteamDeck),
  isCloudEnabled: () => Boolean(info.cloudEnabled),
  cloudWrite: (filename, content) => Boolean(ipcRenderer.sendSync('steam:cloudWrite', filename, content)),
  cloudRead: (filename) => ipcRenderer.sendSync('steam:cloudRead', filename),
  unlockAchievement: (apiName) => Boolean(ipcRenderer.sendSync('steam:unlockAchievement', apiName)),
  isAchievementUnlocked: (apiName) => Boolean(ipcRenderer.sendSync('steam:isAchievementUnlocked', apiName)),
  uploadLeaderboardScore: (boardName, score, keepBest = true) =>
    Boolean(ipcRenderer.sendSync('steam:uploadScore', boardName, score, keepBest)),
  setRichPresence: (key, value) => Boolean(ipcRenderer.sendSync('steam:richPresence', key, value)),
  toggleFullscreen: () => Boolean(ipcRenderer.sendSync('app:toggleFullscreen')),
  quitApp: () => ipcRenderer.send('app:quit'),
});
