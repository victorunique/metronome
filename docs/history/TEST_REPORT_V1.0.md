# Metronome V1.0 — 测试报告

日期：2026-11-30。范围：完整 V1.0 功能。报告区分本地自动化、CI、线上浏览器测试及未执行的硬件测试。

本地最终单元／集成验证使用 Node.js 22.23.5。Playwright 1.65.1，浏览器版本 Chromium 159.0.8154.6、Firefox 159.0、WebKit 27.2。

## 1. 本地验证结论

| 检查 | 结果 |
|---|---|
| TypeScript 类型检查 | 通过 |
| Vite 生产构建 | 通过 |
| 单元测试 | 76 项通过，0 失败 |
| 系统／组件集成测试 | 12 项通过，0 失败 |
| Playwright 端到端测试 | 72 项通过，0 失败，0 跳过 |
| 浏览器引擎 | Chromium、Firefox、WebKit |
| 设备配置 | 三种桌面浏览器、Pixel 7、iPhone 13、iPad 模拟 |
| 自动无障碍检查 | 六种配置默认页的 axe WCAG A／AA 扫描无违规 |
| 最窄布局 | 320 CSS px，两种模式均无页面级横向溢出 |
| 依赖安装审计 | npm 安装审计报告 0 个已知漏洞；不等价于人工安全审计 |

该轮 Playwright 使用独立生产预览端口，全部 72 项一次通过，没有使用失败重试掩盖结果。生成文件分别位于 `coverage/`、`playwright-report/` 和 `test-results/`；本地结果快照另存 `artifacts/local-e2e-results.json`。

## 2. 覆盖率

统计范围为 `src/**/*.{ts,tsx}`，排除仅负责挂载的 `src/main.tsx`。样式、类型声明和构建工具不计入执行覆盖率。

| 指标 | 覆盖率 |
|---|---|
| Statements | 98.83% |
| Branches | 95.33% |
| Functions | 98.91% |
| Lines | 99.43% |

门槛：语句 80%、分支 70%、函数 80%、行 80%。覆盖率失败会让 `npm run verify` 返回非零，并阻止 Cloudflare 构建发布。覆盖率不是功能正确性的唯一证据，下面的行为断言用于验证实际语义。

## 3. 功能与测试对应

测试路径均相对仓库根目录。

| 功能 | 单元测试 | 集成／端到端证据 |
|---|---|---|
| F01 开始、停止、异步取消、中断 | `audio.test.ts`：失败恢复、取消启动、停止未来节点、100 次会话清理 | `app.test.tsx` 播放状态及隐藏页面；E2E 开始／停止和 pagehide |
| F02 速度与边界 | `model.test.ts` 输入验证；`rhythm.test.ts` 分段变速；`controls.test.tsx` 提交与取消 | 自定义 BPM、无效输入、滑块、上下界、待生效与 Restart now |
| F03 拍号及 BPM 单位 | `model.test.ts` 拍号验证与重置；`rhythm.test.ts` 4/4、6/8 起音 | 快捷拍号、自定义分子和分母、Quaver 提示 |
| F04 四档力度 | `model.test.ts` 四档循环；`rhythm.test.ts` 力度继承／静音细分 | 所有力度的可访问控件及真实点击 |
| F05 四种音色 | `audio.test.ts` 波形、边界、峰值、互异性、预览条件 | 全音色切换和预览；浏览器离线音频渲染 |
| F06 彩色显示 | `rhythm.test.ts` 当前拍／细分相位；`controls.test.tsx` 渲染 | E2E 活跃拍状态和截图 |
| F07 钟摆 | `rhythm.test.ts` 奇数小节连续相位；`controls.test.tsx` reduced-motion | 外观切换、减少动态效果、Safari 面板焦点 |
| F08 六种细分 | `rhythm.test.ts` 每种精确事件位置和无重复主拍 | 全模式点击；真实 Web Audio 三连音排程 |
| F09 两轨复节奏 | `rhythm.test.ts` 所有 144 种比例、3:2 共同起点、相位保留变速 | 独立轨配置、比例输入、预设、真实 3:2 排程 |
| F10 音量／静音 | `model.test.ts` 静音原因；`audio.test.ts` 主增益／轨增益 | 主静音、两轨静音、静音不停止时间轴 |
| F11 本地保存 | `storage.test.ts` 合法恢复、损坏、未知版本、读写失败 | 自动保存后刷新、不自动播放、损坏数据降级 |
| F12 响应式／键盘 | `controls.test.tsx` 原生键盘和控件事件；视觉组件测试 | 六设备配置、320 px、快捷键关闭、面板焦点与 axe |
| F13 英式英文 | `controls.test.tsx` 音色／细分文案和英式音符术语 | 页面 lang=en-GB、英文可访问名称与操作 |
| F14 保持亮屏 | `wake.test.ts` 请求、释放、异步竞态、拒绝 | 模拟 Wake Lock 与播放状态的集成 |
| F15 帮助／重置 | `model.test.ts` 默认配置；`controls.test.tsx` 帮助内容 | 帮助展开、重置确认／取消、恢复默认值 |

单元测试文件位于 `tests/unit/`；集成测试文件位于 `tests/integration/`；浏览器测试位于 `tests/e2e/`。

## 4. 音频专项

- 三连音 120 BPM 的相邻起音间隔为 1/6 秒，真实浏览器中捕获的 AudioBufferSourceNode 排程时间与预期一致。
- 3:2、120 BPM 的前七个事件为 0、0、0.5、0.75、1、1.5、1.5 秒；两个循环起点均正确重合。
- 浏览器 OfflineAudioContext 渲染实际合成波形，确认输出非零且峰值不超过数字音频范围。
- 1:12、300 BPM、最大力度／音量混音仿真验证四种音色均不削波。
- 10 分钟理论事件序列为 1200 个基本拍，末事件为 599.5 秒，无数学累积漂移。
- 连续 100 次开始／停止后没有残留调度定时器。
- 音频中断时停止并要求手动重启，不补播错过的节拍。

## 5. 已发现并修复的问题

1. 本机默认预览端口已被另一项目占用：改为项目独立端口，禁止 Playwright 复用未知服务器。
2. 嵌套 select 的标签文本影响精确可访问查询：改成显式关联的独立 label。
3. 版本文字透明度导致对比度不足：移除降低对比度的透明度。
4. Safari 鼠标点击触发按钮后未自然获得焦点：显式记录可恢复焦点，使关闭面板后焦点返回入口。
5. 调度失败后仍创建定时器：只在仍处于 playing 状态时启动周期调度。
6. 测试侧直接读取尚未写入的 localStorage 导致异常：改为安全轮询实际保存结果。
7. 损坏存储测试会被页面离开时的正常保存覆盖：改为在新页面初始化时注入损坏值，测试真实恢复路径。
8. 首轮 Linux CI 缺少可用音频输出：Firefox 停在 Starting。增加 PulseAudio 虚拟输出并串行运行后，Firefox 全部通过；真实音频 API 与断言全部保留。
9. Linux WebKit 的 getOutputTimestamp 返回未来时间：实际诊断中 performance.now() 为 6037 ms，而输出 performanceTime 为 11369 ms，造成视觉起点停滞。引擎现校验时间戳的有效性及时间范围，异常时回退到 AudioContext.currentTime；新增单元测试覆盖错误时间基准、NaN、负值、零值和超出音频时钟的值。

## 6. 未验证的硬件行为与产品边界

- 手机、平板配置是浏览器模拟，不是实体 iPhone／iPad／Android 实测。
- 未使用物理音频回环测量实际声卡输出抖动、蓝牙延迟、外放声压或音画延迟，因此不将 PRD 中的毫秒目标声称为实测通过。
- 10 分钟测试验证时间计算，不代表已经完成 10 分钟真机录音压力测试。
- 系统来电、省电、手动锁屏与 Wake Lock 撤销以模拟和代码路径验证为主；实际设备仍可能由系统中断。
- axe 自动扫描不是完整 WCAG 合规认证；手工屏幕阅读器、低视力用户和实体触摸体验仍可继续验收。
- 后台／锁屏连续播放与离线冷启动原本不在本期功能承诺中。

这些限制不通过删测试或虚构真机结果消除。V1.0 的发布证据以本报告和实际线上验证记录为准。

## 7. CI 与线上复验

最终功能验证提交：`0b8a4c675bec255570af9c31b89f532ee15f5199`。Cloudflare 部署 `9a371fd9-2963-4878-b206-4ddd765f84ce` 的触发来源为 `github:push`，于 2026-11-30 08:09:49 UTC 成功发布。Cloudflare 自行执行类型检查、88 项单元／集成测试、覆盖率门槛及 Vite 构建。

最终本地 Playwright 于 08:09:18 UTC 开始，耗时 77.0 秒，72 项一次通过。对 [正式站点](https://metronome-2iw.pages.dev) 的最终完整 Playwright 复验于 **08:10:52 UTC** 开始，耗时 **90.0 秒**，**72 项通过，0 失败、0 跳过、0 不稳定重试**。测试矩阵与本地一致，包括真实浏览器 Web Audio 排程、渲染、六设备布局、存储恢复和自动无障碍检查。

本地证据快照：`artifacts/local-e2e-results.json`、`artifacts/local-coverage.json`；线上证据快照：`artifacts/production-e2e-results.json`。这些生成文件不提交 Git；HTML 报告保留在 `playwright-report/index.html`。CI 报告可从对应 Actions 运行的 `quality-reports` artifact 下载。

云端 CI：[最终功能提交的 GitHub Actions 运行记录](https://github.com/victorunique/metronome/actions/runs/46379250510)，**结论 success**。Ubuntu / Node.js 22 下 88 项单元／集成测试和 72 项 Playwright 全部一次通过，无失败重试。浏览器阶段耗时 3.7 分钟，运行于 2026-11-30 08:14:26 UTC 完成。

此前失败的 Linux 运行揭示了缺少音频输出及 WebKit 时间戳异常，见第 5 节。修复后的结果单独记录，不将旧失败删除或算成通过。后续文档和许可证收尾提交不改变此处经过验证的应用逻辑。
