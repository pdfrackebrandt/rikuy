// Power-user UI/UX wave 56: Preamble Macro & Package Hygiene (Tell Me only).
//   - Insert Common Econ & Math Macros (\E, \Var, \Cov, \R, \N, \ind, \argmin, \argmax)
//   - Sort \usepackage Declarations (alphabetical, hyperref -> cleveref pinned at end)
//   - Audit Preamble Packages & Load Order (duplicates, cleveref/hyperref order, missing amsmath)
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { preambleEnd, eolOf } from '../preamble.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';

const ECON_MATH_MACROS = [
  { name: 'E', line: '\\newcommand{\\E}{\\mathbb{E}}' },
  { name: 'Var', line: '\\DeclareMathOperator{\\Var}{Var}' },
  { name: 'Cov', line: '\\DeclareMathOperator{\\Cov}{Cov}' },
  { name: 'R', line: '\\newcommand{\\R}{\\mathbb{R}}' },
  { name: 'N', line: '\\newcommand{\\N}{\\mathbb{N}}' },
  { name: 'ind', line: '\\newcommand{\\ind}{\\mathbb{1}}' },
  { name: 'argmin', line: '\\DeclareMathOperator*{\\argmin}{arg\\,min}' },
  { name: 'argmax', line: '\\DeclareMathOperator*{\\argmax}{arg\\,max}' },
];

function isMacroDefined(masked, name) {
  const esc = name.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
  const re = new RegExp(
    '\\\\(?:(?:re|provide)?newcommand\\*?\\s*(?:\\{\\\\' + esc + '\\}|\\\\' + esc + '(?![A-Za-z@]))'
    + '|DeclareMathOperator\\*?\\s*\\{\\\\' + esc + '\\}'
    + '|(?:g|e|x)?def\\s*\\\\' + esc + '(?![A-Za-z@]))'
  );
  return re.test(masked);
}

// ---- 1. Insert Common Econ & Math Macros ---------------------------------------------------------

export function insertCommonEconMathMacrosEdits(src, selA, selB) {
  src = String(src || '');
  const eol = eolOf(src);
  const masked = maskIgnoredExtended(src);
  const added = [];
  const skipped = [];
  for (const m of ECON_MATH_MACROS) {
    if (isMacroDefined(masked, m.name)) skipped.push(m.name);
    else added.push(m);
  }
  if (!added.length) {
    return { edits: [], added: [], skipped, inPreamble: false };
  }
  const block = ['% Common econ & math macros', ...added.map((m) => m.line)].join(eol);
  const pEnd = preambleEnd(src);
  const docM = pEnd >= 0 ? /\\begin\{document\}/.exec(masked.slice(pEnd)) : null;
  if (docM) {
    const pos = pEnd + docM.index;
    const before = src.slice(0, pos);
    const lead = before.length === 0 ? '' : (before.endsWith('\n\n') || before.endsWith('\r\n\r\n') ? '' : (before.endsWith('\n') ? eol : eol + eol));
    const text = lead + block + eol + eol;
    return { edits: [{ s: pos, e: pos, t: text }], added: added.map((m) => m.name), skipped, inPreamble: true, caret: pos + text.length };
  }
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const before = src.slice(0, a);
  const after = src.slice(b);
  const needLead = a > 0 && !before.endsWith('\n');
  const needTrail = after.length > 0 && !after.startsWith('\n');
  const text = (needLead ? eol : '') + block + (needTrail ? eol : '');
  return { edits: [{ s: a, e: b, t: text }], added: added.map((m) => m.name), skipped, inPreamble: false, caret: a + text.length };
}

// ---- 2. Sort \usepackage Declarations -----------------------------------------------------------

const USEPKG_LINE_RE = /^(\s*)\\usepackage(?:\[[^\]]*\])?\{([^}]+)\}\s*(?:%.*)?$/;

function pkgRank(pkgListRaw) {
  const pkgs = pkgListRaw.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  const primary = pkgs[0] || '';
  const hasCleveref = pkgs.includes('cleveref');
  const hasHyperref = pkgs.includes('hyperref');
  if (hasCleveref) return { tier: 2, primary };
  if (hasHyperref) return { tier: 1, primary };
  return { tier: 0, primary };
}

export function sortUsepackageDeclarationsEdits(src) {
  src = String(src || '');
  const eol = eolOf(src);
  const masked = maskIgnoredExtended(src);
  const pEnd = preambleEnd(src);
  const docM = pEnd >= 0 ? /\\begin\{document\}/.exec(masked.slice(pEnd)) : null;
  const limit = docM ? pEnd + docM.index : src.length;
  const preamble = src.slice(0, limit);

  // Split into lines keeping exact byte offsets
  const lines = [];
  let pos = 0;
  const rawLines = preamble.split(/\r?\n/);
  for (let i = 0; i < rawLines.length; i++) {
    const text = rawLines[i];
    const nextPos = pos + text.length;
    const sep = preamble.slice(nextPos, nextPos + 2) === '\r\n' ? '\r\n' : (preamble[nextPos] === '\n' ? '\n' : '');
    lines.push({ text, start: pos, end: nextPos, sep });
    pos = nextPos + sep.length;
  }

  const edits = [];
  let sortedCount = 0;
  let i = 0;
  while (i < lines.length) {
    if (!USEPKG_LINE_RE.test(lines[i].text)) { i++; continue; }
    const startIdx = i;
    while (i < lines.length && USEPKG_LINE_RE.test(lines[i].text)) i++;
    const run = lines.slice(startIdx, i);
    if (run.length < 2) continue;
    const decorated = run.map((ln, idx) => {
      const m = USEPKG_LINE_RE.exec(ln.text);
      const r = pkgRank(m[2]);
      return { ln, idx, tier: r.tier, primary: r.primary };
    });
    const sorted = [...decorated].sort((a, b) => {
      if (a.tier !== b.tier) return a.tier - b.tier;
      const cmp = a.primary.localeCompare(b.primary, 'en', { sensitivity: 'base' });
      return cmp !== 0 ? cmp : a.idx - b.idx;
    });
    const changed = sorted.some((x, idx) => x.idx !== idx);
    if (changed) {
      const s = run[0].start;
      const e = run[run.length - 1].end;
      const replacement = sorted.map((x) => x.ln.text).join(eol);
      edits.push({ s, e, t: replacement });
      sortedCount += run.length;
    }
  }

  return { edits, changed: edits.length > 0, count: sortedCount };
}

// ---- 3. Audit Preamble Packages & Load Order -----------------------------------------------------

const PRECEDE_HYPERREF = new Set([
  'amsmath', 'graphicx', 'booktabs', 'natbib', 'biblatex', 'amsthm', 'geometry', 'xcolor',
]);

export function auditPreamblePackagesAndOrder(src) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const pEnd = preambleEnd(src);
  const docM = pEnd >= 0 ? /\\begin\{document\}/.exec(masked.slice(pEnd)) : null;
  const limit = docM ? pEnd + docM.index : src.length;
  const preambleMasked = masked.slice(0, limit);
  const bodyMasked = docM ? masked.slice(limit) : masked;

  const loaded = [];
  const rePkg = /\\usepackage(?:\[[^\]]*\])?\{([^}]+)\}/g;
  let m;
  let order = 0;
  while ((m = rePkg.exec(preambleMasked))) {
    const parts = m[1].split(',');
    for (const raw of parts) {
      const pkg = raw.trim();
      if (!pkg) continue;
      loaded.push({ pkg, low: pkg.toLowerCase(), pos: m.index, line: lineOf(src, m.index), order: order++ });
    }
  }

  const rows = [];
  let duplicates = 0;
  let orderIssues = 0;
  let missingAmsmath = false;

  // (a) Duplicate \usepackage
  const firstSeen = new Map();
  for (const item of loaded) {
    if (firstSeen.has(item.low)) {
      duplicates++;
      const first = firstSeen.get(item.low);
      rows.push({
        title: 'WARN · Duplicate \\usepackage{' + item.pkg + '}',
        detail: 'line ' + item.line + ' · already loaded on line ' + first.line,
        pos: item.pos,
        line: item.line,
      });
    } else {
      firstSeen.set(item.low, item);
    }
  }

  // (b) cleveref loaded before hyperref
  const hyp = firstSeen.get('hyperref');
  const cre = firstSeen.get('cleveref');
  if (hyp && cre && cre.order < hyp.order) {
    orderIssues++;
    rows.push({
      title: 'WARN · cleveref loaded before hyperref',
      detail: 'line ' + cre.line + ' · load hyperref (line ' + hyp.line + ') before cleveref',
      pos: cre.pos,
      line: cre.line,
    });
  }

  // (c) hyperref loaded before packages that should precede it
  if (hyp) {
    for (const item of loaded) {
      if (PRECEDE_HYPERREF.has(item.low) && item.order > hyp.order) {
        orderIssues++;
        rows.push({
          title: 'WARN · ' + item.pkg + ' loaded after hyperref',
          detail: 'line ' + item.line + ' · load ' + item.pkg + ' before hyperref (line ' + hyp.line + ')',
          pos: item.pos,
          line: item.line,
        });
      }
    }
  }

  // (d) Math environments/commands used without amsmath or mathtools
  const hasAms = firstSeen.has('amsmath') || firstSeen.has('mathtools');
  if (!hasAms) {
    const mathRe = /\\begin\{(align\*?|gather\*?|multline\*?|cases)\}|\\DeclareMathOperator\*?\b|\\text\{/g;
    const found = new Set();
    let firstHit = null;
    // Check whole masked document for DeclareMathOperator, body for environments/\text
    while ((m = mathRe.exec(masked))) {
      const token = m[1] ? '\\begin{' + m[1] + '}' : m[0].replace(/\{$/, '');
      found.add(token);
      if (!firstHit) firstHit = { pos: m.index, line: lineOf(src, m.index) };
    }
    if (firstHit) {
      missingAmsmath = true;
      rows.push({
        title: 'WARN · Math constructs used without amsmath/mathtools',
        detail: 'line ' + firstHit.line + ' · detected ' + [...found].slice(0, 5).join(', ') + ' — add \\usepackage{amsmath}',
        pos: firstHit.pos,
        line: firstHit.line,
      });
    }
  }

  const issues = rows.length;
  if (!issues) {
    rows.push({
      title: 'PASS · Preamble packages & load order look clean',
      detail: loaded.length + ' package' + (loaded.length === 1 ? '' : 's') + ' checked · 0 duplicates · 0 load-order issues · amsmath OK.',
      pos: loaded.length ? loaded[0].pos : 0,
      line: loaded.length ? loaded[0].line : 1,
    });
  }

  return { totalPackages: loaded.length, duplicates, orderIssues, missingAmsmath, issues, rows };
}

export function openPreambleAudit(app, f) {
  if (!app || !app.files || !app.files.size) {
    if (app && app.toast) app.toast('Open a document first.');
    return false;
  }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditPreamblePackagesAndOrder(src);
  const summary = 'Preamble audit: ' + r.totalPackages + ' package' + (r.totalPackages === 1 ? '' : 's')
    + ' · ' + r.duplicates + ' duplicate' + (r.duplicates === 1 ? '' : 's')
    + ' · ' + r.orderIssues + ' order issue' + (r.orderIssues === 1 ? '' : 's')
    + (r.missingAmsmath ? ' · missing amsmath' : '');
  const rows = r.rows.map((it) => ({ ...it, f }));
  return openAuditPop(app, f, 'pop-preamble56-audit', 'Audit Preamble Packages & Load Order', summary, rows, 'Preamble looks clean.');
}
