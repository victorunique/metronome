# Metronome — 可行性研究与来源

核对日期：2026-11-30。仅使用官方产品说明、平台文档及 Web API 文档。下列结论属于文档研究，尚未进行原型性能测试、设备兼容测试或用户访谈。

## 研究结论

| 主题 | 已核实事实 | 对本产品的设计影响 | 来源 |
|---|---|---|---|
| 参考产品 | Pro Metronome 的官方说明列有基础节拍、重音、音色、视觉提示、细分与复节奏；还包含许多用户未要求的功能 | 仅吸收本次明确要求的能力，不照搬整个产品 | [App Store](https://apps.apple.com/us/app/pro-metronome-tempo-tuner/id477960671) |
| 音频启动 | 有声播放通常受用户手势和自动播放策略约束 | 页面加载后不自动播放，由 Start 发起音频启动 | [MDN Autoplay](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay) |
| 音频时钟 | AudioContext 提供独立的音频时间轴，可用于调度 | 音频事件按音频时间排程，不能靠界面刷新决定发声 | [MDN currentTime](https://developer.mozilla.org/en-US/docs/Web/API/BaseAudioContext/currentTime) |
| 调度方式 | 提前短时间排程可减少 JavaScript 定时器抖动对音频的影响 | 建议从 25 ms 调度检查和 100 ms 提前量开始测量，再按原型结果调整 | [web.dev Audio scheduling](https://web.dev/articles/audio-scheduling) |
| 输出时间 | getOutputTimestamp 提供音频时间与实际输出估计时刻的映射；outputLatency 是设备相关估计 | 动画可按输出时间校正；不承诺所有耳机的零延迟 | [MDN getOutputTimestamp](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/getOutputTimestamp)、[MDN outputLatency](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/outputLatency) |
| 保持亮屏 | Wake Lock 受浏览器、可见性与系统条件限制，可能被释放 | 亮屏为可降级的辅助能力，不能保证后台音频 | [MDN WakeLock](https://developer.mozilla.org/en-US/docs/Web/API/WakeLock)、[W3C Screen Wake Lock](https://www.w3.org/TR/screen-wake-lock/) |
| Cloudflare 静态托管 | Workers Static Assets 可分发静态文件，无需业务 Worker 脚本；静态目录由 Wrangler 指定 | 可以只上传 dist，满足用户的纯前端要求 | [Static Assets](https://developers.cloudflare.com/workers/static-assets/)、[Configuration](https://developers.cloudflare.com/workers/static-assets/binding/) |
| Pages 替代路径 | Pages 支持 React/Vite 静态构建，构建命令 npm run build，输出 dist | 如选择 Pages，无需增加 Functions | [Pages build configuration](https://developers.cloudflare.com/pages/configuration/build-configuration/) |
| 无障碍 | WCAG 2.2 包含键盘访问、可关闭的单字符快捷键、对比度、重排和闪烁等可测试要求 | 作为发布验收目标；不因有语义标签就宣称已符合标准 | [W3C WCAG 2.2](https://www.w3.org/TR/WCAG22/) |

## 推导而非已测事实

1. 本需求能够采用纯前端实现；浏览器执行节奏计算、合成音色、播放、动画和本地保存。
2. 时间抖动、功耗、手机输出延迟必须通过真实设备验证，不能从 API 可用性推导出固定性能保证。
3. 隐藏页面主动停止是本产品的保守设计选择，不表示所有浏览器都绝对不能后台播放。
4. Cloudflare 仅承载静态交付；“无后端”不等于初次访问无需网络，也不意味着托管平台没有访问日志。
5. 本文不承诺 Cloudflare 的具体免费额度、永久零成本、域名费用或可用性 SLA。

## 开发前优先验证

- iOS Safari 的手势启动、来电／音频中断和切回页面行为。
- 300 BPM + 四细分，以及 A:B = 1:12 的高密度播放是否可稳定工作。
- 3:2 的共同起点和循环边界是否准确。
- 手机竖屏、屏幕阅读器、减少动态效果下是否可独立完成基本操作。
- Cloudflare 预览站点的 HTTPS、资源 MIME、缓存和回滚流程。
