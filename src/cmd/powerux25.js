// Power-user UI/UX wave 25 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Reference & Citation Tie-Up:
//    - Normalize ~ Before References & Citations (Document)
//    - Normalize Equation References to \eqref (Document)
//    - Jump to Next Undefined Reference or Citation
// 2. Manuscript Submission Modes & Layout:
//    - Toggle Blind / Anonymized Submission Mode
//    - Toggle \documentclass draft Option
//    - Insert Side-by-Side minipage Layout
//    - Convert Enclosing Figure to Side-by-Side subfigures
// 3. Preamble Hygiene:
//    - Remove Unused Custom Macros in Preamble
//    - Copy Preamble to Clipboard
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { hasPackage, usePackage, preambleEnd, eolOf } from '../preamble.js';
import { activeCursor } from '../ui/tableio.js';
import {
  normalizeRefTiesEdits, normalizeEqrefEdits,
  findUndefinedRefsAndCites, pickNextUndefined,
} from '../ui/refpower.js';
import {
  toggleBlindModeEdit, toggleDocumentclassDraftEdit,
  buildMinipageBlock, convertFigureToSubfiguresEdit,
} from '../ui/subprep.js';
import {
  removeUnusedMacrosEdit, extractPreamble, writeClipboard,
} from '../ui/preambleclean.js';

const hasFiles = (app) => !!(app && app.files && app.files.size);

function adjustPos(pos, edits) {
  let delta = 0;
  for (const ed of edits) {
    if (ed.e <= pos) delta += ed.t.length - (ed.e - ed.s);
    else if (ed.s < pos && pos < ed.e) return ed.s + delta + ed.t.length;
  }
  return Math.max(0, pos + delta);
}

function commitFileEdits(app, cur, fileEdits, kind, explicitPos) {
  const f = cur ? cur.f : (app.cur || app.main);
  const sameFile = fileEdits.filter((e) => e.f === f).map((e) => ({ s: e.s, e: e.e, t: e.t }));
  const pos = explicitPos != null ? explicitPos : (cur ? adjustPos(cur.a, sameFile) : null);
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

function activeFileAndCursor(app, at) {
  const cur = activeCursor(app, at);
  const f = cur ? cur.f : (app.cur || app.main);
  if (!f || typeof app.src(f) !== 'string') return null;
  return { f, cur, src: app.src(f) };
}

// ---- 1. Reference & Citation Tie-Up ------------------------------------------------------------

function runNormalizeRefTies(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx) { app.toast('Open a document first.'); return false; }
  const { edits, count } = normalizeRefTiesEdits(ctx.src);
  if (!count) {
    app.toast('Already clean — all references and citations have non-breaking ties.');
    return false;
  }
  commitFileEdits(app, ctx.cur, edits.map((e) => ({ f: ctx.f, ...e })), 'normalize-ref-ties');
  app.toast('Normalized ' + count + ' non-breaking tie' + (count === 1 ? '' : 's') + ' before references/citations.');
  return true;
}

function runNormalizeEqref(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx) { app.toast('Open a document first.'); return false; }
  const { edits, count } = normalizeEqrefEdits(ctx.src);
  if (!count) { app.toast('No equation references to normalize.'); return false; }
  const fileEdits = [];
  const mainF = preambleEnd(ctx.src) >= 0 ? ctx.f : app.main;
  const mainSrc = mainF ? (app.src(mainF) || '') : '';
  if (mainF && preambleEnd(mainSrc) >= 0 && !hasPackage(mainSrc, 'amsmath')) {
    for (const ed of usePackage(mainSrc, 'amsmath')) fileEdits.push({ f: mainF, ...ed });
  }
  for (const ed of edits) fileEdits.push({ f: ctx.f, ...ed });
  commitFileEdits(app, ctx.cur, fileEdits, 'normalize-eqref');
  app.toast('Normalized ' + count + ' equation reference' + (count === 1 ? '' : 's') + ' to \\eqref.');
  return true;
}

function runJumpNextUndefinedRef(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx) { app.toast('Open a document first.'); return false; }
  const items = findUndefinedRefsAndCites(app, ctx.f);
  if (!items.length) {
    app.toast('All references and citations resolved.');
    return false;
  }
  const caretPos = ctx.cur ? ctx.cur.a : -1;
  const pick = pickNextUndefined(items, ctx.f, caretPos);
  if (!pick) {
    app.toast('All references and citations resolved.');
    return false;
  }
  const target = pick.item;
  if (app.jumpHistory && ctx.cur) {
    app.jumpHistory.record({ f: ctx.cur.f, p: ctx.cur.a });
  }
  if (ctx.cur && ctx.cur.fromSource && app.cm) {
    if (target.f !== app.srcFile && app.showSrcFile) app.showSrcFile(target.f);
    const doc = app.cm.getDoc();
    doc.setCursor(doc.posFromIndex(Math.min(target.s, doc.getValue().length)));
    app.cm.focus();
  }
  app.restoreCaret({ f: target.f, p: target.s, bias: 1 }, true);
  app.goTo(target.f, target.s);
  if (app.scrollToCaret) app.scrollToCaret();
  app.toast('Undefined \\' + target.cmd + '{' + target.key + '} (' + pick.index + ' of ' + pick.total + ').');
  return true;
}

// ---- 2. Manuscript Submission Modes & Layout ---------------------------------------------------

function runToggleBlindMode(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx) { app.toast('Open a document first.'); return false; }
  let targetF = ctx.f;
  let targetSrc = ctx.src;
  let res = toggleBlindModeEdit(targetSrc);
  if ((!res || res.noMatch) && app.main && app.main !== ctx.f) {
    const mainSrc = app.src(app.main) || '';
    const mainRes = toggleBlindModeEdit(mainSrc);
    if (mainRes && !mainRes.noMatch) {
      targetF = app.main;
      targetSrc = mainSrc;
      res = mainRes;
    }
  }
  if (!res || res.noMatch) {
    app.toast('No author or affiliation commands found to blind.');
    return false;
  }
  const curForTarget = ctx.cur && ctx.cur.f === targetF ? ctx.cur : null;
  commitFileEdits(app, curForTarget, [{ f: targetF, ...res.edit }], 'toggle-blind-mode');
  app.toast(res.enabled ? 'Blind submission mode enabled.' : 'Blind submission mode disabled.');
  return true;
}

function runToggleDocumentclassDraft(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx) { app.toast('Open a document first.'); return false; }
  let targetF = ctx.f;
  let res = toggleDocumentclassDraftEdit(ctx.src);
  if (!res && app.main && app.main !== ctx.f) {
    targetF = app.main;
    res = toggleDocumentclassDraftEdit(app.src(app.main) || '');
  }
  if (!res) {
    app.toast('No \\documentclass command found.');
    return false;
  }
  const curForTarget = ctx.cur && ctx.cur.f === targetF ? ctx.cur : null;
  commitFileEdits(app, curForTarget, [{ f: targetF, ...res.edit }], 'toggle-documentclass-draft');
  app.toast(res.enabled ? 'Enabled \\documentclass draft option.' : 'Disabled \\documentclass draft option.');
  return true;
}

function runInsertMinipage(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx) { app.toast('Open a document first.'); return false; }
  const a = ctx.cur ? ctx.cur.a : ctx.src.length;
  const b = ctx.cur ? ctx.cur.b : a;
  const sel = b > a ? ctx.src.slice(a, b) : '';
  const block = buildMinipageBlock(sel, eolOf(ctx.src));
  commitFileEdits(app, ctx.cur, [{ f: ctx.f, s: a, e: b, t: block }], 'insert-side-by-side-minipage', a + block.length);
  app.toast('Inserted side-by-side minipage layout.');
  return true;
}

function runConvertFigureToSubfigures(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx || !ctx.cur) {
    app.toast('Place the caret inside a figure environment.');
    return false;
  }
  const res = convertFigureToSubfiguresEdit(ctx.src, ctx.cur.a);
  if (res.error === 'no-figure') {
    app.toast('Place the caret inside a figure environment.');
    return false;
  }
  if (res.error === 'already-subfigure') {
    app.toast('Enclosing figure already uses subfigures.');
    return false;
  }
  const fileEdits = [];
  const mainF = preambleEnd(ctx.src) >= 0 ? ctx.f : app.main;
  const mainSrc = mainF ? (app.src(mainF) || '') : '';
  if (mainF && preambleEnd(mainSrc) >= 0 && !hasPackage(mainSrc, 'subcaption')) {
    for (const ed of usePackage(mainSrc, 'subcaption')) fileEdits.push({ f: mainF, ...ed });
  }
  fileEdits.push({ f: ctx.f, ...res.edit });
  commitFileEdits(app, ctx.cur, fileEdits, 'convert-figure-to-subfigures');
  app.toast('Converted figure to ' + res.panelCount + ' side-by-side subfigures.');
  return true;
}

// ---- 3. Preamble Hygiene -----------------------------------------------------------------------

function runRemoveUnusedMacros(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx) { app.toast('Open a document first.'); return false; }
  const targetF = preambleEnd(ctx.src) >= 0 ? ctx.f : app.main;
  const targetSrc = targetF ? (app.src(targetF) || '') : '';
  const res = removeUnusedMacrosEdit(targetSrc);
  if (res.noPreamble) {
    app.toast('No preamble found in this document.');
    return false;
  }
  if (!res.removed.length || !res.edits.length) {
    app.toast('No unused custom macros found.');
    return false;
  }
  const curForTarget = ctx.cur && ctx.cur.f === targetF ? ctx.cur : null;
  commitFileEdits(app, curForTarget, res.edits.map((e) => ({ f: targetF, ...e })), 'remove-unused-macros');
  const preview = res.removed.slice(0, 5).join(', ') + (res.removed.length > 5 ? ', ...' : '');
  app.toast('Removed ' + res.removed.length + ' unused macro' + (res.removed.length === 1 ? '' : 's') + ': ' + preview + '.');
  return true;
}

function runCopyPreamble(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx) { app.toast('Open a document first.'); return false; }
  let res = extractPreamble(ctx.src);
  if (!res && app.main && app.main !== ctx.f) {
    res = extractPreamble(app.src(app.main) || '');
  }
  if (!res) {
    app.toast('No preamble found in this document.');
    return false;
  }
  writeClipboard(res.text, () => {
    app.toast('Copied preamble (' + res.lines + ' line' + (res.lines === 1 ? '' : 's') + ') to clipboard.');
  });
  return true;
}

// ---- Command Registry (Tell Me only, zero global keyboard shortcuts) ---------------------------

register([
  {
    id: 'normalize-ref-ties',
    name: 'Normalize ~ Before References & Citations (Document)',
    title: 'Replace spaces with non-breaking ~ before \\ref/\\eqref/\\cref after academic nouns and before \\cite commands in the document body',
    synonyms: ['Fix Reference Ties', 'Non-breaking Space Before Ref', 'Tie Citations', 'Add Tilde Before Ref'],
    when: hasFiles,
    run: (app, _args, at) => runNormalizeRefTies(app, at),
  },
  {
    id: 'normalize-eqref',
    name: 'Normalize Equation References to \\eqref (Document)',
    title: 'Replace (\\ref{...}), Eq.~\\ref{...}, Equation \\ref{...}, and bare \\ref{eq:...} with \\eqref{...} and load amsmath if missing',
    synonyms: ['Convert Ref to Eqref', 'Equation Ref to Eqref', 'Fix Equation References'],
    when: hasFiles,
    run: (app, _args, at) => runNormalizeEqref(app, at),
  },
  {
    id: 'jump-next-undefined-ref',
    name: 'Jump to Next Undefined Reference or Citation',
    title: 'Jump the caret to the next unresolved \\ref/\\eqref/\\cref or \\cite key across the project, pushing caret jump history',
    synonyms: ['Next Broken Reference', 'Next Missing Citation', 'Find Undefined Ref', 'Next Unresolved Cite'],
    when: hasFiles,
    run: (app, _args, at) => runJumpNextUndefinedRef(app, at),
  },
  {
    id: 'toggle-blind-mode',
    name: 'Toggle Blind / Anonymized Submission Mode',
    title: 'Comment out \\author, \\affil, \\institute, \\email, and \\thanks with reversible markers and insert an anonymous author placeholder',
    synonyms: ['Anonymize Manuscript', 'Double-Blind Review Mode', 'Blind Authors', 'Unblind Submission'],
    when: hasFiles,
    run: (app, _args, at) => runToggleBlindMode(app, at),
  },
  {
    id: 'toggle-documentclass-draft',
    name: 'Toggle \\documentclass draft Option',
    title: 'Add or remove the draft option on \\documentclass for faster compilation and overfull hbox markers',
    synonyms: ['Documentclass Draft Mode', 'Toggle Draft Option', 'Enable Draft Mode', 'Disable Draft Mode'],
    when: hasFiles,
    run: (app, _args, at) => runToggleDocumentclassDraft(app, at),
  },
  {
    id: 'insert-side-by-side-minipage',
    name: 'Insert Side-by-Side minipage Layout',
    title: 'Insert a two-column 0.48\\textwidth side-by-side minipage layout at the caret, wrapping any selected text into the left column',
    synonyms: ['Two-Column Minipage', 'Side by Side Minipage', 'Insert Minipage Pair'],
    when: hasFiles,
    run: (app, _args, at) => runInsertMinipage(app, at),
  },
  {
    id: 'convert-figure-to-subfigures',
    name: 'Convert Enclosing Figure to Side-by-Side subfigures',
    title: 'Convert \\includegraphics commands inside the enclosing figure into side-by-side subfigure environments and load subcaption if missing',
    synonyms: ['Figure to Subfigures', 'Split Figure into Subfigures', 'Side by Side Subfigures'],
    when: hasFiles,
    run: (app, _args, at) => runConvertFigureToSubfigures(app, at),
  },
  {
    id: 'remove-unused-macros',
    name: 'Remove Unused Custom Macros in Preamble',
    title: 'Remove \\newcommand, \\providecommand, and \\DeclareMathOperator definitions not referenced in the document body or by other used macros',
    synonyms: ['Clean Unused Macros', 'Prune Preamble Macros', 'Delete Unused Newcommand'],
    when: hasFiles,
    run: (app, _args, at) => runRemoveUnusedMacros(app, at),
  },
  {
    id: 'copy-preamble',
    name: 'Copy Preamble to Clipboard',
    title: 'Copy everything before \\begin{document} cleanly to the clipboard',
    synonyms: ['Copy LaTeX Preamble', 'Clipboard Preamble', 'Extract Preamble'],
    when: hasFiles,
    run: (app, _args, at) => runCopyPreamble(app, at),
  },
]);

export const methods = {};
