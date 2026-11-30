# Metronome V1.1 — Cloudflare 自动部署说明

## 1. 发布方式

使用 **Cloudflare Pages 原生 GitHub 集成**：

```text
开发／修改源码
  → git push 到 GitHub main
  → Cloudflare 收到 Git 事件
  → Cloudflare 克隆相应提交并安装依赖
  → 类型检查 + 单元测试 + 集成测试 + 覆盖率检查
  → Cloudflare 构建 dist
  → 发布静态站点
```

GitHub Actions 同时执行上述检查和完整 Playwright 测试，保存覆盖率、截图、失败 trace 和 HTML 报告。Cloudflare 发布不依赖开发者电脑的 dist，也不使用 `wrangler pages deploy` 上传本地构建。

源代码仓库：[victorunique/metronome](https://github.com/victorunique/metronome)。仓库为私有，Cloudflare GitHub App 必须具有该仓库读取权限。网站访问权限与仓库私有性相互独立。

本次 Cloudflare 项目名为 `metronome`，分配的站点地址为 [metronome-2iw.pages.dev](https://metronome-2iw.pages.dev)。当前更新继续通过 GitHub push 构建上线，测试与发布证据见 [发布记录](RELEASE.md)。

## 2. Cloudflare 项目设置

| 项目 | 值 |
|---|---|
| 产品 | Cloudflare Pages |
| 创建方式 | Connect to Git / Import an existing Git repository |
| Git provider | GitHub |
| Repository | victorunique/metronome |
| Production branch | main |
| Framework preset | Vite 或 None，手动核对下列配置 |
| Build command | `npm run build:cloudflare` |
| Build output directory | `dist` |
| Root directory | 仓库根目录，留空 |
| Node.js | 22；由 `.node-version` 指定，可同时设置 `NODE_VERSION=22` |
| Production deployments | Enabled |
| Preview deployments | All non-production branches |
| Runtime bindings | 无 |
| Functions / backend | 无 |
| App secrets | 无 |

Cloudflare 构建命令等价于 `npm run verify && npm run build`。`verify` 包含类型检查及单元／集成测试与覆盖率门槛。锁文件随源码提交，保持可重复安装。

## 3. 首次手动连接步骤

如果以后重新创建项目：

1. 登录 Cloudflare Dashboard，进入 Workers & Pages。
2. 创建 **Pages** 项目，选择连接 Git 仓库；不要选择 Direct Upload。
3. 授权 Cloudflare GitHub App 读取 `victorunique/metronome`。可以只授权这个仓库，不需要开放全部仓库。
4. 选择仓库和 `main`，填写第 2 节构建配置，保存并部署。
5. 在构建日志中确认类型检查、测试和 Vite 构建成功；检查部署记录的提交 SHA。
6. 打开 Cloudflare 返回的 `*.pages.dev` 网址，验证 Start、音色、细分和两轨模式。
7. 再推送一项小修改，确认新部署的来源为 GitHub push，并且 SHA 与 GitHub main 一致。

具体菜单文字可能调整，以 Cloudflare 当前 UI 为准。原生 Git 集成的自动构建行为参见 [官方说明](https://developers.cloudflare.com/pages/get-started/git-integration/)。

## 4. 后续更新

建议开发时使用功能分支并通过 Pull Request 检查；直接推送 main 同样会触发生产部署。

```sh
git switch main
git pull --ff-only
npm ci
# 修改代码后运行：
npm run verify
npm run build
npx playwright install chromium firefox webkit
npm run test:e2e
git add <本次修改的文件>
git commit -m "Describe the change"
git push origin main
```

上述本地构建仅用于验证。提交中不包含 dist、node_modules、测试产物或凭据；Cloudflare 会在收到推送后独立构建。

GitHub Actions 和 Cloudflare 构建默认并行。**GitHub Actions 的失败不会自动撤销已完成的 Cloudflare 部署。** 如果要将完整浏览器测试作为合并门禁，应在仓库设置中保护 main，要求 `Unit, integration and browser tests` 检查成功后才能合并；私有仓库的保护能力取决于 GitHub 账户方案。Cloudflare 自身仍会拒绝类型／单元／集成／覆盖率检查失败的构建。

## 5. 测试命令与报告

```sh
npm run test:unit
npm run test:integration
npm run test:coverage
npm run test:e2e
npx playwright show-report
```

Linux 上首次安装浏览器可使用 `npx playwright install --with-deps chromium firefox webkit`。音频测试还需要稳定的系统音频输出：无声卡的 CI 为 Chromium／Firefox 配置 PulseAudio null sink，为 Linux WebKit 配置默认 sync=true 的 GStreamer fakeaudiosink，并串行运行浏览器，保留真实 Web Audio 时钟与节点。没有将音频 API 换成 mock，也没有跳过音频场景。虚拟输出配置参见 [PulseAudio 官方模块文档](https://www.freedesktop.org/projects/pulseaudio/Documentation/User/Modules/)。

| 路径 | 内容 |
|---|---|
| `coverage/index.html` | 覆盖率报告 |
| `coverage/coverage-summary.json` | 机器可读统计 |
| `playwright-report/index.html` | 浏览器测试报告 |
| `test-results/results.json` | 机器可读浏览器结果 |
| `test-results/**/trace.zip` | 失败时的交互记录 |
| GitHub Actions → Artifacts → quality-reports | CI 报告包，保存 14 天 |
| `docs/TEST_REPORT.md` | 本次发布的测试结论和限制 |

对线上版本再跑一次：

```sh
PLAYWRIGHT_BASE_URL=https://metronome-2iw.pages.dev npm run test:e2e
```

测试使用隔离浏览器上下文，仅改变测试浏览器的本地设置，不修改其他用户数据。

## 6. 域名与缓存

- 当前自定义域名为 [metronome.maxithome.com](https://metronome.maxithome.com)，同时保留 pages.dev 域名。自定义域名在项目的 Custom domains 中添加，再按页面提示设置 DNS。
- 自定义域名不是应用的运行依赖。迁移域名后 localStorage 随源隔离，因此用户设置不会跨域自动迁移。
- 静态 JS/CSS 使用内容哈希；没有 Service Worker，避免旧版本离线缓存干扰升级。
- `public/_headers` 随构建输出，配置 CSP、禁止 MIME 嗅探、限制嵌入和不需要的权限。
- 页面只有根路径；提供静态 404，不把缺失 JS 文件误返回为首页。

## 7. 失败和回滚

| 问题 | 排查 |
|---|---|
| 推送后没有构建 | 检查 GitHub App 仓库权限、production deployments 开关、main 分支和 Cloudflare 项目 source |
| 依赖或 Node 版本错误 | 检查 `.node-version`、NODE_VERSION、锁文件和构建镜像；不要使用 Node 23 |
| verify 失败 | 读取最早的类型／测试／覆盖率错误，修复后重新推送；不要跳过质量命令 |
| Playwright 在本地无法启动 | 安装浏览器；检查 4276 端口；不要复用其他项目的服务器 |
| 构建成功却空白 | 检查输出目录 dist、浏览器控制台、JS MIME、网络 404 和部署 SHA |
| 看不到私有仓库 | 在 GitHub App 安装设置中把该仓库授权给 Cloudflare |
| 页面有声音中断提示 | 保持页面可见并重新 Start；锁屏／后台持续播放不在本产品保证范围内 |

线上出现回归时，在 Cloudflare Pages 部署列表中选择已知成功的生产部署执行回滚，再验证其 SHA 和功能。随后通过 Git revert 提交修复源代码；不要 force-push 覆盖仓库历史。回滚后下一次 main 推送仍会触发新的部署。

## 8. 权限与运营

应用代码不需要 Cloudflare API Token。首次连接使用账号登录授权；日常推送通过 Cloudflare GitHub App 触发。不要将任何 GitHub／Cloudflare 令牌写入源码或 Vite 环境变量。

产品对用户免费；GitHub、Cloudflare 的构建额度、站点流量和域名成本受各自方案限制，需按账户实际情况管理。

## 9. 本次上线记录

实际生产网址、测试基线提交、部署 ID、`github:push` 构建来源及线上测试结果已记录于 [RELEASE.md](RELEASE.md)。
