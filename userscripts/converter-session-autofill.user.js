// ==UserScript==
// @name         GPT Session Converter Autofill
// @namespace    https://github.com/Likhixang/GPTSession2CPAandSub2API
// @version      0.1.0
// @description  Fetch the current ChatGPT Web session and autofill GPTSession2CPAandSub2API converter locally in the browser.
// @author       Likhixang
// @license      MIT
// @match        https://chatgpt.com/*
// @match        https://converter.khixang.cc.cd/*
// @match        http://localhost:8899/*
// @match        http://127.0.0.1:8899/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @run-at       document-idle
// ==/UserScript==

(() => {
  "use strict";

  const SESSION_KEY = "chatgpt_session_json";
  const SESSION_UPDATED_AT_KEY = "chatgpt_session_updated_at";
  const SESSION_MAX_AGE_MS = 10 * 60 * 1000;
  const CHATGPT_SESSION_URL = "https://chatgpt.com/api/auth/session";
  const CONVERTER_HOSTS = new Set(["converter.khixang.cc.cd", "localhost", "127.0.0.1"]);

  function isChatGptPage() {
    return location.hostname === "chatgpt.com";
  }

  function isConverterPage() {
    if (!CONVERTER_HOSTS.has(location.hostname)) return false;
    if (location.hostname === "localhost" || location.hostname === "127.0.0.1") return location.port === "8899";
    return true;
  }

  function isValidSession(data) {
    return Boolean(
      data &&
      typeof data === "object" &&
      typeof data.accessToken === "string" &&
      data.accessToken.trim() &&
      data.user &&
      typeof data.user === "object" &&
      typeof data.user.email === "string" &&
      data.account &&
      typeof data.account === "object" &&
      typeof data.account.id === "string"
    );
  }

  async function saveCurrentChatGptSession() {
    try {
      const response = await fetch(CHATGPT_SESSION_URL, {
        credentials: "include",
        cache: "no-store",
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const data = await response.json();
      if (!isValidSession(data)) throw new Error("session payload missing accessToken/user.email/account.id");

      await GM_setValue(SESSION_KEY, JSON.stringify(data, null, 2));
      await GM_setValue(SESSION_UPDATED_AT_KEY, Date.now());
      console.info("[GPT Session Converter Autofill] ChatGPT session captured for converter autofill.");
    } catch (error) {
      console.warn("[GPT Session Converter Autofill] Failed to capture ChatGPT session:", error);
    }
  }

  function waitForElement(selector, timeoutMs = 10000) {
    const existing = document.querySelector(selector);
    if (existing) return Promise.resolve(existing);

    return new Promise((resolve, reject) => {
      const timeout = window.setTimeout(() => {
        observer.disconnect();
        reject(new Error(`Timed out waiting for ${selector}`));
      }, timeoutMs);

      const observer = new MutationObserver(() => {
        const element = document.querySelector(selector);
        if (!element) return;
        window.clearTimeout(timeout);
        observer.disconnect();
        resolve(element);
      });

      observer.observe(document.documentElement, { childList: true, subtree: true });
    });
  }

  function dispatchInputEvents(element) {
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
  }

  async function autofillConverterSession() {
    try {
      const [sessionText, updatedAt] = await Promise.all([
        GM_getValue(SESSION_KEY, ""),
        GM_getValue(SESSION_UPDATED_AT_KEY, 0),
      ]);

      if (!sessionText) return;
      if (Date.now() - Number(updatedAt || 0) > SESSION_MAX_AGE_MS) {
        await GM_deleteValue(SESSION_KEY);
        await GM_deleteValue(SESSION_UPDATED_AT_KEY);
        console.info("[GPT Session Converter Autofill] Stored ChatGPT session expired; open chatgpt.com once to refresh it.");
        return;
      }

      const input = await waitForElement("#session-input");
      if (input.value.trim()) return;

      input.value = sessionText;
      dispatchInputEvents(input);
      console.info("[GPT Session Converter Autofill] Session JSON autofilled into converter.");
    } catch (error) {
      console.warn("[GPT Session Converter Autofill] Failed to autofill converter:", error);
    }
  }

  if (isChatGptPage()) {
    saveCurrentChatGptSession();
  } else if (isConverterPage()) {
    autofillConverterSession();
  }
})();
