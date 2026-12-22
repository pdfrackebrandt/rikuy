// Power-user UI/UX wave 68: tcolorbox callout ergonomics (Tell Me only).
//   - Insert tcolorbox Callout (wraps the selection; adds \usepackage[most]{tcolorbox} when missing)
//   - Cycle tcolorbox Style (plain -> colback -> breakable -> plain)
//   - Audit tcolorbox Callouts (read-only modal with Jump buttons)
// Every document mutation is one atomic Undo step.

import { eolOf } from '../preamble.js';
import { maskIgnoredExtended } from './mathclean.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';

function skipSp(s, i) { while (i < s.length && (s[i] === ' ' || s[i] === '\t')) i++; return i; }

// Optional [ ... ] argument starting at masked[i] === '[' (bracket-balanced, brace-aware).
function bracketArg(masked, i) {
  if (masked[i] !== '[') return null;
  let depth = 0, braces = 0;
  for (let k = i; k < masked.length; k++) {
    const c = masked[k];
    if (c === '\\') { k++; continue; }
    if (c === '{') braces++;
    else if (c === '}') braces--;
    else if (braces === 0 && c === '[') depth++;
    else if (braces === 0 && c === ']' && --depth === 0) return { open: i, close: k + 1 };
    else if (c === '\n' && masked[k + 1] === '\n') return null;
  }
  return null;
}

// Every tcolorbox environment: { start, bodyStart, bodyEnd, end, opt: {open, close}|null, closed }
export function scanTcolorboxes(src) {
  const masked = maskIgnoredExtended(src);
  const events = [];
  for (const m of masked.matchAll(/\\(begin|end)\s*\{tcolorbox\}/g)) {
    const ev = { kind: m[1], start: m.index, after: m.index + m[0].length, opt: null };
    if (m[1] === 'begin') {
      const i = skipSp(masked, ev.after);
      ev.opt = bracketArg(masked, i);
    }
    events.push(ev);
  }
  const stack = [], boxes = [], strayEnds = [];
  for (const ev of events) {
    if (ev.kind === 'begin') stack.push(ev);
    else if (stack.length) {
      const b = stack.pop();
      boxes.push({ start: b.start, bodyStart: b.opt ? b.opt.close : b.after, bodyEnd: ev.start, end: ev.after, opt: b.opt, closed: true });
    } else strayEnds.push(ev.start);
  }
  for (const b of stack) boxes.push({ start: b.start, bodyStart: b.opt ? b.opt.close : b.after, bodyEnd: masked.length, end: masked.length, opt: b.opt, closed: false });
  boxes.sort((x, y) => x.start - y.start);
  return { boxes, strayEnds, begins: events.filter((e) => e.kind === 'begin').length };
}

function loadedPackages(masked) {
  const out = new Set();
  const re = /\\(?:usepackage|RequirePackage)\s*(?:\[[^\]]*\])?\s*\{([^}]*)\}/g;
  for (let m; (m = re.exec(masked));) for (const n of m[1].split(',')) out.add(n.trim());
  return out;
}

export function hasTcolorboxPackage(mainSrc) {
  const masked = maskIgnoredExtended(String(mainSrc || ''));
  const pk = loadedPackages(masked);
  if (pk.has('tcolorbox') || pk.has('tcolorboxlib') ) return true;
  const cls = /\\documentclass\s*(?:\[[^\]]*\])?\s*\{([^}]*)\}/.exec(masked);
  return !!(cls && /tcolorbox|tufte/.test(cls[1]));
}

// Edit adding \usepackage[most]{tcolorbox} to the preamble of mainSrc, or null when not needed / impossible.
function packageEdit(mainSrc) {
  const masked = maskIgnoredExtended(mainSrc);
  const eol = eolOf(mainSrc);
  const bd = /\\begin\s*\{document\}/.exec(masked);
  let at;
  if (bd) {
    const ls = mainSrc.lastIndexOf('\n', bd.index - 1) + 1;
    at = mainSrc.slice(ls, bd.index).trim() === '' ? ls : bd.index;
  } else {
    const cls = /\\documentclass\s*(?:\[[^\]]*\])?\s*\{[^}]*\}/.exec(masked);
    if (!cls) return null;
    let le = mainSrc.indexOf('\n', cls.index + cls[0].length);
    at = le < 0 ? mainSrc.length : le + 1;
  }
  let t = '\\usepackage[most]{tcolorbox}';
  if (at === mainSrc.length && mainSrc.length && !mainSrc.endsWith('\n')) t = eol + t;
  else if (bd && at === bd.index) t = t + eol;
  return { s: at, e: at, t: t + (t.endsWith(eol) ? '' : eol) };
}

// ---- 1. Insert tcolorbox Callout ----------------------------------------------------------------

export function insertTcolorboxCalloutEdits(src, a, b, mainSrc, sameFile) {
  src = String(src || '');
  a = Math.max(0, Math.min(a, src.length));
  b = Math.max(a, Math.min(b, src.length));
  const eol = eolOf(src);
  const raw = src.slice(a, b);
  const lead = raw.length - raw.trimStart().length;
  const sel = raw.trim();
  const s = b > a && sel ? a + lead : a;
  const e = b > a && sel ? s + sel.length : a;
  const head = '\\begin{tcolorbox}' + eol;
  const body = (sel ? sel : '') + eol;
  const tail = '\\end{tcolorbox}';
  const ls = src.lastIndexOf('\n', s - 1) + 1;
  const pre = src.slice(ls, s).trim() === '' ? '' : eol;
  let le = src.indexOf('\n', e);
  const restAfter = src.slice(e, le < 0 ? src.length : le);
  const post = restAfter.trim() === '' ? '' : eol;
  const t = pre + head + body + tail + post;
  const edits = [{ s, e, t }];
  const bodyAt = s + pre.length + head.length;
  const selOut = sel ? { a: bodyAt, b: bodyAt + sel.length } : null;
  const pos = sel ? bodyAt + sel.length : bodyAt;

  const pkgSrc = sameFile ? src : String(mainSrc || '');
  let addedPackage = false;
  if (!hasTcolorboxPackage(pkgSrc)) {
    const pe = packageEdit(pkgSrc);
    if (pe) {
      addedPackage = true;
      if (sameFile) edits.push(pe);
      else edits.push({ ...pe, main: true });
    }
  }
  return { edits, sel: selOut, pos, addedPackage };
}

// ---- 2. Cycle tcolorbox Style -------------------------------------------------------------------

const STYLES = [
  { name: 'plain', opt: '' },
  { name: 'colback', opt: '[colback=blue!5!white]' },
  { name: 'breakable', opt: '[colback=blue!5!white,breakable]' },
];

function styleIndex(optText) {
  const o = optText.replace(/\s+/g, '');
  if (!o) return 0;
  if (/(^|,)breakable(,|$)/.test(o)) return 2;
  if (/(^|,)colback=/.test(o)) return 1;
  return 0;
}

export function cycleTcolorboxStyleEdits(src, a, b) {
  src = String(src || '');
  a = Math.max(0, Math.min(a, src.length));
  b = Math.max(a, Math.min(b, src.length));
  const { boxes } = scanTcolorboxes(src);
  const hits = boxes.filter((x) => (b > a ? x.start <= a && x.end >= b : a >= x.start && a <= x.end));
  hits.sort((x, y) => (x.end - x.start) - (y.end - y.start));
  const box = hits[0];
  if (!box) return { error: 'nobox' };
  const cur = box.opt ? src.slice(box.opt.open + 1, box.opt.close - 1) : '';
  const idx = styleIndex(cur);
  const next = STYLES[(idx + 1) % STYLES.length];
  const masked = maskIgnoredExtended(src);
  const bm = /\\begin\s*\{tcolorbox\}/.exec(masked.slice(box.start));
  const afterBegin = box.start + bm[0].length;
  const s = afterBegin;
  const e = box.opt ? box.opt.close : afterBegin;
  return { edits: [{ s, e, t: next.opt }], style: next.name, from: STYLES[idx].name, pos: s + next.opt.length };
}

// ---- 3. Audit tcolorbox Callouts (read-only) ----------------------------------------------------

export function auditTcolorboxes(mainSrc, src) {
  mainSrc = String(mainSrc || '');
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const rows = [];
  const add = (kind, title, detail, pos) => rows.push({ kind, title, detail, pos, line: lineOf(src, pos) });
  const { boxes, strayEnds } = scanTcolorboxes(src);
  const uses = [...masked.matchAll(/\\begin\s*\{tcolorbox\}|\\tcbox(?![A-Za-z@])|\\newtcolorbox(?![A-Za-z@])/g)];
  if (uses.length && !hasTcolorboxPackage(mainSrc) && !hasTcolorboxPackage(src)) {
    add('no-package', 'tcolorbox used without the tcolorbox package', 'Line ' + lineOf(src, uses[0].index) + ': tcolorbox is used but \\usepackage{tcolorbox} is not loaded in the preamble.', uses[0].index);
  }
  for (const bx of boxes) {
    if (!bx.closed) add('unclosed', 'Unclosed \\begin{tcolorbox}', 'Line ' + lineOf(src, bx.start) + ': \\begin{tcolorbox} is never closed by \\end{tcolorbox}.', bx.start);
  }
  for (const p of strayEnds) add('stray-end', 'Unmatched \\end{tcolorbox}', 'Line ' + lineOf(src, p) + ': \\end{tcolorbox} has no matching \\begin{tcolorbox}.', p);
  // \tcbuselibrary without tcolorbox
  const lib = /\\tcbuselibrary(?![A-Za-z@])/.exec(maskIgnoredExtended(mainSrc));
  if (lib && !hasTcolorboxPackage(mainSrc)) {
    const same = mainSrc === src;
    if (same) add('lib-no-package', '\\tcbuselibrary without tcolorbox', 'Line ' + lineOf(src, lib.index) + ': \\tcbuselibrary needs the tcolorbox package.', lib.index);
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { rows };
}

export function openTcolorboxAudit(app, f, mainSrc, src) {
  const res = auditTcolorboxes(mainSrc, src);
  const n = res.rows.length;
  const summary = n + ' tcolorbox ' + (n === 1 ? 'issue' : 'issues');
  return openAuditPop(app, f, 'pop-box68', 'tcolorbox Callouts Audit', summary, res.rows, 'tcolorbox callouts look fine in ' + f + '.');
}
