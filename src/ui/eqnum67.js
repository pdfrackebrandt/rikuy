// Power-user UI/UX wave 67: Equation Star & \notag Hygiene (Tell Me only).
//   - Toggle Enclosing Equation Numbered / Starred (equation <-> equation*, align <-> align*, ...)
//   - Toggle \notag on Current align / gather Row
//   - Audit Starred Equations & Labels (read-only)
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';
import { findEnvironments } from './eqalign60.js';

const STARABLE = ['equation', 'equation*', 'align', 'align*', 'gather', 'gather*', 'multline', 'multline*'];

function innermost(envs, pos) {
  return envs.filter((e) => pos >= e.start && pos <= e.end)
    .sort((x, y) => (x.end - x.start) - (y.end - y.start))[0] || null;
}

// ---- 1. Toggle Enclosing Equation Numbered / Starred -------------------------------------------

export function toggleEnclosingEquationStarEdits(src, pos) {
  src = String(src || '');
  const env = innermost(findEnvironments(src, STARABLE), pos);
  if (!env) return { error: 'none' };
  const starred = env.name.endsWith('*');
  const base = starred ? env.name.slice(0, -1) : env.name;
  const to = starred ? base : base + '*';
  const openLen = ('\\begin{' + env.name + '}').length;
  const edits = [
    { s: env.start, e: env.start + openLen, t: '\\begin{' + to + '}' },
    { s: env.bodyEnd, e: env.end, t: '\\end{' + to + '}' },
  ];
  return { edits, from: env.name, to };
}

// ---- 2. Toggle \notag on Current align / gather Row ---------------------------------------------

const ROW_ENVS = ['align', 'align*', 'gather', 'gather*', 'alignat', 'alignat*', 'flalign', 'flalign*'];

// Top-level row breaks (\\) inside a body: [{ s, e }] where e is after \\ and an optional [len].
function rowBreaks(masked) {
  const out = [];
  let depth = 0;
  for (let i = 0; i < masked.length; i++) {
    const c = masked[i];
    if (c === '\\') {
      if (masked[i + 1] === '\\') {
        let e = i + 2;
        if (masked[e] === '*') e++;
        const m = /^\s*\[[^\]]*\]/.exec(masked.slice(e));
        if (m) e += m[0].length;
        if (depth === 0) out.push({ s: i, e });
        i = e - 1;
        continue;
      }
      i++;
      continue;
    }
    if (c === '{') depth++;
    else if (c === '}') depth = Math.max(0, depth - 1);
  }
  return out;
}

// Nested environments inside a body (their \\ belong to them).
function nestedSpans(body) {
  return findEnvironments(body, ['aligned', 'gathered', 'split', 'cases', 'dcases', 'array', 'matrix', 'pmatrix', 'bmatrix', 'smallmatrix', 'alignedat', 'tabular'])
    .map((e) => [e.start, e.end]);
}

export function toggleNotagCurrentRowEdits(src, pos) {
  src = String(src || '');
  const env = innermost(findEnvironments(src, ROW_ENVS), pos);
  if (!env) return { error: 'none' };
  const body = src.slice(env.bodyStart, env.bodyEnd);
  const masked = maskIgnoredExtended(body);
  const nested = nestedSpans(masked);
  const breaks = rowBreaks(masked).filter((b) => !nested.some(([s, e]) => s <= b.s && b.s < e));
  const rel = Math.max(0, Math.min(pos - env.bodyStart, body.length));
  let rs = 0, re = body.length, brk = null;
  for (const b of breaks) {
    if (rel > b.s && rel >= b.e) { rs = b.e; continue; }
    if (rel <= b.s) { re = b.s; brk = b; break; }
    // caret inside the \\ itself: belongs to the row that ends there
    re = b.s; brk = b; break;
  }
  if (brk == null && re === body.length) re = body.length;
  const row = masked.slice(rs, re);
  const m = /\\(notag|nonumber)(?![A-Za-z])/.exec(row);
  if (m) {
    let s = rs + m.index, e = s + m[0].length;
    if (s > rs && (masked[s - 1] === ' ' || masked[s - 1] === '\t')) s--;
    return { edits: [{ s: env.bodyStart + s, e: env.bodyStart + e, t: '' }], action: 'removed', cmd: m[1], env: env.name };
  }
  // insertion point: right before \\ (after trailing whitespace of the row) or before \end (after trailing whitespace)
  let ins = re;
  while (ins > rs && /\s/.test(masked[ins - 1])) ins--;
  const lead = ins > rs && !/\s/.test(masked[ins - 1]) ? ' ' : '';
  return { edits: [{ s: env.bodyStart + ins, e: env.bodyStart + ins, t: lead + '\\notag' }], action: 'added', cmd: 'notag', env: env.name };
}

// ---- 3. Audit Starred Equations & Labels (read-only) --------------------------------------------

const NUMBERED_MULTI = ['align', 'gather', 'multline', 'alignat', 'flalign', 'eqnarray'];
const STARRED = ['equation*', 'align*', 'gather*', 'multline*', 'alignat*', 'flalign*', 'eqnarray*', 'displaymath'];

function snip(src, p) {
  const ls = src.lastIndexOf('\n', p - 1) + 1;
  let le = src.indexOf('\n', p);
  if (le < 0) le = src.length;
  return src.slice(ls, le).trim().slice(0, 110);
}

// \[..\] display regions in masked text.
function bracketDisplays(masked) {
  const out = [];
  const re = /\\\[/g;
  for (let m; (m = re.exec(masked));) {
    const close = masked.indexOf('\\]', m.index + 2);
    if (close < 0) break;
    out.push({ s: m.index, e: close + 2 });
    re.lastIndex = close + 2;
  }
  return out;
}

export function auditStarredEquationsLabels(src) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const rows = [];
  const counts = { starred: 0, notag: 0 };
  const labels = [];
  const labRe = /\\label\s*\{([^{}]+)\}/g;
  for (let m; (m = labRe.exec(masked));) labels.push({ s: m.index, e: m.index + m[0].length, key: m[1].trim() });

  const starredEnvs = findEnvironments(src, STARRED).map((e) => ({ s: e.bodyStart, e: e.bodyEnd, name: e.name }));
  const displays = bracketDisplays(masked).map((d) => ({ ...d, name: '\\[...\\]' }));
  const unnumbered = [...starredEnvs, ...displays];
  const flagged = new Set();
  for (const lab of labels) {
    const host = unnumbered.filter((u) => u.s <= lab.s && lab.s < u.e).sort((x, y) => (x.e - x.s) - (y.e - y.s))[0];
    if (!host) continue;
    flagged.add(lab.s);
    counts.starred++;
    rows.push({
      title: 'Line ' + lineOf(src, lab.s) + ' \u00b7 \\label{' + lab.key + '} inside unnumbered ' + host.name,
      detail: host.name + ' generates no equation number, so \\ref / \\eqref to ' + lab.key + ' would show the wrong number: ' + snip(src, lab.s),
      pos: lab.s, line: lineOf(src, lab.s),
    });
  }

  for (const env of findEnvironments(src, NUMBERED_MULTI)) {
    const body = masked.slice(env.bodyStart, env.bodyEnd);
    const nested = nestedSpans(body);
    const breaks = rowBreaks(body).filter((b) => !nested.some(([s, e]) => s <= b.s && b.s < e));
    const spans = [];
    let rs = 0;
    for (const b of breaks) { spans.push([rs, b.s]); rs = b.e; }
    spans.push([rs, body.length]);
    for (const [s, e] of spans) {
      const row = body.slice(s, e);
      const nt = /\\(notag|nonumber)(?![A-Za-z])/.exec(row);
      if (!nt) continue;
      const lr = /\\label\s*\{([^{}]+)\}/g;
      for (let m; (m = lr.exec(row));) {
        const p = env.bodyStart + s + m.index;
        if (flagged.has(p)) continue;
        flagged.add(p);
        counts.notag++;
        rows.push({
          title: 'Line ' + lineOf(src, p) + ' \u00b7 \\label{' + m[1].trim() + '} on a \\' + nt[1] + ' row in ' + env.name,
          detail: 'A row marked \\' + nt[1] + ' gets no equation number, so \\ref / \\eqref to ' + m[1].trim() + ' would show the wrong number: ' + snip(src, p),
          pos: p, line: lineOf(src, p),
        });
      }
    }
  }
  // numbered single equation with \notag and a \label
  for (const env of findEnvironments(src, ['equation'])) {
    const body = masked.slice(env.bodyStart, env.bodyEnd);
    const nt = /\\(notag|nonumber)(?![A-Za-z])/.exec(body);
    if (!nt) continue;
    const m = /\\label\s*\{([^{}]+)\}/.exec(body);
    if (!m) continue;
    const p = env.bodyStart + m.index;
    if (flagged.has(p)) continue;
    counts.notag++;
    rows.push({
      title: 'Line ' + lineOf(src, p) + ' \u00b7 \\label{' + m[1].trim() + '} in an equation marked \\' + nt[1],
      detail: 'An equation marked \\' + nt[1] + ' gets no number: ' + snip(src, p),
      pos: p, line: lineOf(src, p),
    });
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { labels: labels.length, ...counts, issues: rows.length, rows };
}

export function openStarredEquationsAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditStarredEquationsLabels(src);
  if (!r.issues) {
    if (app.toast) app.toast('Equation labels & numbering look consistent in ' + f + ' (' + r.labels + ' \\label' + (r.labels === 1 ? '' : 's') + ' checked).');
    return true;
  }
  const summary = 'Starred equations & labels: ' + r.starred + ' label' + (r.starred === 1 ? '' : 's') + ' in unnumbered math'
    + ' \u00b7 ' + r.notag + ' label' + (r.notag === 1 ? '' : 's') + ' on \\notag rows';
  return openAuditPop(app, f, 'pop-eqnum67-audit', 'Audit Starred Equations & Labels', summary,
    r.rows.map((it) => ({ ...it, f })), 'No starred-equation label issues found.');
}
