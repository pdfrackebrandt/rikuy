// Power-user UI/UX wave 67 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Causal-Inference & Econometric Notation Ergonomics (src/ui/causal67.js)
// 2. Equation Star & \notag Hygiene (src/ui/eqnum67.js)
// 3. Document Portability, Unicode & Package-Conflict Hygiene (src/ui/port67.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertDidEventStudyEdits, insertPotentialOutcomesEdits, openEconometricAudit } from '../ui/causal67.js';
import { toggleEnclosingEquationStarEdits, toggleNotagCurrentRowEdits, openStarredEquationsAudit } from '../ui/eqnum67.js';
import { convertUnicodeMathSymbolsEdits, addMicrotypeHyperrefEdits, openUnicodePackagesAudit } from '../ui/port67.js';
const hasFiles = (app) => !!(app && app.files && app.files.size);
const OPEN_FIRST = 'Open a document first.';
function toast(app, msg) { if (app && app.toast) app.toast(msg); }

function adjustPos(pos, edits) {
  let delta = 0;
  for (const ed of edits) {
    if (ed.e <= pos) delta += ed.t.length - (ed.e - ed.s);
    else if (ed.s < pos && pos < ed.e) return ed.s + delta + ed.t.length;
  }
  return Math.max(0, pos + delta);
}

function commitEdits(app, cur, edits, kind, explicit, sel) {
  const f = cur ? cur.f : (app.cur || app.main);
  const list = edits.filter((e) => e && !(e.s === e.e && !e.t)).map((e) => ({ f: e.f || f, s: e.s, e: e.e, t: e.t }));
  if (!list.length) return false;
  list.sort((x, y) => (x.f === y.f ? x.s - y.s : String(x.f).localeCompare(String(y.f))));
  const sameFile = list.filter((e) => e.f === f);
  const pos = explicit != null ? explicit : (cur ? adjustPos(cur.a, sameFile) : null);
  let next = null;
  if (cur && !cur.fromSource) {
    if (sel) next = { f, selA: sel.a, selB: sel.b };
    else if (pos != null) next = { f, p: pos, bias: -1 };
  }
  app.closeGroup();
  app.commit(list, next, kind);
  app.closeGroup();
  if (cur && cur.fromSource && app.cm) {
    const doc = app.cm.getDoc();
    const n = doc.getValue().length;
    if (sel) doc.setSelection(doc.posFromIndex(Math.min(sel.a, n)), doc.posFromIndex(Math.min(sel.b, n)));
    else if (pos != null) doc.setCursor(doc.posFromIndex(Math.min(pos, n)));
    app.cm.focus();
  }
  return true;
}


function ctxOf(app, at) {
  const cur = activeCursor(app, at);
  if (!cur) return null;
  const src = app.src(cur.f);
  if (typeof src !== 'string') return null;
  return { f: cur.f, cur, src };
}


// ---- 1. Causal-Inference & Econometric Notation -----------------------------------------------

function runDid(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertDidEventStudyEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  commitEdits(app, ctx.cur, res.edits, 'insert-did-event-study-equation', res.caret);
  toast(app, res.inMath ? 'Inserted the event-study specification at the caret.' : 'Inserted event-study equation (' + res.label + ').');
  return true;
}

function runAte(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertPotentialOutcomesEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  commitEdits(app, ctx.cur, res.edits, 'insert-potential-outcomes-identity', res.caret);
  toast(app, 'Inserted the potential-outcomes ATE identity' + (res.inMath ? '.' : ' (in $...$).'));
  return true;
}

function runAuditEcon(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx && !hasFiles(app)) { toast(app, OPEN_FIRST); return false; }
  return openEconometricAudit(app, ctx ? ctx.f : null);
}

// ---- 2. Equation Star & \notag Hygiene --------------------------------------------------------

function runToggleStar(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = toggleEnclosingEquationStarEdits(ctx.src, ctx.cur.a);
  if (res.error) { toast(app, 'Place the caret inside an equation, align, gather or multline environment.'); return false; }
  commitEdits(app, ctx.cur, res.edits, 'toggle-enclosing-equation-star');
  toast(app, res.to.endsWith('*') ? 'Made ' + res.from + ' unnumbered (' + res.to + ').' : 'Made ' + res.from + ' numbered (' + res.to + ').');
  return true;
}

function runToggleNotag(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = toggleNotagCurrentRowEdits(ctx.src, ctx.cur.a);
  if (res.error) { toast(app, 'Place the caret inside an align or gather environment.'); return false; }
  commitEdits(app, ctx.cur, res.edits, 'toggle-notag-on-current-align-row');
  toast(app, res.action === 'added' ? 'Added \\notag to the current row.' : 'Removed \\' + res.cmd + ' from the current row.');
  return true;
}

function runAuditStarred(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx && !hasFiles(app)) { toast(app, OPEN_FIRST); return false; }
  return openStarredEquationsAudit(app, ctx ? ctx.f : null);
}

// ---- 3. Portability, Unicode & Package Conflicts ----------------------------------------------

const scopeWord = (res) => (res.scope === 'selection' ? 'the selection' : 'the paragraph');

function runUnicode(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = convertUnicodeMathSymbolsEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!res.count) { toast(app, 'No Unicode math symbols to convert in ' + scopeWord(res) + '.'); return true; }
  commitEdits(app, ctx.cur, res.edits, 'convert-unicode-math-symbols-to-latex');
  toast(app, 'Converted ' + res.count + ' Unicode math symbol' + (res.count === 1 ? '' : 's') + ' to LaTeX in ' + scopeWord(res) + '.');
  return true;
}

function runMicro(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx && !hasFiles(app)) { toast(app, OPEN_FIRST); return false; }
  const f = ctx ? ctx.f : app.main;
  const src = app.src(f);
  if (typeof src !== 'string') { toast(app, OPEN_FIRST); return false; }
  const res = addMicrotypeHyperrefEdits(src);
  if (res.alreadyLoaded || !res.edits.length) { toast(app, 'microtype and hyperref are both already loaded.'); return true; }
  const cur = ctx ? ctx.cur : null;
  commitEdits(app, cur, res.edits.map((e) => ({ ...e, f })), 'add-missing-microtype-hyperref-setup');
  toast(app, 'Added ' + res.added.map((n) => '\\usepackage' + (n === 'hyperref' ? '[hidelinks]' : '') + '{' + n + '}') + ' before \\begin{document}.');
  return true;
}

function runAuditPort(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx && !hasFiles(app)) { toast(app, OPEN_FIRST); return false; }
  return openUnicodePackagesAudit(app, ctx ? ctx.f : null);
}

// ---- Command Registry (Tell Me only; zero keyboard chords, zero default chrome) -----------------

register([
  {
    id: 'insert-did-event-study-equation',
    name: 'Insert Difference-in-Differences / Event-Study Equation',
    title: 'Insert a numbered event-study equation Y_it = alpha_i + gamma_t + sum_{k != -1} beta_k 1[t - E_i = k] + X\'delta + eps_it with \\label{eq:event-study} at the caret',
    synonyms: ['DiD specification', 'Event study equation', 'Difference in differences scaffold'],
    when: hasFiles,
    run: (app, _args, at) => runDid(app, at),
  },
  {
    id: 'insert-potential-outcomes-identity',
    name: 'Insert Potential-Outcomes / ATE Identity',
    title: 'Insert tau_ATE = E[Y_i(1) - Y_i(0)] at the caret, wrapped in $...$ outside math mode',
    synonyms: ['ATE identity', 'Potential outcomes notation', 'Average treatment effect identity'],
    when: hasFiles,
    run: (app, _args, at) => runAte(app, at),
  },
  {
    id: 'audit-econometric-subscripts-and-errors',
    name: 'Audit Econometric Subscripts & Error Terms',
    title: 'Read-only audit of mixed \\epsilon/\\varepsilon or \\phi/\\varphi variants, unbraced multi-index subscripts like Y_it, and bare i.i.d. in math, with Jump buttons',
    synonyms: ['Mixed varepsilon audit', 'Unbraced subscript it', 'Bare i.i.d. in math'],
    when: hasFiles,
    run: (app, _args, at) => runAuditEcon(app, at),
  },
  {
    id: 'toggle-enclosing-equation-star',
    name: 'Toggle Numbered / Unnumbered Enclosing Equation',
    title: 'Toggle the enclosing equation, align, gather or multline environment between numbered and starred in one Undo step',
    synonyms: ['Equation star toggle', 'Unnumber enclosing equation', 'Star align gather multline'],
    when: hasFiles,
    run: (app, _args, at) => runToggleStar(app, at),
  },
  {
    id: 'toggle-notag-on-current-align-row',
    name: 'Toggle \\notag on Current Align / Gather Row',
    title: 'Add \\notag before the row break or \\end of the current align / gather row, or remove an existing \\notag / \\nonumber on that row',
    synonyms: ['Suppress row number', 'Row notag toggle', 'Unnumber current align row'],
    when: hasFiles,
    run: (app, _args, at) => runToggleNotag(app, at),
  },
  {
    id: 'audit-starred-equations-and-labels',
    name: 'Audit Starred Equations & Labels',
    title: 'Read-only audit of \\label inside starred math environments or \\[...\\], and of \\label on rows marked \\notag / \\nonumber, with Jump buttons',
    synonyms: ['Label in unnumbered equation', 'Notag row label audit', 'Starred equation labels'],
    when: hasFiles,
    run: (app, _args, at) => runAuditStarred(app, at),
  },
  {
    id: 'convert-unicode-math-symbols-to-latex',
    name: 'Convert Pasted Math Symbols to LaTeX Macros',
    title: 'Convert pasted Unicode math symbols (such as the less-or-equal, greater-or-equal, not-equal, arrow, infinity, Greek letters, sum and integral signs) in the selection or enclosing paragraph into LaTeX macros, skipping % comments',
    synonyms: ['Pasted math symbols', 'Greek letters to macros', 'Less-or-equal sign to LaTeX'],
    when: hasFiles,
    run: (app, _args, at) => runUnicode(app, at),
  },
  {
    id: 'add-missing-microtype-hyperref-setup',
    name: 'Add Missing microtype / hyperref Setup',
    title: 'Add \\usepackage{microtype} and \\usepackage[hidelinks]{hyperref} before \\begin{document}, skipping whichever is already loaded',
    synonyms: ['Missing microtype package', 'Missing hyperref package', 'Typography and links setup'],
    when: hasFiles,
    run: (app, _args, at) => runMicro(app, at),
  },
  {
    id: 'audit-unicode-and-deprecated-packages',
    name: 'Audit Pasted Characters & Deprecated Packages',
    title: 'Read-only audit of non-ASCII typographic and math characters (curly quotes, dashes, less-or-equal signs, non-breaking spaces) and deprecated packages (subfigure, subfig, epsfig, times, a4wide, ae), with Jump buttons',
    synonyms: ['Curly quote audit', 'Deprecated package check', 'Non-breaking space audit'],
    when: hasFiles,
    run: (app, _args, at) => runAuditPort(app, at),
  },
]);
