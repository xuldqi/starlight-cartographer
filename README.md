# 星图测绘者 · Starlight Cartographer

原创 2D 太空探索游戏，纯静态文件，桌面浏览器离线运行，零网络请求。

## 玩法

驾驶勘测船，绘完七处星图，再回航家园站归档。

- **推进**：WASD 或方向键，带惯性与漂移；鼠标点击画面任意处设航线，飞船自动飞向该点。
- **扫描**：飞到一处地点附近按 E 扫描，测绘成功记入发现日志并带回资源（矿石、晶体、数据）。
- **燃料**：燃料只够走半程。路上有漂流燃料舱可捡（+40），回站停靠免费加满并修船。
- **采矿与风险**：掠过小行星带可采矿（+6 矿石，25 秒内不再产矿），撞上扣船体 12，撞后 0.8 秒免伤。
- **胜负**：七处全部绘入星图后停靠家园站归档结算；船体归零则任务失败。家园站开局已在星图上，其余六处需逐一测绘。
- **计分**：每单位资源 10 分，每处发现 100 分，胜利时时间奖励为（600 − 用时秒数，不低于 0）分。最佳分数存浏览器本地。

七处地点：家园站（出发空港）、余烬星（矿石 18）、潮汐星（晶体 16）、翠绿星（数据 20）、霜冻星（晶体 16）、废弃船红隼（数据 22）、帷幕异常（矿石 24）。

## 文件结构

```
game/
  index.html          页面入口，只加载 main.js 模块，无任何外部引用
  src/
    config.js         全部调参、七处地点、调色板与字体
    random.js         种子随机数 mulberry32
    world.js          纯规则与状态：飞船物理、扫描、采矿、日志、胜负
    input.js          键盘与鼠标输入，一次性按键用标志位队列
    render.js         全部绘画与屏幕到世界的坐标换算
    shots.js          四场截图场景与自动驾驶
    main.js           启动与主循环：固定步长、五屏切换、最佳分数、读屏播报
main.ts               交付程序：复制 game/ 与 screenshots/，写 dossier.json
serve.ts              开发用小静态服务器（只服务 game/，本地 8080）
shots.json            四张截图的场景清单（shot + seed 7）
screenshots/         四张实机截图
vendor/makefun-game.ts  kit 自带的 dossier 库（未改动）
```

## 本地运行

```sh
node serve.ts
# 打开 http://localhost:8080/
```

## 交付自测

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
# 确认 out/dossier.json 写出
```

纯逻辑自测（Node，无浏览器）：把 `game/src/config.js`、`random.js`、`world.js`、`shots.js`
拷到临时目录改后缀为 `.mjs`，导入后跑自动驾驶 `runShotSim(world, 'end')`，
确认能绘完七处并回航获胜。

## 窗口内重建说明

本仓库曾在开赛前（2026-12-04 12:00 CST 开赛前）有一版本地构建，提交 b231ecc。
开赛前 session 的 transcript 不能用于窗口内提交，因此在开赛后（2026-12-04 20:00 CST
开赛后）的新 session 里，按 kit 规则把 12 个文件先删后写、亲手重建了一遍：
`game/index.html`、`game/src/` 下 7 个模块、`main.ts`、`serve.ts`、`shots.json`、
`README.md` 均为本次窗口内重写；`screenshots/`、`vendor/`、`LICENSE` 未动。
