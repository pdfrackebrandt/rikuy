// Power-user UI/UX wave 66: Multi-panel tables, \cmidrule & column-spec ergonomics (Tell Me only).
//   - Insert Booktabs \cmidrule Spanning Rule
//   - Cycle Column Alignment Spec at Caret
//   - Audit Spans & \cmidrule Rules (read-only modal with Jump buttons)
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';
import { braceArg } from './urlergo60.js';
import { findEnvironments } from './eqalign60.js';
import { columnSpec, countColumns } from './econpan63.js';

const TABULARS = ['tabular', 'tabular*', 'tabularx', 'longtable', 'longtable*', 'array'];

function skipSpaces(src, i) {
  while (i < src.length && /\s/.test(src[i])) i++;
  return i;
}

function innermost(envs, pos) {
  let best = null;
  for (const e of envs) {
    if (pos >= e.start && pos <= e.end && (!best || e.start > best.start)) best = e;
  }
  return best;
}

function lineBounds(src, pos) {
  const ls = src.lastIndexOf('\n', pos - 1) + 1;
  let le = src.indexOf('\n', pos);
  if (le < 0) le = src.length;
  return [ls, le];
}

// The alignment-letter positions of each column in a tabular column spec (1-based columns).
// Returns [{ s, e }] offsets relative to spec; *{k}{...} repeats expand to k entries sharing the letter.
export function specColumnLetters(spec) {
  spec = String(spec || '');
  const out = [];
  let i = 0;
  while (i < spec.length) {
    const c = spec[i];
    if (/\s/.test(c) || c === '|' || c === ':') { i++; continue; }
    if (c === '@' || c === '!' || c === '>' || c === '<') {
      i = skipSpaces(spec, i + 1);
      const g = braceArg(spec, i);
      i = g ? g.close : i + 1;
      continue;
    }
    if (c === '*') {
      i = skipSpaces(spec, i + 1);
      let k = 1;
      const kg = braceArg(spec, i);
      if (kg) { k = parseInt(spec.slice(kg.open + 1, kg.close - 1), 10) || 1; i = skipSpaces(spec, kg.close); }
      const sg = braceArg(spec, i);
      if (sg) {
        const inner = specColumnLetters(spec.slice(sg.open + 1, sg.close - 1));
        for (let r = 0; r < k; r++) for (const x of inner) out.push({ s: sg.open + 1 + x.s, e: sg.open + 1 + x.e });
        i = sg.close;
      } else i++;
      continue;
    }
    if ('lcrpmbXSs'.includes(c)) {
      let e = i + 1;
      const start = i;
      i = skipSpaces(spec, i + 1);
      if ('pmbSs'.includes(c)) { const g = braceArg(spec, i); if (g) { e = g.close; i = g.close; } }
      else e = start + 1;
      out.push({ s: start, e });
      continue;
    }
    if (c === 'D') {
      out.push({ s: i, e: i + 1 });
      i++;
      for (let k = 0; k < 3; k++) { i = skipSpaces(spec, i); const g = braceArg(spec, i); if (g) i = g.close; }
      continue;
    }
    if (c === '\\') { i += 2; continue; }
    i++;
  }
  return out;
}

// ---- 1. Insert Booktabs \cmidrule Spanning Rule ---------------------------------------------------

export function insertCmidruleSpanEdits(src, a, b) {
  src = String(src || '');
  a = Math.max(0, Math.min(a, src.length));
  b = Math.max(a, Math.min(b, src.length));
  const tab = innermost(findEnvironments(src, TABULARS), a);
  let range = null;
  let selected = false;
  if (b > a) {
    const m = /^\s*(\d+)\s*-\s*(\d+)\s*$/.exec(src.slice(a, b));
    if (m) { range = m[1] + '-' + m[2]; selected = true; }
  }
  let n = 0;
  if (tab) {
    const spec = columnSpec(src, tab);
    n = spec ? countColumns(src.slice(spec.s, spec.e)) : 0;
  }
  if (!range) range = tab && n >= 3 ? '2-' + n : '2-3';
  const rule = '\\cmidrule(lr){' + range + '}';
  let edits, pos;
  if (b > a && !selected) {
    edits = [{ s: a, e: a, t: rule }];
    pos = a + rule.length;
  } else if (selected) {
    edits = [{ s: a, e: b, t: rule }];
    pos = a + rule.length;
  } else {
    const [ls, le] = lineBounds(src, a);
    const lineText = src.slice(ls, le);
    const indent = /^[ \t]*/.exec(lineText)[0];
    if (lineText.trim() === '') {
      edits = [{ s: ls, e: le, t: indent + rule }];
      pos = ls + indent.length + rule.length;
    } else if (src.slice(a, le).trim() === '') {
      edits = [{ s: le, e: le, t: '\n' + indent + rule }];
      pos = le + 1 + indent.length + rule.length;
    } else if (src.slice(ls, a).trim() === '') {
      edits = [{ s: ls, e: ls, t: indent + rule + '\n' }];
      pos = ls + indent.length + rule.length;
    } else {
      edits = [{ s: a, e: a, t: '\n' + rule + '\n' }];
      pos = a + 1 + rule.length;
    }
  }
  return { edits, pos, range, inTabular: !!tab, columns: n };
}

// ---- 2. Cycle Column Alignment Spec at Caret ----------------------------------------------------

function isEscaped(s, i) {
  let k = 0;
  for (let j = i - 1; j >= 0 && s[j] === '\\'; j--) k++;
  return (k & 1) === 1;
}

// Start of the row containing pos inside the tabular body: after the previous unescaped \\ (at brace depth 0) or bodyStart.
function rowStart(masked, bodyStart, pos) {
  let start = bodyStart;
  let depth = 0;
  for (let i = bodyStart; i < pos; i++) {
    const c = masked[i];
    if (c === '\\') {
      if (masked[i + 1] === '\\' && depth === 0) {
        let j = i + 2;
        if (masked[j] === '*') j++;
        if (masked[j] === '[') { const e = masked.indexOf(']', j); if (e >= 0) j = e + 1; }
        start = j;
        i = j - 1;
        continue;
      }
      i++;
      continue;
    }
    if (c === '{') depth++;
    else if (c === '}') depth = Math.max(0, depth - 1);
  }
  return start;
}

export function cycleColumnAlignmentEdits(src, pos) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const tab = innermost(findEnvironments(src, TABULARS), pos);
  if (!tab) return { error: 'notabular' };
  const spec = columnSpec(src, tab);
  if (!spec) return { error: 'nospec' };
  const letters = specColumnLetters(src.slice(spec.s, spec.e));
  if (!letters.length) return { error: 'nospec' };
  let col = 1;
  if (pos > tab.bodyStart) {
    const rs = rowStart(masked, tab.bodyStart, Math.min(pos, tab.bodyEnd));
    let depth = 0;
    for (let i = rs; i < Math.min(pos, tab.bodyEnd); i++) {
      const c = masked[i];
      if (c === '\\') { i++; continue; }
      if (c === '{') depth++;
      else if (c === '}') depth = Math.max(0, depth - 1);
      else if (c === '&' && depth === 0) col++;
    }
  }
  if (col > letters.length) col = letters.length;
  const L = letters[col - 1];
  const s = spec.s + L.s, e = spec.s + L.e;
  const cur = src.slice(s, e);
  const letter = cur[0];
  let next;
  if (letter === 'l') next = 'c';
  else if (letter === 'c') next = 'r';
  else if (letter === 'r') next = 'l';
  else next = 'l';
  // keep width arguments of p/m/b if any are dropped: alignment letters take no argument
  return { edits: [{ s, e, t: next }], column: col, from: cur, to: next, columns: letters.length };
}

// ---- 3. Audit Spans & \cmidrule Rules (read-only) -------------------------------------------------

function optArgEnd(masked, i) {
  while (i < masked.length && (masked[i] === ' ' || masked[i] === '\t')) i++;
  if (masked[i] !== '[') return i;
  const e = masked.indexOf(']', i);
  return e < 0 ? i : e + 1;
}

export function auditTabularSpans(mainSrc, src) {
  mainSrc = String(mainSrc || '');
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const rows = [];
  const add = (kind, title, detail, pos) => rows.push({ kind, title, detail, pos, line: lineOf(src, pos) });
  const tabs = findEnvironments(src, TABULARS);
  const booktabsUsed = /\\(toprule|midrule|bottomrule|cmidrule)(?![A-Za-z@])/.test(masked)
    || /\\(usepackage|RequirePackage)\s*(\[[^\]]*\])?\s*\{[^}]*\bbooktabs\b[^}]*\}/.test(maskIgnoredExtended(mainSrc) + ' ' + masked);

  for (const t of tabs) {
    const spec = columnSpec(src, t);
    const n = spec ? countColumns(src.slice(spec.s, spec.e)) : 0;
    // only commands directly in this tabular (not in nested tabulars)
    const nested = tabs.filter((o) => o !== t && o.start > t.start && o.end < t.end);
    const inNested = (p) => nested.some((o) => p >= o.start && p < o.end);
    const body = masked.slice(t.bodyStart, t.bodyEnd);
    const base = t.bodyStart;

    for (const m of body.matchAll(/\\multicolumn\s*(?=\{)/g)) {
      const p = base + m.index;
      if (inNested(p)) continue;
      const g = braceArg(masked, base + m.index + m[0].length);
      if (!g) continue;
      const k = parseInt(masked.slice(g.open + 1, g.close - 1).trim(), 10);
      if (n > 0 && Number.isFinite(k) && k > n) {
        add('span', '\\multicolumn{' + k + '} exceeds ' + n + ' columns', 'Line ' + lineOf(src, p) + ': span of ' + k + ' columns in a ' + t.name + ' with ' + n + ' columns.', p);
      }
      // starting column: count & before it on the row
      if (n > 0 && Number.isFinite(k) && k <= n) {
        const rs = rowStart(masked, t.bodyStart, p);
        let amp = 0, depth = 0;
        for (let i = rs; i < p; i++) {
          const c = masked[i];
          if (c === '\\') { i++; continue; }
          if (c === '{') depth++;
          else if (c === '}') depth = Math.max(0, depth - 1);
          else if (c === '&' && depth === 0) amp++;
        }
        if (amp + k > n) add('span', '\\multicolumn{' + k + '} runs past column ' + n, 'Line ' + lineOf(src, p) + ': starts in column ' + (amp + 1) + ' and spans ' + k + ', past the ' + n + ' columns of this ' + t.name + '.', p);
      }
    }

    for (const m of body.matchAll(/\\cmidrule(?![A-Za-z@])/g)) {
      const p = base + m.index;
      if (inNested(p)) continue;
      let i = p + m[0].length;
      let trimmed = false;
      while (i < masked.length && (masked[i] === ' ' || masked[i] === '\t')) i++;
      if (masked[i] === '(') { trimmed = true; const e = masked.indexOf(')', i); i = e < 0 ? i + 1 : e + 1; }
      i = optArgEnd(masked, i);
      const g = braceArg(masked, i);
      if (!g) continue;
      const r = /^\s*(\d+)\s*-\s*(\d+)\s*$/.exec(masked.slice(g.open + 1, g.close - 1));
      if (r && n > 0) {
        const x = parseInt(r[1], 10), y = parseInt(r[2], 10);
        if (x < 1 || y > n || x > y) add('cmid-oob', '\\cmidrule{' + r[1] + '-' + r[2] + '} out of bounds', 'Line ' + lineOf(src, p) + ': the rule spans columns ' + r[1] + '-' + r[2] + ' but this ' + t.name + ' has ' + n + ' columns.', p);
      }
      if (!trimmed) add('cmid-trim', '\\cmidrule without (lr) trim', 'Line ' + lineOf(src, p) + ': add (lr) so the spanning rule is trimmed and neighbouring groups stay separated.', p);
    }

    if (booktabsUsed) {
      for (const m of body.matchAll(/\\cline\s*\{/g)) {
        const p = base + m.index;
        if (inNested(p)) continue;
        add('cline', '\\cline alongside booktabs', 'Line ' + lineOf(src, p) + ': use \\cmidrule(lr){a-b} instead of \\cline{a-b} in booktabs tables.', p);
      }
    }
  }
  rows.sort((x, y) => x.pos - y.pos || x.kind.localeCompare(y.kind));
  return { rows, tabulars: tabs.length };
}

export function openTabularSpansAudit(app, f, mainSrc, src) {
  const res = auditTabularSpans(mainSrc, src);
  const n = res.rows.length;
  const summary = n + ' span / cmidrule ' + (n === 1 ? 'issue' : 'issues');
  return openAuditPop(app, f, 'pop-cmid66', 'Spans & \\cmidrule Audit', summary, res.rows, 'Spans and \\cmidrule rules look clean in ' + f + '.');
}
