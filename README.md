# 星图测绘者 · Starlight Cartographer

原创 2D 太空探索游戏（make.fun 赏金 `best-space-exploration-game-20261204-1200` 参赛作品）。

## 玩法

驾驶勘测船，在 2400×1500 的星系里绘完七处星图，再回航家园站归档：

- **推进**：WASD / 方向键（带惯性与漂移），或鼠标点击设航线自动飞行。
- **扫描**：飞到行星附近按 `E`（或点到行星附近），测绘该处并带回资源。
- **资源**：矿石 / 晶体 / 数据，HUD 顶部实时显示；小行星带近距离掠过可采矿，漂流燃料舱补燃料。
- **抉择**：燃料只够走半程——绕路捡燃料舱、回站免费加满，还是直冲远处高产行星；小行星带是捷径也是险路。
- **胜利**：七处全部绘入星图后，停靠家园站归档，结算分数（资源 + 发现 + 时间奖励）。船体归零则任务失败。

## 结构

- `game/index.html` — 页面入口（纯静态，无网络请求）
- `game/src/config.js` — 全部调参与七处地点
- `game/src/random.js` — 种子随机数（截图可复现）
- `game/src/world.js` — 规则与状态：飞船物理、扫描、采矿、日志、胜负
- `game/src/input.js` — 键盘 + 鼠标输入
- `game/src/render.js` — 绘制：星空、行星、飞船、HUD、发现日志、小地图
- `game/src/shots.js` — 四张截图的确定性场景（自动驾驶实机推演）
- `game/src/main.js` — 启动与主循环
- `main.ts` — 交付程序（Node 22，仅标准库）：复制 `game/` 与 `screenshots/`，用 `vendor/makefun-game.ts` 写 `dossier.json`
- `vendor/makefun-game.ts` — kit 原件，未改动
- `serve.ts` — 本地静态服务器（开发用）

## 本地运行

```sh
node serve.ts        # 打开 http://localhost:8080
```

## 交付自测

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # 写出 dossier.json
```

## ⚠️ 重要：开赛前构建，须在窗口内重建

本作品在开赛（2026-12-04 20:00 CST）前构建。按 `thinking_in_window` 规则，**开赛后必须另起新 session 重建 / 重新打包才能提交**——本目录的构建产物与 bundle 均不可直接用于提交，提交前请在开赛后的新 session 里重做。
