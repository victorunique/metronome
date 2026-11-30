# Metronome

免费、纯前端的响应式 Web 节拍器 **V1.1.0**。产品界面采用英式英文，文档使用中文。React、TypeScript、Web Audio；无需账户和业务服务器。

**线上应用：[打开 Metronome](https://metronome.maxithome.com)** · [源代码](https://github.com/victorunique/metronome)

## 文档入口

- [V1.1 移动体验与音频设计](docs/V1.1_DESIGN.md)：本次实现的交互、声音、迁移和验收规范。

- [完整产品设计文档](docs/PRD.md)：产品范围、用户流程、功能、节奏数学、响应式设计、音频架构、Cloudflare 部署与验收。
- [英式英文界面文案](docs/UI_Copy_en-GB.md)：控件、帮助、错误信息和可访问名称。
- [产品愿景](docs/Vision.md)：用户目标与产品原则。
- [约束与设计假设](docs/Constraints.md)：硬约束和默认决策。
- [技术研究与官方来源](docs/Research_Report.md)：已核实的浏览器与托管能力。

## 当前状态

完整功能已实现，提供单元测试、组件／系统集成测试及 Playwright 端到端测试。发布通过 GitHub 推送触发 Cloudflare Pages 原生构建；不上传本地 dist。实际发布记录见 [RELEASE.md](docs/RELEASE.md)。

当前范围：手机／平板优先的大节拍块、旋转速度盘与 Tap tempo，四档力度、十种校准音色、十种节奏型（含休止三连音）、彩色与钟摆显示、两轨复节奏及本地设置保存。保留桌面适配；音频输出已提升并增加混音峰值保护。

## 本地运行与检查

Node.js 22（至少 22.12）；依赖使用 package-lock.json 锁定。

```sh
npm ci
npm run dev
npm run verify
npm run build
npx playwright install chromium firefox webkit
npm run test:e2e
```

## 发布和质量文档

- [Cloudflare GitHub 自动部署说明](docs/DEPLOYMENT.md)
- [测试报告与功能覆盖矩阵](docs/TEST_REPORT.md)
- [实现与架构说明](docs/IMPLEMENTATION.md)

页面需保持可见。WebKit／移动模拟测试不替代实体设备的音频输出、来电和蓝牙延迟测量。所有用户设置仅保存在当前浏览器。

第三方运行时和字体许可证随站点提供于 [third-party-notices.txt](public/third-party-notices.txt)。
