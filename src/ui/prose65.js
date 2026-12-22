// Power-user UI/UX wave 65: Academic Prose & Latin-Abbreviation Hygiene (Tell Me only).
//   - Normalize Latin Abbreviation Spacing (e.g. -> e.g.\ , et al. -> et~al.\ )
//   - Cycle Prose Emphasis at Caret (plain -> \emph -> \textbf -> plain)
//   - Audit Academic Prose & Abbreviations (read-only)
// Math mode, verbatim and % comments are skipped by the text commands and audit.
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { bodyRange, maskMath } from './secflow.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';
import { scopeRange } from './punct61.js';

const proseMask = (src) => maskMath(src, maskIgnoredExtended(src));

// ---- 1. Normalize Latin Abbreviation Spacing -----------------------------------------------------

export function normalizeLatinAbbreviationsEdits(src, a, b) {
  src = String(src || '');
  const masked = proseMask(src);
  const sc = scopeRange(src, masked, a, b);
  const edits = [];
  const counts = { eg: 0, ie: 0, cf: 0, etal: 0 };
  // e.g. / i.e. / cf. (optionally already followed by \ or ~) then spaces then a word
  const re = /(?<![A-Za-z\\])(e\.g|i\.e|cf)\.(~|\\(?=\s))?[ \t]+(?=[A-Za-z\\])/gi;
  re.lastIndex = sc.from;
  let m;
  while ((m = re.exec(masked)) && m.index < sc.to) {
    const end = m.index + m[0].length;
    if (end > sc.to) break;
    if (m[2] === '\\' || m[2] === '~') continue; // already spaced
    const dotEnd = m.index + m[1].length + 1;
    edits.push({ s: dotEnd, e: end, t: '\\ ' });
    const k = m[1].toLowerCase();
    if (k === 'e.g') counts.eg++; else if (k === 'i.e') counts.ie++; else counts.cf++;
  }
  // et al. : space between et and al. becomes ~, and the space after the period becomes \ 
  const etRe = /(?<![A-Za-z\\])(et)([ ~]|\\(?=\s))(al\.)(~|\\(?=\s))?[ \t]+(?=[A-Za-z\\])/gi;
  etRe.lastIndex = sc.from;
  while ((m = etRe.exec(masked)) && m.index < sc.to) {
    const end = m.index + m[0].length;
    if (end > sc.to) break;
    const sepS = m.index + 2;
    if (m[2] === ' ') edits.push({ s: sepS, e: sepS + 1, t: '~' });
    const dotEnd = m.index + m[1].length + m[2].length + m[3].length;
    if (m[4] !== '\\' && m[4] !== '~') edits.push({ s: dotEnd, e: end, t: '\\ ' });
    if (m[2] === ' ' || (m[4] !== '\\' && m[4] !== '~')) counts.etal++;
  }
  edits.sort((x, y) => x.s - y.s);
  return { edits, ...counts, count: counts.eg + counts.ie + counts.cf + counts.etal, scope: sc.scope };
}

// ---- 2. Cycle Prose Emphasis at Caret ------------------------------------------------------------

const WORD = /[\p{L}\p{N}'\u2019-]/u;

function groupEndAt(s, i) {
  if (s[i] !== '{') return -1;
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === '\\') { j++; continue; }
    if (s[j] === '{') depth++;
    else if (s[j] === '}') { depth--; if (depth === 0) return j; }
  }
  return -1;
}

// Find \emph{...} / \textbf{...} whose span contains [a, b] (innermost), using masked text for commands.
function enclosingEmphasis(src, masked, a, b) {
  const re = /\\(emph|textbf)\s*\{/g;
  let best = null;
  for (let m; (m = re.exec(masked));) {
    const open = m.index + m[0].length - 1;
    const close = groupEndAt(src, open);
    if (close < 0) continue;
    if (m.index <= a && b <= close + 1) {
      {
        if (!best || m.index > best.s) best = { cmd: m[1], s: m.index, open, close, e: close + 1 };
      }
    }
  }
  return best;
}

export function cycleProseEmphasisEdits(src, selA, selB) {
  src = String(src || '');
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const masked = proseMask(src);
  let s = a, e = b;
  if (a === b) {
    // enclosing word
    while (s > 0 && WORD.test(src[s - 1]) && masked[s - 1] !== ' ') s--;
    while (e < src.length && WORD.test(src[e]) && masked[e] !== ' ') e++;
    // trim trailing hyphens/apostrophes
    while (e > s && /['\u2019-]/.test(src[e - 1])) e--;
    while (s < e && /['\u2019-]/.test(src[s])) s++;
  }
  const enc = enclosingEmphasis(src, masked, a, b) || (a === b ? enclosingEmphasis(src, masked, s, e) : null);
  if (enc) {
    const inner = src.slice(enc.open + 1, enc.close);
    if (enc.cmd === 'emph') {
      const t = '\\textbf{' + inner + '}';
      return { ok: true, from: 'emph', to: 'textbf', edits: [{ s: enc.s, e: enc.e, t }], sel: { a: enc.s + 8, b: enc.s + 8 + inner.length } };
    }
    return { ok: true, from: 'textbf', to: 'plain', edits: [{ s: enc.s, e: enc.e, t: inner }], sel: { a: enc.s, b: enc.s + inner.length } };
  }
  if (s >= e || !src.slice(s, e).trim()) return { error: 'nothing' };
  const text = src.slice(s, e);
  // selection that is exactly \emph{...} or \textbf{...}
  const whole = /^\\(emph|textbf)\{([\s\S]*)\}$/.exec(text);
  if (whole && groupEndAt(text, text.indexOf('{')) === text.length - 1) {
    if (whole[1] === 'emph') {
      const t = '\\textbf{' + whole[2] + '}';
      return { ok: true, from: 'emph', to: 'textbf', edits: [{ s, e, t }], sel: { a: s, b: s + t.length } };
    }
    return { ok: true, from: 'textbf', to: 'plain', edits: [{ s, e, t: whole[2] }], sel: { a: s, b: s + whole[2].length } };
  }
  const t = '\\emph{' + text + '}';
  return { ok: true, from: 'plain', to: 'emph', edits: [{ s, e, t }], sel: { a: s, b: s + t.length } };
}

// ---- 3. Audit Academic Prose & Abbreviations (read-only) -----------------------------------------

export function auditAcademicProseAbbreviations(src) {
  src = String(src || '');
  const masked = proseMask(src);
  const [bs, be] = bodyRange(src, masked);
  const rows = [];
  const counts = { abbr: 0, dup: 0, placeholder: 0 };
  const snip = (p) => {
    const ls = src.lastIndexOf('\n', p - 1) + 1;
    let le = src.indexOf('\n', p);
    if (le < 0) le = src.length;
    return src.slice(ls, le).trim().slice(0, 110);
  };
  const add = (p, kind, title, detail) => {
    counts[kind]++;
    rows.push({ title: 'Line ' + lineOf(src, p) + ' \u00b7 ' + title, detail: detail + ': ' + snip(p), pos: p, line: lineOf(src, p) });
  };
  const abbrRe = /(?<![A-Za-z\\])(e\.g\.|i\.e\.)([ \t]+)(?=\S)/gi;
  for (let m; (m = abbrRe.exec(masked)) && m.index < be;) {
    if (m.index < bs) continue;
    add(m.index, 'abbr', '"' + m[1] + '" without \\, \\  or comma', 'Write ' + m[1].toLowerCase() + '\\  (or ' + m[1].toLowerCase() + ',) before the next word');
  }
  const etRe = /(?<![A-Za-z\\])et([ ~]|\\ )al\.([ \t]*)(?=\S|$)/gi;
  for (let m; (m = etRe.exec(masked)) && m.index < be;) {
    if (m.index < bs) continue;
    const after = m[2];
    const nextCh = masked[m.index + m[0].length];
    const badSpace = after.length > 0 && nextCh !== ',' && nextCh !== undefined;
    const badSep = m[1] === ' ';
    if (!badSpace && !badSep) continue;
    if (after.length === 0 && nextCh === ',') { if (!badSep) continue; }
    add(m.index, 'abbr', '"et al." without proper spacing', 'Write et~al.\\  (non-breaking space after et, control space after the period)');
  }
  const dupRe = /(?<![\p{L}\p{N}\\])(\p{L}+)[ \t]+\1(?![\p{L}\p{N}])/giu;
  for (let m; (m = dupRe.exec(masked)) && m.index < be;) {
    if (m.index < bs) continue;
    add(m.index, 'dup', 'Duplicated word "' + m[1] + ' ' + m[1] + '"', 'Remove the repeated word');
  }
  // placeholders: TODO also counts inside % comments (but not in math or verbatim)
  const kept = maskIgnoredExtended(src.replace(/%/g, 'x'));
  const todoSrc = maskMath(src, kept);
  const phRe = /(\?\?\?|(?<![A-Za-z])XX(?![A-Za-z])|\[cite\]|\[ref\])/gi;
  for (let m; (m = phRe.exec(masked)) && m.index < be;) {
    if (m.index < bs) continue;
    add(m.index, 'placeholder', 'Draft placeholder "' + m[1] + '"', 'Resolve or remove this placeholder before submission');
  }
  const todoRe = /(?<![A-Za-z\\])TODO(?![A-Za-z])/g;
  for (let m; (m = todoRe.exec(todoSrc)) && m.index < be;) {
    if (m.index < bs) continue;
    add(m.index, 'placeholder', 'Draft placeholder "TODO"', 'Resolve or remove this TODO before submission');
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openAcademicProseAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditAcademicProseAbbreviations(src);
  if (!r.issues) {
    if (app.toast) app.toast('Academic prose & abbreviations look clean in ' + f + '.');
    return true;
  }
  const summary = 'Academic prose & abbreviations: ' + r.abbr + ' abbreviation spacing'
    + ' \u00b7 ' + r.dup + ' duplicated word' + (r.dup === 1 ? '' : 's')
    + ' \u00b7 ' + r.placeholder + ' placeholder' + (r.placeholder === 1 ? '' : 's');
  return openAuditPop(app, f, 'pop-prose65-audit', 'Audit Academic Prose & Abbreviations', summary,
    r.rows.map((it) => ({ ...it, f })), 'No prose or abbreviation issues found.');
}
