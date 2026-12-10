---
name: vue-component-analyzer
description: Analyze Vue 3 single-file components for render performance, reactivity problems, code reuse across views, component structure, and this project's conventions, then report ranked optimization suggestions with file:line and fix snippets. Report only, never edits code. Use when asked to analyze, audit, review or optimize a .vue file or view, find duplicated logic between components, or check why a component re-renders or is slow.
---

# Vue Component Analyzer

Produces a findings report for one or more `.vue` files. It **does not modify code**. If the user later asks to apply findings, that is a separate request: hand `.vue` edits to the `vue-expert` subagent (project rule).

## Scope

- **Targets**: the files the user names (paths or view names such as "Reports" -> `client/src/views/Reports.vue`). Analyze these in depth.
- **Siblings**: everything else under `client/src` (views, components, composables, utils, `App.vue`). Use them only to find duplication and existing shared code to reuse. Do not report sibling-only problems.

## Workflow

### 1. Run the static pre-pass

From the repo root:

```bash
node .claude/skills/vue-component-analyzer/scripts/analyze.mjs client/src/views/Reports.vue [more files] [--root client/src] [--json]
```

It prints block sizes, API style and leads grouped by category: index keys, `v-if`+`v-for`, functions called from the template (flagging ones that loop over reactive data inside a `v-for`, which is O(n^2) per render), repeated identical calls, sequential `await`s, direct axios/hardcoded URLs, derived `data` that should be computed, composables called outside `setup()`, unchecked date accessors, emojis, duplicate/dead CSS, and cross-file duplicates (same function name or body, CSS selectors also defined in sibling files or the global styles in `App.vue`).

The script is regex-based. **Treat every line as a lead, not a finding.**

### 2. Read and verify

Read each target file in full. For each lead, confirm it in the code and drop false positives. Then look for what the script cannot see, using the checklist below. For reuse leads, open the sibling file and check whether the logic really is the same before suggesting a merge, and check `client/src/utils/` and `client/src/composables/` for an existing helper to reuse instead of proposing a new one.

### 3. Report

Use the format in "Report format". Do not edit files.

## Checklist

### Reactivity and render performance
- Functions called in the template that derive data. Methods run on every render; a `computed` is cached. Worst case: a function called per row in `v-for` that itself loops over the list (for example a max computed inside `getBarHeight`).
- Same expression evaluated twice per row (class and text from the same comparison). Suggest one computed list of row view-models.
- Derived state stored in `data`/`ref` and kept in sync by hand (`calculateX()` after load). Should be `computed`.
- Function calls as `v-for` sources, `v-if` with `v-for` on one element.
- Unstable keys: `:key="index"` on lists that can reorder or filter. Name the stable field to use (`sku`, `id`, `month`, `quarter`).
- Watchers: `deep: true` on large data, watchers that only copy state (should be computed), missing cleanup.
- Large read-only API payloads in `ref` where `shallowRef` would avoid deep proxying (mention only for big lists).
- Composables (`useX()`) called inside helpers instead of once at the top of `setup()`.
- Independent requests awaited in sequence instead of `Promise.all`.
- Frequently toggled heavy blocks using `v-if` where `v-show` fits; heavy modals not lazy-loaded with `defineAsyncComponent`.

### Code reuse
- Formatters (currency, number, date, month) re-implemented per file. This repo has `utils/currency.js` (`formatCurrency`, `formatCurrencyWithDecimals`) and locale-aware i18n in `composables/useI18n.js`; prefer them.
- Status-to-class maps and threshold-to-badge functions repeated across views.
- `loading`/`error`/`try/catch/finally` load boilerplate repeated across views: candidate for a small `useAsyncData` composable.
- Repeated markup: stat cards, card with header, data tables, bar charts. Candidate shared components.
- Scoped CSS that duplicates or overrides the global styles in `App.vue` (`.card`, `.badge`, `.stat-card`, `.loading`, `.error`). Either delete the copy or explain the intended override.

### Component structure
- Template over ~100 lines or script over ~150 lines: name the concrete sections to extract and what props/emits they would take.
- Mixed or legacy API: Options API in a project that uses Composition API (`setup()`), or both in one file.
- Dead code: unused functions, imports, CSS classes, duplicate CSS declarations, `var`, leftover `console.log`.
- Props mutated directly, missing prop types, emits not declared.

### Project conventions (CLAUDE.md)
- API calls go through `client/src/api.js`, never axios with a hardcoded `http://localhost:8001` in a view.
- Data that should respond to the global filters uses `useFilters()` and reloads on change (inventory has no month filter).
- Validate dates before `.getMonth()` and similar.
- User-facing strings go through `t()` from `useI18n` where the rest of the app is translated.
- No emojis in UI. Colors from the design system (slate `#0f172a`, `#64748b`, `#e2e8f0`; status green/blue/yellow/red).

## Report format

One section per target file, then a cross-file section if any reuse finding spans several targets.

```
## <path> (<template>/<script>/<style> lines, <API style>)

Summary: 1-2 sentences on the main problems.

### High
1. **<title>** (`path:line`) [performance|reactivity|reuse|structure|conventions]
   Problem: what happens and why it matters (cost per render, bug risk).
   Suggestion: what to change, with a short before/after snippet when it helps.

### Medium
...

### Low
...
```

Severity:
- **High**: measurable per-render cost (O(n^2) in template, repeated list scans), real bug risk (index keys on changing lists, composable misuse, bypassing filters/api.js), or large duplication.
- **Medium**: derived state not computed, repeated logic or CSS that should be shared, oversized component, Options API.
- **Low**: style and hygiene (`var`, dead CSS, minor duplication).

Keep it tight: merge findings with the same fix (for example list all lines of one formatter duplication in one item). End with a 3-5 item "Suggested order of work" list. State plainly that no code was changed.
