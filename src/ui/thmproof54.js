// Power-user UI/UX wave 54: Theorem, Proof & Cross-Reference Polish (Tell Me only).
//   - Toggle \qedhere at End of Proof Math
//   - Wrap Selection in Lemma & Proof Block (unique lem:N, amsthm + \newtheorem{lemma} ensured)
//   - Audit Duplicate & Unreferenced \labels (read-only modal with Jump buttons)
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { preambleEnd, packages, stripComments, eolOf, usePackages, docClass } from '../preamble.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';
import { bodyStart } from './beamer54.js';

function padBlock(src, a, b, block, eol) {
  const before = src.slice(0, a);
  const after = src.slice(b);
  const needLead = a > 0 && !before.endsWith('\n');
  const needTrail = after.length > 0 && !after.startsWith('\n');
  return (needLead ? eol : '') + block + (needTrail ? eol : '');
}

// ---- 1. Toggle \qedhere at End of Proof Math ------------------------------------------------------

function enclosingProof(masked, pos) {
  const re = /\\(begin|end)\{proof\}/g;
  const stack = [];
  let best = null;
  let m;
  while ((m = re.exec(masked))) {
    if (m[1] === 'begin') stack.push(m.index + m[0].length);
    else {
      const s = stack.pop();
      if (s == null) continue;
      const e = m.index;
      if (pos >= s && pos <= e + m[0].length) {
        if (!best || s > best.s) best = { s, e };
      }
    }
  }
  // caret inside an unclosed proof: not a candidate (no \end{proof} to anchor on)
  return best;
}

const DISPLAY_ENVS = ['equation*', 'align*', 'gather*', 'multline*'];

export function toggleQedhereEdits(src, pos) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const pr = enclosingProof(masked, pos);
  if (!pr) return { edits: [], error: 'noproof' };
  let e = pr.e;
  while (e > pr.s && /\s/.test(masked[e - 1])) e--;
  let closer = null, openStart = -1;
  if (masked.slice(e - 2, e) === '\\]') {
    closer = { s: e - 2, e };
    // matching \[ before it (last one)
    const k = masked.lastIndexOf('\\[', closer.s);
    if (k >= pr.s) openStart = k;
  } else {
    for (const env of DISPLAY_ENVS) {
      const tag = '\\end{' + env + '}';
      if (masked.slice(e - tag.length, e) === tag) {
        closer = { s: e - tag.length, e, env };
        const k = masked.lastIndexOf('\\begin{' + env + '}', closer.s);
        if (k >= pr.s) openStart = k;
        break;
      }
    }
  }
  if (!closer || openStart < 0) return { edits: [], error: 'nomath' };
  // is \qedhere already right before the closing delimiter (allowing whitespace)?
  let q = closer.s;
  while (q > openStart && /\s/.test(masked[q - 1])) q--;
  const qed = '\\qedhere';
  if (masked.slice(q - qed.length, q) === qed && q - qed.length >= openStart) {
    let s = q - qed.length;
    // also drop one preceding space/newline run so no dangling blank stays
    let s2 = s;
    let k = s;
    while (k > openStart && (masked[k - 1] === ' ' || masked[k - 1] === '\t')) k--;
    const lineStart = k === openStart || masked[k - 1] === '\n';
    if (!lineStart && k < s) {
      // "x = y \qedhere\]" -> drop the separating spaces as well
      s2 = k;
    } else if (lineStart && masked.slice(q, closer.s).includes('\n') && k > openStart && masked[k - 1] === '\n') {
      // "\qedhere" alone on its own line above the closer: drop that whole line
      s2 = k - 1;
      if (masked[s2 - 1] === '\r') s2--;
    }
    return { edits: [{ s: s2, e: q, t: '' }], removed: true, caret: s2 };
  }
  const eol = eolOf(src);
  const before = src.slice(Math.max(openStart, closer.s - 1), closer.s);
  const t = /\s/.test(before) ? qed : ' ' + qed;
  return { edits: [{ s: closer.s, e: closer.s, t }], added: true, caret: closer.s + t.length, eol };
}

// ---- 2. Wrap Selection in Lemma & Proof Block ----------------------------------------------------

function loadedPackages(src) {
  const end = preambleEnd(src);
  const names = new Set();
  if (end < 0) return { end, names };
  for (const p of packages(src, end)) for (const n of p.names) names.add(n.name);
  return { end, names };
}

function className(src) {
  try { const c = docClass(src); return typeof c === 'string' ? c : (c && c.name) || ''; } catch { return ''; }
}

function hasTheoremDecl(mSrc, env) {
  const end = preambleEnd(mSrc);
  const pre = stripComments(end >= 0 ? mSrc.slice(0, end) : mSrc);
  const direct = new RegExp('\\\\(?:newtheorem|declaretheorem|spnewtheorem|newtcbtheorem)\\*?\\s*(?:\\[[^\\]]*\\]\\s*)?\\{' + env + '\\}');
  const shared = new RegExp('\\\\newtheorem\\*?\\s*\\{[A-Za-z*]+\\}\\s*\\[[^\\]]*\\]\\s*\\{' + env + '\\}');
  return direct.test(pre) || shared.test(pre);
}

function preambleAdditions(mSrc, pkgs, extraLines) {
  const end = preambleEnd(mSrc);
  if (end < 0) return [];
  const eol = eolOf(mSrc);
  const out = pkgs.length ? usePackages(mSrc, pkgs).map((e) => ({ ...e, main: true })) : [];
  if (extraLines.length) {
    let at = end;
    while (at > 0 && (mSrc[at - 1] === ' ' || mSrc[at - 1] === '\t')) at--;
    const prefix = at > 0 && mSrc[at - 1] !== '\n' ? eol : '';
    const text = prefix + extraLines.join(eol) + eol;
    const same = out.find((e) => e.s === e.e && e.s === at);
    if (same) same.t += text;
    else out.push({ s: at, e: at, t: text, main: true });
  }
  return out;
}

function nextLemmaNumber(texts) {
  const taken = new Set();
  for (const t of texts) {
    if (typeof t !== 'string') continue;
    const re = /\\label\s*\{([^}]*)\}/g;
    let m;
    while ((m = re.exec(t))) taken.add(m[1].trim());
  }
  let n = 1;
  while (taken.has('lem:' + n)) n++;
  return n;
}

export function wrapLemmaProofEdits(src, selA, selB, mainSrc, allTexts) {
  src = String(src || '');
  const mSrc = typeof mainSrc === 'string' ? mainSrc : src;
  const texts = Array.isArray(allTexts) && allTexts.length ? allTexts : [src, mSrc];
  const eol = eolOf(src);
  let a = Math.min(selA, selB), b = Math.max(selA, selB);
  while (a < b && /\s/.test(src[a])) a++;
  while (b > a && /\s/.test(src[b - 1])) b--;
  const selText = src.slice(a, b);
  const n = nextLemmaNumber(texts);
  const label = 'lem:' + n;
  const lemmaBody = selText || 'State the lemma here.';
  const block = [
    '\\begin{lemma}\\label{' + label + '}',
    '  ' + lemmaBody.replace(/\n/g, eol + '  '),
    '\\end{lemma}',
    '\\begin{proof}',
    '  Proof.',
    '\\end{proof}',
  ].join(eol);
  const text = padBlock(src, a, b, block, eol);
  const edits = [{ s: a, e: b, t: text }];
  const { names } = loadedPackages(mSrc);
  const cls = className(mSrc);
  const amsClass = /^(amsart|amsbook|amsproc)$/.test(cls);
  const needPkg = preambleEnd(mSrc) >= 0 && !names.has('amsthm') && !amsClass && !names.has('ntheorem');
  const decls = [];
  if (preambleEnd(mSrc) >= 0 && !hasTheoremDecl(mSrc, 'lemma') && !amsClass) decls.push('\\newtheorem{lemma}{Lemma}');
  const pre = preambleAdditions(mSrc, needPkg ? ['amsthm'] : [], decls);
  edits.push(...pre);
  const bodyStartInText = a + text.indexOf(lemmaBody);
  return {
    edits,
    label,
    sel: selText ? { a: bodyStartInText, b: bodyStartInText + lemmaBody.length } : null,
    caret: a + text.length,
    addedPkg: needPkg && pre.length > 0,
    addedDecl: decls.length > 0,
  };
}

// ---- 3. Audit Duplicate & Unreferenced \labels (read-only) ----------------------------------------

const REF_RE = /\\(ref|eqref|pageref|cref|Cref|autoref|nameref|Ref|cpageref|Cpageref|vref|Vref|namecref|labelcref)\*?\s*\{([^{}]*)\}/g;

export function auditLabels(src) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const bs = bodyStart(src, masked);
  const endDoc = masked.indexOf('\\end{document}', bs);
  const be = endDoc >= 0 ? endDoc : src.length;
  const labels = [];
  const re = /\\label\s*\{([^{}]*)\}/g;
  re.lastIndex = bs;
  let m;
  while ((m = re.exec(masked)) && m.index < be) {
    const name = m[1].trim();
    if (name) labels.push({ name, pos: m.index, line: lineOf(src, m.index) });
  }
  const refs = new Map();
  REF_RE.lastIndex = bs;
  while ((m = REF_RE.exec(masked)) && m.index < be) {
    for (const k of m[2].split(',')) {
      const key = k.trim();
      if (key) refs.set(key, (refs.get(key) || 0) + 1);
    }
  }
  // \hyperref[key]{...}
  const hy = /\\hyperref\s*\[([^\]]*)\]/g;
  hy.lastIndex = bs;
  while ((m = hy.exec(masked)) && m.index < be) { const key = m[1].trim(); if (key) refs.set(key, (refs.get(key) || 0) + 1); }

  const counts = new Map();
  for (const l of labels) counts.set(l.name, (counts.get(l.name) || 0) + 1);
  const rows = [];
  let dup = 0, unused = 0;
  const seenDup = new Set();
  for (const l of labels) {
    const c = counts.get(l.name);
    if (c > 1) {
      dup++;
      const first = labels.find((x) => x.name === l.name);
      rows.push({ pos: l.pos, line: l.line, kind: 'duplicate', title: 'Duplicate \\label{' + l.name + '}' + (l === first ? ' (first definition)' : ''), detail: 'line ' + l.line + ' · WARN · defined ' + c + ' times' + (l === first ? '' : ' · first at line ' + first.line) });
      seenDup.add(l.name);
    }
    if (!refs.has(l.name)) {
      unused++;
      rows.push({ pos: l.pos, line: l.line, kind: 'unused', title: 'Unreferenced \\label{' + l.name + '}', detail: 'line ' + l.line + ' · NOTE · no \\ref/\\eqref/\\pageref/\\cref/\\Cref/\\autoref/\\nameref to it' });
    }
  }
  rows.sort((x, y) => x.pos - y.pos || (x.kind === 'duplicate' ? -1 : 1));
  return { rows, labels: labels.length, dup, dupNames: seenDup.size, unused };
}

export function openLabelsAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditLabels(src);
  if (!r.rows.length) {
    if (app.toast) app.toast(r.labels ? 'All ' + r.labels + ' \\label' + (r.labels === 1 ? ' is' : 's are') + ' unique and referenced.' : 'No \\label{...} found in ' + f + '.');
    return true;
  }
  const summary = 'Labels: ' + r.labels + ' \\label' + (r.labels === 1 ? '' : 's') + ' · ' + r.dup + ' duplicate definition' + (r.dup === 1 ? '' : 's')
    + ' (' + r.dupNames + ' name' + (r.dupNames === 1 ? '' : 's') + ') · ' + r.unused + ' unreferenced';
  const rows = r.rows.map((it) => ({ ...it, f }));
  return openAuditPop(app, f, 'pop-labels54-audit', 'Audit Duplicate & Unreferenced \\labels', summary, rows, 'No duplicate or unreferenced labels found.');
}
