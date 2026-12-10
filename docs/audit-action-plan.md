# Audit action plan

Audit of the inventory management app (branch `step12-teams`, base `main` at 90234a7), December 2026.
Report only: no code was changed.

Three reviewers worked in parallel (security, performance, UX), shared findings and challenged each other's
severity ratings. This plan merges their final lists, after that debate, into one prioritized backlog.

## Context for the ratings

- This is a local demo with mock data: 250 orders and 32 inventory items, loaded from JSON once at startup.
  Severities assume that, unless a line says "if deployed".
- 38 findings, no Critical: 3 High (all UX), 14 Medium, 21 Low.
- UX browser checks used the shared dev server on :3000, which serves the main checkout, not this worktree.
  The evidence was taken before that server changed builds and matches this worktree's code line for line.
  Performance numbers come from light GET requests to :8001 and a production build made from a copy of `client/`.

## Severity changes from the debate

| Finding | Before | After | Why |
|---|---|---|---|
| SEC-4 oversized quantity returns 500 | Medium | Low | Fails only that request: no state change, no leak, the server keeps running, and Python's 4300-digit int limit rules out a CPU DoS |
| PERF-1 no gzip | Medium | Low | Client and API share a machine, so 110 KB costs about 1 ms. Back to Medium if the API is served over a network |
| UX-1 nav breaks on narrow screens | High | High (challenged, kept) | Security and performance argued the tool is desktop-first. UX showed only 2 of 7 tabs fit at 768px and 4 at 1024px, so tablets and split-screen laptops break too |
| SEC-11 / UX-9 past dates accepted | separate | merged | Server and client halves of the same fix |
| PERF-2 / PERF-3 / UX-8 | separate | merged | One root cause: how each view handles loading, errors and stale requests |

No disagreements were left open.

## Prioritized plan

Order: severity first, then cost (S before M). Effort: S under half a day, M one to two days.

### P0: do first (small, removes the only real attack path)

| # | Finding | Severity | Effort | Where | Fix |
|---|---|---|---|---|---|
| 1 | SEC-1 CORS allows any origin with credentials | Medium | S | `server/main.py:52-58` | `allow_origins=["http://localhost:3000"]`, `allow_credentials=False`, list only the methods used. Verified live: `https://evil.example` was reflected and DELETE/PATCH/POST passed preflight, so any website the user visits can read and change the local API |
| 2 | SEC-3 server binds `0.0.0.0` | Medium | S | `server/main.py:499` | Bind `127.0.0.1`. Together with SEC-2 this is what exposes the open write API to the LAN |

### P1: High severity UX (accessibility and layout)

| # | Finding | Severity | Effort | Where | Fix |
|---|---|---|---|---|---|
| 3 | UX-2 modals are not accessible dialogs (all 7) | High | M | `PurchaseOrderModal.vue:4`, `TasksModal.vue:4`, Backlog/Cost/Product/Inventory/ProfileDetails modals | Shared `BaseModal` with `role="dialog"`, `aria-modal`, focus trap, Escape to close, focus restored on close |
| 4 | UX-3 actions are mouse-only (rows, shortage cells, bars) | High | M | `Dashboard.vue:191-206, 255`, `Inventory.vue:55`, `Spending.vue:92, 150` | Use real buttons, or `tabindex="0"` plus Enter/Space. Fails WCAG 2.1.1 (level A) |
| 5 | UX-1 nav and filters break below ~1280px, page scrolls sideways | High | M | `App.vue:212-219`, `FilterBar.vue` | Wrap the tabs or use a menu on narrow screens, and wrap the filters below 768px. Only 2 media queries exist in the app |

Do #3 before #4: the keyboard fix for rows only helps once the modals they open work by keyboard.

### P2: Medium, one shared fix for loading, errors and stale data

| # | Finding | Severity | Effort | Where | Fix |
|---|---|---|---|---|---|
| 6 | PERF-2 every filter change refetches everything and blanks the view | Medium | S-M | `Dashboard.vue:7, 563, 678`, plus Orders, Inventory, Demand | One per-view pattern (a small composable): keep the old data with an inline spinner, skip `/backlog` (takes no filters), keep the scroll position |
| 7 | PERF-3 an older response can overwrite a newer one | Medium | S | `api.js`, `Dashboard.vue:568`, `Orders.vue:178`, `Inventory.vue:157` | AbortController or a request-id guard in the same composable |
| 8 | UX-8 raw English error text, no retry, no `role="alert"` | Medium | S | `Dashboard.vue:8, 580` and every view | Translated error with a Retry button, in the same composable |

### P3: other Medium

| # | Finding | Severity | Effort | Where | Fix |
|---|---|---|---|---|---|
| 9 | SEC-2 no authentication | Medium (Critical if deployed) | M | `useAuth.js:92`, write endpoints `main.py:250, 277, 299, 306, 318` | Before any deployment: FastAPI `Depends` auth. For now, state "local demo only" in the README |
| 10 | UX-5 filter labels not linked to selects | Medium | S | `FilterBar.vue:6-48` | `for`/`id` pairs |
| 11 | UX-6 controls with no accessible name | Medium | S | `TasksModal.vue:8, 80, 88`, reset-filters button | `aria-label` from i18n |
| 12 | UX-9 + SEC-11 silent form validation, past dates accepted | Medium | S | `PurchaseOrderModal.vue:69`, `TasksModal.vue:57`, `main.py:127, 143` | Required markers and inline messages, `min` on date inputs, server-side date check |
| 13 | UX-10 text contrast fails (2.6:1 and 2.1:1) | Medium | S | `Dashboard.vue:201, 1015, 1082`, `Spending.vue:628`, `Inventory.vue:269, 292` | Use `#64748b` (design system slate) for secondary text and a darker amber such as `#b45309` |
| 14 | UX-11 focus outline removed | Medium | S | `FilterBar.vue:159-163`, `PurchaseOrderModal.vue:460`, `TasksModal.vue:388`, `Inventory.vue:284` | Visible `:focus-visible` outline |
| 15 | PERF-4 Spending downloads all orders for one chart | Medium | S | `Spending.vue:358, 374` | Use `/api/reports/monthly-trends` (1 KB instead of 110 KB), drop the empty watcher |
| 16 | UX-4 untranslated strings | Medium | M | PurchaseOrderModal, Reports page and tab (`App.vue:29`), Dashboard PO buttons (`:183, 215, 222`), modals, FilterBar, Spending tooltips | Move strings into `locales/en.js` and `ja.js` |
| 17 | UX-7 charts have no text alternative | Medium | M | `Dashboard.vue:87, 150`, `Spending.vue:92-97` | `role="img"` and `aria-label`, values in the legend, stop truncating bar labels |

### P4: Low, batch when touching the same files

Server hardening (one PR, all S):
- SEC-4 bound `RestockLine.quantity` (`main.py:147`) and PO quantity/unit cost (`main.py:125-126`) with `Field(gt=0, le=...)`.
- SEC-5 `max_length` on strings and lists (`main.py:124, 128, 141, 152`), caps on the in-memory stores, and a request body size limit.
- SEC-6 custom 422 handler that doesn't echo input; disable `/docs` outside dev.
- PERF-1 `GZipMiddleware(minimum_size=1000)`.
- PERF-10 `Cache-Control` on static endpoints (`/demand`, `/spending/*`, `/reports/*`).

Frontend efficiency (all S unless noted):
- PERF-5 lazy-load routes in `main.js:4-10` (one 283.6 KB chunk today, 92.5 KB gzipped).
- PERF-7 run Reports requests in parallel through `api.js` (`Reports.vue:153-157`); replace index keys (`Reports.vue:28, 51, 82`, `Orders.vue:105`).
- PERF-8 move template methods to computed (`Orders.vue:14-26`, `Demand.vue:17-59`).
- PERF-9 Map lookup in Top Products (`Dashboard.vue:507`).
- PERF-11 cache `Intl.DateTimeFormat` (`Orders.vue:212`, `Dashboard.vue:638`).
- PERF-6 paginate `/api/orders` and the Orders table (M; only needed when data grows).

UX polish (all S):
- UX-12 update `<html lang>` on language switch (`useI18n.js`).
- UX-13 `aria-expanded`/`aria-haspopup` and Escape on the language and profile menus.
- UX-14 "1 days", negative "units remaining", Reports always in $, mixed USD/¥ in the PO modal.
- UX-15 skip-to-content link (13 Tab stops before content today).
- UX-16 `Backlog.vue` has no route and is all English: route it or delete it. Reports uses the Options API, unlike the rest.

Repo and tooling hygiene (all S):
- SEC-7 commit lockfiles and raise the axios floor to >=1.12 (`^1.6.7` allows versions with known CVEs); add `npm audit`/`pip-audit` to CI.
- SEC-8 pin MCP servers in `.mcp.json` and `.claude/mcp-config.json`; replace the deprecated GitHub server.
- SEC-9 stop logging full tool responses in `.claude/hooks/post-tool-use.sh:21-31`.
- SEC-10 use `example.com` for the mock user email (`useAuth.js:7`).

## Checked and found clean

- No `v-html`, `innerHTML` or `eval`; server strings render escaped.
- No SQL and no user input reaching file paths; path traversal probe returns 404.
- No committed secrets; `.env.example` is empty.
- Restock prices are computed on the server.
- Backend filtering and validation take 3-8 ms; SVG charts are small; no deep watchers.

## Suggested PR grouping

1. Server lockdown: #1, #2 (an hour).
2. `BaseModal` + keyboard access: #3, #4, plus UX-13.
3. Responsive nav and filters: #5.
4. View loading composable: #6, #7, #8.
5. Form validation and dates: #12.
6. Accessibility sweep: #10, #11, #13, #14, #17, UX-12, UX-15.
7. i18n sweep: #16, UX-14.
8. Low batches above, in any order.
