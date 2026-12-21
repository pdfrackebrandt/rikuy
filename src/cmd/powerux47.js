// Power-user UI/UX wave 47 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Custom Macros & Preamble Definitions (src/ui/macroergo.js):
//    - Extract Selection to \newcommand
//    - Expand Custom \newcommand at Caret
//    - Audit Custom Macros & Usage (read-only)
// 2. Cross-References & Label Hygiene (src/ui/refhygiene.js):
//    - Upgrade \ref / \eqref to \cref / \Cref
//    - Fix Non-Breaking Spaces Before \ref & \cite
//    - Audit Label Naming Conventions (read-only)
// 3. Beamer Presentation Polish (src/ui/slidepolish.js):
//    - Insert Beamer Frame Scaffold
//    - Toggle [fragile] Option on Enclosing Frame
//    - Audit Beamer Frames & Slide Density (read-only)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { extractSelectionToNewcommandEdits, expandNewcommandAtCaretEdits, openCustomMacrosAudit } from '../ui/macroergo.js';
import { upgradeRefToCleverefEdits, nonbreakingSpaceBeforeRefsEdits, openLabelNamingAudit } from '../ui/refhygiene.js';
import { insertBeamerFrameScaffoldEdits, toggleBeamerFragileEdits, openBeamerDensityAudit } from '../ui/slidepolish.js';

const hasFiles = (app) => !!(app && app.files && app.files.size);
const OPEN_FIRST = 'Open a document first.';
function toast(app, msg) { if (app && app.toast) app.toast(msg); }
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);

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
  const list = edits
    .filter((e) => e && !(e.s === e.e && !e.t))
    .map((e) => ({ f: e.main ? app.main : (e.f || f), s: e.s, e: e.e, t: e.t }));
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

// ---- 1. Custom Macros & Preamble Definitions ----------------------------------------------------

function runExtractNewcommand(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const mainSrc = app.src(app.main);
  if (typeof mainSrc !== 'string') { toast(app, OPEN_FIRST); return false; }
  const a = Math.min(ctx.cur.a, ctx.cur.b);
  const b = Math.max(ctx.cur.a, ctx.cur.b);
  const r = extractSelectionToNewcommandEdits(mainSrc, ctx.src, ctx.f === app.main, a, b);
  if (r.error === 'no-selection') { toast(app, 'Select text or LaTeX to extract into a \\newcommand.'); return false; }
  if (r.error === 'no-preamble') { toast(app, 'No preamble (\\begin{document}) found to insert \\newcommand.'); return false; }
  if (r.error === 'in-preamble') { toast(app, 'Select content in the document body to extract into a \\newcommand.'); return false; }
  commitEdits(app, ctx.cur, r.edits, 'extract-selection-to-newcommand', null, r.sel);
  toast(app, 'Extracted selection to \\newcommand{\\' + r.name + '}.');
  return true;
}

function runExpandNewcommand(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const mainSrc = app.src(app.main);
  if (typeof mainSrc !== 'string') { toast(app, OPEN_FIRST); return false; }
  const pos = Math.min(ctx.cur.a, ctx.cur.b);
  const r = expandNewcommandAtCaretEdits(mainSrc, ctx.src, ctx.f === app.main, pos);
  if (r.error === 'no-preamble') { toast(app, 'No preamble (\\begin{document}) found.'); return false; }
  if (r.error === 'in-preamble') { toast(app, 'Place the caret on a macro usage in the document body.'); return false; }
  if (r.error === 'no-macro') { toast(app, 'Place the caret on a custom macro (e.g. \\mycmd) to expand it.'); return false; }
  if (r.error === 'not-custom') { toast(app, '\\' + r.name + ' is not defined as a custom macro in the preamble.'); return false; }
  if (r.error === 'has-args') { toast(app, 'Cannot expand \\' + r.name + ': macros with arguments ([' + r.argCount + ']) are skipped.'); return false; }
  commitEdits(app, ctx.cur, r.edits, 'expand-newcommand-at-caret', r.pos);
  toast(app, 'Expanded \\' + r.name + '.');
  return true;
}

// ---- 2. Cross-References & Label Hygiene --------------------------------------------------------

function runUpgradeCleveref(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const mainSrc = app.src(app.main);
  if (typeof mainSrc !== 'string') { toast(app, OPEN_FIRST); return false; }
  const a = Math.min(ctx.cur.a, ctx.cur.b);
  const b = Math.max(ctx.cur.a, ctx.cur.b);
  const r = upgradeRefToCleverefEdits(mainSrc, ctx.src, ctx.f === app.main, a, b);
  if (!r.count) { toast(app, 'References are already clean (no \\ref / \\eqref patterns to upgrade).'); return true; }
  commitEdits(app, ctx.cur, r.edits, 'upgrade-ref-to-cleveref');
  toast(app, 'Upgraded ' + plural(r.count, 'reference', 'references') + ' to \\cref / \\Cref' + (r.addedPkg ? ' (added \\usepackage{cleveref})' : '') + '.');
  return true;
}

function runFixNbspRefs(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const a = Math.min(ctx.cur.a, ctx.cur.b);
  const b = Math.max(ctx.cur.a, ctx.cur.b);
  const r = nonbreakingSpaceBeforeRefsEdits(ctx.src, a, b);
  if (!r.count) { toast(app, 'Non-breaking spaces before \\ref & \\cite are already clean.'); return true; }
  commitEdits(app, ctx.cur, r.edits, 'insert-nonbreaking-space-before-refs');
  toast(app, 'Inserted ' + plural(r.count, 'non-breaking space', 'non-breaking spaces') + ' before \\ref / \\cite.');
  return true;
}

function runLabelAudit(app, at) {
  const cur = activeCursor(app, at);
  return openLabelNamingAudit(app, cur ? cur.f : app.main);
}

// ---- 3. Beamer Presentation Polish --------------------------------------------------------------

function runInsertBeamerFrame(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const a = Math.min(ctx.cur.a, ctx.cur.b);
  const b = Math.max(ctx.cur.a, ctx.cur.b);
  const r = insertBeamerFrameScaffoldEdits(ctx.src, a, b);
  commitEdits(app, ctx.cur, r.edits, 'insert-beamer-frame-scaffold', null, r.sel);
  toast(app, r.wrapped ? 'Wrapped selection in a Beamer frame.' : 'Inserted Beamer frame scaffold.');
  return true;
}

function runToggleBeamerFragile(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const pos = Math.min(ctx.cur.a, ctx.cur.b);
  const r = toggleBeamerFragileEdits(ctx.src, pos);
  if (r.error === 'no-frame') { toast(app, 'Place the caret inside a \\begin{frame} ... \\end{frame} block.'); return false; }
  commitEdits(app, ctx.cur, r.edits, 'toggle-beamer-fragile-option');
  toast(app, r.added ? 'Added [fragile] option to frame.' : 'Removed [fragile] option from frame.');
  return true;
}

function runBeamerAudit(app, at) {
  const cur = activeCursor(app, at);
  return openBeamerDensityAudit(app, cur ? cur.f : app.main);
}

register([
  {
    id: 'extract-selection-to-newcommand',
    name: 'Extract Selection to \\newcommand',
    title: 'Define a unique \\newcommand in the preamble from the current selection and replace the selection with the new macro',
    synonyms: ['Extract Macro', 'Newcommand from Selection', 'Create Macro', 'Factor Out Macro'],
    when: hasFiles,
    run: (app, _args, at) => runExtractNewcommand(app, at),
  },
  {
    id: 'expand-newcommand-at-caret',
    name: 'Expand Custom \\newcommand at Caret',
    title: 'Replace a zero-argument custom preamble macro at the caret with its definition body',
    synonyms: ['Inline Macro', 'Expand Macro', 'Unfold Newcommand', 'Substitute Macro'],
    when: hasFiles,
    run: (app, _args, at) => runExpandNewcommand(app, at),
  },
  {
    id: 'audit-custom-macros-and-usage',
    name: 'Audit Custom Macros & Usage',
    title: 'Inspect all preamble \\newcommand, \\renewcommand, \\providecommand, and \\DeclareMathOperator definitions, usage counts, unused macros, and duplicates (read-only)',
    synonyms: ['Macro Audit', 'Unused Macros', 'Preamble Macros', 'Custom Commands Report'],
    when: hasFiles,
    run: (app) => openCustomMacrosAudit(app),
  },
  {
    id: 'upgrade-ref-to-cleveref',
    name: 'Upgrade \\ref / \\eqref to \\cref / \\Cref',
    title: 'Convert Figure~\\ref{...}, Table~\\ref{...}, Equation~\\eqref{...}, etc. to \\cref / \\Cref and load cleveref after hyperref if missing',
    synonyms: ['Convert to Cleveref', 'Cleveref Upgrade', 'Smart References', 'cref Cref'],
    when: hasFiles,
    run: (app, _args, at) => runUpgradeCleveref(app, at),
  },
  {
    id: 'insert-nonbreaking-space-before-refs',
    name: 'Fix Non-Breaking Spaces Before \\ref & \\cite',
    title: 'Replace plain spaces with ~ before \\ref, \\eqref, \\cref, \\autoref, and \\cite commands in prose',
    synonyms: ['Tilde Before Ref', 'Nonbreaking Space Ref', 'Fix Ref Spacing', 'Tilde Before Cite'],
    when: hasFiles,
    run: (app, _args, at) => runFixNbspRefs(app, at),
  },
  {
    id: 'audit-label-naming-conventions',
    name: 'Audit Label Naming Conventions',
    title: 'Check every \\label{...} prefix against its enclosing heading, figure, table, equation, theorem, or algorithm context and flag duplicates (read-only)',
    synonyms: ['Label Prefix Audit', 'Check Label Prefixes', 'Label Hygiene', 'Duplicate Labels'],
    when: hasFiles,
    run: (app, _args, at) => runLabelAudit(app, at),
  },
  {
    id: 'insert-beamer-frame-scaffold',
    name: 'Insert Beamer Frame Scaffold',
    title: 'Insert a \\begin{frame}[t]{Frame Title} block (wrapping selection if present) and select the frame title',
    synonyms: ['New Beamer Slide', 'Beamer Frame Template', 'Add Slide Frame', 'Frame Scaffold'],
    when: hasFiles,
    run: (app, _args, at) => runInsertBeamerFrame(app, at),
  },
  {
    id: 'toggle-beamer-fragile-option',
    name: 'Toggle [fragile] Option on Enclosing Frame',
    title: 'Add or remove the fragile option on the enclosing Beamer \\begin{frame}[...]',
    synonyms: ['Beamer Fragile', 'Fragile Frame Toggle', 'Slide Fragile Option'],
    when: hasFiles,
    run: (app, _args, at) => runToggleBeamerFragile(app, at),
  },
  {
    id: 'audit-beamer-frames-and-density',
    name: 'Audit Beamer Frames & Slide Density',
    title: 'List every Beamer frame with word count and item count, flagging overcrowded slides and code frames missing [fragile] (read-only)',
    synonyms: ['Beamer Audit', 'Slide Density Check', 'Overcrowded Slides', 'Fragile Frame Audit'],
    when: hasFiles,
    run: (app, _args, at) => runBeamerAudit(app, at),
  },
]);

export const methods = {};
