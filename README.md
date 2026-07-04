<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://img.shields.io/badge/Session_Converter-2c2c2e?style=for-the-badge&logo=json&logoColor=white">
    <img src="https://img.shields.io/badge/Session_Converter-f5f5f7?style=for-the-badge&logo=json&logoColor=333" alt="Session Converter">
  </picture>
</p>

<p align="center">
  <strong>ChatGPT Web Session ↔ CPA ↔ Sub2api · Cockpit · 9router · Codex · Axonhub · Codex-Manager</strong>
  <br/>
  A private, browser-only token format converter. No backend, no token upload, no storage writes.
</p>

<p align="center">
  <a href="README.md"><b>English</b></a>
  ·
  <a href="README.zh-CN.md">简体中文</a>
  ·
  <a href="README.ru.md">Русский</a>
</p>

<p align="center">
  <a href="https://converter.khixang.cc.cd/"><b>🚀 Open Converter</b></a>
  ·
  <a href="#supported-inputs">Supported Inputs</a>
  ·
  <a href="#output-formats">Output Formats</a>
  ·
  <a href="#local-usage">Local Usage</a>
</p>

---

## Features

- **Seven session output formats** — switch between CPA, Sub2api, Cockpit, 9router, Codex, Axonhub, and Codex-Manager.
- **Bridge conversion** — convert existing Sub2api JSON to CPA auth files, or CPA auth JSON back to Sub2api.
- **Automatic input detection** — recursively parses JSON and detects ChatGPT Web sessions, Sub2api documents, and CPA auth payloads.
- **Multi-source import** — accepts pasted JSON, dragged files, or file picker uploads for ChatGPT Web Session, 9router, Codex `auth.json`, Axonhub, and Codex-Manager data.
- **JWT enrichment** — extracts email, account ID, user ID, plan type, and expiry from `accessToken` / `id_token` payloads when available.
- **Synthetic ID token fallback** — builds a Codex-parseable placeholder JWT when the source has no real `id_token`.
- **Custom authorization header** — optionally provide per-account authorization tokens, separated by comma, Chinese comma, or newline.
- **Optional userscript autofill** — install the Greasy Fork userscript to capture your current ChatGPT Web Session and autofill the converter input.
- **Batch export** — converts multiple files and downloads a ZIP with one JSON file per account.
- **Multilingual UI and README** — English by default, with Chinese and Russian available from the UI picker and README language links.
- **Polished local UI** — light / dark / system theme, accent color presets, auto-contrast text, drag-and-drop, copy, and download actions.
- **No server dependency** — everything runs inside the browser; tokens never leave the page.

## Online Usage

```text
https://converter.khixang.cc.cd/
```

[**Open the converter**](https://converter.khixang.cc.cd/)

### Optional: install the autofill userscript

If you do not want to copy `https://chatgpt.com/api/auth/session` manually, install the userscript below:

[**Install GPT Session Converter Autofill**](https://update.greasyfork.org/scripts/585520/GPT%20Session%20Converter%20Autofill.user.js)

How it works:

1. Open or refresh `https://chatgpt.com/` while logged in.
2. The userscript captures the current ChatGPT Web Session locally in the userscript manager storage.
3. Open the converter. If the input box is empty, the script autofills the Session JSON and triggers conversion.
4. For Team / Codex Personal Access Token usage, fill the converter's `Authorization Token` box, then download the result.

The userscript does not upload tokens to any server. The captured Session JSON is stored locally by the userscript manager and expires after 10 minutes.

## Supported Inputs

| Source | Key fields |
|---|---|
| ChatGPT Web Session | `user.email`, `accessToken`, `sessionToken`, `expires`, `account.id`, `account.planType` |
| 9router Codex OAuth | `accessToken`, `refreshToken`, `expiresAt`, `providerSpecificData` |
| Codex `auth.json` | `auth_mode`, `tokens.access_token`, `tokens.refresh_token`, `tokens.id_token`, `tokens.account_id` |
| Axonhub `auth.json` | `tokens.access_token`, `tokens.refresh_token`, `tokens.id_token` |
| Codex-Manager | `tokens.access_token`, `tokens.refresh_token`, `tokens.id_token`, `meta.label` |
| Sub2api JSON | `accounts[].credentials.access_token`, `accounts[].credentials.refresh_token`, `accounts[].extra.email` |
| CPA auth JSON | `type`, `access_token`, `refresh_token`, `id_token`, `account_id`, `email`, `expired` |

The page uses JWT payload data to fill missing email, account ID, user ID, plan type, and expiry fields whenever the token contains them.

## Output Formats

| Format | Use case | Missing refresh token behavior |
|---|---|---|
| **CPA** | Codex CPA auth JSON | Keeps an empty string |
| **Sub2api** | CPA2sub2API-compatible account document | Uses access-token JWT expiry for `expires_at`; enables `auto_pause_on_expired` |
| **Cockpit** | Cockpit Tools Codex import | Keeps an empty string |
| **9router** | 9router Codex OAuth JSON | Preserves the original field layout |
| **Codex** | Native Codex `auth.json` | Keeps an empty string |
| **Axonhub** | Axonhub Codex `auth.json` | Writes `__missing_refresh_token__` placeholder |
| **Codex-Manager** | Batch import JSON | Keeps an empty string to avoid pretending the account is refreshable |

> ChatGPT Web sessions usually do not include the OAuth-style `refresh_token`. Converted access tokens cannot refresh automatically after expiry unless the source already includes a real refresh token.

## Bridge Conversion

Use the input type selector above the input box:

| Mode | Result |
|---|---|
| **Session JSON** | Converts ChatGPT / Codex-style session JSON to the selected output format |
| **Sub2api → CPA** | Converts Sub2api accounts into CPA auth JSON entries |
| **CPA → Sub2api** | Converts CPA auth JSON entries into a Sub2api document |

If the selector is left untouched, the converter auto-detects Sub2api and CPA inputs and switches to the matching bridge mode.

## Local Usage

```bash
# Open the static page directly
open docs/index.html

# Or serve it with any HTTP server
python3 -m http.server 8899 -d docs/

# Or run it with Docker Compose on port 8899
docker compose up -d
```

Docker Compose uses `nginx:alpine` and mounts `./docs` as the web root:

```text
http://localhost:8899/
```

No build step or package install is required for normal use.

## Development Checks

```bash
node tests/convert-session.test.js
```

The test suite loads the inline browser script in a Node VM and verifies conversion output, bridge conversion, batch ZIP export, copy behavior, and filename generation.

## Privacy Notes

- The converter is a static HTML page.
- Tokens are processed only in your browser.
- The page does not send tokens to any API.
- The page does not write tokens to `localStorage`, `sessionStorage`, or cookies.
