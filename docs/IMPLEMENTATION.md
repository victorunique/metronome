# Metronome V1.1 实现说明

## 版本范围

本次实现面向 V1.1 GA，覆盖 PRD 的基础节拍器、四档力度、十音色、两种视觉、十种细分、两轨复节奏、设置保存、响应式及辅助功能。没有订阅或升级入口。

源文件职责：

| 文件 | 职责 |
|---|---|
| `src/model.ts` | 类型、参数验证、默认值、拍号和比例变更 |
| `src/rhythm.ts` | 音乐位置、共同循环、分段变速和视觉相位 |
| `src/audio/engine.ts` | 用户手势启动、提前调度、取消会话、混音和中断 |
| `src/audio/sounds.ts` | 确定性的本地音色合成，无远程音频资源 |
| `src/storage.ts` | 带版本设置的验证与保存，异常降级 |
| `src/wake.ts` | 亮屏请求与异步取消 |
| `src/components` | 可访问控件、音频时钟驱动的视觉 |
| `src/App.tsx` | 完整交互、设置、帮助、页面生命周期 |
| `src/copy.ts` | 英式英文节奏术语和帮助内容 |

## 设计实施决策

视觉方向是安静的练习仪表盘：暖白纸面、蓝色节拍、橙色第二轨、大号速度数字和弧形刻度。双轨提示和主控在手机上纵向排列。字体通过依赖包随站点自托管，无外部字体请求。相较最初 PRD 的系统字体建议，采用 DM Sans 与 Space Grotesk；许可由对应字体包保留。

设计可行性评分：辨识度 4、情境适配 5、实现可行性 5、性能安全 4、一致性风险 3，DFII 为 15。运动仅用于拍点与钟摆，支持减少动态效果。

音频在浏览器运行。Cloudflare 不计算节奏，不保存用户数据。没有业务 API、Functions、Worker 业务脚本、数据库或应用密钥。

## 相对最初文档的更新

1. 按用户最新要求，部署采用 **Cloudflare Pages 原生 GitHub 集成**。本地构建用于测试，发布由 Cloudflare 拉取源码、安装依赖、运行质量检查并构建。
2. 本地和 GitHub Actions 都有单元、集成与 Playwright 浏览器测试；Cloudflare 构建同时运行类型检查、单元／集成及覆盖率门槛。
3. 版本为 1.1.0；本期不采用功能缩水的 MVP 定义。
4. 后台停止、BPM 分母单位、A 轨作为复节奏速度参照等产品边界保持原设计。

## V1.1 新增架构

- `src/tempo.ts`：相对角度转盘、边界钳制、Tap tempo 中位数估算；组件负责 Pointer Capture、动画帧合并与清理。
- `src/model.ts` 的 `PATTERNS`：保留休止槽位的权威节奏表。`rhythm.ts` 排程跳过休止，视觉仍保留其位置；偏拍不晋升为强拍。
- `src/audio/output.ts`：两轨合流后按主音量决定增益：0–60% 为 2 倍，60–100% 线性增加至 3.5 倍。此增益与 WaveShaper 的 1/8 输入缩放合并，用 5ms 斜坡平滑调整，经过补偿式 WaveShaper、主音量后输出。提升后的峰值 ≤0.8 保持线性；超出部分平滑收敛至 ±0.95。主音量 100% 为单位增益。
- `src/rhythm.ts`：为小节或两轨共享循环的首个正拍标记 `isDownbeat`；引擎只将这些声源的播放速率设为 1.5。其他正拍、细分和试听使用原速。力度和静音仍按各拍设置。
- `src/audio/sounds.ts`：十种本地合成音；首 50ms 能量校准，单音峰值上限 0.8。旧版本固定 0.24 主增益已移除。
- `src/storage.ts`：写入 `metronome.settings.v3`，依次读取 v3、v2、v1。升级旧设置时一次性开启亮屏，保留其他偏好和旧键；之后沿用用户的选择。
- 播放且页面可见时请求屏幕唤醒锁，停止或中断时释放。请求失败或被系统撤销后，可在播放中重试。
- 窄屏使用原生 dialog 底部面板，宽屏使用持久侧栏；断点与交互细则见 [V1.1 设计](V1.1_DESIGN.md)。

## 开发命令

使用 Node.js 22（至少 22.12），首次运行 `npm ci`。不要使用已经结束支持的奇数 Node 主版本。

```sh
npm run dev
npm run verify
npm run build
npx playwright install chromium firefox webkit
npm run test:e2e
```

端到端测试使用独立的 4276 端口并禁止复用其他项目的服务器；若端口占用，会明确失败。测试可通过 `PLAYWRIGHT_BASE_URL` 指向已部署站点，届时不启动本地服务器。

## 浏览器验证边界

Playwright 的 WebKit 和手机模拟视口不是实体 iPhone；自动化声音测试验证事件排程和离线渲染，不等价于经过声卡／扬声器的实测延迟。真机来电、系统省电和蓝牙延迟仍需实体设备验证。最终测试报告须明确区分自动化证据与这些硬件层限制。

## 输出时间戳兼容性

视觉同步优先使用 `getOutputTimestamp()`，但只接受有限、正值、未超过音频时钟且不位于页面未来的时间戳。Linux WebKit 实测会返回超前的 `performanceTime`；遇到此类异常时回退到 `AudioContext.currentTime`，避免视觉节拍停在起点。排程始终使用音频时钟，不受该视觉降级影响。

## 调度余量

每 25ms 补充未来 200ms 事件（由初始 100ms 调整）。Linux WebKit 的休止三连音测试暴露了提前量耗尽后的中断保护；增加余量并验证 150ms 定时器延迟下仍按原定音频时刻排程。结构／音色更新仍取消和重排未来节点，真正漏拍仍停止，不补播。


## Linux CI 音频输出

诊断发现 WebKit 在 PulseAudio 虚拟输出下 `currentTime` 固定于 0.653061 秒约 0.4–0.7 秒，然后跳进；期间 JS 定时器正常运行。增加排程余量不能修复音频设备时钟本身。CI 对 GStreamer 使用 `GST_PLUGIN_FEATURE_RANK=fakeaudiosink:max`，保留同步时钟；Chromium／Firefox 继续使用 PulseAudio。应用不注入任何无声保活音或修改真实设备输出。

[fakeaudiosink 官方文档](https://gstreamer.freedesktop.org/documentation/debugutilsbad/fakeaudiosink.html) 明确用于无音频硬件的 CI，默认 sync=true；[WebKit 测试机器人配置](https://bugs.webkit.org/show_bug.cgi?id=253085) 使用相同 rank。类似的静音／PulseAudio underrun 历史见 [WebKit 296843](https://bugs.webkit.org/show_bug.cgi?id=296843)，但不据此声称本次已确诊为同一上游缺陷。
