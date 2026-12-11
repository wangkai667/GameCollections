# 《解开耳机线》 — 微信竖屏小游戏上架包

- **当前配置 AppID**：`touristappid`（正式创建 AppID 后执行 `WECHAT_APPID_UNTANGLE=wx你的AppID npm run package:wechat:untangle` 即可绑定）
- **导入路径**：`release/wechat/untangle-cord/`
- **内置适配链**：`weapp-adapter.js` + `laya.core.js` + `laya.webgl_2D.js` + `laya.adapter-weixin.js` + `bundle.js`（100% 程序化 2.5D 图形与 WebAudio ASMR，零外部音视频膨胀）
- **流量主 IAA 开关**：默认 `UNTANGLE_AD_CONFIG.enabled = false`（100% 离线单机送审安全）。开通流量主后只需在 `projects/wc-untangle-cord/src/game/UntangleConfig.ts` 中将 `enabled` 改为 `true` 并填入 `adunit-xxxx`，重新打包即可上线全部激励视频 / 插屏 / Banner 位！
