#!/usr/bin/env node
// Static pre-pass for the vue-component-analyzer skill.
//
// Usage: node analyze.mjs <file.vue> [more.vue ...] [--root client/src] [--json]
//
// Collects facts the reviewer should verify: block sizes, API style, v-for/key
// usage, functions called from the template (and whether they loop over data
// inside a v-for), direct HTTP calls, and code/CSS duplicated across the
// sibling files under --root. It has no dependencies and uses regex/brace
// matching, not a real parser, so every hit is a lead to confirm by reading the
// file, not a verdict.

import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, resolve, extname } from 'node:path'
import { createHash } from 'node:crypto'

const args = process.argv.slice(2)
const asJson = args.includes('--json')
const rootIdx = args.indexOf('--root')
const root = resolve(rootIdx >= 0 ? args[rootIdx + 1] : 'client/src')
const targets = args.filter((a, i) => !a.startsWith('--') && (rootIdx < 0 || i !== rootIdx + 1)).map(p => resolve(p))

if (targets.length === 0) {
  console.error('Usage: node analyze.mjs <file.vue> [...] [--root client/src] [--json]')
  process.exit(1)
}

// ---------- helpers ----------

const lineAt = (text, index) => text.slice(0, index).split('\n').length

// Split an SFC into its top-level blocks, keeping the absolute start line of each
// block's content so findings can be reported as file:line.
function splitSfc(src) {
  const blocks = {}
  const re = /^<(template|script|style)([^>]*)>([\s\S]*?)^<\/\1>/gm
  let m
  while ((m = re.exec(src))) {
    const contentStart = m.index + m[0].indexOf('>') + 1
    blocks[m[1]] = {
      attrs: m[2],
      content: m[3],
      startLine: lineAt(src, contentStart),
      lines: m[3].split('\n').length - 1
    }
  }
  return blocks
}

// Return the text between the brace at `openIdx` and its matching close brace.
// Skips braces inside strings, template literals and comments well enough for
// typical component code.
function matchBraces(text, openIdx) {
  let depth = 0
  let i = openIdx
  let quote = null
  while (i < text.length) {
    const c = text[i]
    const n = text[i + 1]
    if (quote) {
      if (c === '\\') { i += 2; continue }
      if (c === quote) quote = null
    } else if (c === '/' && n === '/') {
      i = text.indexOf('\n', i)
      if (i < 0) return text.slice(openIdx)
      continue
    } else if (c === '/' && n === '*') {
      i = text.indexOf('*/', i) + 2
      continue
    } else if (c === '"' || c === "'" || c === '`') {
      quote = c
    } else if (c === '{') {
      depth++
    } else if (c === '}') {
      depth--
      if (depth === 0) return text.slice(openIdx, i + 1)
    }
    i++
  }
  return text.slice(openIdx)
}

// Find named functions in a script block: Options API methods (`name(a) {`),
// `function name(` declarations and `const name = (...) =>` / `async` variants.
function extractFunctions(script, lineOffset) {
  const fns = []
  const patterns = [
    /^[ \t]*(?:async\s+)?([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*\{/gm,
    /^[ \t]*(?:export\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*\{/gm,
    /^[ \t]*(?:export\s+)?const\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>\s*\{/gm
  ]
  const skip = new Set(['if', 'for', 'while', 'switch', 'catch', 'function', 'return', 'data', 'setup', 'mounted', 'created', 'beforeUnmount', 'unmounted'])
  const seen = new Set()
  for (const re of patterns) {
    let m
    while ((m = re.exec(script))) {
      const name = m[1]
      if (skip.has(name) || seen.has(name + m.index)) continue
      seen.add(name + m.index)
      const openIdx = m.index + m[0].lastIndexOf('{')
      const body = matchBraces(script, openIdx)
      fns.push({ name, line: lineOffset + lineAt(script, m.index) - 1, body })
    }
  }
  return fns
}

// Normalize a function body so trivially different copies hash the same.
function normalize(body) {
  return body
    .replace(/\/\/.*$/gm, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/this\.|\.value\b/g, '')
    .replace(/\b(var|let|const)\b/g, 'let')
    .replace(/\s+/g, '')
}
const hash = s => createHash('sha1').update(s).digest('hex').slice(0, 10)

// Does this function body iterate over a component collection? Both a loop and a
// reactive read are required, so a loop over a string's characters (e.g. a
// hand-rolled number formatter) is not reported as O(n^2).
const LOOP_RE = /\bfor\s*\(|\.(?:reduce|map|filter|forEach|find|some|every|sort)\s*\(|Math\.(?:max|min)\s*\(\s*\.\.\./
const REACTIVE_READ_RE = /this\.[\w$]+(?:\.length|\[|\.(?:reduce|map|filter|forEach|find|some|every))|[\w$]+\.value(?:\.length|\[|\.(?:reduce|map|filter|forEach|find|some|every))/
const loopsOverState = body => LOOP_RE.test(body) && REACTIVE_READ_RE.test(body)

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry.startsWith('.')) continue
    const p = join(dir, entry)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (['.vue', '.js'].includes(extname(p))) out.push(p)
  }
  return out
}

// ---------- per-file analysis ----------

function analyzeFile(file) {
  const src = readFileSync(file, 'utf8')
  const b = splitSfc(src)
  const tpl = b.template?.content ?? ''
  const tplStart = b.template?.startLine ?? 1
  const script = b.script?.content ?? ''
  const scriptStart = b.script?.startLine ?? 1
  const findings = []
  const add = (category, line, message) => findings.push({ category, line, message })

  // --- structure ---
  const scriptSetup = /\bsetup\b/.test(b.script?.attrs ?? '')
  const hasSetupFn = /\bsetup\s*\(/.test(script)
  // Option-shaped only: `data() {`, `mounted() {`, `methods: {`, `watch: {`.
  // A bare `watch(...)` call inside setup() is the Composition API, not an option.
  const optionsKeys = ['data', 'mounted', 'created'].filter(k => new RegExp(`^\\s*${k}\\s*\\(\\)\\s*\\{`, 'm').test(script))
    .concat(['methods', 'computed', 'watch'].filter(k => new RegExp(`^\\s*${k}\\s*:\\s*\\{`, 'm').test(script)))
  const apiStyle = scriptSetup ? 'script-setup' : hasSetupFn ? 'composition (setup())' : optionsKeys.length ? 'options' : 'unknown'
  if (apiStyle === 'options') add('conventions', scriptStart, `Options API (${optionsKeys.join(', ')}); project convention is Composition API`)
  if (hasSetupFn && optionsKeys.length) add('conventions', scriptStart, `Mixes setup() with Options API keys: ${optionsKeys.join(', ')}`)
  if ((b.template?.lines ?? 0) > 100) add('structure', tplStart, `Template is ${b.template.lines} lines (>100): look for sections to extract into components`)
  if ((b.script?.lines ?? 0) > 150) add('structure', scriptStart, `Script is ${b.script.lines} lines (>150): look for logic to extract into composables`)

  // --- template: v-for / keys ---
  const tagRe = /<([A-Za-z][\w-]*)\b([^>]*?)\/?>/g
  const vForStack = [] // approximate: track v-for elements by indentation
  let m
  while ((m = tagRe.exec(tpl))) {
    const attrs = m[2]
    const line = tplStart + lineAt(tpl, m.index) - 1
    const vfor = attrs.match(/v-for="\s*\(?\s*([\w$]+)\s*(?:,\s*([\w$]+))?\s*\)?\s+(?:in|of)\s+([^"]+)"/)
    if (vfor) {
      const [, item, idx, source] = vfor
      const key = attrs.match(/:key="([^"]+)"/)
      if (!key) add('reactivity', line, `v-for over "${source.trim()}" has no :key`)
      else if (idx && key[1].trim() === idx) add('conventions', line, `v-for over "${source.trim()}" uses index "${idx}" as :key; use a stable field of "${item}"`)
      if (/\bv-if=/.test(attrs)) add('reactivity', line, 'v-if and v-for on the same element; filter in a computed or wrap with <template>')
      if (/\(/.test(source)) add('performance', line, `v-for source "${source.trim()}" is a function call: re-runs every render; use a computed`)
      vForStack.push({ line, indent: tpl.lastIndexOf('\n', m.index) >= 0 ? m.index - tpl.lastIndexOf('\n', m.index) - 1 : 0, offset: m.index, item, idx, source: source.trim() })
    }
  }

  // Template expression calls: name( inside {{ }} or bound attributes.
  const scriptFns = extractFunctions(script, scriptStart)
  const fnByName = new Map(scriptFns.map(f => [f.name, f]))
  const exprRe = /\{\{([\s\S]*?)\}\}|(?:^|\s)(?::|v-bind:|v-if=|v-else-if=|v-show=|v-html=)[\w.-]*="([^"]*)"/gm
  const calls = new Map() // name -> { count, inLoop, lines:Set, argsSeen: Map }
  while ((m = exprRe.exec(tpl))) {
    const expr = m[1] ?? m[2] ?? ''
    const line = tplStart + lineAt(tpl, m.index) - 1
    // Approximate "inside a v-for": a v-for element opened before this point
    // whose closing tag has not been seen yet. We check by indentation: the
    // expression is nested if the nearest preceding v-for has smaller indent
    // and no line in between returns to that indent with a closing tag.
    const inLoop = vForStack.some(v => {
      if (v.offset > m.index) return false
      const between = tpl.slice(v.offset, m.index)
      const closeRe = new RegExp(`\\n {${v.indent}}</`)
      return !closeRe.test(between)
    })
    const callRe = /\b([A-Za-z_$][\w$]*)\s*\(([^()]*)\)/g
    let c
    while ((c = callRe.exec(expr))) {
      const name = c[1]
      if (!fnByName.has(name) && !/^(format|get|calc|is|has|compute)/.test(name)) continue
      const rec = calls.get(name) ?? { count: 0, inLoop: false, lines: new Set(), argsSeen: new Map() }
      rec.count++
      rec.inLoop ||= inLoop
      rec.lines.add(line)
      const argKey = c[2].replace(/\s+/g, '')
      rec.argsSeen.set(argKey, [...(rec.argsSeen.get(argKey) ?? []), line])
      calls.set(name, rec)
    }
  }
  for (const [name, rec] of calls) {
    const fn = fnByName.get(name)
    const lines = [...rec.lines].sort((a, b) => a - b)
    if (fn && !rec.inLoop && rec.count >= 2 && loopsOverState(fn.body)) {
      add('performance', lines[0], `${name}() scans reactive data and is called ${rec.count}x per render (lines ${lines.join(', ')}); group once in a computed`)
    } else if (fn && rec.inLoop && loopsOverState(fn.body)) {
      add('performance', lines[0], `${name}() is called per row inside v-for and itself loops over data (O(n^2) per render); precompute in a computed (defined at line ${fn.line})`)
    } else if (rec.count >= 3 || (rec.inLoop && rec.count >= 2)) {
      add('performance', lines[0], `${name}() called ${rec.count}x from template${rec.inLoop ? ' (inside v-for)' : ''} at lines ${lines.join(', ')}; consider a computed or a precomputed field`)
    }
    // Same call with the same args a few lines apart (e.g. two cells of one row)
    // is evaluated twice per render; far-apart repeats are usually separate lists.
    for (const [argKey, at] of rec.argsSeen) {
      const close = at.filter((l, i) => at.some((o, j) => j !== i && Math.abs(o - l) <= 8))
      if (argKey && close.length > 1) add('performance', close[0], `${name}(${argKey}) evaluated ${close.length}x with identical args at lines ${close.join(', ')}; compute once`)
    }
  }

  // Composables (useX()) must run synchronously in setup(); calling one inside a
  // helper re-creates it on every call (and breaks for lifecycle-bound ones).
  for (const fn of scriptFns) {
    const inner = fn.body.slice(1)
    const um = inner.match(/\b(use[A-Z][\w$]*)\s*\(/)
    if (um && fn.name !== 'setup') add('reactivity', fn.line, `${um[1]}() called inside ${fn.name}(); call composables once at setup() top level`)
  }

  // --- script checks ---
  const scriptLines = script.split('\n')
  scriptLines.forEach((text, i) => {
    const line = scriptStart + i
    if (/axios\.(get|post|put|patch|delete)\s*\(|\bfetch\s*\(/.test(text) && !file.endsWith('api.js'))
      add('conventions', line, 'Direct HTTP call in component; route through client/src/api.js')
    if (/https?:\/\/localhost:\d+/.test(text)) add('conventions', line, 'Hardcoded API base URL')
    if (/deep\s*:\s*true/.test(text)) add('performance', line, 'Deep watcher: confirm it is needed or watch a narrower getter')
    if (/\.getMonth\(\)|\.getFullYear\(\)|\.getDate\(\)/.test(text)) {
      const ctx = scriptLines.slice(Math.max(0, i - 4), i + 1).join('\n')
      if (!/isNaN|getTime\(\)/.test(ctx)) add('conventions', line, 'Date accessor without a nearby validity check (isNaN(date.getTime()))')
    }
    if (/^\s*console\.log\(/.test(text)) add('structure', line, 'Leftover console.log')
  })
  const varLines = scriptLines.map((t, i) => (/^\s*var\s/.test(t) ? scriptStart + i : -1)).filter(l => l > 0)
  if (varLines.length) add('structure', varLines[0], `${varLines.length} \`var\` declaration(s) (lines ${varLines.join(', ')}); use const/let`)
  // Await calls in sequence that could run in parallel.
  const awaitLines = scriptLines.map((t, i) => (/=\s*await\s/.test(t) ? i : -1)).filter(i => i >= 0)
  for (let k = 1; k < awaitLines.length; k++) {
    if (awaitLines[k] - awaitLines[k - 1] <= 4)
      add('performance', scriptStart + awaitLines[k - 1], `Sequential awaits (lines ${scriptStart + awaitLines[k - 1]}, ${scriptStart + awaitLines[k]}); use Promise.all if independent`)
  }
  // Reactive state that is only ever derived from other state: assigned in a
  // single function that is not a loader, a likely computed candidate.
  if (apiStyle === 'options') {
    const dataBlock = script.match(/data\s*\(\)\s*\{[\s\S]*?return\s*(\{[\s\S]*?\n\s{4}\})/)
    if (dataBlock) {
      const keys = [...dataBlock[1].matchAll(/^\s*([\w$]+)\s*:/gm)].map(k => k[1])
      for (const k of keys) {
        const assigners = scriptFns.filter(f => new RegExp(`this\\.${k}\\s*=[^=]`).test(f.body)).map(f => f.name)
        if (assigners.length === 1 && /^(calc|compute|update|set)/i.test(assigners[0]))
          add('reactivity', scriptStart, `data "${k}" is only set by ${assigners[0]}(): derived state, make it a computed`)
      }
    }
  }

  // --- template conventions ---
  const emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u
  tpl.split('\n').forEach((t, i) => { if (emoji.test(t)) add('conventions', tplStart + i, 'Emoji in UI (project rule: no emojis)') })

  // --- style ---
  const style = b.style?.content ?? ''
  const styleBlocks = [...style.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(s => ({
    selector: s[1].trim(),
    body: s[2].replace(/\s+/g, ''),
    // s[1] starts with the whitespace/comments before the selector; skip them.
    line: (b.style?.startLine ?? 1) + lineAt(style, s.index + s[1].search(/[^\s]/)) - 1
  }))
  // Duplicate declarations inside one rule (later one wins, earlier is dead).
  for (const r of styleBlocks) {
    const props = r.body.split(';').filter(Boolean).map(d => d.split(':')[0])
    const dupes = props.filter((p, i) => props.indexOf(p) !== i)
    if (dupes.length) add('structure', r.line, `CSS rule "${r.selector}" declares ${[...new Set(dupes)].join(', ')} twice; earlier value is dead`)
  }
  // Unused classes: selectors whose class never appears in the template.
  const tplClasses = new Set([...tpl.matchAll(/class="([^"]+)"/g)].flatMap(c => c[1].split(/\s+/)))
  const dynamicText = tpl // class names may come from :class strings or script
  for (const r of styleBlocks) {
    for (const cls of r.selector.matchAll(/\.([A-Za-z][\w-]*)/g)) {
      const name = cls[1]
      if (!tplClasses.has(name) && !dynamicText.includes(name) && !script.includes(name))
        add('structure', r.line, `CSS class .${name} not referenced in template or script (may be unused)`)
    }
  }

  return {
    file,
    blocks: Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.lines])),
    apiStyle,
    functions: scriptFns.map(f => ({ name: f.name, line: f.line, lines: f.body.split('\n').length, hash: hash(normalize(f.body)) })),
    templateCalls: Object.fromEntries([...calls].map(([k, v]) => [k, { count: v.count, inLoop: v.inLoop }])),
    styleRules: styleBlocks,
    findings
  }
}

// ---------- cross-file (siblings) ----------

function siblingIndex(files) {
  const fns = []
  const css = []
  for (const f of files) {
    const src = readFileSync(f, 'utf8')
    if (f.endsWith('.vue')) {
      const b = splitSfc(src)
      if (b.script) extractFunctions(b.script.content, b.script.startLine).forEach(fn => fns.push({ ...fn, file: f }))
      if (b.style) {
        for (const s of b.style.content.matchAll(/([^{}]+)\{([^{}]*)\}/g))
          css.push({ file: f, selector: s[1].trim(), body: s[2].replace(/\s+/g, '') })
      }
    } else {
      extractFunctions(src, 1).forEach(fn => fns.push({ ...fn, file: f, exported: /export/.test(src.split('\n')[fn.line - 1] ?? '') }))
    }
  }
  return { fns, css }
}

const allFiles = statSafe(root) ? walk(root) : []
function statSafe(p) { try { return statSync(p) } catch { return null } }
const idx = siblingIndex(allFiles)
const rel = p => relative(process.cwd(), p)

const results = targets.map(t => {
  const r = analyzeFile(t)
  const cross = []
  for (const fn of r.functions) {
    if (fn.lines < 3) continue
    const sameBody = idx.fns.filter(o => o.file !== t && hash(normalize(o.body)) === fn.hash)
    const sameName = idx.fns.filter(o => o.file !== t && o.name === fn.name && hash(normalize(o.body)) !== fn.hash)
    if (sameBody.length) cross.push({ category: 'reuse', line: fn.line, message: `${fn.name}() has an identical body in ${sameBody.map(o => `${rel(o.file)}:${o.line} (${o.name})`).join(', ')}` })
    if (sameName.length) cross.push({ category: 'reuse', line: fn.line, message: `${fn.name}() also defined (different body) in ${sameName.map(o => `${rel(o.file)}:${o.line}`).join(', ')}; consolidate into a shared util/composable` })
  }
  // Shared helpers that already exist in utils/ or composables/ with a similar name.
  const shared = idx.fns.filter(o => /[\\/](utils|composables)[\\/]/.test(o.file))
  for (const fn of r.functions) {
    const stem = fn.name.replace(/^(format|get|calc|compute)/, '').toLowerCase()
    const similar = shared.filter(s => stem.length > 3 && s.name.toLowerCase().includes(stem))
    if (similar.length) cross.push({ category: 'reuse', line: fn.line, message: `${fn.name}() overlaps existing shared helper(s): ${similar.map(s => `${s.name} (${rel(s.file)}:${s.line})`).join(', ')}` })
  }
  // CSS rules copied verbatim from sibling components.
  // Same selector defined in another file. App.vue styles are global (not
  // scoped), so a scoped copy in a view is redundant or silently overrides it.
  const decls = body => new Set(body.split(';').filter(Boolean))
  for (const rule of r.styleRules) {
    if (rule.body.length < 20) continue
    const others = idx.css.filter(o => o.file !== t && o.selector === rule.selector)
    if (!others.length) continue
    const mine = decls(rule.body)
    const desc = others.map(o => {
      const theirs = decls(o.body)
      const diff = [...mine].filter(d => !theirs.has(d)).length + [...theirs].filter(d => !mine.has(d)).length
      return `${rel(o.file)}${o.file.endsWith('App.vue') ? ' [global]' : ''} (${diff === 0 ? 'identical' : `${diff} declaration(s) differ`})`
    })
    cross.push({ category: 'reuse', line: rule.line, message: `CSS "${rule.selector}" also defined in ${desc.join(', ')}` })
  }
  r.findings.push(...cross)
  r.findings.sort((a, b) => a.line - b.line)
  delete r.styleRules
  return r
})

if (asJson) {
  console.log(JSON.stringify(results.map(r => ({ ...r, file: rel(r.file) })), null, 2))
} else {
  for (const r of results) {
    console.log(`\n=== ${rel(r.file)} ===`)
    console.log(`blocks: ${Object.entries(r.blocks).map(([k, v]) => `${k}=${v}`).join(' ')} | api: ${r.apiStyle} | functions: ${r.functions.length}`)
    const byCat = {}
    for (const f of r.findings) (byCat[f.category] ??= []).push(f)
    for (const [cat, list] of Object.entries(byCat)) {
      console.log(`\n[${cat}]`)
      for (const f of list) console.log(`  ${rel(r.file)}:${f.line}  ${f.message}`)
    }
  }
}
