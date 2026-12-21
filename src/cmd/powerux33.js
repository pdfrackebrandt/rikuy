// Power-user UI/UX wave 33 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Math & Display Equation Power:
//    - Split Math Row at Caret (align / equation)
//    - Toggle \nonumber on Current Math Row
//    - Toggle Inline Math / Display Equation at Caret
// 2. Cross-Reference & Citation Polish:
//    - Convert \ref / \eqref to \cref / \Cref
//    - Find Duplicate \label{...} Definitions
//    - Rename \label{...} and All References
// 3. Preamble & Package Hygiene:
//    - Audit Preamble \usepackage Dependencies
//    - Sort & Deduplicate Preamble \usepackage Lines
//    - Insert microtype + hyperref Preamble Setup
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { hasPackage, usePackage, preambleEnd } from '../preamble.js';
import { activeCursor } from '../ui/tableio.js';
import {
  splitMathRowEdits, toggleEquationNumberRowEdits, toggleInlineDisplayMathEdits,
} from '../ui/mathstruct.js';
import {
  convertRefToCleverefEdits, openDuplicateLabelsModal, openRenameLabelModal,
} from '../ui/refpolish.js';
import {
  openPreambleAuditModal, sortPreamblePackagesEdits, insertMicrotypeHyperrefEdits,
} from '../ui/preamblepower.js';

const hasFiles = (app) => !!(app && app.files && app.files.size);

function adjustPos(pos, edits) {
  let delta = 0;
  for (const ed of [...edits].sort((x, y) => x.s - y.s)) {
    if (ed.e <= pos) delta += ed.t.length - (ed.e - ed.s);
    else if (ed.s < pos && pos < ed.e) return ed.s + delta + ed.t.length;
  }
  return Math.max(0, pos + delta);
}

function activeFileAndCursor(app, at) {
  const cur = activeCursor(app, at);
  const f = cur ? cur.f : (app.cur || app.main);
  if (!f || typeof app.src(f) !== 'string') return null;
  return { f, cur, src: app.src(f) };
}

function packageAddEdits(app, f, src, pkg) {
  const mainF = preambleEnd(src) >= 0 ? f : app.main;
  const mainSrc = mainF ? (app.src(mainF) || '') : '';
  if (!mainF || preambleEnd(mainSrc) < 0 || hasPackage(mainSrc, pkg)) return [];
  return usePackage(mainSrc, pkg).map((e) => ({ f: mainF, ...e }));
}

function commitFileEdits(app, cur, fileEdits, kind, explicitPos, bodyEdits) {
  const f = cur ? cur.f : (app.cur || app.main);
  const sameFile = fileEdits.filter((e) => e.f === f).map((e) => ({ s: e.s, e: e.e, t: e.t }));
  const bodySet = new Set(bodyEdits || []);
  const otherSameFile = fileEdits.filter((e) => e.f === f && !bodySet.has(e)).map((e) => ({ s: e.s, e: e.e, t: e.t }));
  const pos = explicitPos != null
    ? adjustPos(explicitPos, otherSameFile)
    : (cur ? adjustPos(cur.a, sameFile) : null);
  const nextCaret = cur && !cur.fromSource && pos != null ? { f, p: pos, bias: 1 } : null;
  app.closeGroup();
  app.commit(fileEdits, nextCaret, kind);
  app.closeGroup();
  if (cur && cur.fromSource && app.cm && pos != null) {
    const doc = app.cm.getDoc();
    doc.setCursor(doc.posFromIndex(Math.min(pos, doc.getValue().length)));
    app.cm.focus();
  }
}

// ---- 1. Math & Display Equation Power ----------------------------------------------------------

function runSplitAlignAtCaret(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx || !ctx.cur) { app.toast('Place the caret inside a math environment first.'); return false; }
  const res = splitMathRowEdits(ctx.src, ctx.cur.a);
  if (res.why) { app.toast(res.why); return false; }
  const pkgEdits = res.needsAmsmath ? packageAddEdits(app, ctx.f, ctx.src, 'amsmath') : [];
  const bodyEdits = res.edits.map((e) => ({ f: ctx.f, ...e }));
  const allEdits = [...pkgEdits, ...bodyEdits];
  commitFileEdits(app, ctx.cur, allEdits, 'split-align-at-caret', res.caretPos, bodyEdits);
  app.toast(res.upgraded
    ? 'Upgraded equation to ' + res.envName + ' and split row.'
    : 'Split ' + res.envName + ' row at caret.');
  return true;
}

function runToggleEquationNumberRow(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx || !ctx.cur) { app.toast('Place the caret inside a numbered math environment first.'); return false; }
  const res = toggleEquationNumberRowEdits(ctx.src, ctx.cur.a);
  if (res.why) { app.toast(res.why); return false; }
  const edits = res.edits.map((e) => ({ f: ctx.f, ...e }));
  commitFileEdits(app, ctx.cur, edits, 'toggle-equation-number-row', null, edits);
  app.toast(res.action === 'added'
    ? 'Added \\nonumber to current ' + res.envName + ' row.'
    : 'Removed \\nonumber from current ' + res.envName + ' row.');
  return true;
}

function runExtractInlineMathToDisplay(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx || !ctx.cur) { app.toast('Place the caret inside math first.'); return false; }
  const res = toggleInlineDisplayMathEdits(ctx.src, ctx.cur.a);
  if (res.why) { app.toast(res.why); return false; }
  const edits = res.edits.map((e) => ({ f: ctx.f, ...e }));
  commitFileEdits(app, ctx.cur, edits, 'extract-inline-math-to-display', res.caretPos, edits);
  app.toast(res.action === 'to-display'
    ? 'Converted inline math to display equation.'
    : 'Demoted display equation to inline math.');
  return true;
}

// ---- 2. Cross-Reference & Citation Polish ------------------------------------------------------

function runConvertRefToCleveref(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx) { app.toast('Open a document first.'); return false; }
  const hasSel = ctx.cur && ctx.cur.b > ctx.cur.a;
  const res = convertRefToCleverefEdits(ctx.src, hasSel ? ctx.cur.a : null, hasSel ? ctx.cur.b : null);
  if (!res.count) {
    app.toast('No \\ref or \\eqref references found to convert.');
    return false;
  }
  const pkgEdits = packageAddEdits(app, ctx.f, ctx.src, 'cleveref');
  const bodyEdits = res.edits.map((e) => ({ f: ctx.f, ...e }));
  const allEdits = [...pkgEdits, ...bodyEdits];
  commitFileEdits(app, ctx.cur, allEdits, 'convert-ref-to-cleveref', null, bodyEdits);
  app.toast(
    'Converted ' + res.count + ' reference' + (res.count === 1 ? '' : 's') +
    ' to \\cref/\\Cref' + (res.scoped ? ' in selection' : '') +
    (pkgEdits.length ? ' (added \\usepackage{cleveref}).' : '.'),
  );
  return true;
}

function runAuditDuplicateLabels(app) {
  if (!hasFiles(app)) { app.toast('Open a document first.'); return false; }
  return openDuplicateLabelsModal(app);
}

function runRenameLabelAndRefs(app, at) {
  if (!hasFiles(app)) { app.toast('Open a document first.'); return false; }
  const cur = activeCursor(app, at);
  return openRenameLabelModal(app, cur);
}

// ---- 3. Preamble & Package Hygiene -------------------------------------------------------------

function preambleFile(app, at) {
  const cur = activeCursor(app, at);
  const f = cur ? cur.f : (app.cur || app.main);
  if (f && typeof app.src(f) === 'string' && preambleEnd(app.src(f)) >= 0) return { f, cur, src: app.src(f) };
  if (app.main && typeof app.src(app.main) === 'string') return { f: app.main, cur, src: app.src(app.main) };
  if (f && typeof app.src(f) === 'string') return { f, cur, src: app.src(f) };
  return null;
}

function runAuditPreamblePackages(app, at) {
  if (!hasFiles(app)) { app.toast('Open a document first.'); return false; }
  const ctx = preambleFile(app, at);
  if (!ctx) { app.toast('Open a document first.'); return false; }
  return openPreambleAuditModal(app, ctx.f);
}

function runSortPreamblePackages(app, at) {
  if (!hasFiles(app)) { app.toast('Open a document first.'); return false; }
  const ctx = preambleFile(app, at);
  if (!ctx) { app.toast('Open a document first.'); return false; }
  const res = sortPreamblePackagesEdits(ctx.src);
  if (!res.edits.length) {
    app.toast('Preamble packages are already sorted and deduplicated.');
    return false;
  }
  const edits = res.edits.map((e) => ({ f: ctx.f, ...e }));
  commitFileEdits(app, ctx.cur, edits, 'sort-dedup-preamble-packages', null, edits);
  app.toast(
    'Sorted preamble packages' +
    (res.removedDuplicates ? ' (removed ' + res.removedDuplicates + ' duplicate' + (res.removedDuplicates === 1 ? '' : 's') + ').' : '.'),
  );
  return true;
}

function runInsertMicrotypeAndHyperref(app, at) {
  if (!hasFiles(app)) { app.toast('Open a document first.'); return false; }
  const ctx = preambleFile(app, at);
  if (!ctx) { app.toast('Open a document first.'); return false; }
  const res = insertMicrotypeHyperrefEdits(ctx.src);
  if (res.alreadyLoaded) {
    app.toast('Both microtype and hyperref are already loaded.');
    return false;
  }
  const edits = res.edits.map((e) => ({ f: ctx.f, ...e }));
  commitFileEdits(app, ctx.cur, edits, 'insert-microtype-and-hyperref-setup', null, edits);
  app.toast('Inserted preamble setup for ' + res.added.join(' and ') + '.');
  return true;
}

// ---- Command Registry (Tell Me / Alt+Q only, zero new global shortcuts) ------------------------

register([
  {
    id: 'split-align-at-caret',
    name: 'Split Math Row at Caret (align / equation)',
    title: 'Split the current align/gather/multline row at the caret with \\\\ (adding & in align), or upgrade equation to align and split',
    synonyms: ['Split Math Row', 'Split Align Row', 'Break Equation Line', 'Upgrade Equation to Align'],
    when: hasFiles,
    run: (app, _args, at) => runSplitAlignAtCaret(app, at),
  },
  {
    id: 'toggle-equation-number-row',
    name: 'Toggle \\nonumber on Current Math Row',
    title: 'Toggle \\nonumber on the current row of a numbered multi-line math environment (align, gather, eqnarray, flalign, alignat)',
    synonyms: ['Toggle Nonumber', 'Suppress Equation Number', 'Unnumber Math Row', 'Toggle Notag'],
    when: hasFiles,
    run: (app, _args, at) => runToggleEquationNumberRow(app, at),
  },
  {
    id: 'extract-inline-math-to-display',
    name: 'Toggle Inline Math / Display Equation at Caret',
    title: 'Convert inline math ($...$ or \\(...\\)) at the caret to a display equation block, or demote a single-line equation / \\[...\\] back to inline math',
    synonyms: ['Inline to Display Math', 'Display to Inline Math', 'Extract Inline Math', 'Promote Inline Math'],
    when: hasFiles,
    run: (app, _args, at) => runExtractInlineMathToDisplay(app, at),
  },
  {
    id: 'convert-ref-to-cleveref',
    name: 'Convert \\ref / \\eqref to \\cref / \\Cref',
    title: 'Convert prefixed and bare \\ref / \\eqref references to \\cref / \\Cref across the selection or document body',
    synonyms: ['Convert to Cleveref', 'Ref to Cref', 'Eqref to Cref', 'Cleveref Converter'],
    when: hasFiles,
    run: (app, _args, at) => runConvertRefToCleveref(app, at),
  },
  {
    id: 'audit-duplicate-labels',
    name: 'Find Duplicate \\label{...} Definitions',
    title: 'Scan the document and project files for duplicate \\label{...} keys and jump to each definition',
    synonyms: ['Duplicate Labels', 'Find Duplicate Labels', 'Audit Duplicate Labels', 'Repeated Label Keys'],
    when: hasFiles,
    run: (app) => runAuditDuplicateLabels(app),
  },
  {
    id: 'rename-label-and-refs',
    name: 'Rename \\label{...} and All References',
    title: 'Rename the \\label{...} or reference key at the caret and update every matching \\label and \\ref/\\eqref/\\cref occurrence in one Undo step',
    synonyms: ['Rename Label', 'Rename Label and References', 'Refactor Label Key'],
    when: hasFiles,
    run: (app, _args, at) => runRenameLabelAndRefs(app, at),
  },
  {
    id: 'audit-preamble-packages',
    name: 'Audit Preamble \\usepackage Dependencies',
    title: 'List preamble packages with line numbers and flag duplicate loads and package ordering hazards (e.g. hyperref / cleveref)',
    synonyms: ['Audit Packages', 'Preamble Package Audit', 'Check Package Order', 'Duplicate Packages'],
    when: hasFiles,
    run: (app, _args, at) => runAuditPreamblePackages(app, at),
  },
  {
    id: 'sort-dedup-preamble-packages',
    name: 'Sort & Deduplicate Preamble \\usepackage Lines',
    title: 'Deduplicate identical \\usepackage lines and sort contiguous preamble package blocks alphabetically while keeping hyperref, bookmark, and cleveref last',
    synonyms: ['Sort Packages', 'Deduplicate Packages', 'Organize Preamble Packages', 'Alphabetize Usepackage'],
    when: hasFiles,
    run: (app, _args, at) => runSortPreamblePackages(app, at),
  },
  {
    id: 'insert-microtype-and-hyperref-setup',
    name: 'Insert microtype + hyperref Preamble Setup',
    title: 'Insert \\usepackage{microtype} and/or \\usepackage[hidelinks]{hyperref} before \\begin{document}, skipping any package already loaded',
    synonyms: ['Insert Microtype Hyperref', 'Add Microtype and Hyperref', 'Preamble Microtype Hyperref'],
    when: hasFiles,
    run: (app, _args, at) => runInsertMicrotypeAndHyperref(app, at),
  },
]);

export const methods = {};
