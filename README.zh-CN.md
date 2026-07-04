<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://img.shields.io/badge/Session_Converter-2c2c2e?style=for-the-badge&logo=json&logoColor=white">
    <img src="https://img.shields.io/badge/Session_Converter-f5f5f7?style=for-the-badge&logo=json&logoColor=333" alt="Session Converter">
  </picture>
</p>

<p align="center">
  <strong>ChatGPT Web Session ↔ CPA ↔ Sub2api · Cockpit · 9router · Codex · Axonhub · Codex-Manager</strong>
  <br/>
  浏览器本地运行的私密 token 格式转换工具。无后端、不上传 token、不写入存储。
</p>

<p align="center">
  <a href="README.md">English</a>
  ·
  <a href="README.zh-CN.md"><b>简体中文</b></a>
  ·
  <a href="README.ru.md">Русский</a>
</p>

<p align="center">
  <a href="https://converter.khixang.cc.cd/"><b>🚀 打开转换器</b></a>
  ·
  <a href="#支持输入">支持输入</a>
  ·
  <a href="#输出格式">输出格式</a>
  ·
  <a href="#本地使用">本地使用</a>
</p>

---

## 功能

- **七种 session 输出格式** — 支持 CPA、Sub2api、Cockpit、9router、Codex、Axonhub、Codex-Manager 一键切换。
- **桥接转换** — 可将已有 Sub2api JSON 转成 CPA auth 文件，也可将 CPA auth JSON 转回 Sub2api。
- **自动输入检测** — 递归解析 JSON，自动识别 ChatGPT Web session、Sub2api document、CPA auth payload。
- **多来源导入** — 支持粘贴 JSON、拖拽文件、文件选择器导入 ChatGPT Web Session、9router、Codex `auth.json`、Axonhub、Codex-Manager 数据。
- **JWT 增强** — 从 `accessToken` / `id_token` payload 中提取邮箱、账号 ID、用户 ID、计划类型和过期时间。
- **合成 ID token fallback** — 源数据缺少真实 `id_token` 时，构造 Codex 可解析的占位 JWT。
- **自定义 authorization header** — 可按账号提供 authorization token，支持英文逗号、中文逗号或换行分隔。
- **可选油猴脚本自动填充** — 安装 Greasy Fork 脚本后，可自动读取当前 ChatGPT Web Session 并填入转换器输入框。
- **批量导出** — 多文件转换后下载 ZIP，每个账号一个 JSON 文件。
- **多语言 UI 和 README** — 默认英文，UI 语言选择器和 README 链接均支持中文、俄文。
- **精致本地 UI** — 亮色 / 暗色 / 跟随系统主题、强调色预设、自动文字对比度、拖拽、复制、下载。
- **无服务端依赖** — 所有逻辑在浏览器内完成，token 不会离开页面。

## 在线使用

```text
https://converter.khixang.cc.cd/
```

[**打开转换器**](https://converter.khixang.cc.cd/)

### 可选：安装自动填充油猴脚本

如果不想手动复制 `https://chatgpt.com/api/auth/session`，可以安装下面的 userscript：

[**安装 GPT Session Converter Autofill**](https://update.greasyfork.org/scripts/585520/GPT%20Session%20Converter%20Autofill.user.js)

使用流程：

1. 登录后打开或刷新 `https://chatgpt.com/`。
2. userscript 会把当前 ChatGPT Web Session 保存到脚本管理器的本地存储。
3. 打开转换器。如果输入框为空，脚本会自动填入 Session JSON 并触发转换。
4. Team / Codex Personal Access Token 场景下，在转换器的 `Authorization Token` 输入框填写 token 后下载结果。

userscript 不会把 token 上传到任何服务器。捕获到的 Session JSON 只保存在脚本管理器本地存储中，并会在 10 分钟后过期。

## 支持输入

| 来源 | 关键字段 |
|---|---|
| ChatGPT Web Session | `user.email`, `accessToken`, `sessionToken`, `expires`, `account.id`, `account.planType` |
| 9router Codex OAuth | `accessToken`, `refreshToken`, `expiresAt`, `providerSpecificData` |
| Codex `auth.json` | `auth_mode`, `tokens.access_token`, `tokens.refresh_token`, `tokens.id_token`, `tokens.account_id` |
| Axonhub `auth.json` | `tokens.access_token`, `tokens.refresh_token`, `tokens.id_token` |
| Codex-Manager | `tokens.access_token`, `tokens.refresh_token`, `tokens.id_token`, `meta.label` |
| Sub2api JSON | `accounts[].credentials.access_token`, `accounts[].credentials.refresh_token`, `accounts[].extra.email` |
| CPA auth JSON | `type`, `access_token`, `refresh_token`, `id_token`, `account_id`, `email`, `expired` |

页面会在 token payload 包含相关信息时，自动补齐邮箱、账号 ID、用户 ID、计划类型和过期时间。

## 输出格式

| 格式 | 用途 | 缺少 refresh token 时的处理 |
|---|---|---|
| **CPA** | Codex CPA auth JSON | 保留空字符串 |
| **Sub2api** | CPA2sub2API 兼容账号文档 | `expires_at` 使用 access-token JWT 过期时间；启用 `auto_pause_on_expired` |
| **Cockpit** | Cockpit Tools Codex 导入 | 保留空字符串 |
| **9router** | 9router Codex OAuth JSON | 保留原始字段结构 |
| **Codex** | 原生 Codex `auth.json` | 保留空字符串 |
| **Axonhub** | Axonhub Codex `auth.json` | 写入 `__missing_refresh_token__` 占位符 |
| **Codex-Manager** | 批量导入 JSON | 保留空字符串，避免误判账号可刷新 |

> ChatGPT Web session 通常不包含 OAuth 风格的 `refresh_token`。除非源数据已有真实 refresh token，否则转换后的 access token 过期后不能自动刷新。

## 桥接转换

使用输入框上方的输入类型选择器：

| 模式 | 结果 |
|---|---|
| **Session JSON** | 将 ChatGPT / Codex 风格 session JSON 转为当前选择的目标格式 |
| **Sub2api → CPA** | 将 Sub2api accounts 转成 CPA auth JSON entries |
| **CPA → Sub2api** | 将 CPA auth JSON entries 转成 Sub2api document |

如果没有手动改过选择器，转换器会自动识别 Sub2api 和 CPA 输入，并切换到对应桥接模式。

## 本地使用

```bash
# 直接打开静态页面
open docs/index.html

# 或使用任意 HTTP 服务
python3 -m http.server 8899 -d docs/

# 或用 Docker Compose 跑在 8899 端口
docker compose up -d
```

Docker Compose 使用 `nginx:alpine`，并把 `./docs` 挂载为 web root：

```text
http://localhost:8899/
```

普通使用无需构建或安装依赖。

## 开发检查

```bash
node tests/convert-session.test.js
```

测试会在 Node VM 中加载内联浏览器脚本，并验证转换输出、桥接转换、批量 ZIP 导出、复制行为和文件名生成。

## 隐私说明

- 转换器是静态 HTML 页面。
- token 只在你的浏览器中处理。
- 页面不会把 token 发送到任何 API。
- 页面不会把 token 写入 `localStorage`、`sessionStorage` 或 cookies。
