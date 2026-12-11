/**
 * Bilingual Localization Dictionary (zh-CN / en-US) for 《画条路 / Rainbow Orbit Draw》.
 * Pure TypeScript (zero Laya dependency) for headless unit testing & instant live language switching.
 */

export type OrbitLang = 'zh' | 'en';

export interface OrbitLocaleStrings {
    gameTitle: string;
    gameSubtitle: string;
    titleGestureHint: string;
    modeEndless: string;
    modeCampaign: string;
    modeDaily: string;
    modeWardrobe: string;
    autoSavedBadge: string;
    continueEndless: (stage: number) => string;
    newRunRestart: string;
    saveExit: string;
    milestoneHeading: string;
    unlockAfterEndless: (stage: number) => string;
    unlockAfterStory: (level: number) => string;
    statBestRecord: string;
    statTotalStars: string;
    statParCrowns: string;
    chapterStoryBtn: string;
    guideFull: string;
    guideHalf: string;
    guideShort: string;
    guideOff: string;
    guideShortFull: string;
    guideShortMid: string;
    guideShortOff: string;
    endlessHeroTitle: (stage: number) => string;
    endlessGuideRule: string;
    tierNames: readonly [string, string, string, string, string];
    menuEndlessTip: (stage: number) => string;
    menuCampaignTip: (stars: number, total: number) => string;
    menuDailyTip: (dateKey: string, done: boolean) => string;
    menuLevelLockedToast: (prevLevel: number) => string;
    menuMilestoneLockedToast: (prevStage: number) => string;
    menuExitSavedToast: (stage: number) => string;
    chapterFreePlayNote: string;
    chapterIntroGuideNote: string;
    chapterHardModeNote: string;
    chapterBannerLine: (name: string, relic: string, recovered: boolean, guide: string, cleared: number) => string;
    storyGrandFinaleHeader: string;
    storyRelicHeader: (relic: string) => string;
    storySightCh1: string;
    storySightHard: string;
    storySubFinale: (stars: number, totalStars: number, crowns: number, totalStages: number) => string;
    storySubEpilogue: (idx: number, relic: string) => string;
    storySubPrologue: (startLv: number, endLv: number, relic: string, sight: string) => string;
    endlessStage10Toast: string;
    endlessMasterToast: (stage: number, tier: number, tierName: string, arch: string) => string;
    endlessTierUpToast: (stage: number, tier: number, tierName: string, arch: string) => string;
    endlessNormalToast: (stage: number, tier: number, tierName: string, arch: string, guide: string) => string;
    dailyToast: (weekday: string, tier: number, tierName: string, arch: string) => string;
    achTooltipUnlocked: string;
    achTooltipLocked: string;
    tipBridge: string;
    tipBounce: string;
    tipBoost: string;
    tipMagnet: string;
    tipErase: string;
    tipUndo: string;
    tipRedo: string;
    tipClear: string;
    tipPlay: string;
    tipStop: string;
    tipHint: string;
    tipMenu: string;
    tipSettings: string;
    tipSpeed: string;
    winHeaderFinal: string;
    winHeaderChapter: string;
    winHeaderMaster: string;
    winHeaderPerfect: string;
    winHeaderDaily: string;
    winHeaderNormal: string;
    failTitleCrystal: string;
    failTitleBounds: string;
    failHintUndo: string;
    failHintRetry: string;
    btnNext: string;
    btnEpilogue: string;
    btnFinale: string;
    btnEnterEndless: string;
    btnReplay: string;
    btnLevels: string;
    btnSaveMenu: string;
    btnMicroEdit: string;
    btnUndoKey: string;
    btnClearKey: string;
    badgeNewBest: string;
    badgeZeroInk: string;
    badgeGraze: string;
    badgeWarp: string;
    badgeCloud: string;
    badgeParArtist: string;
    settingsTitle: string;
    settingsBgm: string;
    settingsSfx: string;
    settingsShake: string;
    settingsQuickShape: string;
    settingsHaptics: string;
    settingsQuality: string;
    settingsLanguage: string;
    settingsReset: string;
    settingsResetConfirm: string;
    settingsOn: string;
    settingsOff: string;
    qualityAuto: string;
    qualityHigh: string;
    qualityMedium: string;
    qualityLow: string;
    wardrobeHeading: string;
    achievementsHeading: string;
    equippedTag: string;
    equipBtn: string;
    achievementUnlocked: string;
    ddaHintNudge: string;
    storyBtnStart: string;
    storyBtnNext: string;
    storyBtnEndless: string;
    trialPill: string;
    unlockedText: string;
    lockedText: string;
    adHintBadge: string;
    adBonusInkBtn: string;
    adSkipStageBtn: string;
    adCancelledToast: string;
    adUnavailableToast: string;
    adHintUnlockedToast: string;
    adBonusInkToast: string;
    adStageSkippedToast: string;
}

const ZH_STRINGS: OrbitLocaleStrings = {
    gameTitle: '画条路',
    gameSubtitle: '一笔画条彩虹路，带星云小云团回家',
    titleGestureHint: '拖动任意空白处画线 · Space 发射',
    modeEndless: '无尽',
    modeCampaign: '96关',
    modeDaily: '每日',
    modeWardrobe: '装扮',
    autoSavedBadge: '已自动存档',
    continueEndless: (s) => `继续 ∞${s}`,
    newRunRestart: '从 #1 重开',
    saveExit: '退出',
    milestoneHeading: '快捷起点',
    unlockAfterEndless: (s) => `通 ∞${s}`,
    unlockAfterStory: (lv) => `通第 ${lv} 关解锁`,
    statBestRecord: '最高',
    statTotalStars: '星星',
    statParCrowns: '皇冠',
    chapterStoryBtn: '剧情',
    guideFull: '完整辅助',
    guideHalf: '半程辅助',
    guideShort: '短程辅助',
    guideOff: '无辅助',
    guideShortFull: '辅助',
    guideShortMid: '短辅',
    guideShortOff: '无辅',
    endlessHeroTitle: (s) => `无尽 · 第 ∞${s} 关`,
    endlessGuideRule: '',
    tierNames: ['新星', '漫游', '秘境', '星渊', '宗师'],
    menuEndlessTip: (s) => `无尽 · 第 ∞${s} 关`,
    menuCampaignTip: (st, tot) => `${tot / 3}关 · ★ ${st}/${tot}`,
    menuDailyTip: (d, done) => `每日 · ${d}${done ? ' ✓' : ''}`,
    menuLevelLockedToast: (lv) => `通关第 ${lv} 关解锁`,
    menuMilestoneLockedToast: (s) => `通关第 ∞${s} 关解锁`,
    menuExitSavedToast: (s) => `已保存至 ∞${s}`,
    chapterFreePlayNote: '自由畅玩',
    chapterIntroGuideNote: '辅助渐进关闭',
    chapterHardModeNote: '无辅助挑战',
    chapterBannerLine: (name, _relic, rec, _guide, cleared) =>
        `${name}   ·   已通 ${cleared}/12${rec ? ' ✓' : ''}`,
    storyGrandFinaleHeader: '96关全通关!',
    storyRelicHeader: (relic) => `寻回圣物 · ${relic}`,
    storySightCh1: '辅助渐进关闭',
    storySightHard: '纯物理直觉',
    storySubFinale: (stars, totalStars, crowns, totalStages) =>
        `★ ${stars}/${totalStars}   ·   皇冠 ${crowns}/${totalStages}`,
    storySubEpilogue: (idx, relic) => `圣物 ${idx}/5 ·「${relic}」`,
    storySubPrologue: (s, e, relic) => `第 ${s}-${e} 关   ·   圣物「${relic}」`,
    endlessStage10Toast: '★ 第6关难度升级 · 辅助线关闭 · 禁画雷云与硬核物理开启!',
    endlessMasterToast: (s, t, tn, arch) => `★ 大师试炼 · ∞${s} · T${t} ${tn} · ${arch}`,
    endlessTierUpToast: (s, t, tn, arch) => `阶位晋升 · ∞${s} · T${t} ${tn} · ${arch}`,
    endlessNormalToast: (s, t, tn, arch, guide) => `∞${s} · T${t} ${tn} · ${arch} · ${guide}`,
    dailyToast: (wd, t, tn, arch) => `每日神图 · ${wd} · T${t} ${tn}${arch ? ` · ${arch}` : ''}`,
    achTooltipUnlocked: '已达成',
    achTooltipLocked: '未解锁',
    tipBridge: '星桥 [1]（1×省墨·按住Shift画直线）',
    tipBounce: '弹力粉垫 [2]（1.15×墨·高抛越障）',
    tipBoost: '薄荷加速道 [3]（4×墨·短距助推/陡坡无推力）',
    tipMagnet: '星磁过山车 [4]（2.25×墨·倒挂翻滚）',
    tipErase: '橡皮擦 [E] (右键速擦)',
    tipUndo: '撤销 [Z]',
    tipRedo: '重做 [Y]',
    tipClear: '清空 [R]',
    tipPlay: '发射 [Space]',
    tipStop: '返回编辑 [Space]',
    tipHint: '参考星轨提示 [H]',
    tipMenu: '菜单 / 选关 / 装扮',
    tipSettings: '设置 / 音效 / 语言',
    tipSpeed: '飞行倍率 [F]',
    winHeaderFinal: '96关全通关!',
    winHeaderChapter: '章节通关!',
    winHeaderMaster: '试炼通关!',
    winHeaderPerfect: '完美通关!',
    winHeaderDaily: '每日通关!',
    winHeaderNormal: '通关成功!',
    failTitleCrystal: '撞到紫晶啦',
    failTitleBounds: '飞出星海啦',
    failHintUndo: '保留画线继续微调',
    failHintRetry: '换个角度再试一次',
    btnNext: '下一关',
    btnEpilogue: '章节尾声',
    btnFinale: '终章庆典',
    btnEnterEndless: '进入无尽',
    btnReplay: '重玩',
    btnLevels: '选关',
    btnSaveMenu: '菜单',
    btnMicroEdit: '微调',
    btnUndoKey: '撤销',
    btnClearKey: '清空',
    badgeNewBest: '★ 新纪录',
    badgeZeroInk: '零墨顺滑',
    badgeGraze: '擦晶高手',
    badgeWarp: '星门穿梭',
    badgeCloud: '粉云腾跃',
    badgeParArtist: '精省画师',
    settingsTitle: '设置',
    settingsBgm: '音乐',
    settingsSfx: '音效',
    settingsShake: '微震',
    settingsQuickShape: '自动校直',
    settingsHaptics: '震动反馈',
    settingsQuality: '画质',
    settingsLanguage: '语言',
    settingsReset: '重置存档',
    settingsResetConfirm: '再次点击确认',
    settingsOn: '开',
    settingsOff: '关',
    qualityAuto: '自动',
    qualityHigh: '高',
    qualityMedium: '中',
    qualityLow: '低',
    wardrobeHeading: '装扮',
    achievementsHeading: '成就',
    equippedTag: '已穿戴',
    equipBtn: '换上',
    achievementUnlocked: '成就达成!',
    ddaHintNudge: '点右上角灯泡可看参考线',
    storyBtnStart: '出发',
    storyBtnNext: '下一章',
    storyBtnEndless: '进入无尽',
    trialPill: '试炼',
    unlockedText: '已解锁',
    lockedText: '未解锁',
    adHintBadge: '广告提示',
    adBonusInkBtn: '看广告 +35%墨水',
    adSkipStageBtn: '看广告跳过本关',
    adCancelledToast: '需看完视频才能领取奖励哦',
    adUnavailableToast: '暂无可用广告，请稍后再试',
    adHintUnlockedToast: '参考提示已解锁 · 本关可随时开关',
    adBonusInkToast: '已补充 +35% 额外墨水，快去微调画桥！',
    adStageSkippedToast: '已跳过本关，前往下一关！',
};

const EN_STRINGS: OrbitLocaleStrings = {
    gameTitle: 'Rainbow Orbit Draw',
    gameSubtitle: 'Sketch a rainbow bridge to guide Star-Cloud home',
    titleGestureHint: 'Drag anywhere to draw · Space to launch',
    modeEndless: 'Endless',
    modeCampaign: '96 Stages',
    modeDaily: 'Daily',
    modeWardrobe: 'Style',
    autoSavedBadge: 'Auto-Saved',
    continueEndless: (s) => `Play ∞${s}`,
    newRunRestart: 'Restart #1',
    saveExit: 'Exit',
    milestoneHeading: 'Fast Travel',
    unlockAfterEndless: (s) => `Clear ∞${s}`,
    unlockAfterStory: (lv) => `Clear Lv.${lv}`,
    statBestRecord: 'Best',
    statTotalStars: 'Stars',
    statParCrowns: 'Crowns',
    chapterStoryBtn: 'Story',
    guideFull: 'Full Guide',
    guideHalf: 'Half Guide',
    guideShort: 'Short Guide',
    guideOff: 'No Guide',
    guideShortFull: 'Guide',
    guideShortMid: 'Short',
    guideShortOff: 'No Aid',
    endlessHeroTitle: (s) => `Endless · Stage ∞${s}`,
    endlessGuideRule: '',
    tierNames: ['Nova', 'Drift', 'Nebula', 'Abyss', 'Master'],
    menuEndlessTip: (s) => `Endless · Stage ∞${s}`,
    menuCampaignTip: (st, tot) => `${tot / 3} Stages · ★ ${st}/${tot}`,
    menuDailyTip: (d, done) => `Daily · ${d}${done ? ' ✓' : ''}`,
    menuLevelLockedToast: (lv) => `Clear Stage ${lv} to unlock`,
    menuMilestoneLockedToast: (s) => `Clear ∞${s} to unlock`,
    menuExitSavedToast: (s) => `Saved at ∞${s}`,
    chapterFreePlayNote: 'Free Play',
    chapterIntroGuideNote: 'Guided',
    chapterHardModeNote: 'No Guide',
    chapterBannerLine: (name, _relic, rec, _guide, cleared) =>
        `${name}   ·   ${cleared}/12${rec ? ' ✓' : ''}`,
    storyGrandFinaleHeader: '96 Stages Complete!',
    storyRelicHeader: (relic) => `Relic · ${relic}`,
    storySightCh1: 'Guided',
    storySightHard: 'Pure Intuition',
    storySubFinale: (stars, totalStars, crowns, totalStages) =>
        `★ ${stars}/${totalStars}   ·   Crowns ${crowns}/${totalStages}`,
    storySubEpilogue: (idx, relic) => `Relic ${idx}/5 · ${relic}`,
    storySubPrologue: (s, e, relic) => `Stages ${s}-${e}   ·   ${relic}`,
    endlessStage10Toast: '★ Stage ∞6 Inflection · Sightline OFF · No-Draw & Precision Active!',
    endlessMasterToast: (s, t, tn, arch) => `★ Master Trial · ∞${s} · T${t} ${tn} · ${arch}`,
    endlessTierUpToast: (s, t, tn, arch) => `Tier Up · ∞${s} · T${t} ${tn} · ${arch}`,
    endlessNormalToast: (s, t, tn, arch, guide) => `∞${s} · T${t} ${tn} · ${arch} · ${guide}`,
    dailyToast: (wd, t, tn, arch) => `Daily Challenge · ${wd} · T${t} ${tn}${arch ? ` · ${arch}` : ''}`,
    achTooltipUnlocked: 'Unlocked',
    achTooltipLocked: 'Locked',
    tipBridge: 'Star Bridge [1] (1× Ink · Shift = Ruler)',
    tipBounce: 'Pink Trampoline [2] (1.15× Ink)',
    tipBoost: 'Mint Boost Rail [3] (4× Ink · Short Burst / Flat-Gentle Only)',
    tipMagnet: 'Magnet Coaster [4] (2.25× Ink · Loops/Ceilings)',
    tipErase: 'Eraser [E] (RMB Quick Erase)',
    tipUndo: 'Undo [Z]',
    tipRedo: 'Redo [Y]',
    tipClear: 'Clear [R]',
    tipPlay: 'Launch [Space]',
    tipStop: 'Edit [Space]',
    tipHint: 'Blueprint Hint [H]',
    tipMenu: 'Menu / Atlas / Style',
    tipSettings: 'Settings / Audio / Lang',
    tipSpeed: 'Flight Speed [F]',
    winHeaderFinal: '96 Stages Complete!',
    winHeaderChapter: 'Chapter Clear!',
    winHeaderMaster: 'Trial Clear!',
    winHeaderPerfect: 'Perfect!',
    winHeaderDaily: 'Daily Clear!',
    winHeaderNormal: 'Stage Clear!',
    failTitleCrystal: 'Hit Crystal',
    failTitleBounds: 'Out of Bounds',
    failHintUndo: 'Keep tweaking strokes',
    failHintRetry: 'Try a fresh angle',
    btnNext: 'Next',
    btnEpilogue: 'Epilogue',
    btnFinale: 'Finale',
    btnEnterEndless: 'Endless',
    btnReplay: 'Replay',
    btnLevels: 'Levels',
    btnSaveMenu: 'Menu',
    btnMicroEdit: 'Tweak',
    btnUndoKey: 'Undo',
    btnClearKey: 'Clear',
    badgeNewBest: '★ Best',
    badgeZeroInk: 'Zero-Ink',
    badgeGraze: 'Graze',
    badgeWarp: 'Warp',
    badgeCloud: 'Bounce',
    badgeParArtist: 'PAR',
    settingsTitle: 'Settings',
    settingsBgm: 'Music',
    settingsSfx: 'SFX',
    settingsShake: 'Shake',
    settingsQuickShape: 'Auto-Snap',
    settingsHaptics: 'Haptics',
    settingsQuality: 'Quality',
    settingsLanguage: 'Language',
    settingsReset: 'Reset Save',
    settingsResetConfirm: 'Tap Again to Reset',
    settingsOn: 'ON',
    settingsOff: 'OFF',
    qualityAuto: 'Auto',
    qualityHigh: 'High',
    qualityMedium: 'Med',
    qualityLow: 'Low',
    wardrobeHeading: 'Style',
    achievementsHeading: 'Awards',
    equippedTag: 'Equipped',
    equipBtn: 'Equip',
    achievementUnlocked: 'Unlocked!',
    ddaHintNudge: 'Tap the lightbulb for a hint',
    storyBtnStart: 'Play',
    storyBtnNext: 'Next',
    storyBtnEndless: 'Endless',
    trialPill: 'Trial',
    unlockedText: 'Unlocked',
    lockedText: 'Locked',
    adHintBadge: 'AD HINT',
    adBonusInkBtn: 'Ad +35% Ink',
    adSkipStageBtn: 'Ad Skip Stage',
    adCancelledToast: 'Watch full video to claim reward',
    adUnavailableToast: 'Ad unavailable right now — try again later',
    adHintUnlockedToast: 'Hint unlocked for this stage!',
    adBonusInkToast: '+35% bonus ink added — tweak your bridge!',
    adStageSkippedToast: 'Stage skipped — onward!',
};

export function getOrbitStrings(lang: OrbitLang): OrbitLocaleStrings {
    return lang === 'en' ? EN_STRINGS : ZH_STRINGS;
}
