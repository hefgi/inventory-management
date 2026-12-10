---
name: frontend-design
description: Redesign a Vue 3 application's UI into a modern SaaS-style interface - a fixed vertical navigation sidebar on the left (replacing a top nav bar), a slim top bar, a consistent spacing scale, design tokens, and a polished, professional look across all views. Use when the user asks to redesign, modernize, restyle or "make it look like a SaaS app", to move navigation into a sidebar, or to fix inconsistent spacing and visual polish in a Vue 3 frontend.
---

# Frontend Design: Modern SaaS Redesign for Vue 3

Turn an existing Vue 3 app into a clean SaaS dashboard: left sidebar navigation, a slim top bar, a token-based design system and consistent spacing. The goal is a visual and layout overhaul, **not** a behaviour change. Data flow, routes, API calls, filters and component logic stay exactly as they are.

## Ground rules

1. **Preserve behaviour.** Do not change routes, API calls, props/emits contracts, store logic, i18n keys or computed data. Only markup structure, classes and styles change. If a structural change forces a logic change, stop and ask.
2. **Delegate `.vue` work.** If the project's CLAUDE.md requires a subagent for `.vue` files (e.g. `vue-expert`), hand each phase below to that agent with this skill's specs in the prompt.
3. **Respect project conventions.** Read CLAUDE.md first. Keep its colour palette, "no emojis in UI" style rules, i18n usage (`t('...')` for every visible string, add keys to every locale file), unique `v-for` keys, and custom SVG charts. Do not add a UI library (Tailwind, Vuetify, PrimeVue...) or icon package unless the user asks; use inline SVG icons.
4. **Work in phases** and verify in the browser after each one. Don't rewrite every view in one pass.

## Phase 0: Audit (no edits)

- Read the app shell (`App.vue` or the layout component), the router, global styles and every view under `src/views/`.
- List: nav items and their routes, what lives in the header (logo, language switcher, profile menu, global filters), global CSS location, repeated patterns (cards, tables, stat tiles, badges, buttons, modals), and hard-coded colours/spacing values.
- Take "before" screenshots of each route at 1440px and 768px wide for comparison.
- Report the audit and the planned changes in a short list before editing.

## Phase 1: Design tokens

Define CSS custom properties once on `:root` in the global stylesheet (where global styles already live, typically the unscoped `<style>` in `App.vue`). All later styles reference tokens, never raw values.

```css
:root {
  /* Neutrals (slate) */
  --color-bg: #f8fafc;
  --color-surface: #ffffff;
  --color-surface-muted: #f1f5f9;
  --color-border: #e2e8f0;
  --color-border-strong: #cbd5e1;
  --color-text: #0f172a;
  --color-text-muted: #64748b;
  --color-text-subtle: #94a3b8;

  /* Sidebar */
  --sidebar-bg: #0f172a;
  --sidebar-text: #cbd5e1;
  --sidebar-text-muted: #64748b;
  --sidebar-hover: rgba(255, 255, 255, 0.06);
  --sidebar-active-bg: rgba(59, 130, 246, 0.16);
  --sidebar-active-text: #ffffff;

  /* Accent + status */
  --color-primary: #3b82f6;
  --color-primary-hover: #2563eb;
  --color-success: #10b981;
  --color-info: #3b82f6;
  --color-warning: #f59e0b;
  --color-danger: #ef4444;

  /* Spacing scale (4px base) - use ONLY these */
  --space-1: 4px;  --space-2: 8px;  --space-3: 12px; --space-4: 16px;
  --space-5: 20px; --space-6: 24px; --space-8: 32px; --space-10: 40px;

  /* Radius, shadow, type */
  --radius-sm: 6px; --radius-md: 8px; --radius-lg: 12px;
  --shadow-sm: 0 1px 2px rgba(15, 23, 42, 0.05);
  --shadow-md: 0 4px 12px rgba(15, 23, 42, 0.08);
  --font-sans: 'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif;
  --text-xs: 12px; --text-sm: 13px; --text-base: 14px;
  --text-lg: 16px; --text-xl: 20px; --text-2xl: 24px;

  /* Layout */
  --sidebar-width: 240px;
  --sidebar-width-collapsed: 72px;
  --topbar-height: 60px;
  --content-max-width: 1440px;
}
```

If the project already defines a palette, map these tokens to its values rather than introducing new colours. Only load a web font if the project already does or the user agrees; the system stack is a fine fallback.

## Phase 2: App shell with left sidebar

Replace the top nav with this layout:

```
+-----------+---------------------------------------------+
|  Logo     |  Top bar: page title | filters | lang | user |
|           +---------------------------------------------+
|  Nav      |                                             |
|  items    |  Main content (scrolls)                     |
|           |                                             |
|           |                                             |
|  ------   |                                             |
|  footer   |                                             |
+-----------+---------------------------------------------+
```

Structure:

```html
<div class="app-shell" :class="{ 'sidebar-collapsed': collapsed }">
  <aside class="sidebar" aria-label="Main navigation">
    <div class="sidebar-brand">...logo / company name / subtitle...</div>
    <nav class="sidebar-nav">
      <router-link v-for="item in navItems" :key="item.to" :to="item.to"
                   class="nav-item" active-class="" exact-active-class="is-active">
        <svg class="nav-icon" aria-hidden="true">...</svg>
        <span class="nav-label">{{ t(item.labelKey) }}</span>
      </router-link>
    </nav>
    <div class="sidebar-footer">...collapse toggle, optional version/help...</div>
  </aside>
  <div class="app-main">
    <header class="topbar">...current page title, global filters, language switcher, profile menu...</header>
    <main class="page">
      <router-view />
    </main>
  </div>
</div>
```

Specs:

- **Layout:** CSS Grid on `.app-shell`: `grid-template-columns: var(--sidebar-width) 1fr; height: 100vh`. Sidebar is full height and does not scroll with content; `.app-main` scrolls (`overflow-y: auto`). Topbar is `position: sticky; top: 0` inside `.app-main` with a bottom border and surface background.
- **Nav items:** derive from a `navItems` array (route, i18n label key, icon) instead of repeated markup. Keep every existing route and label. Height 40px, padding `0 var(--space-3)`, radius `--radius-md`, gap `--space-3` between icon (20px, stroke `currentColor`) and label, `--text-base` weight 500. Hover uses `--sidebar-hover`; active uses `--sidebar-active-bg` and `--sidebar-active-text` plus a 3px primary-colour indicator on the left. Use router's active class instead of manual `$route.path === ...` comparisons where it gives the same result.
- **Groups (optional):** if there are more than ~6 items, group them under small uppercase section labels (`--text-xs`, letter-spacing 0.06em, `--sidebar-text-muted`).
- **Brand block:** logo mark plus company name, padding `--space-5 --space-4`, separated from the nav by space, not a heavy border.
- **Topbar:** height `--topbar-height`, padding `0 var(--space-8)`, flex with `justify-content: space-between`. Left: current page title (from route meta or the nav item label). Right: existing header widgets (language switcher, profile menu). A global filter bar may sit in the topbar if it fits, otherwise as a sticky strip directly below it, aligned to the same horizontal padding.
- **Collapse:** a toggle in the sidebar footer collapses to `--sidebar-width-collapsed` (icons only, labels hidden, `title`/tooltip on each item). Persist the state in `localStorage`. Animate `grid-template-columns` with a 200ms ease.
- **Responsive:** below 1024px, collapse by default. Below 768px, hide the sidebar off-canvas and show a hamburger button in the topbar that opens it as an overlay drawer with a backdrop; close on route change, backdrop click and `Escape`.
- **Accessibility:** `<aside>` + `<nav aria-label>`, `aria-current="page"` on the active link (router-link adds it), visible `:focus-visible` rings (2px primary outline, 2px offset), toggle buttons with `aria-label` and `aria-expanded`, colour contrast at WCAG AA.

Move existing header widgets (language switcher, profile menu, modals) intact. Make sure dropdowns from the topbar still layer above content (`z-index`) and aren't clipped by `overflow`.

## Phase 3: Page and component polish

Apply consistently to every view, one at a time:

- **Page container:** `.page { padding: var(--space-8); max-width: var(--content-max-width); margin: 0 auto; }`. Each view starts with a page header: title (`--text-2xl`, weight 600, `--color-text`), optional one-line description (`--text-base`, `--color-text-muted`), actions aligned right. Gap of `--space-6` to the content.
- **Vertical rhythm:** `--space-6` between sections and between cards in a grid; `--space-4` inside cards between header and body; `--space-2`/`--space-3` within compact groups. No ad hoc margins like `margin-top: 17px`.
- **Cards:** `--color-surface` background, 1px `--color-border`, `--radius-lg`, `--shadow-sm`, padding `--space-6`. Card header: title `--text-lg` weight 600, optional muted subtitle, actions on the right. No nested cards.
- **Stat / KPI tiles:** label (`--text-sm`, muted, uppercase optional) on top, value (`--text-2xl`, weight 600, tabular numbers) below, optional delta badge. Lay out with `grid-template-columns: repeat(auto-fit, minmax(220px, 1fr))`.
- **Tables:** full-width inside a card, header row on `--color-surface-muted` with `--text-xs` uppercase muted labels, rows 48px tall, 1px `--color-border` row dividers (no vertical lines), hover `--color-surface-muted`, numbers right-aligned with `font-variant-numeric: tabular-nums`. Wrap wide tables in a horizontal scroll container.
- **Badges / status:** pill shape (`border-radius: 999px`), `--text-xs` weight 500, padding `2px var(--space-2)`, tinted background (status colour at ~12% opacity) with the full status colour as text. Use green/blue/yellow/red consistently for the same meaning across views.
- **Buttons:** heights 32px (sm) / 36px (default); primary = solid `--color-primary`, secondary = surface with border, ghost = text only. Radius `--radius-md`, `--text-base` weight 500, transitions 150ms.
- **Form controls / filters:** 36px height, 1px `--color-border-strong`, `--radius-md`, focus ring in primary colour. Labels `--text-sm` muted above or inline.
- **Charts:** keep the existing custom SVG charts; only restyle them: muted gridlines (`--color-border`), axis labels `--text-xs` muted, series in primary + status colours, inside a card with a title.
- **Modals:** `--radius-lg`, `--shadow-md`, padding `--space-6`, backdrop `rgba(15, 23, 42, 0.4)`.
- **Empty and loading states:** every list/table/chart has a centred muted message for empty data and a skeleton or spinner for loading, if not already present.

Prefer shared global utility classes (`.card`, `.page-header`, `.badge`, `.btn`, `.table`) defined once over duplicating the same scoped CSS in each view. Remove styles that become dead after the redesign.

## Phase 4: Verify

After each phase:

1. Run the app (use the project's start skill/commands) and check every route in the browser with the project's preferred browser tool.
2. Screenshot each route at 1440px, 1024px and 375px. Compare with the "before" shots.
3. Check: active nav state matches the route; collapse toggle works and persists; mobile drawer opens/closes; dropdowns and modals are not clipped; filters still change the data; no console errors; no horizontal page scroll at any width; every visible string still goes through i18n (switch languages to confirm).
4. Run the frontend test suite if one exists and fix anything the redesign broke.

## Checklist before reporting done

- [ ] Top nav removed; sidebar holds every previous nav item and route
- [ ] All colours, spacing, radii and shadows come from tokens
- [ ] Every view uses the same page container, page header and card styles
- [ ] Responsive: collapsed sidebar at tablet width, drawer on mobile
- [ ] Keyboard navigation and focus rings work in sidebar and topbar
- [ ] No behaviour, route, API or i18n key regressions; no console errors
- [ ] No new dependencies unless the user approved them
- [ ] Changes left uncommitted unless the user asked to commit

Finish with a short summary of what changed per phase and before/after screenshot paths.
