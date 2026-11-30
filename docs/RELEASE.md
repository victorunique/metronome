# Metronome V1.1 GA 发布记录

日期：2026-11-30。V1.1 已通过 GitHub → Cloudflare 自动构建正式上线。

**正式入口：[metronome.maxithome.com](https://metronome.maxithome.com)** · [Pages 备用入口](https://metronome-2iw.pages.dev)

新增手机／平板布局、可编辑节拍块、旋转速度盘与 Tap tempo、十种校准音色、休止节奏型、峰值保护及 v1 设置迁移。Click 同条件数字输出 RMS 比旧版提高约 12.2dB；用户已实测反馈“音量与操作正常”。

| 项目 | 记录 |
|---|---|
| Repository | victorunique/metronome |
| Production branch | main |
| Cloudflare project | metronome |
| Build command / output | npm run build:cloudflare / dist |
| 最终功能验证提交 | 8021439662284d15930ced733de9d7f8d2d7a6ab |
| 功能验证生产部署 | e5f69adc-0124-4b4f-9203-6f941a7e519a |
| 独立部署地址 | https://e5f69adc.metronome-2iw.pages.dev |
| 触发来源 | github:push |
| 成功部署时间 | 2026-11-30 09:34:37 UTC |
| 自动测试 | 103 单元 + 14 集成 + 108 E2E 全部通过 |
| 覆盖率 | 行 99.08%、分支 93.20% |
| Linux CI | [success](https://github.com/victorunique/metronome/actions/runs/46390579771)，108 E2E 无跳过／重试 |
| 正式域名复验 | 2026-11-30T09:35:33.910Z 开始，108 项全部通过，耗时 140.6 秒 |

Cloudflare 拉取 GitHub 源码，运行类型检查、117 项单元／集成测试及覆盖率门槛后构建发布；没有上传本地 dist。GitHub Actions 保留三引擎、六配置的完整浏览器测试。

收尾提交仅整理本次验证证据，不改变上述经过测试的应用逻辑。正式域名指向最新成功的 main 部署；独立部署地址保留功能验证基线。后续 `git push origin main` 继续自动触发 Cloudflare 安装、验证、构建和发布。

- [测试报告与音频测量](TEST_REPORT.md)
- [部署、重新连接与回滚说明](DEPLOYMENT.md)
- [V1.1 设计与交互规范](V1.1_DESIGN.md)

用户设备反馈不等同全机型或声压／蓝牙测量；具体范围见测试报告。

---

# Metronome V1.0 GA 发布记录

日期：2026-11-30。完整 V1.0 已上线，界面为英式英文，纯静态前端，无业务服务器。

**正式入口：[打开 Metronome](https://metronome-2iw.pages.dev)**。

| 项目 | 记录 |
|---|---|
| Source | https://github.com/victorunique/metronome （私有仓库） |
| Cloudflare project | metronome |
| Production URL | https://metronome-2iw.pages.dev |
| Production branch | main |
| Build command | npm run build:cloudflare |
| Build output | dist |
| 最终功能验证的生产提交 | 0b8a4c675bec255570af9c31b89f532ee15f5199 |
| 功能验证部署 ID | 9a371fd9-2963-4878-b206-4ddd765f84ce |
| 独立部署地址 | https://9a371fd9.metronome-2iw.pages.dev |
| 触发来源 | github:push |
| 完成时间 | 2026-11-30 08:09:49 UTC |

Cloudflare 已自行克隆 GitHub 提交、安装依赖、执行类型检查及 88 项单元／集成测试、检查覆盖率，然后构建并部署。没有使用本地 dist 上传。

## 发布验证

- 本地：76 项单元测试、12 项集成测试、72 项 Playwright 测试全部通过。
- 线上：直接访问生产 URL 执行相同的 72 项 Playwright 测试，全部一次通过，无失败、跳过或不稳定重试，耗时 90.0 秒。
- 浏览器矩阵：Chromium、Firefox、WebKit 桌面，以及 Pixel 7、iPhone 13、iPad 模拟环境。
- 行覆盖率 99.43%，分支覆盖率 95.33%。完整功能映射见 [测试报告](TEST_REPORT.md)。
- 云端 Linux CI：[成功运行记录](https://github.com/victorunique/metronome/actions/runs/46379250510)。88 项单元／集成与 72 项浏览器测试一次通过，浏览器阶段耗时 3.7 分钟。

收尾提交更新发布证据和第三方许可文本，不修改经过上述完整测试的应用逻辑。生产域名始终指向最新成功的 main 部署；部署列表提供每次提交与独立预览地址。

## 后续发布

配置已经完成。后续推送 main，即会触发 Cloudflare 自动安装、验证、编译和部署；GitHub Actions 同时运行完整测试并保存报告。

操作、重新连接项目、回滚和质量门禁说明见 [Cloudflare 部署指南](DEPLOYMENT.md)。GitHub Actions 与 Cloudflare 默认并行，浏览器测试失败不会自动撤销已完成的部署。

实体设备的音频回环、蓝牙及系统中断仍属于未进行的硬件验收；移动浏览器模拟结果不冒充真机测试。后台／锁屏播放和离线冷启动不在 V1.0 承诺中。
