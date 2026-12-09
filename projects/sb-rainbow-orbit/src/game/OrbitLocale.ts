/**
 * Bilingual Localization Dictionary (zh-CN / en-US) for 《彩虹引力画线 / Rainbow Orbit Draw》.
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
    gameTitle: '画个路',
    gameSubtitle: '一笔画条彩虹路，带星云小云团回家',
    titleGestureHint: '拖动任意空白处画线 · Space 发射',
    modeEndless: '无尽主线',
    modeCampaign: '96关图鉴',
    modeDaily: '每日神图',
    modeWardrobe: '装扮·成就',
    autoSavedBadge: '✓ 已自动存档 · 随时可安全退出',
    continueEndless: (s) => `继续挑战第 ∞${s} 关`,
    newRunRestart: '换新星图从 #1 重开',
    saveExit: '← 存档退出游戏',
    milestoneHeading: '里程碑节点直达（随时跳回已解锁的任意起点）',
    unlockAfterEndless: (s) => `通 ∞${s} 解锁`,
    unlockAfterStory: (lv) => `通关第 ${lv} 关即可解锁`,
    statBestRecord: '最高纪录',
    statTotalStars: '累计星数',
    statParCrowns: '精墨皇冠',
    chapterStoryBtn: '章节剧情',
    guideFull: '完整辅助线',
    guideHalf: '半程辅助线',
    guideShort: '短程辅助线',
    guideOff: '无辅助线',
    guideShortFull: '辅助',
    guideShortMid: '短辅',
    guideShortOff: '无辅',
    endlessHeroTitle: (s) => `无尽星途 · 当前第 ∞${s} 关`,
    endlessGuideRule: '1–6关完整辅助 · 7–8关半程 · 9关短程 · ∞10+关闭辅助线',
    tierNames: ['新星', '漫游', '秘境', '星渊', '宗师'],
    menuEndlessTip: (s) => `无尽星途主线 · 当前 ∞${s} · 自动存档`,
    menuCampaignTip: (st, tot) => `${tot / 3}关剧情图鉴 · ★ ${st}/${tot}`,
    menuDailyTip: (d, done) => `每日神图 · ${d} · ${done ? '已完成' : '待挑战'}`,
    menuLevelLockedToast: (lv) => `通关第 ${lv} 关即可解锁`,
    menuMilestoneLockedToast: (s) => `通关第 ∞${s} 关即可解锁此节点`,
    menuExitSavedToast: (s) => `已自动保存至第 ∞${s} 关，随时可安全关闭页面`,
    chapterFreePlayNote: '免解锁直玩 · 全物理新机关!',
    chapterIntroGuideNote: '1–6完整 · 7–8半程 · 9短程 · 10+关闭',
    chapterHardModeNote: '无辅助线挑战 · 1.35s 子弹时间',
    chapterBannerLine: (name, relic, rec, guide, cleared) =>
        `${name}   ·   圣物「${relic}」${rec ? ' ✓' : ''}   ·   ${guide}   ·   已通 ${cleared}/12`,
    storyGrandFinaleHeader: '★ 96关主线全通关 · 彩虹归星 ★',
    storyRelicHeader: (relic) => `★ 圣物寻回 · ${relic} ★`,
    storySightCh1: '1–6完整 · 7–9递减 · 10+纯直觉',
    storySightHard: '无辅助线 · 纯物理直觉',
    storySubFinale: (stars, totalStars, crowns, totalStages) =>
        `总星数 ★ ${stars}/${totalStars}   ·   皇冠 ${crowns}/${totalStages}   ·   五件星光圣物集齐`,
    storySubEpilogue: (idx, relic) => `已点亮第 ${idx}/5 件星光圣物「${relic}」`,
    storySubPrologue: (s, e, relic, sight) => `第 ${s}-${e} 关   ·   圣物「${relic}」   ·   ${sight}`,
    endlessStage10Toast: '★ 第10关难度升级 · 辅助线关闭 · 真烧脑画线开始!',
    endlessMasterToast: (s, t, tn, arch) => `★ 大师试炼 · ∞${s} · T${t} ${tn} · ${arch}`,
    endlessTierUpToast: (s, t, tn, arch) => `阶位晋升 · ∞${s} · T${t} ${tn} · ${arch}`,
    endlessNormalToast: (s, t, tn, arch, guide) => `∞${s} · T${t} ${tn} · ${arch} · ${guide}`,
    dailyToast: (wd, t, tn, arch) => `每日神图 · ${wd} · T${t} ${tn}${arch ? ` · ${arch}` : ''}`,
    achTooltipUnlocked: '已达成',
    achTooltipLocked: '未解锁',
    tipBridge: '星桥 [1]（1×省墨·按住Shift画直线）',
    tipBounce: '弹力粉垫 [2]（1.15×墨·高抛越障）',
    tipBoost: '薄荷加速道 [3]（2.45×墨·平缓助推/陡坡无推力）',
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
    winHeaderFinal: '★ 96关全通 · 彩虹归星! ★',
    winHeaderChapter: '★ 章节试炼通关 · 寻回圣物! ★',
    winHeaderMaster: '★ 大师试炼通关! ★',
    winHeaderPerfect: '★ 满星皇冠完美! ★',
    winHeaderDaily: '每日神图通关!',
    winHeaderNormal: '星轨着陆成功!',
    failTitleCrystal: '撞到紫晶石啦!',
    failTitleBounds: '飞出彩虹云海啦!',
    failHintUndo: '保留画线继续微调，或一键撤销上一笔',
    failHintRetry: '换个角度画线，再试一次吧！',
    btnNext: '下一关',
    btnEpilogue: '章节尾声',
    btnFinale: '终章庆典',
    btnEnterEndless: '进入无限',
    btnReplay: '重玩',
    btnLevels: '选关',
    btnSaveMenu: '存档/菜单',
    btnMicroEdit: '继续微调',
    btnUndoKey: '撤销 [Z]',
    btnClearKey: '清空 [R]',
    badgeNewBest: '★ 新纪录!',
    badgeZeroInk: '零墨顺滑',
    badgeGraze: '擦晶高手',
    badgeWarp: '星门穿梭',
    badgeCloud: '粉云腾跃',
    badgeParArtist: '精省画师',
    settingsTitle: '偏好与画质设置',
    settingsBgm: '背景音乐 BGM',
    settingsSfx: '互动音效 SFX',
    settingsShake: '动态镜头微震',
    settingsQuickShape: '画线自动校直 (停顿)',
    settingsHaptics: '移动端/手柄震动',
    settingsQuality: '渲染画质档位',
    settingsLanguage: '界面语言 Language',
    settingsReset: '重置本地存档',
    settingsResetConfirm: '再次点击确认重置!',
    settingsOn: '开启',
    settingsOff: '关闭',
    qualityAuto: '自动',
    qualityHigh: '高',
    qualityMedium: '中',
    qualityLow: '低',
    wardrobeHeading: '星云小云团 · 披风与主题装扮',
    achievementsHeading: '星海成就勋章',
    equippedTag: '已穿戴',
    equipBtn: '切换装扮',
    achievementUnlocked: '成就达成!',
    ddaHintNudge: '卡关了？点右上角小灯泡 [H] 可查看参考弧线',
    storyBtnStart: '启程出发',
    storyBtnNext: '踏入下一章',
    storyBtnEndless: '开启无限星途',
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
    modeWardrobe: 'Style & Awards',
    autoSavedBadge: '✓ Auto-Saved · Safe to Exit Anytime',
    continueEndless: (s) => `Continue Stage ∞${s}`,
    newRunRestart: 'New Seed from #1',
    saveExit: '← Save & Exit',
    milestoneHeading: 'Milestone Fast-Travel (Jump back to any unlocked tier)',
    unlockAfterEndless: (s) => `Clear ∞${s}`,
    unlockAfterStory: (lv) => `Clear Stage ${lv} to unlock`,
    statBestRecord: 'Best Stage',
    statTotalStars: 'Total Stars',
    statParCrowns: 'PAR Crowns',
    chapterStoryBtn: 'Story',
    guideFull: 'Full Sightline',
    guideHalf: 'Half Sightline',
    guideShort: 'Short Sightline',
    guideOff: 'Pure Intuition',
    guideShortFull: 'Guide',
    guideShortMid: 'Short',
    guideShortOff: 'No Aid',
    endlessHeroTitle: (s) => `Endless Orbit · Stage ∞${s}`,
    endlessGuideRule: 'Stages 1–6 Full · 7–8 Half · 9 Short · ∞10+ Sightline OFF',
    tierNames: ['Nova', 'Drift', 'Nebula', 'Abyss', 'Grandmaster'],
    menuEndlessTip: (s) => `Endless Journey · Stage ∞${s} · Auto-Saved`,
    menuCampaignTip: (st, tot) => `${tot / 3}-Stage Atlas · ★ ${st}/${tot}`,
    menuDailyTip: (d, done) => `Offline Daily Seed · ${d} · ${done ? 'Cleared' : 'Ready'}`,
    menuLevelLockedToast: (lv) => `Clear Stage ${lv} to unlock`,
    menuMilestoneLockedToast: (s) => `Clear Endless ∞${s} to unlock`,
    menuExitSavedToast: (s) => `Progress auto-saved at ∞${s} — safe to close anytime`,
    chapterFreePlayNote: 'Unlocked from Start · Full Toy-Box Physics!',
    chapterIntroGuideNote: '1–6 Full · 7–8 Half · 9 Short · 10+ OFF',
    chapterHardModeNote: 'No Sightline · Tight 1.35s Bullet-Time',
    chapterBannerLine: (name, relic, rec, guide, cleared) =>
        `${name}  ·  Relic: ${relic}${rec ? ' ✓' : ''}  ·  ${guide}  ·  ${cleared}/12`,
    storyGrandFinaleHeader: '★ 96-Stage Odyssey Complete · Starlight Restored ★',
    storyRelicHeader: (relic) => `★ Relic Recovered · ${relic} ★`,
    storySightCh1: '1–6 Full · 7–9 Short · 10+ Pure Intuition',
    storySightHard: 'No Sightline · Pure Physics Intuition',
    storySubFinale: (stars, totalStars, crowns, totalStages) =>
        `Stars ★ ${stars}/${totalStars}  ·  Crowns ${crowns}/${totalStages}  ·  All 5 Relics`,
    storySubEpilogue: (idx, relic) => `Relic ${idx}/5 Recovered · ${relic}`,
    storySubPrologue: (s, e, relic, sight) => `Stages ${s}-${e}  ·  Relic: ${relic}  ·  ${sight}`,
    endlessStage10Toast: '★ Stage ∞10 Inflection · Sightline OFF · True Mastery Begins!',
    endlessMasterToast: (s, t, tn, arch) => `★ Master Trial · ∞${s} · T${t} ${tn} · ${arch}`,
    endlessTierUpToast: (s, t, tn, arch) => `Tier Up · ∞${s} · T${t} ${tn} · ${arch}`,
    endlessNormalToast: (s, t, tn, arch, guide) => `∞${s} · T${t} ${tn} · ${arch} · ${guide}`,
    dailyToast: (wd, t, tn, arch) => `Daily Challenge · ${wd} · T${t} ${tn}${arch ? ` · ${arch}` : ''}`,
    achTooltipUnlocked: 'Unlocked',
    achTooltipLocked: 'Locked',
    tipBridge: 'Star Bridge [1] (1× Ink · Shift = Ruler)',
    tipBounce: 'Pink Trampoline [2] (1.15× Ink)',
    tipBoost: 'Mint Boost Rail [3] (2.45× Ink · Flat/Gentle Only)',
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
    winHeaderFinal: '★ 96-Stage Campaign Cleared! ★',
    winHeaderChapter: '★ Chapter Trial Cleared! ★',
    winHeaderMaster: '★ Master Trial Cleared! ★',
    winHeaderPerfect: '★ Perfect 3-Star Crown! ★',
    winHeaderDaily: 'Daily Challenge Cleared!',
    winHeaderNormal: 'Orbit Landing Complete!',
    failTitleCrystal: 'Bumped an Amethyst!',
    failTitleBounds: 'Drifted Beyond the Clouds!',
    failHintUndo: 'Keep tweaking strokes or Undo [Z] last line',
    failHintRetry: 'Try a fresh arc angle and launch again!',
    btnNext: 'Next',
    btnEpilogue: 'Epilogue',
    btnFinale: 'Finale',
    btnEnterEndless: 'Endless',
    btnReplay: 'Replay',
    btnLevels: 'Levels',
    btnSaveMenu: 'Hub',
    btnMicroEdit: 'Tweak',
    btnUndoKey: 'Undo [Z]',
    btnClearKey: 'Clear [R]',
    badgeNewBest: '★ New Best!',
    badgeZeroInk: 'Zero-Ink Zen',
    badgeGraze: 'Crystal Graze',
    badgeWarp: 'Warp Master',
    badgeCloud: 'Cloud Vault',
    badgeParArtist: 'PAR Artist',
    settingsTitle: 'Preferences & Quality',
    settingsBgm: 'Music Volume (BGM)',
    settingsSfx: 'Effects Volume (SFX)',
    settingsShake: 'Camera Micro-Shake',
    settingsQuickShape: 'QuickShape Auto-Snap',
    settingsHaptics: 'Touch / Gamepad Haptics',
    settingsQuality: 'Visual Quality Tier',
    settingsLanguage: 'Language / 语言',
    settingsReset: 'Reset Local Save',
    settingsResetConfirm: 'Click Again to Confirm!',
    settingsOn: 'ON',
    settingsOff: 'OFF',
    qualityAuto: 'Auto',
    qualityHigh: 'High',
    qualityMedium: 'Med',
    qualityLow: 'Low',
    wardrobeHeading: 'Star-Cloud Wizard · Cape & Trail Themes',
    achievementsHeading: 'Celestial Achievements',
    equippedTag: 'Equipped',
    equipBtn: 'Equip',
    achievementUnlocked: 'Achievement Unlocked!',
    ddaHintNudge: 'Stuck? Tap the top-right Lightbulb [H] for a hint arc',
    storyBtnStart: 'Set Sail',
    storyBtnNext: 'Next Chapter',
    storyBtnEndless: 'Enter Endless',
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
