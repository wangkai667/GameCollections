# 《块块滑出去：Brick Out》 — 微信竖屏小游戏上架包

- **当前配置 AppID**：`wxfc9ef0c9211e46bb`（正式创建 AppID 后执行 `WECHAT_APPID_BRICK_OUT=wx你的AppID npm run package:wechat:brick-out` 即可绑定）
- **导入路径**：`release/wechat/brick-out/`
- **内置适配链**：`weapp-adapter.js` + `laya.core.js` + `laya.webgl_2D.js` + `laya.adapter-weixin.js` + `bundle.js`（100% 程序化 2.5D 高清木艺纹理与 WebAudio 双层木琴 ASMR，远低于微信 4 MB 主包限制）
- **流量主 IAA 开关**：默认 `BRICK_AD_CONFIG.enabled = false`（离线送审安全）。开通流量主后在 `projects/wc-brick-out/src/game/BrickOutConfig.ts` 中配置 `adunit-xxxx` 重新打包即可启用激励视频！
