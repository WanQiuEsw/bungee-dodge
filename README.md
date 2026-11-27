<p align="center">
  <img src="assets/icons/icon.jpg" alt="Bungee Dodge logo" width="136" height="136" style="border-radius: 30px;">
</p>

<h1 align="center">Bungee Dodge — 下班蹦极 · 躲锅大作战</h1>

<p align="center">
  一款零依赖、离线秒开的 <strong>蓄力跃迁 × 躲锅弹幕 × 肉鸽必选诅咒</strong> 软萌休闲单机小游戏（原生 HTML5 Canvas 2D / CSS3 / ES2017 JavaScript）。
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-1.2.0-ff385c?style=flat-square" alt="Version 1.2.0">
  <img src="https://img.shields.io/badge/HTML5-Canvas_2D-E34F26?style=flat-square&amp;logo=html5&amp;logoColor=white" alt="HTML5 Canvas 2D">
  <img src="https://img.shields.io/badge/JavaScript-ES2017_Vanilla-F7DF1E?style=flat-square&amp;logo=javascript&amp;logoColor=black" alt="ES2017 Vanilla JS">
  <img src="https://img.shields.io/badge/Web_Audio-Synth-2b9cd8?style=flat-square" alt="Web Audio Synth">
  <img src="https://img.shields.io/badge/Sweep_Test-10000_Platforms_Pass-339933?style=flat-square&amp;logo=nodedotjs&amp;logoColor=white" alt="10000 Platforms Verified">
</p>

<p align="center">
  <strong>中文</strong> | <a href="README.en.md">English</a>
</p>

---

## 游戏简介

单指按住蓄力、松手划出丝滑抛物线！扮演头顶小橘子的软萌打工人，在不断向前延伸的**工位桌、波霸奶茶杯、快递盒、软大床、弹簧台与画大饼塌陷台**之间精准跃迁，躲开或反手踩碎迎面飞来的**老板黑锅、99+ 紧急红点与周一闹钟**。每过阶段挑选强力流派词条、每逢 Boss 节点承接高倍率职场诅咒，攒取免费**摸鱼币**解锁 **6 只潮玩级软萌角色与专属起跳/滞空/落地特效**，并在结算一键生成 **3:4 战报海报**！

## 实机画面预览

| 首页动态互动舞台与三档难度 | 萌宠衣橱积分兑换与实时特效试看 |
| :---: | :---: |
| <img src="assets/screenshots/01-home.png" alt="首页动态舞台" width="280"> | <img src="assets/screenshots/02-character-shop.png" alt="萌宠衣橱与特效试看" width="280"> |
| **蓄力抛物线瞄准与 60Hz 丝滑跳落** | **结算赚币与 3:4 战报海报生成** |
| <img src="assets/screenshots/03-gameplay.png" alt="实战蓄力瞄准" width="280"> | <img src="assets/screenshots/04-result-poster.png" alt="结算战报海报" width="280"> |

## 核心爽点与工程亮点

- **60Hz 固定步长物理 + 渲染插值（全帧率手感一致）**：
  - 逻辑层采用 `FIXED_DT = 1/60s` 半步积分（Half-Step Integrator）+ `1.8×` 非对称下落重力 + `0.5×` 顶点滞空（Apex Hang），在 30Hz / 60Hz / 144Hz 屏幕下相同蓄力时长落点误差严格为 `0`；
  - 平台与高速飞锅全部采用 **Swept AABB / 线段扫掠连续碰撞（CCD）**，配合 `6 ticks (0.10s)` 土狼时间、`7 ticks (0.12s)` 跳跃预输入与 `18%` 边缘「极限苟活」吸附，杜绝穿模与吞键。
- **6 只手绘矢量软萌角色 + 专属起跳 / 空中 / 落地特效（免费积分兑换）**：
  - **🍊 橘顶卡皮巴拉**（初始免费）：起跳橘瓣绿叶飞散 → 柑橘暖光拖尾 → 落地温泉双环水纹；
  - **🐱 脆皮布偶猫**（280 币）：粉白爱心闪星爆裂 → 粉蓝星尘拖尾 → 落地浮现粉嫩猫爪肉垫印；
  - **🐶 准点小柴犬**（580 币）：热血速度线与橙金火花 → 燃系火花残影 → 落地冲击星爆环；
  - **🐼 熬夜大熊猫**（980 币）：翠绿竹叶旋风 → 旋转竹叶飘落 → 双环清风涟漪；
  - **🐰 奶茶垂耳兔**（1500 币）：随速度翻飞的长垂耳 + 黑糖波霸与草莓奶盖飞溅；
  - **🐸 暴富小青蛙**（2200 币）：头顶 3D 悬浮金元宝 + 荷叶金光阵 + 漫天金币喷泉。
  - 衣橱顶部内置**实时特效试看台**，未解锁角色也能提前点击试看完整起落特效；纯外观无属性加成，确保每日同种挑战绝对公平。
- **3 档难度 + 锯齿 Act 节奏 + 12 流派词条 + 6 必选 Boss 诅咒**：
  - 支持 **🟢 休闲摸鱼（×0.8）/ 🟠 标准狂飙（×1.0）/ 🔴 炼狱跑酷（×1.6）** 及按日期生成固定种子的 **📅 每日同种挑战**；
  - 3 路隔离确定性 PRNG（地形 / 障碍 / 词条），经 **200 种子 × 50 层（10,000 平台）自动化扫测验证 100% 逆风可达、零死图**；
  - 12 张流派词条（空中二段跳、摸鱼子弹时间、反手踩锅、震荡波清屏、厚脸皮护盾等）× 6 道必选 Boss 诅咒（侧风乱吹、职场迷雾、极速蓄力、锅雨连绵、冰面打滑、限时画大饼）。
- **零外部素材 · 纯代码合成音效与 3:4 战报海报**：
  - 所有画面由原生 Canvas 2D 程序化矢量绘制，搭配 Trauma² 正弦平滑震屏与实时衰减顿帧（支持「🧊 省电」低动效模式）；
  - 全程采用原生 `Web Audio API` 合成带 `±6%` 变调防疲劳的落地音、五声音阶 Perfect 连击音与自适应低音层；结算自动绘制 600×800 3:4 战报海报并支持一键下载与复制战绩。

## 快速开始

本项目**零第三方依赖**，无需 `npm install` 或任何构建工具：

### 1. 启动游戏

- **方式 A（直接打开）**：直接双击打开项目根目录下的 [`index.html`](index.html)。
- **方式 B（本地 HTTP 服务）**：
  ```powershell
  python -m http.server 8080
  ```
  浏览器访问 [http://127.0.0.1:8080](http://127.0.0.1:8080)（建议在开发者工具中切换为手机竖屏视图体验）。

### 2. 操作速查

| 操作 | 说明 |
| --- | --- |
| **按住蓄力 / 松手起跳** | 鼠标/手指按住画布或按住键盘 `Space` 蓄力，松手后按抛物线跃向下一平台 |
| **踩中中心（Perfect）** | 落点靠近平台红心触发连击倍率与五声音阶升调，攒满 100% 自动触发无敌冲刺 |
| **空中二段跳** | 拾取「👟 空中蹬腿」词条后，起跳滞空期间再次点击屏幕或按 `Space` 二段跃起 |
| **萌宠互动与试看特效** | 首页点击萌宠触发专属起落特效；打开「🎀 换角色」点任意卡片可实时试看该角色特效 |

## 目录结构

```text
bungee-dodge/
├── assets/
│   ├── icons/
│   │   └── icon.jpg                  # 游戏 1:1 主图标
│   └── screenshots/                  # 实机运行截图（首页、衣橱特效、蓄力实战、结算海报）
├── index.html                        # 游戏入口（首页、对局 HUD、结算页、衣橱与词条弹层）
├── style.css                         # 软萌奶油贴纸风样式表（Chrome 61 兼容基线）
├── engine.js                         # 纯函数 60Hz 物理内核、Swept CCD、关卡生成与积分商店逻辑
├── art.js                            # 潮玩级 6 角色矢量建模、手绘平台与专属起落特效引擎
├── platform.js                       # 浏览器适配层（LocalStorage 存档、Web Audio 合成与海报渲染）
├── app.js                            # Canvas 2D 主循环、首页互动舞台、衣橱试看台与事件绑定
├── test.mjs                          # Node.js 自动化测试（帧率一致、穿模、10,000 台可达性与合规）
├── README.md                         # 中文说明文档
└── README.en.md                      # English documentation
```

## 运行自动化测试

使用 Node.js 18+ 运行全套自动化验证（包含 30/60/144fps 帧率无关探针、4px 薄台与高速飞锅穿模测试、土狼时间/预输入/边缘苟活/二段跳校验、200 种子 × 50 层 10,000 平台可达性与锯齿节奏扫测、积分兑换不变量与存档迁移校验）：

```powershell
node test.mjs
```
