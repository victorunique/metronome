# Metronome V1.1 — 测试报告

日期：2026-11-30。范围：移动优先 UI、转盘／Tap、十种音色及增益、十种节奏型、旧数据迁移，以及原有 GA 功能回归。历史 V1.0 结果保留于 [归档](history/TEST_REPORT_V1.0.md)。

## 2026-12-05 首拍与音量更新

本地类型检查、生产构建、格式检查通过。133 项单元／集成测试和六组配置的 108 项 Playwright 测试全部通过。后文保留 11 月 30 日版本的历史结果。

- 4/4、3/4 和单拍小节连续三轮均只标记小节起点。十种音色的引擎测试验证首拍 1.5 倍速、后续拍及试听原速，也覆盖静音和重新启动。浏览器实测三连音及 3:2 两轨的播放速率和起音时间。
- 六组浏览器在 48 kHz 下用同一起音、力度和音色重建修改前的 V1.1 输出作基线。120 BPM、主音量 60% 的 Click 三连音中，未触发限幅的细分拍振幅为旧版 2.000 倍（+6.02 dB）。包含高音首拍的前六声整体 RMS 提升 4.83 dB，输出峰值约 0.570。
- 满音量、300 BPM、1:12 密集复节奏的浏览器渲染峰值约 0.950。44.1/48 kHz 的单元测试覆盖全部 100 种有序音色配对。
- 手机外放和耳机的主观听感待真机试听。可先用默认 Click 连听两小节 4/4，再切到 3/4；随后用 Hi-hat 或 Shaker 重复，检查能否闭眼跟上每组第一拍。

## 本地结果

Node.js 22.23.5；Playwright 1.65.1。2026-11-30 09:18:43 UTC 开始的完整浏览器运行耗时 123.9 秒，108 项一次通过，0 失败、0 跳过、0 不稳定重试。

| 检查 | 结果 |
|---|---|
| TypeScript / Vite 生产构建 | 通过 |
| Prettier 格式检查 / git diff --check | 通过 |
| 单元测试 | 103 通过 |
| 组件／系统集成测试 | 14 通过 |
| Playwright E2E | 18 场景 × 6 配置 = 108 通过 |
| 语句 / 分支覆盖率 | 98.14% / 93.20% |
| 函数 / 行覆盖率 | 96.41% / 99.08% |
| axe 自动扫描 | 六配置主屏与 Sound 面板无扫描违规 |

覆盖率范围 `src/**/*.{ts,tsx}`，排除挂载入口；门槛语句 80%、分支 70%、函数 80%、行 80%。浏览器配置为 Chromium、Firefox、WebKit 桌面，以及 Pixel 7、iPhone 13、iPad 模拟。没有用音频 mock 替代 E2E 中真实 AudioContext。

## 功能证据

| 功能 | 单元／集成证据 | 浏览器证据 |
|---|---|---|
| 开始、停止、生命周期、异常与清理 | audio / app / wake | 播放、切模式、pagehide、面板内停止 |
| 转盘、边界、按住 ±、键盘、输入 | tempo / controls / app | 整圈与反转；移动 Chromium 用 CDP touchStart/Move/End；数字和键盘替代 |
| Tap tempo | 中位数、四次门槛、无效间隔、重置、闲置计时 | 实际按钮事件设置 BPM、不自动启动、手动调整重置 |
| 拍号、四档力度、待生效 | model / rhythm / app | 快捷拍号、自定义、静音、长小节、Restart now |
| 十种节奏型及休止 | rhythm 参数化验证，休止不晋升重音 | 十卡片切换、持久化、休止三连音真实排程与力度 |
| 十种音色、试听 | audio 合成长度、有限值、峰值、互异性及轨静音 | 十音色选择／试听、刷新恢复、双轨独立声音 |
| 音量、混音、软限幅 | audio 全部 100 音色配对数学混音；44.1/48kHz 旧新对比 | 捕获实际音频图并离线渲染三连音、3:2、密集 1:12 |
| 复节奏 | rhythm 全部 144 比例与共享原点 | 独立轨道参数、实际 3:2 起音、轨静音 |
| 存储升级 | storage v1→v2、v2 优先、损坏与失败 | 保留旧键、音量、速度、音色、刷新不自动播放 |
| 布局、主题、辅助操作 | controls / app | 320px、390×740、820×1180、1180×820、844×390；主控可达，字号加倍后可滚动操作 |
| 帮助、重置、减少动态效果 | controls / app | 面板焦点恢复、Escape、重置取消及确认、快捷键禁用 |
| 离线使用 | 本地音色与设置 | 已加载页面断网后可练习；不承诺离线冷启动 |

`tests/unit/`、`tests/integration/`、`tests/e2e/` 为实际测试位置。117 项单元／集成测试均覆盖当前实现；覆盖率不作为声音主观品质的替代。

## 音频测量

浏览器测试捕获产品创建的 BufferSource、力度 Gain、轨 Gain、WaveShaper 和主 Gain，重建相同连接到 OfflineAudioContext。读取稳定音量，不计启动的 5ms 淡入；因此这是完整数字输出链测量，不是麦克风或扬声器声压测试。

| 场景 | 条件 | 实测 |
|---|---|---|
| Click 新旧对比 | 48kHz、120 BPM 三连音、相同前六事件、2 秒渲染窗、主音量 60% | 新版 RMS 0.0194248，提升 **12.198 dB**，峰值 **0.480000** |
| 密集复节奏 | 1:12、300 BPM、Low tom + Cowbell、主音量／两轨音量 100%、前 26 事件 | 峰值 **0.907577**，低于 0.95 保护上限 |
| 三连音时间 | 120 BPM | 间隔 1/6 秒 |
| 3:2 共享原点 | 120 BPM | 前七事件 0、0、0.5、0.75、1、1.5、1.5 秒 |
| 休止三连音 | 首槽休止 | 首声仍为细分力度 0.45，无强拍提升 |

六组本地浏览器配置的上述 Click 增幅和峰值结果一致。44.1kHz 与 48kHz、60% 与 100% 主音量的新旧波形增幅另有单元测试 ≥6dB 断言；所有 100 种有序音色配对在 1:12/300 BPM 下验证软限幅有限且不超过 ±0.95。

“+12.2dB”仅描述这一 Click 数字测量，不代表每种声音、每台扬声器或人耳感知都按同样比例增加。

## 产物与复现

```sh
npm ci
npm run verify
npm run build
npx playwright install chromium firefox webkit
npm run test:e2e
PLAYWRIGHT_BASE_URL=https://metronome.maxithome.com npm run test:e2e
```

本地快照（生成文件，不提交）：`artifacts/v1.1-local-e2e.json`、`artifacts/v1.1-coverage.json`、`artifacts/v1.1-audio-measurements.json`。HTML 为 `playwright-report/index.html`，JSON 为 `test-results/results.json`。音量测量作为 E2E attachment 保存。CI 对 Chromium／Firefox 使用 PulseAudio 虚拟输出，对 Linux WebKit 使用同步 GStreamer fakeaudiosink，完整报告保存 14 天。

## 手势边界复查

补充修复穿过转盘中心后的首个角度跳变；退出死区时重新锚定，保持现有 BPM。按住 ± 到达 20/300 后清理重复计时器，避免浏览器禁用按钮后遗漏 pointerup。两者均有单元回归断言。

## 用户设备验收

2026-11-30，用户访问 Git 构建的预览 `05e02808.metronome-2iw.pages.dev` 后回复：**“已试，音量与操作正常”**。这记录了用户本次设备的主观试听和操作确认；未提供具体型号、浏览器及系统音量，因此不扩展为 iPhone／Android／iPad 全机型验收，也不作为声压测量。

## 尚未验证的物理层

除上述用户反馈外，未完成实体 iPhone／Android／iPad 的完整设备矩阵；系统来电／省电、声卡回环、蓝牙与音画延迟没有被浏览器模拟替代。不得把本次自动化结果标记为上述真机验收通过。200% 字号测试验证可操作性，不等价于所有系统字体设置或完整屏幕阅读器认证。

## 云端及线上发布

最终功能验证提交：`8021439662284d15930ced733de9d7f8d2d7a6ab`。

- Linux CI：[46390579771](https://github.com/victorunique/metronome/actions/runs/46390579771) **success**，117 项单元／集成与 108 项浏览器测试全部通过，0 跳过、0 不稳定重试；浏览器阶段 303.0 秒，于 09:33:20 UTC 完成。
- 最终 Cloudflare 预览：108 项一次通过，09:27:02 UTC 开始，耗时 138.0 秒。
- 正式域名 [metronome.maxithome.com](https://metronome.maxithome.com)：**108 项一次通过**，0 失败、0 跳过、0 不稳定重试；开始 `2026-11-30T09:35:33.910Z`，耗时 **140.6 秒**。
- Cloudflare 生产部署：`e5f69adc-0124-4b4f-9203-6f941a7e519a`，触发来源 `github:push`，09:34:37 UTC 成功；自行完成 117 项单元／集成检查、覆盖率及构建。
- 本地线上证据：`artifacts/v1.1-production-e2e.json`；CI 下载快照：`artifacts/v1.1-ci/`。构建与回滚细节见 [发布记录](RELEASE.md)。

以下保留发现问题和修复过程，最终结论以上述成功运行与线上复验为准。

首轮 Linux CI [46388091292](https://github.com/victorunique/metronome/actions/runs/46388091292) 为 107/108 通过：WebKit 休止三连音触发调度中断保护。未删除该用例或放宽时间断言；调度提前量由 100ms 增至 200ms，新增 150ms 定时器延迟回归，并重跑完整 CI。

Cloudflare 共享构建机上，两条包含大量连续 DOM 操作的集成场景超过默认 5 秒测试预算；改为最多两个 Vitest worker、每场景 15 秒预算，保留全部交互和断言。该预算是测试执行资源设置，不改变应用响应目标。

第二轮 CI [46389276125](https://github.com/victorunique/metronome/actions/runs/46389276125) 的 tick 诊断显示 JS 回调间隔正常，音频时钟却固定在 0.653061 秒后跳进，故增大提前量未解决根因。改用 WebKit 官方测试机器人采用的同步 fakeaudiosink，完整 AudioContext、节点、离线渲染和全部断言保留。两次失败均保留记录。
