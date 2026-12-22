// Power-user UI/UX wave 57 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Multi-File Project & \input/\include Hygiene (src/ui/projfiles57.js):
//    - Insert \input{...} Directive
//    - Toggle \input / \include Directive
//    - Audit Project \input & \include Tree (read-only)
// 2. Algorithms, Pseudocode & Code-Listing Ergonomics (src/ui/algocode57.js):
//    - Insert Algorithmic Pseudocode Scaffold
//    - Insert Code Listing (lstlisting) Block
//    - Audit Code Listings & Algorithm Blocks (read-only)
// 3. Cross-Reference & Citation Style Hygiene (src/ui/refstyle57.js):
//    - Normalize Reference Prefixes to \cref / \Cref
//    - Cycle \cite / \citep / \citet Style
//    - Audit Reference & Citation Style Consistency (read-only)
// Every document mutation is one atomic Undo step.
//
// Collision renames (already registered by earlier waves):
//    insert-algorithm-pseudocode-scaffold -> insert-algorithmic-pseudocode-scaffold (wave 50 owns the former)
//    display name "Audit Algorithms & Code Listings" -> "Audit Code Listings & Algorithm Blocks"

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertInputDirectiveEdits, toggleInputIncludeEdits, openProjectIncludesAudit } from '../ui/projfiles57.js';
import { insertAlgorithmicScaffoldEdits, insertCodeListingEdits, openListingsAlgorithmsAudit } from '../ui/algocode57.js';
import { normalizeRefPrefixesToCleverefEdits, toggleCiteStyleEdits, openRefCiteStyleAudit } from '../ui/refstyle57.js';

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

function range(ctx) { return [Math.min(ctx.cur.a, ctx.cur.b), Math.max(ctx.cur.a, ctx.cur.b)]; }

function projectFileNames(app) {
  if (!app || !app.files) return [];
  try { return [...app.files.keys()]; } catch { return []; }
}

// ---- 1. Multi-file project & \input/\include hygiene --------------------------------------------

function runInsertInput(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const [a, b] = range(ctx);
  const res = insertInputDirectiveEdits(ctx.src, ctx.f, projectFileNames(app), a, b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-input-or-include-directive', res.pos, res.sel)) return false;
  toast(app, res.picked ? 'Inserted \\input{' + res.target + '}.' : 'Inserted \\input{' + res.target + '} placeholder.');
  return true;
}

function runToggleInputInclude(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const [a, b] = range(ctx);
  const res = toggleInputIncludeEdits(ctx.src, a, b);
  if (res.error) { toast(app, 'No \\input or \\include directive found on this line or selection.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'convert-input-to-include-or-vice-versa')) return false;
  toast(app, 'Toggled ' + res.count + ' ' + (res.count === 1 ? 'directive' : 'directives') + ' (\\input <-> \\include).');
  return true;
}

function runAuditIncludes(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openProjectIncludesAudit(app, ctx.f, ctx.src, projectFileNames(app));
}

// ---- 2. Algorithms, pseudocode & code-listing ergonomics -----------------------------------------

function runInsertAlgorithmic(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const mainSrc = app.src(app.main);
  const [a, b] = range(ctx);
  const res = insertAlgorithmicScaffoldEdits(mainSrc, ctx.src, ctx.f === app.main, a, b);
  if (res.error === 'in-preamble') { toast(app, 'Place the caret inside the document body first.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-algorithmic-pseudocode-scaffold', null, res.sel)) return false;
  toast(app, 'Inserted algorithm scaffold (' + res.label + ').');
  return true;
}

function runInsertCodeListing(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const mainSrc = app.src(app.main);
  const [a, b] = range(ctx);
  const res = insertCodeListingEdits(mainSrc, ctx.src, ctx.f === app.main, a, b);
  if (res.error === 'in-preamble') { toast(app, 'Place the caret inside the document body first.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-code-listing-block-scaffold', res.pos, res.sel)) return false;
  toast(app, res.wrapped ? 'Wrapped selection in lstlisting (' + res.label + ').' : 'Inserted lstlisting block (' + res.label + ').');
  return true;
}

function runAuditListingsAlgorithms(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const mainSrc = app.src(app.main);
  return openListingsAlgorithmsAudit(app, ctx.f, mainSrc, ctx.src);
}

// ---- 3. Cross-reference & citation style hygiene -------------------------------------------------

function runNormalizeCleveref(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const [a, b] = range(ctx);
  const res = normalizeRefPrefixesToCleverefEdits(ctx.src, a, b);
  if (res.error) { toast(app, 'No manual prefix+ref patterns found to convert.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'normalize-ref-prefixes-to-cleveref')) return false;
  toast(app, 'Converted ' + res.count + ' ' + (res.count === 1 ? 'reference' : 'references') + ' to \\cref / \\Cref.');
  return true;
}

function runToggleCiteStyle(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const [a, b] = range(ctx);
  const res = toggleCiteStyleEdits(ctx.src, a, b);
  if (res.error) { toast(app, 'Place the caret on (or select) a \\cite, \\citep, or \\citet command.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'toggle-cite-to-citep-or-citet')) return false;
  toast(app, res.count === 1
    ? 'Changed citation to \\' + res.nextCmd + '.'
    : 'Cycled ' + res.count + ' citations.');
  return true;
}

function runAuditRefCiteStyle(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openRefCiteStyleAudit(app, ctx.f, ctx.src);
}

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  {
    id: 'insert-input-or-include-directive',
    name: 'Insert \\input{...} Directive',
    title: 'Insert \\input{...} for the first unreferenced .tex file in this project (stripping .tex), or insert a placeholder \\input{sections/new-section}',
    synonyms: ['Input File Directive', 'Include Subfile', 'Insert Project File Input'],
    when: hasFiles,
    run: (app, _args, at) => runInsertInput(app, at),
  },
  {
    id: 'convert-input-to-include-or-vice-versa',
    name: 'Toggle \\input / \\include Directive',
    title: 'Convert \\input{...} to \\include{...} (stripping .tex) or \\include{...} to \\input{...} on the current line or selection',
    synonyms: ['Switch Input Include', 'Convert Input to Include', 'Convert Include to Input'],
    when: hasFiles,
    run: (app, _args, at) => runToggleInputInclude(app, at),
  },
  {
    id: 'audit-project-input-and-include-tree',
    name: 'Audit Project \\input & \\include Tree',
    title: 'Check \\input, \\include, and \\subfile directives for missing project files, duplicates, \\include with .tex extension, and self-includes, with Jump buttons',
    synonyms: ['Check Include Tree', 'Audit Project Includes', 'Missing Input Files Audit'],
    when: hasFiles,
    run: (app, _args, at) => runAuditIncludes(app, at),
  },
  {
    id: 'insert-algorithmic-pseudocode-scaffold',
    name: 'Insert Algorithmic Pseudocode Scaffold',
    title: 'Insert an algorithm + algorithmic pseudocode scaffold with \\caption, uniquified \\label{alg:method}, \\Require, \\Ensure, and \\For loop',
    synonyms: ['Algorithm Pseudocode Block', 'Algorithmic Environment Scaffold', 'Insert Pseudocode'],
    when: hasFiles,
    run: (app, _args, at) => runInsertAlgorithmic(app, at),
  },
  {
    id: 'insert-code-listing-block-scaffold',
    name: 'Insert Code Listing (lstlisting) Block',
    title: 'Insert a \\begin{lstlisting}[language=Python, caption={...}, label={lst:snippet}] block at the caret, wrapping any selected text',
    synonyms: ['Code Listing Scaffold', 'Wrap Selection in lstlisting', 'Insert Python Listing'],
    when: hasFiles,
    run: (app, _args, at) => runInsertCodeListing(app, at),
  },
  {
    id: 'audit-listings-and-algorithms',
    name: 'Audit Code Listings & Algorithm Blocks',
    title: 'Audit algorithm, algorithm2e, lstlisting, and minted blocks for missing captions or labels, missing preamble packages, and unreferenced alg:/lst: labels, with Jump buttons',
    synonyms: ['Algorithm Listing Audit', 'Check Code Listings', 'Check Algorithm Packages'],
    when: hasFiles,
    run: (app, _args, at) => runAuditListingsAlgorithms(app, at),
  },
  {
    id: 'normalize-ref-prefixes-to-cleveref',
    name: 'Normalize Reference Prefixes to \\cref / \\Cref',
    title: 'Convert manual prefix+ref patterns (Section~\\ref, Fig.~\\ref, Equation~\\eqref, etc.) in the selection or body to \\Cref or \\cref',
    synonyms: ['Convert to Cleveref', 'Replace Section Ref with Cref', 'Normalize Cleveref'],
    when: hasFiles,
    run: (app, _args, at) => runNormalizeCleveref(app, at),
  },
  {
    id: 'toggle-cite-to-citep-or-citet',
    name: 'Cycle \\cite / \\citep / \\citet Style',
    title: 'Cycle the citation at the caret (or all citations in the selection) through \\cite -> \\citep -> \\citet -> \\cite, preserving optional arguments and keys',
    synonyms: ['Switch Cite Style', 'Toggle Citep Citet', 'Natbib Cite Cycle'],
    when: hasFiles,
    run: (app, _args, at) => runToggleCiteStyle(app, at),
  },
  {
    id: 'audit-ref-and-cite-style-consistency',
    name: 'Audit Reference & Citation Style Consistency',
    title: 'Audit the document body for mixed \\ref/\\cref styles, bare (\\ref{...}), missing ~ ties before \\ref/\\eqref/\\cite, and mixed \\cite vs \\citep/\\citet, with Jump buttons',
    synonyms: ['Check Ref Cite Consistency', 'Citation Style Audit', 'Non-Breaking Tie Audit'],
    when: hasFiles,
    run: (app, _args, at) => runAuditRefCiteStyle(app, at),
  },
]);

export const methods = {};
