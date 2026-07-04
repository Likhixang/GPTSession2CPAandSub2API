<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://img.shields.io/badge/Session_Converter-2c2c2e?style=for-the-badge&logo=json&logoColor=white">
    <img src="https://img.shields.io/badge/Session_Converter-f5f5f7?style=for-the-badge&logo=json&logoColor=333" alt="Session Converter">
  </picture>
</p>

<p align="center">
  <strong>ChatGPT Web Session ↔ CPA ↔ Sub2api · Cockpit · 9router · Codex · Axonhub · Codex-Manager</strong>
  <br/>
  Приватный браузерный конвертер форматов token. Без backend, без загрузки token, без записи в storage.
</p>

<p align="center">
  <a href="README.md">English</a>
  ·
  <a href="README.zh-CN.md">简体中文</a>
  ·
  <a href="README.ru.md"><b>Русский</b></a>
</p>

<p align="center">
  <a href="https://converter.khixang.cc.cd/"><b>🚀 Открыть конвертер</b></a>
  ·
  <a href="#поддерживаемые-входные-данные">Входные данные</a>
  ·
  <a href="#форматы-вывода">Форматы вывода</a>
  ·
  <a href="#локальное-использование">Локально</a>
</p>

---

## Возможности

- **Семь форматов вывода session** — CPA, Sub2api, Cockpit, 9router, Codex, Axonhub и Codex-Manager.
- **Bridge conversion** — преобразование существующего Sub2api JSON в CPA auth files и CPA auth JSON обратно в Sub2api.
- **Автоматическое определение входа** — рекурсивно разбирает JSON и определяет ChatGPT Web session, Sub2api document и CPA auth payload.
- **Импорт из разных источников** — поддерживает вставку JSON, drag-and-drop и выбор файлов для ChatGPT Web Session, 9router, Codex `auth.json`, Axonhub и Codex-Manager.
- **JWT enrichment** — извлекает email, account ID, user ID, plan type и expiry из payload `accessToken` / `id_token`, если данные доступны.
- **Synthetic ID token fallback** — создает placeholder JWT, который Codex может разобрать, если в источнике нет настоящего `id_token`.
- **Пользовательский authorization header** — можно указать authorization token для каждого account; разделители: comma, Chinese comma или новая строка.
- **Опциональное автозаполнение через userscript** — установите скрипт с Greasy Fork, чтобы автоматически получить текущую ChatGPT Web Session и заполнить input конвертера.
- **Batch export** — преобразует несколько файлов и скачивает ZIP, где каждый account сохранен отдельным JSON файлом.
- **Многоязычные UI и README** — по умолчанию English, Chinese и Russian доступны через language picker и ссылки README.
- **Удобный локальный UI** — light / dark / system theme, accent color presets, automatic text contrast, drag-and-drop, copy и download.
- **Без серверной зависимости** — вся логика выполняется в браузере; token не покидают страницу.

## Онлайн-использование

```text
https://converter.khixang.cc.cd/
```

[**Открыть конвертер**](https://converter.khixang.cc.cd/)

### Опционально: установить userscript для автозаполнения

Если вы не хотите вручную копировать `https://chatgpt.com/api/auth/session`, установите userscript ниже:

[**Установить GPT Session Converter Autofill**](https://update.greasyfork.org/scripts/585520/GPT%20Session%20Converter%20Autofill.user.js)

Как это работает:

1. Откройте или обновите `https://chatgpt.com/` после входа в аккаунт.
2. Userscript сохранит текущую ChatGPT Web Session локально в storage менеджера userscript.
3. Откройте конвертер. Если input пустой, скрипт автоматически вставит Session JSON и запустит conversion.
4. Для Team / Codex Personal Access Token заполните поле `Authorization Token` в конвертере и скачайте результат.

Userscript не загружает token ни на какой сервер. Полученная Session JSON хранится только локально в менеджере userscript и истекает через 10 минут.

## Поддерживаемые входные данные

| Источник | Ключевые поля |
|---|---|
| ChatGPT Web Session | `user.email`, `accessToken`, `sessionToken`, `expires`, `account.id`, `account.planType` |
| 9router Codex OAuth | `accessToken`, `refreshToken`, `expiresAt`, `providerSpecificData` |
| Codex `auth.json` | `auth_mode`, `tokens.access_token`, `tokens.refresh_token`, `tokens.id_token`, `tokens.account_id` |
| Axonhub `auth.json` | `tokens.access_token`, `tokens.refresh_token`, `tokens.id_token` |
| Codex-Manager | `tokens.access_token`, `tokens.refresh_token`, `tokens.id_token`, `meta.label` |
| Sub2api JSON | `accounts[].credentials.access_token`, `accounts[].credentials.refresh_token`, `accounts[].extra.email` |
| CPA auth JSON | `type`, `access_token`, `refresh_token`, `id_token`, `account_id`, `email`, `expired` |

Страница использует данные из JWT payload, чтобы заполнить отсутствующие email, account ID, user ID, plan type и expiry, когда они есть в token.

## Форматы вывода

| Формат | Назначение | Поведение без refresh token |
|---|---|---|
| **CPA** | Codex CPA auth JSON | Оставляет пустую строку |
| **Sub2api** | CPA2sub2API-compatible account document | Использует JWT expiry из access token для `expires_at`; включает `auto_pause_on_expired` |
| **Cockpit** | Импорт Codex для Cockpit Tools | Оставляет пустую строку |
| **9router** | 9router Codex OAuth JSON | Сохраняет исходную структуру полей |
| **Codex** | Нативный Codex `auth.json` | Оставляет пустую строку |
| **Axonhub** | Axonhub Codex `auth.json` | Записывает placeholder `__missing_refresh_token__` |
| **Codex-Manager** | Batch import JSON | Оставляет пустую строку, чтобы не выдавать account за refreshable |

> ChatGPT Web session обычно не содержит OAuth-style `refresh_token`. Если в исходных данных нет настоящего refresh token, преобразованный access token не сможет обновляться автоматически после expiry.

## Bridge Conversion

Используйте selector типа входных данных над input box:

| Режим | Результат |
|---|---|
| **Session JSON** | Преобразует ChatGPT / Codex-style session JSON в выбранный формат вывода |
| **Sub2api → CPA** | Преобразует Sub2api accounts в CPA auth JSON entries |
| **CPA → Sub2api** | Преобразует CPA auth JSON entries в Sub2api document |

Если selector не меняли вручную, конвертер автоматически определяет Sub2api и CPA входы и переключается в подходящий bridge mode.

## Локальное использование

```bash
# Открыть static page напрямую
open docs/index.html

# Или запустить через любой HTTP server
python3 -m http.server 8899 -d docs/

# Или запустить через Docker Compose на порту 8899
docker compose up -d
```

Docker Compose использует `nginx:alpine` и монтирует `./docs` как web root:

```text
http://localhost:8899/
```

Для обычного использования build step и package install не нужны.

## Проверки разработки

```bash
node tests/convert-session.test.js
```

Тесты загружают inline browser script в Node VM и проверяют conversion output, bridge conversion, batch ZIP export, copy behavior и filename generation.

## Конфиденциальность

- Конвертер — это static HTML page.
- Token обрабатываются только в вашем браузере.
- Страница не отправляет token ни в какие API.
- Страница не записывает token в `localStorage`, `sessionStorage` или cookies.
