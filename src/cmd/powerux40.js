// Power-user UI/UX wave 40 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Table Column Flow (src/ui/tableflow.js):
//    - Swap Current Table Column with Next (or Previous on the last column)
//    - Toggle Booktabs Rules (\hline <-> \toprule/\midrule/\bottomrule)
//    - Align Table / Align Ampersands (&) Vertically
// 2. Math Operator Ergonomics (src/ui/mathops.js):
//    - Toggle Limits on Big Operator (plain -> \limits -> \nolimits -> plain)
//    - Swap Subscript and Superscript
//    - Insert Piecewise Function Block (cases)
// 3. Submission QA & Metadata (src/ui/submitqa.js):
//    - Audit Broken Internal References (modal)
//    - Toggle Draft Mode in \documentclass
//    - Insert Author ORCID & Affiliations Metadata Block
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { swapTableColumnsEdit, toggleBooktabsRulesEdit, alignAmpersandsEdit } from '../ui/tableflow.js';
import { toggleLimitsEdit, swapScriptsEdit, insertPiecewiseEdit } from '../ui/mathops.js';
import { openBrokenRefsModal, toggleDraftModeEdit, insertAuthorMetaEdit } from '../ui/submitqa.js';

const hasFiles = (app) => !!(app && app.files && app.files.size);

function adjustPos(pos, edits) {
  let delta = 0;
  for (const ed of edits) {
    if (ed.e <= pos) delta += ed.t.length - (ed.e - ed.s);
    else if (ed.s < pos && pos < ed.e) return ed.s + delta + ed.t.length;
  }
  return Math.max(0, pos + delta);
}

function commitEdits(app, cur, edits, kind, explicit) {
  const f = cur ? cur.f : (app.cur || app.main);
  const list = edits.filter((e) => e && !(e.s === e.e && !e.t)).map((e) => ({ f: e.f || f, s: e.s, e: e.e, t: e.t }));
  if (!list.length) return false;
  list.sort((x, y) => (x.f === y.f ? x.s - y.s : String(x.f).localeCompare(String(y.f))));
  const sameFile = list.filter((e) => e.f === f);
  const pos = explicit != null ? explicit : (cur ? adjustPos(cur.a, sameFile) : null);
  let next = null;
  if (cur && !cur.fromSource && pos != null) next = { f, p: pos, bias: -1 };
  app.closeGroup();
  app.commit(list, next, kind);
  app.closeGroup();
  if (cur && cur.fromSource && app.cm) {
    const doc = app.cm.getDoc();
    const n = doc.getValue().length;
    if (pos != null) doc.setCursor(doc.posFromIndex(Math.min(pos, n)));
    app.cm.focus();
  }
  return true;
}

function ctxOf(app, at) {
  const cur = activeCursor(app, at);
  if (!cur) return null;
  const src = app.src(cur.f);
  if (typeof src !== 'string') return null;
  return { cur, src };
}

function toast(app, msg) { if (app && app.toast) app.toast(msg); }

// ---- 1. Table Column Flow -------------------------------------------------------------------------

function runSwapColumns(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document and place the caret inside a multi-column table.'); return false; }
  const res = swapTableColumnsEdit(ctx.src, ctx.cur.a);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'swap-latex-table-columns');
  toast(app, 'Swapped columns ' + (res.col + 1) + ' and ' + (res.other + 1) + ' of the ' + res.name + (res.specChanged ? ' and updated its column spec.' : '.'));
  return true;
}

function runToggleBooktabs(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document and place the caret inside a table with rules.'); return false; }
  const res = toggleBooktabsRulesEdit(app, ctx.cur.f, ctx.cur.a);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'toggle-table-booktabs-rules');
  toast(app, res.mode === 'booktabs'
    ? 'Converted ' + res.count + ' \\hline rule' + (res.count === 1 ? '' : 's') + ' to booktabs rules' + (res.addPkgTo ? ' and added \\usepackage{booktabs}' + (res.addPkgTo !== ctx.cur.f ? ' in ' + res.addPkgTo : '') + '.' : '.')
    : 'Converted ' + res.count + ' booktabs rule' + (res.count === 1 ? '' : 's') + ' back to \\hline.');
  return true;
}

function runAlignAmpersands(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document and place the caret inside a table or align environment.'); return false; }
  const res = alignAmpersandsEdit(ctx.src, ctx.cur.a);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'align-latex-table-ampersands');
  toast(app, 'Aligned & separators across ' + res.rows + ' rows of the ' + res.name + '.');
  return true;
}

// ---- 2. Math Operator Ergonomics ------------------------------------------------------------------

function runToggleLimits(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document and place the caret on a big operator.'); return false; }
  const res = toggleLimitsEdit(ctx.src, ctx.cur.a);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'toggle-limits-on-operator');
  toast(app, '\\' + res.op + ': ' + res.from + ' \u2192 ' + res.to + '.');
  return true;
}

function runSwapScripts(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document and place the caret on a subscript/superscript pair.'); return false; }
  const res = swapScriptsEdit(ctx.src, ctx.cur.a);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'swap-subscript-superscript');
  toast(app, 'Swapped the subscript and superscript.');
  return true;
}

function runInsertPiecewise(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document and place the caret where the piecewise function should go.'); return false; }
  const res = insertPiecewiseEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'insert-piecewise-function-block', res.caret);
  toast(app, 'Inserted a piecewise \\begin{cases} block' + (res.inMath ? '' : ' in an equation') + (res.addedAmsmath ? ' and added \\usepackage{amsmath}.' : '.'));
  return true;
}

// ---- 3. Submission QA & Metadata ------------------------------------------------------------------

function preambleFile(app, at) {
  const ctx = ctxOf(app, at);
  const cands = [];
  if (ctx) cands.push(ctx.cur.f);
  if (app.main) cands.push(app.main);
  for (const f of cands) {
    const s = app.src(f);
    if (typeof s === 'string' && /\\documentclass(?![A-Za-z@])/.test(s)) return { f, src: s, cur: ctx && ctx.cur.f === f ? ctx.cur : null };
  }
  return null;
}

function runToggleDraft(app, at) {
  if (!hasFiles(app)) { toast(app, 'Open a document first.'); return false; }
  const t = preambleFile(app, at);
  if (!t) { toast(app, 'No \\documentclass found in this document.'); return false; }
  const res = toggleDraftModeEdit(t.src);
  if (res.error) { toast(app, res.error); return false; }
  const cur = t.cur || { f: t.f, a: 0, b: 0, fromSource: false };
  commitEdits(app, cur, res.edits.map((e) => ({ ...e, f: t.f })), 'toggle-draft-mode-documentclass', t.cur ? undefined : null);
  toast(app, res.enabled ? 'Enabled draft mode (\\documentclass[draft]).' : 'Disabled draft mode in \\documentclass.');
  return true;
}

function runInsertAuthorMeta(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document first.'); return false; }
  const res = insertAuthorMetaEdit(ctx.src, ctx.cur.a);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'insert-author-orcid-and-affiliations', res.caret);
  toast(app, (res.mode === 'caret' ? 'Inserted the author/ORCID block at the caret' : 'Inserted the author/ORCID block before \\begin{document}')
    + (res.addedDate ? ' with \\date{\\today}.' : ' (\\date already present).'));
  return true;
}

// ---- Command Registry (Tell Me / Alt+Q only: zero new keyboard shortcuts) -----------------------

register([
  {
    id: 'swap-latex-table-columns',
    name: 'Swap Current Table Column with Next (or Previous)',
    title: 'Swap the table column at the caret with the column to its right (or to its left on the last column) across every row, updating the column spec',
    synonyms: ['Swap Table Columns', 'Swap LaTeX Table Columns', 'Exchange Table Columns'],
    when: hasFiles,
    run: (app, _args, at) => runSwapColumns(app, at),
  },
  {
    id: 'toggle-table-booktabs-rules',
    name: 'Toggle Rules: \\hline \u2194 Booktabs (\\toprule / \\midrule / \\bottomrule)',
    title: 'Convert the \\hline rules of the enclosing table to \\toprule, \\midrule and \\bottomrule (adding \\usepackage{booktabs}), or booktabs rules back to \\hline',
    synonyms: ['Toggle Booktabs Rules', 'Hline to Booktabs', 'Booktabs to Hline'],
    when: hasFiles,
    run: (app, _args, at) => runToggleBooktabs(app, at),
  },
  {
    id: 'align-latex-table-ampersands',
    name: 'Align Table / Align Ampersands (&) Vertically',
    title: 'Pad cells of the enclosing table or align environment so every & separator lines up vertically',
    synonyms: ['Align Ampersands', 'Align Table Columns Source', 'Line Up Ampersands'],
    when: hasFiles,
    run: (app, _args, at) => runAlignAmpersands(app, at),
  },
  {
    id: 'toggle-limits-on-operator',
    name: 'Toggle Limits on Big Operator (\\limits / \\nolimits)',
    title: 'Cycle the big operator at the caret through plain, \\limits and \\nolimits',
    synonyms: ['Toggle Limits', 'Operator Limits', 'Add Limits to Sum'],
    when: hasFiles,
    run: (app, _args, at) => runToggleLimits(app, at),
  },
  {
    id: 'swap-subscript-superscript',
    name: 'Swap Subscript and Superscript Order',
    title: 'Swap the order of the subscript and superscript on the math token at the caret (_{a}^{b} \u2194 ^{b}_{a})',
    synonyms: ['Swap Subscript Superscript', 'Swap Sub and Super', 'Reverse Scripts'],
    when: hasFiles,
    run: (app, _args, at) => runSwapScripts(app, at),
  },
  {
    id: 'insert-piecewise-function-block',
    name: 'Insert Piecewise Function Block (cases)',
    title: 'Insert f(x) = \\begin{cases} ... \\end{cases}, wrapped in an equation outside math, adding \\usepackage{amsmath} if missing',
    synonyms: ['Insert Piecewise Function', 'Piecewise Function Block', 'Insert Piecewise Cases'],
    when: hasFiles,
    run: (app, _args, at) => runInsertPiecewise(app, at),
  },
  {
    id: 'audit-broken-internal-refs',
    name: 'Audit Broken Internal References (Undefined \\ref / \\cref Keys)',
    title: 'List \\ref, \\eqref, \\cref, \\pageref and similar keys across the project that have no \\label, with file:line and Jump buttons',
    synonyms: ['Broken Internal Refs', 'Undefined References Audit', 'Find Broken Refs'],
    when: hasFiles,
    run: (app) => openBrokenRefsModal(app),
  },
  {
    id: 'toggle-draft-mode-documentclass',
    name: 'Toggle Draft Mode in \\documentclass (draft Option)',
    title: 'Add or remove the draft option of \\documentclass[...]',
    synonyms: ['Toggle Draft Mode', 'Documentclass Draft', 'Draft Mode Toggle'],
    when: hasFiles,
    run: (app, _args, at) => runToggleDraft(app, at),
  },
  {
    id: 'insert-author-orcid-and-affiliations',
    name: 'Insert Author ORCID & Affiliations Metadata Block',
    title: 'Insert \\author{...\\thanks{Affiliation. ORCID: ...}} and \\date{\\today} before \\begin{document} (at the caret if \\author already exists)',
    synonyms: ['Insert ORCID', 'Author Affiliations Block', 'Author Metadata'],
    when: hasFiles,
    run: (app, _args, at) => runInsertAuthorMeta(app, at),
  },
]);

export const methods = {};
