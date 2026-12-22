// Power-user UI/UX wave 50 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. TikZ, PGFPlots & Diagram Ergonomics (src/ui/diagramergo.js):
//    - Insert PGFPlots Axis Scaffold
//    - Insert TikZ Flowchart Scaffold
//    - Audit TikZ & PGFPlots Diagrams (read-only)
// 2. Algorithms, Pseudocode & Code Listings (src/ui/algoergo.js):
//    - Insert Algorithm Pseudocode Scaffold
//    - Insert Code Listing Scaffold (lstlisting)
//    - Audit Algorithms & Code Listings (read-only)
// 3. Multi-File Projects, Appendices & Dependencies (src/ui/projectflow.js):
//    - Insert Online Appendix Section Scaffold (ID: insert-online-appendix-scaffold)
//    - Toggle \input{...} vs. \include{...}
//    - Audit \input, \include & Project Dependencies (read-only)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import {
  insertPgfplotsAxisScaffoldEdit,
  insertTikzFlowchartScaffoldEdit,
  openTikzPgfplotsAudit,
} from '../ui/diagramergo.js';
import {
  insertAlgorithmPseudocodeScaffoldEdit,
  insertCodeListingScaffoldEdit,
  openAlgorithmsListingsAudit,
} from '../ui/algoergo.js';
import {
  insertOnlineAppendixScaffoldEdit,
  toggleIncludeVsInputEdit,
  openProjectDepsAudit,
} from '../ui/projectflow.js';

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

function mapEdits(app, f, edits) {
  return edits.map((e) => (e.main ? { f: app.main, s: e.s, e: e.e, t: e.t } : { f, s: e.s, e: e.e, t: e.t }));
}

// ---- 1. TikZ, PGFPlots & Diagram Ergonomics ---------------------------------------------------

function runInsertPgfplotsAxis(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const mainSrc = app.src(app.main);
  const res = insertPgfplotsAxisScaffoldEdit(ctx.src, ctx.cur.a, ctx.cur.b, typeof mainSrc === 'string' ? mainSrc : ctx.src);
  commitEdits(app, ctx.cur, mapEdits(app, ctx.f, res.edits), 'insert-pgfplots-axis-scaffold');
  const notes = [];
  if (res.addedPkg) notes.push('added pgfplots');
  if (res.addedCompat) notes.push('added compat=1.18');
  toast(app, 'Inserted PGFPlots axis scaffold' + (notes.length ? ' (' + notes.join(', ') + ').' : '.'));
  return true;
}

function runInsertTikzFlowchart(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const mainSrc = app.src(app.main);
  const res = insertTikzFlowchartScaffoldEdit(ctx.src, ctx.cur.a, ctx.cur.b, typeof mainSrc === 'string' ? mainSrc : ctx.src);
  commitEdits(app, ctx.cur, mapEdits(app, ctx.f, res.edits), 'insert-tikz-flowchart-scaffold');
  const notes = [];
  if (res.addedPkg) notes.push('added tikz');
  if (res.addedLibs.length) notes.push('added libraries ' + res.addedLibs.join(', '));
  toast(app, 'Inserted TikZ flowchart scaffold' + (notes.length ? ' (' + notes.join(', ') + ').' : '.'));
  return true;
}

function runAuditTikzPgfplots(app, at) {
  const ctx = ctxOf(app, at);
  return openTikzPgfplotsAudit(app, ctx ? ctx.f : null);
}

// ---- 2. Algorithms, Pseudocode & Code Listings ------------------------------------------------

function runInsertAlgorithmScaffold(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const mainSrc = app.src(app.main);
  const res = insertAlgorithmPseudocodeScaffoldEdit(ctx.src, ctx.cur.a, ctx.cur.b, typeof mainSrc === 'string' ? mainSrc : ctx.src);
  commitEdits(app, ctx.cur, mapEdits(app, ctx.f, res.edits), 'insert-algorithm-pseudocode-scaffold');
  toast(app, 'Inserted algorithm scaffold (' + res.label + ')'
    + (res.addedPkgs.length ? ' (added ' + res.addedPkgs.join(', ') + ').' : '.'));
  return true;
}

function runInsertCodeListingScaffold(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const mainSrc = app.src(app.main);
  const res = insertCodeListingScaffoldEdit(ctx.src, ctx.cur.a, ctx.cur.b, typeof mainSrc === 'string' ? mainSrc : ctx.src);
  commitEdits(app, ctx.cur, mapEdits(app, ctx.f, res.edits), 'insert-code-listing-scaffold');
  toast(app, (res.wrapped ? 'Wrapped selection in lstlisting (' : 'Inserted lstlisting scaffold (') + res.label + ')'
    + (res.addedPkg ? ' (added listings).' : '.'));
  return true;
}

function runAuditAlgorithmsListings(app, at) {
  const ctx = ctxOf(app, at);
  return openAlgorithmsListingsAudit(app, ctx ? ctx.f : null);
}

// ---- 3. Multi-File Projects, Appendices & Dependencies ----------------------------------------

function runInsertOnlineAppendix(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertOnlineAppendixScaffoldEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  commitEdits(app, ctx.cur, mapEdits(app, ctx.f, res.edits), 'insert-online-appendix-scaffold');
  toast(app, (res.addedAppendix ? 'Inserted \\appendix and Online Appendix section' : 'Inserted Online Appendix section') + ' with counter resets.');
  return true;
}

function runToggleIncludeVsInput(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = toggleIncludeVsInputEdit(ctx.src, ctx.cur.a);
  if (res.error) {
    toast(app, 'Place the caret on an \\input{...} or \\include{...} command first.');
    return false;
  }
  commitEdits(app, ctx.cur, mapEdits(app, ctx.f, res.edits), 'toggle-include-vs-input-command');
  toast(app, 'Switched \\' + res.from + ' to \\' + res.to + '{' + res.path + '}'
    + (res.strippedTex ? ' (stripped .tex).' : '.'));
  return true;
}

function runAuditProjectDeps(app, at) {
  const ctx = ctxOf(app, at);
  return openProjectDepsAudit(app, ctx ? ctx.f : null);
}

register([
  {
    id: 'insert-pgfplots-axis-scaffold',
    name: 'Insert PGFPlots Axis Scaffold',
    title: 'Insert a publication-grade tikzpicture + axis PGFPlots scaffold at the caret, loading pgfplots and compat=1.18 if missing',
    synonyms: ['PGFPlots Axis', 'Insert Axis Plot', 'New PGFPlots Chart', 'PGFPlots Scaffold'],
    when: hasFiles,
    run: (app, _args, at) => runInsertPgfplotsAxis(app, at),
  },
  {
    id: 'insert-tikz-flowchart-scaffold',
    name: 'Insert TikZ Flowchart Scaffold',
    title: 'Insert a horizontal 3-node TikZ flowchart (Input -> Process -> Output) at the caret, loading tikz and arrows.meta,positioning if missing',
    synonyms: ['TikZ Flowchart', 'Flowchart Diagram Scaffold', '3-Node Flowchart', 'Insert Process Flowchart'],
    when: hasFiles,
    run: (app, _args, at) => runInsertTikzFlowchart(app, at),
  },
  {
    id: 'audit-tikz-and-pgfplots-blocks',
    name: 'Audit TikZ & PGFPlots Diagrams',
    title: 'Inspect every tikzpicture and axis block, checking tikz/pgfplots packages, compat version, and large hardcoded dimensions, with Jump buttons',
    synonyms: ['Audit PGFPlots', 'Check TikZ Diagrams', 'PGFPlots Compat Audit', 'Diagram Audit'],
    when: hasFiles,
    run: (app, _args, at) => runAuditTikzPgfplots(app, at),
  },
  {
    id: 'insert-algorithm-pseudocode-scaffold',
    name: 'Insert Algorithm Pseudocode Scaffold',
    title: 'Insert an algorithm + algorithmic[1] block with a unique alg: label, loading algorithm and algpseudocode if missing',
    synonyms: ['Algorithm Pseudocode', 'Insert Algorithmic Block', 'New Pseudocode Algorithm', 'Algorithmic Scaffold'],
    when: hasFiles,
    run: (app, _args, at) => runInsertAlgorithmScaffold(app, at),
  },
  {
    id: 'insert-code-listing-scaffold',
    name: 'Insert Code Listing Scaffold (lstlisting)',
    title: 'Insert an lstlisting block (wrapping the current selection as code if present) with a unique lst: label, loading listings if missing',
    synonyms: ['Code Listing Scaffold', 'Insert lstlisting', 'Wrap Selection in lstlisting', 'Python Listing'],
    when: hasFiles,
    run: (app, _args, at) => runInsertCodeListingScaffold(app, at),
  },
  {
    id: 'audit-algorithms-and-code-listings',
    name: 'Audit Algorithms & Code Listings',
    title: 'List every algorithm, algorithm2e, lstlisting, and minted environment and check captions, labels, and body references, with Jump buttons',
    synonyms: ['Audit Code Listings', 'Check Algorithms', 'Audit lstlisting minted', 'Listing Reference Check'],
    when: hasFiles,
    run: (app, _args, at) => runAuditAlgorithmsListings(app, at),
  },
  {
    id: 'insert-online-appendix-scaffold',
    name: 'Insert Online Appendix Section Scaffold',
    title: 'Insert \\appendix (if missing), counter resets (A1, A2, ...) and an Online Appendix \\section at the caret',
    synonyms: ['Online Appendix Scaffold', 'Appendix Counter Resets', 'Insert Appendix Reset Block'],
    when: hasFiles,
    run: (app, _args, at) => runInsertOnlineAppendix(app, at),
  },
  {
    id: 'toggle-include-vs-input-command',
    name: 'Toggle \\input{...} vs. \\include{...}',
    title: 'Switch the \\input{...} at the caret to \\include{...} (stripping .tex) or vice versa',
    synonyms: ['Switch input include', 'Convert input to include', 'Convert include to input', 'Toggle LaTeX Include'],
    when: hasFiles,
    run: (app, _args, at) => runToggleIncludeVsInput(app, at),
  },
  {
    id: 'audit-project-inputs-and-dependencies',
    name: 'Audit \\input, \\include & Project Dependencies',
    title: 'Scan for \\input, \\include, \\subfile, \\bibliography, and \\addbibresource references, flagging missing files and duplicates, with Jump buttons',
    synonyms: ['Audit Project Dependencies', 'Check Missing Inputs', 'Multi-File Include Audit', 'Duplicate Include Check'],
    when: hasFiles,
    run: (app, _args, at) => runAuditProjectDeps(app, at),
  },
]);

export const methods = {};
