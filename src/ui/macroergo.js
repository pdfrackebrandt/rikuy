// Power-user UI/UX wave 47: Custom Macros & Preamble Definitions (Tell Me only).
//   - Extract Selection to \newcommand
//   - Expand Custom \newcommand at Caret
//   - Audit Custom Macros & Usage (read-only modal)

import { preambleEnd, stripComments, eolOf, groupEnd } from '../preamble.js';
import { maskIgnoredExtended } from './mathclean.js';
import { lineOf, bracketEnd } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';

function skipWs(s, i) {
  while (i < s.length && (s[i] === ' ' || s[i] === '\t' || s[i] === '\r' || s[i] === '\n')) i++;
  return i;
}

// Parse \newcommand, \renewcommand, \providecommand, \DeclareMathOperator in the preamble.
// Returns [{ cmd, star, name, argCount, rawBody, expandBody, s, e, line }]
export function parsePreambleMacros(src) {
  const end = preambleEnd(src);
  if (end < 0) return { error: 'no-preamble', defs: [], end: -1 };
  const pre = stripComments(src.slice(0, end));
  const defs = [];
  const re = /\\(newcommand|renewcommand|providecommand|DeclareMathOperator)(\*)?(?![A-Za-z@])/g;
  let m;
  while ((m = re.exec(pre))) {
    const cmd = m[1];
    const star = !!m[2];
    let i = skipWs(pre, m.index + m[0].length);
    let name = null;
    if (pre[i] === '{') {
      const ge = groupEnd(pre, i);
      if (ge < 0) continue;
      const inner = pre.slice(i + 1, ge - 1).trim();
      const nm = /^\\([A-Za-z]+)$/.exec(inner);
      if (!nm) continue;
      name = nm[1];
      i = ge;
    } else if (pre[i] === '\\') {
      const nm = /^\\([A-Za-z]+)/.exec(pre.slice(i));
      if (!nm) continue;
      name = nm[1];
      i += nm[0].length;
    } else {
      continue;
    }
    i = skipWs(pre, i);
    let argCount = 0;
    if (cmd !== 'DeclareMathOperator' && pre[i] === '[') {
      const be = bracketEnd(pre, i);
      if (be < 0) continue;
      const n = parseInt(pre.slice(i + 1, be).trim(), 10);
      if (!Number.isNaN(n) && n >= 0) argCount = n;
      i = skipWs(pre, be + 1);
      // Optional default argument for #1: [default]
      if (pre[i] === '[') {
        const be2 = bracketEnd(pre, i);
        if (be2 < 0) continue;
        i = skipWs(pre, be2 + 1);
      }
    }
    if (pre[i] !== '{') continue;
    const bodyEnd = groupEnd(pre, i);
    if (bodyEnd < 0) continue;
    const rawBody = src.slice(i + 1, bodyEnd - 1);
    const expandBody = cmd === 'DeclareMathOperator'
      ? (star ? '\\operatorname*{' : '\\operatorname{') + rawBody + '}'
      : rawBody;
    defs.push({
      cmd: '\\' + cmd + (star ? '*' : ''),
      star,
      name,
      argCount,
      rawBody,
      expandBody,
      s: m.index,
      e: bodyEnd,
      line: lineOf(src, m.index),
    });
    re.lastIndex = bodyEnd;
  }
  return { defs, end };
}

function alphaSuffix(idx) {
  let n = idx;
  let out = '';
  while (n >= 0) {
    out = String.fromCharCode(65 + (n % 26)) + out;
    n = Math.floor(n / 26) - 1;
  }
  return out;
}

function pickUniqueMacroName(mainSrc, curSrc, existingDefs) {
  const taken = new Set(existingDefs.map((d) => d.name));
  const combined = mainSrc + '\n' + (curSrc || '');
  const isFree = (cand) => !taken.has(cand) && !new RegExp('\\\\' + cand + '(?![A-Za-z@])').test(combined);
  if (isFree('customcmd')) return 'customcmd';
  for (let i = 0; i < 702; i++) {
    const cand = 'customcmd' + alphaSuffix(i);
    if (isFree(cand)) return cand;
  }
  return 'customcmdX';
}

// ---- 1. Extract Selection to \newcommand -------------------------------------------------------

export function extractSelectionToNewcommandEdits(mainSrc, curSrc, sameFile, a, b) {
  if (!(b > a)) return { error: 'no-selection' };
  const selected = curSrc.slice(a, b);
  if (!selected.trim()) return { error: 'no-selection' };
  const parsed = parsePreambleMacros(mainSrc);
  if (parsed.error === 'no-preamble') return { error: 'no-preamble' };
  const preEnd = parsed.end;
  if (sameFile && a < preEnd) return { error: 'in-preamble' };

  const name = pickUniqueMacroName(mainSrc, sameFile ? '' : curSrc, parsed.defs);
  const eol = eolOf(mainSrc);
  const preLineAt = mainSrc.lastIndexOf('\n', preEnd - 1) + 1;
  const defLine = '\\newcommand{\\' + name + '}{' + selected + '}' + eol;
  const afterChar = curSrc[b] || '';
  const needsBraces = /[A-Za-z]/.test(afterChar);
  const usage = '\\' + name + (needsBraces ? '{}' : '');

  const edits = [];
  if (sameFile) {
    edits.push({ s: preLineAt, e: preLineAt, t: defLine });
    edits.push({ s: a, e: b, t: usage });
    const shiftedStart = a + defLine.length;
    return { edits, name, usage, sel: { a: shiftedStart, b: shiftedStart + usage.length } };
  }
  edits.push({ s: preLineAt, e: preLineAt, t: defLine, main: true });
  edits.push({ s: a, e: b, t: usage });
  return { edits, name, usage, sel: { a, b: a + usage.length } };
}

// ---- 2. Expand Custom \newcommand at Caret -----------------------------------------------------

function macroTokenAt(src, pos) {
  const n = src.length;
  // Find backslash command token containing or immediately adjacent to pos
  const tryFrom = (p) => {
    if (p < 0 || p >= n) return null;
    // Walk left while ASCII letter
    let s = p;
    while (s > 0 && /[A-Za-z]/.test(src[s - 1])) s--;
    if (s > 0 && src[s - 1] === '\\') s--;
    else if (src[p] === '\\') s = p;
    else return null;
    const m = /^\\([A-Za-z]+)/.exec(src.slice(s));
    if (!m) return null;
    const e = s + m[0].length;
    // Check if pos is within [s, e] or right after trailing {}
    if (pos >= s && pos <= e) return { name: m[1], s, e };
    if (src.slice(e, e + 2) === '{}' && pos >= s && pos <= e + 2) return { name: m[1], s, e };
    return null;
  };
  return tryFrom(pos) || tryFrom(pos - 1) || tryFrom(pos - 2) || tryFrom(pos - 3);
}

export function expandNewcommandAtCaretEdits(mainSrc, curSrc, sameFile, pos) {
  const parsed = parsePreambleMacros(mainSrc);
  if (parsed.error === 'no-preamble') return { error: 'no-preamble' };
  if (sameFile && pos < parsed.end) return { error: 'in-preamble' };

  const tok = macroTokenAt(curSrc, pos);
  if (!tok) return { error: 'no-macro' };

  // Last definition wins (handles \renewcommand)
  let def = null;
  for (const d of parsed.defs) if (d.name === tok.name) def = d;
  if (!def) return { error: 'not-custom', name: tok.name };
  if (def.argCount > 0) return { error: 'has-args', name: tok.name, argCount: def.argCount };

  let replaceEnd = tok.e;
  if (curSrc.slice(tok.e, tok.e + 2) === '{}') replaceEnd = tok.e + 2;
  const repl = def.expandBody;
  return {
    edits: [{ s: tok.s, e: replaceEnd, t: repl }],
    name: tok.name,
    pos: tok.s + repl.length,
  };
}

// ---- 3. Audit Custom Macros & Usage -------------------------------------------------------------

export function auditCustomMacros(mainSrc, extraTexts) {
  const parsed = parsePreambleMacros(mainSrc);
  if (parsed.error === 'no-preamble') return { error: 'no-preamble', items: [] };
  const body = maskIgnoredExtended(mainSrc).slice(parsed.end);
  const others = (extraTexts || []).map((t) => maskIgnoredExtended(t)).join('\n');
  const searchSpace = body + '\n' + others;

  const nameCounts = new Map();
  for (const d of parsed.defs) nameCounts.set(d.name, (nameCounts.get(d.name) || 0) + 1);

  const seen = new Set();
  const items = [];
  let unusedCount = 0;
  let dupCount = 0;

  for (const d of parsed.defs) {
    const re = new RegExp('\\\\' + d.name + '(?![A-Za-z@])', 'g');
    let uses = 0;
    while (re.exec(searchSpace)) uses++;
    const isDup = nameCounts.get(d.name) > 1;
    const isRedef = seen.has(d.name) || d.cmd.startsWith('\\renewcommand');
    seen.add(d.name);
    const isUnused = uses === 0;
    if (isUnused) unusedCount++;
    if (isDup || isRedef) dupCount++;
    const preview = d.rawBody.replace(/\s+/g, ' ').trim();
    const shortPreview = preview.length > 64 ? preview.slice(0, 61) + '...' : preview;
    items.push({ ...d, uses, isUnused, isDup, isRedef, preview: shortPreview });
  }
  return { items, unusedCount, dupCount };
}

export function openCustomMacrosAudit(app) {
  if (!app || !app.files || !app.files.size) return false;
  const f = app.main;
  const mainSrc = app.src(f);
  if (typeof mainSrc !== 'string') return false;
  const extra = [];
  for (const [k, v] of app.files) {
    if (k === f || !/\.tex$/i.test(k)) continue;
    const t = typeof v === 'string' ? v : (v && typeof v.text === 'string' ? v.text : null);
    if (t) extra.push(t);
  }
  const r = auditCustomMacros(mainSrc, extra);
  if (r.error === 'no-preamble') { app.toast('This file has no preamble (no \\begin{document}) to audit.'); return false; }
  if (!r.items.length) { app.toast('No custom macros defined in the preamble.'); return true; }
  const summary = 'Custom macros: ' + r.items.length + ' defined · ' + r.unusedCount + ' unused · ' + r.dupCount + ' duplicate/redefined';
  const rows = r.items.map((it) => {
    const flags = [];
    if (it.isUnused) flags.push('UNUSED');
    if (it.isDup) flags.push('DUPLICATE');
    else if (it.isRedef) flags.push('REDEFINED');
    const argsTag = it.argCount > 0 ? '[' + it.argCount + ']' : '';
    const title = '\\' + it.name + argsTag + (flags.length ? ' · ' + flags.join(' · ') : '');
    const detail = 'line ' + it.line + ' · ' + it.cmd + ' · ' + it.uses + (it.uses === 1 ? ' use' : ' uses') + ' · ' + (it.preview || '(empty)');
    return { title, detail, pos: it.s, line: it.line, f };
  });
  return openAuditPop(app, f, 'pop-macro-audit47', 'Custom Macros & Usage', summary, rows, 'No custom macros defined in the preamble.');
}
