#!/usr/bin/env node

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function createFakeElement(selector, options = {}) {
  const classes = new Set();
  const style = {
    setProperty(name, value) {
      this[name] = value;
    },
  };
  const element = {
    selector,
    attributes: {},
    dataset: options.dataset || {},
    disabled: false,
    files: [],
    innerHTML: "",
    listeners: {},
    style,
    textContent: "",
    value: "",
    classList: {
      add(name) {
        classes.add(name);
      },
      remove(name) {
        classes.delete(name);
      },
      toggle(name, force) {
        if (force) {
          classes.add(name);
        } else {
          classes.delete(name);
        }
      },
      contains(name) {
        return classes.has(name);
      },
    },
    addEventListener(type, handler) {
      this.listeners[type] = handler;
    },
    append() {},
    click() {
      this.listeners.click?.({ target: this });
    },
    querySelector() {
      return createFakeElement(".format-picker");
    },
    remove() {},
    select() {},
    setAttribute(name, value) {
      this.attributes[name] = String(value);
    },
  };
  element.querySelector = (selector) => options.children?.[selector] || createFakeElement(selector);
  return element;
}

function loadPageScript() {
  const htmlPath = path.join(__dirname, "..", "docs", "index.html");
  const html = fs.readFileSync(htmlPath, "utf8");
  const match = html.match(/<script>\s*([\s\S]*?)\s*<\/script>\s*<\/body>/);

  assert.ok(match, "expected docs/index.html to contain one inline script");

  const blobUrls = new Map();
  const downloads = [];
  const elements = new Map();
  const formatButtons = ["sub2api", "cpa", "cockpit", "9router", "codex", "axonhub", "codexmanager"].map((format) =>
    createFakeElement(`[data-format="${format}"]`, { dataset: { format } })
  );

  const formatPicker = createFakeElement(".format-picker");
  const formatBar = createFakeElement("#format-bar", { children: { ".format-picker": formatPicker } });
  const document = {
    body: createFakeElement("body"),
    documentElement: createFakeElement("html"),
    createElement(selector) {
      const element = createFakeElement(selector);
      if (selector === "a") {
        element.click = () => {
          downloads.push({
            download: element.download,
            href: element.href,
          });
        };
      }
      return element;
    },
    execCommand() {
      return true;
    },
    addEventListener() {},
    querySelector(selector) {
      if (selector === "#format-bar") {
        elements.set(selector, formatBar);
        return formatBar;
      }
      if (selector === ".format-picker") {
        elements.set(selector, formatPicker);
        return formatPicker;
      }
      if (!elements.has(selector)) {
        elements.set(selector, createFakeElement(selector));
      }
      return elements.get(selector);
    },
    querySelectorAll(selector) {
      return selector === "[data-format]" ? formatButtons : [];
    },
  };

  const clipboardWrites = [];
  const context = {
    TextDecoder,
    TextEncoder,
    URL: {
      createObjectURL(blob) {
        const href = `blob:test-${blobUrls.size + 1}`;
        blobUrls.set(href, blob);
        return href;
      },
      revokeObjectURL(href) {
        blobUrls.delete(href);
      },
    },
    atob,
    Blob,
    btoa,
    clearTimeout,
    console,
    document,
    navigator: {
      clipboard: {
        async writeText(text) { clipboardWrites.push(text); },
      },
    },
    setInterval() {
      return 1;
    },
    setTimeout,
  };

  vm.runInNewContext(match[1], context, { filename: "docs/index.html" });
  elements.set("#format-bar", formatBar);
  elements.set(".format-picker", formatPicker);

  return { blobUrls, clipboardWrites, downloads, elements, formatButtons };
}

function dispatch(element, type) {
  assert.equal(typeof element.listeners[type], "function", `missing ${type} listener on ${element.selector}`);
  return element.listeners[type]({ target: element });
}

function flushMicrotasks() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function jwtWithPayload(payload) {
  return [
    Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url"),
    Buffer.from(JSON.stringify(payload)).toString("base64url"),
    "sig",
  ].join(".");
}

async function readStoredZipEntries(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const decoder = new TextDecoder();
  const entries = [];
  let offset = 0;

  while (offset + 30 <= bytes.length) {
    const view = new DataView(bytes.buffer, bytes.byteOffset + offset);
    const signature = view.getUint32(0, true);
    if (signature === 0x02014b50 || signature === 0x06054b50) {
      break;
    }

    assert.equal(signature, 0x04034b50);
    assert.equal(view.getUint16(8, true), 0);

    const compressedSize = view.getUint32(18, true);
    const fileNameLength = view.getUint16(26, true);
    const extraLength = view.getUint16(28, true);
    const fileNameStart = offset + 30;
    const dataStart = fileNameStart + fileNameLength + extraLength;
    const dataEnd = dataStart + compressedSize;

    entries.push({
      name: decoder.decode(bytes.slice(fileNameStart, fileNameStart + fileNameLength)),
      content: decoder.decode(bytes.slice(dataStart, dataEnd)),
    });
    offset = dataEnd;
  }

  return entries;
}

function testSub2apiAccountUsesAccessTokenExpiry() {
  const { elements } = loadPageScript();
  const input = elements.get("#session-input");
  const output = elements.get("#output");

  input.value = JSON.stringify({
    user: {
      email: "mark@example.com",
    },
    accessToken: jwtWithPayload({
      exp: 1780473960,
      "https://api.openai.com/auth": {
        chatgpt_account_id: "chatgpt-account-1",
      },
    }),
  });
  dispatch(input, "input");

  const document = JSON.parse(output.value);
  const account = document.accounts[0];

  assert.equal(document.expires_at, undefined);
  assert.equal(document.auto_pause_on_expired, undefined);
  assert.equal(document.accounts.length, 1);
  assert.equal(account.expires_at, 1780473960);
  assert.equal(account.auto_pause_on_expired, true);
}

function testSub2apiAccountsUseTheirOwnAccessTokenExpiry() {
  const { elements } = loadPageScript();
  const input = elements.get("#session-input");
  const output = elements.get("#output");

  input.value = JSON.stringify([
    {
      email: "late@example.com",
      accessToken: jwtWithPayload({
        exp: 1780473960,
        "https://api.openai.com/auth": {
          chatgpt_account_id: "chatgpt-account-late",
        },
      }),
    },
    {
      email: "early@example.com",
      accessToken: jwtWithPayload({
        exp: 1780000000,
        "https://api.openai.com/auth": {
          chatgpt_account_id: "chatgpt-account-early",
        },
      }),
    },
  ]);
  dispatch(input, "input");

  const document = JSON.parse(output.value);

  assert.equal(document.expires_at, undefined);
  assert.equal(document.auto_pause_on_expired, undefined);
  assert.equal(document.accounts.length, 2);
  assert.equal(document.accounts[0].expires_at, 1780473960);
  assert.equal(document.accounts[0].auto_pause_on_expired, true);
  assert.equal(document.accounts[1].expires_at, 1780000000);
  assert.equal(document.accounts[1].auto_pause_on_expired, true);
}

function testSub2apiAccountWithRefreshTokenOmitsAccessTokenExpiry() {
  const { elements } = loadPageScript();
  const input = elements.get("#session-input");
  const output = elements.get("#output");

  input.value = JSON.stringify({
    user: {
      email: "refreshable@example.com",
    },
    accessToken: jwtWithPayload({
      exp: 1780473960,
      "https://api.openai.com/auth": {
        chatgpt_account_id: "chatgpt-account-refreshable",
      },
    }),
    refreshToken: "real-refresh-token",
    expiresAt: "2026-06-01T00:00:00.000Z",
  });
  dispatch(input, "input");

  const document = JSON.parse(output.value);
  const account = document.accounts[0];

  assert.equal(account.expires_at, undefined);
  assert.equal(account.auto_pause_on_expired, undefined);
  assert.equal(account.credentials.expires_at, undefined);
  assert.equal(account.credentials.expires_in, undefined);
}

function testSyntheticIdTokenHasCodexParseableJwtFormat() {
  const { elements, formatButtons } = loadPageScript();
  const cpaButton = formatButtons.find((button) => button.dataset.format === "cpa");
  const input = elements.get("#session-input");
  const output = elements.get("#output");

  dispatch(cpaButton, "click");
  input.value = JSON.stringify({
    user: {
      id: "user-test",
      email: "mark@example.com",
    },
    expires: "2026-08-06T14:29:36.155Z",
    account: {
      id: "00000000-0000-4000-9000-000000000000",
      planType: "plus",
    },
    accessToken: "access-token",
    sessionToken: "session-token",
  });
  dispatch(input, "input");

  const cpa = JSON.parse(output.value);
  const parts = cpa.id_token.split(".");

  assert.equal(cpa.id_token_synthetic, true);
  assert.equal(parts.length, 3);
  assert.ok(
    parts.every((part) => part.length > 0),
    "synthetic id_token must use non-empty header, payload, and signature segments"
  );

  const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
  assert.equal(payload.email, "mark@example.com");
  assert.equal(payload["https://api.openai.com/auth"].chatgpt_account_id, "00000000-0000-4000-9000-000000000000");
}

function testAxonHubAuthJsonUsesPlaceholderRefreshTokenWhenMissing() {
  const { elements, formatButtons } = loadPageScript();
  const axonHubButton = formatButtons.find((button) => button.dataset.format === "axonhub");
  const input = elements.get("#session-input");
  const output = elements.get("#output");

  dispatch(axonHubButton, "click");
  input.value = JSON.stringify({
    user: {
      id: "user-test",
      email: "mark@example.com",
    },
    expires: "2026-08-06T14:29:36.155Z",
    account: {
      id: "00000000-0000-4000-9000-000000000000",
      planType: "plus",
    },
    accessToken: "access-token",
    sessionToken: "session-token",
  });
  dispatch(input, "input");

  const authJson = JSON.parse(output.value);

  assert.equal(authJson.auth_mode, "chatgpt");
  assert.equal(authJson.tokens.access_token, "access-token");
  assert.equal(authJson.tokens.refresh_token, "__missing_refresh_token__");
  assert.equal(authJson.tokens.id_token.split(".").length, 3);
  assert.equal(authJson.last_refresh, "2026-08-06T13:29:36.155Z");
  assert.equal(authJson.axonhub_refresh_token_placeholder, true);
  assert.equal(authJson.axonhub_note, "refresh_token is a placeholder; access_token works only until it expires.");
}

function testAxonHubAuthJsonPreservesRealRefreshToken() {
  const { elements, formatButtons } = loadPageScript();
  const axonHubButton = formatButtons.find((button) => button.dataset.format === "axonhub");
  const input = elements.get("#session-input");
  const output = elements.get("#output");

  dispatch(axonHubButton, "click");
  input.value = JSON.stringify({
    user: {
      email: "mark@example.com",
    },
    expires: "2026-08-06T14:29:36.155Z",
    account: {
      id: "00000000-0000-4000-9000-000000000000",
      planType: "plus",
    },
    accessToken: "access-token",
    refreshToken: "real-refresh-token",
    idToken: "real.header.signature",
  });
  dispatch(input, "input");

  const authJson = JSON.parse(output.value);

  assert.equal(authJson.tokens.refresh_token, "real-refresh-token");
  assert.equal(authJson.tokens.id_token, "real.header.signature");
  assert.equal(authJson.axonhub_refresh_token_placeholder, undefined);
  assert.equal(authJson.axonhub_note, undefined);
}

function testCodexAuthJsonMatchesNativeShapeWhenMissingRefreshToken() {
  const { elements, formatButtons } = loadPageScript();
  const codexButton = formatButtons.find((button) => button.dataset.format === "codex");
  const input = elements.get("#session-input");
  const output = elements.get("#output");

  dispatch(codexButton, "click");
  input.value = JSON.stringify({
    user: {
      id: "user-test",
      email: "mark@example.com",
    },
    expires: "2026-08-06T14:29:36.155Z",
    account: {
      id: "00000000-0000-4000-9000-000000000000",
      planType: "plus",
    },
    accessToken: "access-token",
    sessionToken: "session-token",
  });
  dispatch(input, "input");

  const authJson = JSON.parse(output.value);

  assert.equal(authJson.auth_mode, "chatgpt");
  assert.equal(authJson.OPENAI_API_KEY, null);
  assert.equal(authJson.tokens.access_token, "access-token");
  assert.equal(authJson.tokens.refresh_token, "");
  assert.equal(authJson.tokens.id_token.split(".").length, 3);
  assert.equal(authJson.tokens.account_id, "00000000-0000-4000-9000-000000000000");
  assert.match(authJson.last_refresh, /^\d{4}-\d{2}-\d{2}T/);
}

function testCodexAuthJsonPreservesRealRefreshTokenAndIdToken() {
  const { elements, formatButtons } = loadPageScript();
  const codexButton = formatButtons.find((button) => button.dataset.format === "codex");
  const input = elements.get("#session-input");
  const output = elements.get("#output");

  dispatch(codexButton, "click");
  input.value = JSON.stringify({
    user: {
      email: "mark@example.com",
    },
    accessToken: "access-token",
    refreshToken: "real-refresh-token",
    idToken: "real.header.signature",
    tokens: {
      account_id: "chatgpt-account-1",
    },
  });
  dispatch(input, "input");

  const authJson = JSON.parse(output.value);

  assert.equal(authJson.auth_mode, "chatgpt");
  assert.equal(authJson.OPENAI_API_KEY, null);
  assert.equal(authJson.tokens.access_token, "access-token");
  assert.equal(authJson.tokens.refresh_token, "real-refresh-token");
  assert.equal(authJson.tokens.id_token, "real.header.signature");
  assert.equal(authJson.tokens.account_id, "chatgpt-account-1");
}

function testCodexManagerAuthJsonUsesEmptyRefreshTokenWhenMissing() {
  const { elements, formatButtons } = loadPageScript();
  const codexManagerButton = formatButtons.find((button) => button.dataset.format === "codexmanager");
  const input = elements.get("#session-input");
  const output = elements.get("#output");

  dispatch(codexManagerButton, "click");
  input.value = JSON.stringify({
    user: {
      id: "user-test",
      email: "mark@example.com",
    },
    expires: "2026-08-06T14:29:36.155Z",
    account: {
      id: "00000000-0000-4000-9000-000000000000",
      planType: "plus",
    },
    accessToken: "access-token",
    sessionToken: "session-token",
  });
  dispatch(input, "input");

  const authJson = JSON.parse(output.value);

  assert.equal(authJson.tokens.access_token, "access-token");
  assert.equal(authJson.tokens.refresh_token, "");
  assert.equal(authJson.tokens.id_token, "");
  assert.equal(authJson.tokens.account_id, "00000000-0000-4000-9000-000000000000");
  assert.equal(authJson.meta.label, "mark@example.com");
  assert.equal(authJson.meta.note, "Imported from ChatGPT session");
}

function testCodexManagerAuthJsonPreservesRealRefreshAndMetadata() {
  const { elements, formatButtons } = loadPageScript();
  const codexManagerButton = formatButtons.find((button) => button.dataset.format === "codexmanager");
  const input = elements.get("#session-input");
  const output = elements.get("#output");

  dispatch(codexManagerButton, "click");
  input.value = JSON.stringify({
    user: {
      email: "mark@example.com",
    },
    accessToken: "access-token",
    refreshToken: "real-refresh-token",
    idToken: "real.header.signature",
    workspaceId: "workspace-1",
    chatgptAccountId: "chatgpt-account-1",
  });
  dispatch(input, "input");

  const authJson = JSON.parse(output.value);

  assert.equal(authJson.tokens.refresh_token, "real-refresh-token");
  assert.equal(authJson.tokens.id_token, "real.header.signature");
  assert.equal(authJson.tokens.chatgpt_account_id, "chatgpt-account-1");
  assert.equal(authJson.meta.workspace_id, "workspace-1");
  assert.equal(authJson.meta.chatgpt_account_id, "chatgpt-account-1");
}

function testPrettySessionWithRawNewlineInsideSessionTokenParses() {
  const { elements } = loadPageScript();
  const input = elements.get("#session-input");
  const output = elements.get("#output");

  input.value = `{
  "user": {
    "email": "pretty@example.com"
  },
  "accessToken": "pretty-access-token",
  "sessionToken": "header.
payload.signature"
}`;
  dispatch(input, "input");

  const document = JSON.parse(output.value);

  assert.equal(document.accounts.length, 1);
  assert.equal(document.accounts[0].credentials.email, "pretty@example.com");
}

function testPastedMultipleTopLevelSessionsParsesOneLineAndPrettyJson() {
  const { elements } = loadPageScript();
  const input = elements.get("#session-input");
  const output = elements.get("#output");

  const oneLine = JSON.stringify({
    email: "one-line@example.com",
    accessToken: "one-line-access-token",
  });
  const pretty = `{
  "user": {
    "email": "pretty@example.com"
  },
  "accessToken": "pretty-access-token",
  "sessionToken": "header.
payload.signature"
}`;
  input.value = `${oneLine}\n${pretty}`;
  dispatch(input, "input");

  const document = JSON.parse(output.value);

  assert.equal(document.accounts.length, 2);
  assert.equal(document.accounts[0].credentials.email, "one-line@example.com");
  assert.equal(document.accounts[1].credentials.email, "pretty@example.com");
}

function testCustomAuthTokensAcceptCommaChineseCommaAndNewlineSeparators() {
  const { elements } = loadPageScript();
  const input = elements.get("#session-input");
  const authTokensInput = elements.get("#auth-tokens-input");
  const output = elements.get("#output");

  authTokensInput.value = "custom-token-1， custom-token-2\ncustom-token-3";
  input.value = JSON.stringify([
    {
      email: "first@example.com",
      accessToken: "access-token-1",
    },
    {
      email: "second@example.com",
      accessToken: "access-token-2",
    },
    {
      email: "third@example.com",
      accessToken: "access-token-3",
    },
  ]);
  dispatch(input, "input");

  const document = JSON.parse(output.value);

  assert.equal(document.accounts.length, 3);
  assert.equal(document.accounts[0].credentials.headers.authorization, "Bearer custom-token-1");
  assert.equal(document.accounts[1].credentials.headers.authorization, "Bearer custom-token-2");
  assert.equal(document.accounts[2].credentials.headers.authorization, "Bearer custom-token-3");
}

function testSub2apiSourceConvertsToCpaAuthFiles() {
  const { elements } = loadPageScript();
  const sourceSelect = elements.get("#source-format");
  const input = elements.get("#session-input");
  const output = elements.get("#output");
  const outputSubtitle = elements.get("#output-subtitle");
  const formatPicker = elements.get(".format-picker");

  sourceSelect.value = "sub2api";
  dispatch(sourceSelect, "change");
  input.value = JSON.stringify({
    exported_at: "2026-01-01T00:00:00Z",
    proxies: [],
    accounts: [
      {
        name: "plus-普号-0001",
        credentials: {
          access_token: "sub-access-token",
          refresh_token: "sub-refresh-token",
          chatgpt_account_id: "chatgpt-account-sub",
          expires_at: "2026-07-10T21:58:01+08:00",
        },
        extra: { email: "sub@example.com" },
        priority: 3,
      },
    ],
  });
  dispatch(input, "input");

  const authFiles = JSON.parse(output.value);

  assert.equal(outputSubtitle.textContent, "CPA 格式");
  assert.equal(formatPicker.classList.contains("is-hidden"), true);
  assert.equal(authFiles.length, 1);
  assert.equal(authFiles[0].type, "codex");
  assert.equal(authFiles[0].access_token, "sub-access-token");
  assert.equal(authFiles[0].refresh_token, "sub-refresh-token");
  assert.equal(authFiles[0].account_id, "chatgpt-account-sub");
  assert.equal(authFiles[0].email, "sub@example.com");
  assert.equal(authFiles[0].priority, 3);
  assert.equal(authFiles[0].expired, undefined);
  assert.match(elements.get("#account-body").innerHTML, /2026-07-10T13:58:01\.000Z/);
}

function testCpaSourceConvertsToSub2apiDocument() {
  const { elements } = loadPageScript();
  const sourceSelect = elements.get("#source-format");
  const input = elements.get("#session-input");
  const output = elements.get("#output");
  const outputSubtitle = elements.get("#output-subtitle");
  const formatPicker = elements.get(".format-picker");

  sourceSelect.value = "cpa";
  dispatch(sourceSelect, "change");
  input.value = JSON.stringify([
    {
      type: "codex",
      plan_type: "plus",
      access_token: jwtWithPayload({
        exp: 1780473960,
        "https://api.openai.com/auth": {
          chatgpt_account_id: "chatgpt-account-cpa",
          chatgpt_user_id: "user-cpa",
        },
      }),
      refresh_token: "cpa-refresh-token",
      account_id: "chatgpt-account-cpa",
      email: "cpa@example.com",
      expired: "2026-07-10T21:58:01+08:00",
    },
  ]);
  dispatch(input, "input");

  const document = JSON.parse(output.value);
  const account = document.accounts[0];

  assert.equal(outputSubtitle.textContent, "Sub2api 格式");
  assert.equal(formatPicker.classList.contains("is-hidden"), true);
  assert.equal(document.proxies.length, 0);
  assert.equal(document.accounts.length, 1);
  assert.equal(account.name, "plus-普号-0001");
  assert.equal(account.credentials.chatgpt_account_id, "chatgpt-account-cpa");
  assert.equal(account.credentials.chatgpt_user_id, "user-cpa");
  assert.equal(account.credentials.refresh_token, "cpa-refresh-token");
  assert.equal(account.credentials.expires_at, 1783691881);
  assert.equal(account.extra.email, "cpa@example.com");
}

function testCpaSourceFallsBackToJwtPlanWhenTypeIsCodex() {
  const { elements } = loadPageScript();
  const sourceSelect = elements.get("#source-format");
  const input = elements.get("#session-input");
  const output = elements.get("#output");

  sourceSelect.value = "cpa";
  dispatch(sourceSelect, "change");
  input.value = JSON.stringify({
    type: "codex",
    access_token: jwtWithPayload({
      exp: 1780473960,
      "https://api.openai.com/auth": {
        chatgpt_account_id: "chatgpt-account-team",
        chatgpt_plan_type: "team",
      },
    }),
    account_id: "chatgpt-account-team",
  });
  dispatch(input, "input");

  const document = JSON.parse(output.value);

  assert.equal(document.accounts[0].name, "team-普号-0001");
}

function testSessionSourceDisplayKeepsOffsetDateReadable() {
  const { elements } = loadPageScript();
  const input = elements.get("#session-input");
  const accountBody = elements.get("#account-body");

  input.value = JSON.stringify({
    email: "offset-session@example.com",
    accessToken: "offset-access-token",
    expired: "2026-07-10T21:58:01+08:00",
  });
  dispatch(input, "input");

  assert.match(accountBody.innerHTML, /2026-07-10T13:58:01\.000Z/);
  assert.match(accountBody.innerHTML, /2026-07-10 21:58/);
}

function testAutoDetectsSub2apiAndCpaInputFormats() {
  const { elements } = loadPageScript();
  const sourceSelect = elements.get("#source-format");
  const input = elements.get("#session-input");
  const output = elements.get("#output");
  const formatPicker = elements.get(".format-picker");

  input.value = JSON.stringify({
    exported_at: "2026-01-01T00:00:00Z",
    proxies: [],
    accounts: [{ credentials: { access_token: "sub-token", chatgpt_account_id: "sub-account" } }],
  });
  dispatch(input, "input");
  assert.equal(sourceSelect.value, "sub2api");
  assert.equal(formatPicker.classList.contains("is-hidden"), true);
  assert.equal(Array.isArray(JSON.parse(output.value)), true);

  input.value = "";
  dispatch(input, "input");
  assert.equal(sourceSelect.value, "session");
  assert.equal(formatPicker.classList.contains("is-hidden"), false);

  input.value = JSON.stringify({
    type: "codex",
    plan_type: "plus",
    access_token: "cpa-token",
    account_id: "cpa-account",
    email: "cpa-auto@example.com",
  });
  dispatch(input, "input");
  assert.equal(sourceSelect.value, "cpa");
  assert.equal(formatPicker.classList.contains("is-hidden"), true);
  assert.equal(JSON.parse(output.value).accounts[0].credentials.access_token, "cpa-token");
}

function testManualSessionModeRejectsCpaInput() {
  const { elements } = loadPageScript();
  const sourceSelect = elements.get("#source-format");
  const input = elements.get("#session-input");
  const output = elements.get("#output");
  const inputStatus = elements.get("#input-status");

  sourceSelect.value = "session";
  dispatch(sourceSelect, "change");
  input.value = JSON.stringify({
    type: "codex",
    plan_type: "plus",
    access_token: "cpa-token",
    account_id: "cpa-account",
    email: "manual-cpa@example.com",
  });
  dispatch(input, "input");

  assert.equal(output.value, "");
  assert.match(inputStatus.textContent, /输入类型不匹配|Input type mismatch/);
  assert.match(inputStatus.textContent, /Session JSON/);
  assert.match(inputStatus.textContent, /CPA JSON/);
}

async function testOutputTextareaClickCopiesGeneratedJson() {
  const { clipboardWrites, elements } = loadPageScript();
  const input = elements.get("#session-input");
  const output = elements.get("#output");
  const outputStatus = elements.get("#output-status");

  input.value = JSON.stringify({
    email: "copy@example.com",
    accessToken: "copy-access-token",
  });
  dispatch(input, "input");
  dispatch(output, "click");
  await flushMicrotasks();

  assert.equal(clipboardWrites.length, 1);
  assert.equal(clipboardWrites[0], output.value);
  assert.match(outputStatus.textContent, /Copied to clipboard|已复制到剪贴板/);
}

function testSingleAccountDownloadUsesFormatEmailTimestampFileName() {
  const { downloads, elements } = loadPageScript();
  const input = elements.get("#session-input");
  const downloadButton = elements.get("#download-output");

  input.value = JSON.stringify({
    email: "single@example.com",
    accessToken: jwtWithPayload({
      exp: 1780473960,
    }),
  });
  dispatch(input, "input");
  dispatch(downloadButton, "click");

  assert.equal(downloads.length, 1);
  assert.match(downloads[0].download, /^sub2api-single@example\.com-\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}\.json$/);
}

async function testBatchUploadDownloadsOneZipWithOneJsonPerAccount() {
  const { blobUrls, downloads, elements } = loadPageScript();
  const fileInput = elements.get("#file-input");
  const downloadButton = elements.get("#download-output");

  fileInput.files = [
    {
      name: "first.json",
      async text() {
        return JSON.stringify({
          email: "first@example.com",
          accessToken: jwtWithPayload({
            exp: 1780473960,
          }),
        });
      },
    },
    {
      name: "second.json",
      async text() {
        return JSON.stringify({
          email: "second@example.com",
          accessToken: jwtWithPayload({
            exp: 1780473960,
          }),
        });
      },
    },
  ];

  await dispatch(fileInput, "change");
  dispatch(downloadButton, "click");

  assert.equal(downloads.length, 1);
  assert.match(downloads[0].download, /^sub2api-first@example\.com-second@example\.com-2-\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}\.zip$/);

  const entries = await readStoredZipEntries(blobUrls.get(downloads[0].href));
  assert.equal(entries.length, 2);
  assert.match(entries[0].name, /^sub2api-first@example\.com-\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}\.json$/);
  assert.match(entries[1].name, /^sub2api-second@example\.com-\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}\.json$/);

  const firstDocument = JSON.parse(entries[0].content);
  const secondDocument = JSON.parse(entries[1].content);

  assert.equal(firstDocument.accounts.length, 1);
  assert.equal(secondDocument.accounts.length, 1);
  assert.equal(firstDocument.accounts[0].credentials.email, "first@example.com");
  assert.equal(secondDocument.accounts[0].credentials.email, "second@example.com");
}

async function main() {
  testSub2apiAccountUsesAccessTokenExpiry();
  testSub2apiAccountsUseTheirOwnAccessTokenExpiry();
  testSub2apiAccountWithRefreshTokenOmitsAccessTokenExpiry();
  testSyntheticIdTokenHasCodexParseableJwtFormat();
  testAxonHubAuthJsonUsesPlaceholderRefreshTokenWhenMissing();
  testAxonHubAuthJsonPreservesRealRefreshToken();
  testCodexAuthJsonMatchesNativeShapeWhenMissingRefreshToken();
  testCodexAuthJsonPreservesRealRefreshTokenAndIdToken();
  testCodexManagerAuthJsonUsesEmptyRefreshTokenWhenMissing();
  testCodexManagerAuthJsonPreservesRealRefreshAndMetadata();
  testPrettySessionWithRawNewlineInsideSessionTokenParses();
  testPastedMultipleTopLevelSessionsParsesOneLineAndPrettyJson();
  testCustomAuthTokensAcceptCommaChineseCommaAndNewlineSeparators();
  testSub2apiSourceConvertsToCpaAuthFiles();
  testCpaSourceConvertsToSub2apiDocument();
  testCpaSourceFallsBackToJwtPlanWhenTypeIsCodex();
  testSessionSourceDisplayKeepsOffsetDateReadable();
  testAutoDetectsSub2apiAndCpaInputFormats();
  testManualSessionModeRejectsCpaInput();
  await testOutputTextareaClickCopiesGeneratedJson();
  testSingleAccountDownloadUsesFormatEmailTimestampFileName();
  await testBatchUploadDownloadsOneZipWithOneJsonPerAccount();
  console.log("convert-session tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});