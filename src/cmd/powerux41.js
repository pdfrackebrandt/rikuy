// Power-user UI/UX wave 41 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Algorithm & Pseudocode Ergonomics (src/ui/algopower.js):
//    - Insert Algorithm Block Template (algorithmic, or algorithm2e style when loaded)
//    - Toggle Line Numbers on Enclosing Algorithm
//    - Audit Algorithm Captions, Labels & References
// 2. Code Listings & Verbatim Power Tools (src/ui/listingpower.js):
//    - Insert Code Listing Block (lstlisting, or minted when loaded), wrapping a selection
//    - Cycle Listing Language
//    - Wrap / Unwrap Selection in Inline Code (\texttt or \verb)
// 3. Appendix, Abstract & Front-Matter Polish (src/ui/frontmatter.js):
//    - Insert Appendix Section Scaffold
//    - Abstract Word Count Audit
//    - Insert Keywords & JEL Classification Block
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertAlgorithmTemplateEdit, toggleAlgorithmLineNumbersEdit, auditAlgorithmsSummary } from '../ui/algopower.js';
import { insertCodeListingEdit, cycleListingLanguageEdit, wrapInlineCodeEdit } from '../ui/listingpower.js';
import { insertAppendixScaffoldEdit, abstractAuditSummary, insertJelKeywordsEdit } from '../ui/frontmatter.js';

const hasFiles = (app) => !!(app && app.files && app.files.size);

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
  return { cur, src };
}

function toast(app, msg) { if (app && app.toast) app.toast(msg); }

function texCtx(app, at, what) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, 'Open a document and place the caret where ' + what + '.'); return null; }
  if (/\.bib$/i.test(ctx.cur.f)) { toast(app, 'This command works in a .tex file, not a .bib file.'); return null; }
  return ctx;
}

const pkgsMsg = (added) => (added && added.length ? ' and added ' + added.map((p) => '\\usepackage{' + p + '}').join(', ') : '');

// ---- 1. Algorithms -----------------------------------------------------------------------------

function runInsertAlgorithm(app, at) {
  const ctx = texCtx(app, at, 'the algorithm should go');
  if (!ctx) return false;
  const res = insertAlgorithmTemplateEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  commitEdits(app, ctx.cur, res.edits, 'insert-algorithm-block-template', res.caret, res.sel);
  toast(app, 'Inserted an ' + (res.style === 'algorithm2e' ? 'algorithm2e' : 'algorithmic') + ' algorithm block (' + res.label + ')' + pkgsMsg(res.added) + '.');
  return true;
}

function runToggleAlgNumbers(app, at) {
  const ctx = texCtx(app, at, 'the algorithm is');
  if (!ctx) return false;
  const res = toggleAlgorithmLineNumbersEdit(ctx.src, ctx.cur.a);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'toggle-algorithm-line-numbers');
  toast(app, res.on ? 'Algorithm line numbers on (' + res.env + ').' : 'Algorithm line numbers off (' + res.env + ').');
  return true;
}

function runAuditAlgorithms(app, at) {
  const ctx = ctxOf(app, at) || (app && app.main != null && typeof app.src(app.main) === 'string' ? { src: app.src(app.main) } : null);
  if (!ctx) { toast(app, 'Open a document to audit its algorithms.'); return false; }
  toast(app, auditAlgorithmsSummary(ctx.src));
  return true;
}

// ---- 2. Code listings --------------------------------------------------------------------------

function runInsertListing(app, at) {
  const ctx = texCtx(app, at, 'the listing should go');
  if (!ctx) return false;
  const res = insertCodeListingEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  commitEdits(app, ctx.cur, res.edits, 'insert-code-listing-block', res.caret, res.sel);
  toast(app, 'Inserted a ' + res.style + ' listing (' + res.label + ')' + (res.wrapped ? ' around the selection' : '') + pkgsMsg(res.added) + '.');
  return true;
}

function runCycleListingLanguage(app, at) {
  const ctx = texCtx(app, at, 'the listing is');
  if (!ctx) return false;
  const res = cycleListingLanguageEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'cycle-listing-language');
  toast(app, 'Listing language: ' + (res.from ? res.from + ' \u2192 ' : '') + res.to + '.');
  return true;
}

function runWrapInlineCode(app, at) {
  const ctx = texCtx(app, at, 'the code is');
  if (!ctx) return false;
  const res = wrapInlineCodeEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'wrap-selection-inline-code', res.caret, res.sel);
  toast(app, res.action === 'unwrap'
    ? 'Removed the ' + (res.kind === 'verb' ? '\\verb' : '\\texttt') + ' inline code markup.'
    : (res.kind === 'verb' ? 'Wrapped in \\verb' + res.delim + '...' + res.delim + ' (contains raw LaTeX specials).' : 'Wrapped in \\texttt{...}.'));
  return true;
}

// ---- 3. Appendix, abstract & front matter ------------------------------------------------------

function runInsertAppendix(app, at) {
  const ctx = texCtx(app, at, 'the appendix section should go');
  if (!ctx) return false;
  const res = insertAppendixScaffoldEdit(ctx.src, ctx.cur.a);
  commitEdits(app, ctx.cur, res.edits, 'insert-appendix-section-scaffold', res.caret, res.sel);
  toast(app, (res.addedAppendix ? 'Inserted \\appendix and an appendix section (' : 'Inserted an appendix section (') + res.label + ')'
    + (res.outside ? ' before \\end{document}' : '') + '.');
  return true;
}

function runAbstractAudit(app, at) {
  const ctx = ctxOf(app, at) || (app && app.main != null && typeof app.src(app.main) === 'string' ? { src: app.src(app.main) } : null);
  if (!ctx) { toast(app, 'Open a document to audit its abstract.'); return false; }
  toast(app, abstractAuditSummary(ctx.src));
  return true;
}

function runInsertJel(app, at) {
  const ctx = texCtx(app, at, 'the keywords should go');
  if (!ctx) return false;
  const res = insertJelKeywordsEdit(ctx.src, ctx.cur.b);
  commitEdits(app, ctx.cur, res.edits, 'insert-jel-and-keywords-block', res.caret, res.sel);
  toast(app, 'Inserted Keywords and JEL Classification ' + (res.afterAbstract ? 'after the abstract' : 'at the caret')
    + (res.existing ? ' (a Keywords line already exists in this file).' : '.'));
  return true;
}

// ---- Command Registry (Tell Me / Alt+Q only: zero new keyboard shortcuts) -----------------------

register([
  {
    id: 'insert-algorithm-block-template',
    name: 'Insert Algorithm Block Template (caption, label, input/output, loop)',
    title: 'Insert an algorithm float with caption, alg: label, input/output, a loop and a conditional (algorithm2e style when \\usepackage{algorithm2e} is loaded), caret in the caption',
    synonyms: ['Insert Algorithm Template', 'Algorithm Block', 'Pseudocode Template', 'Insert Pseudocode'],
    when: hasFiles,
    run: (app, _args, at) => runInsertAlgorithm(app, at),
  },
  {
    id: 'toggle-algorithm-line-numbers',
    name: 'Toggle Line Numbers on Enclosing Algorithm',
    title: 'Toggle line numbering on the algorithmic / algpseudocode block around the caret ([1]), or \\LinesNumbered / remove it for algorithm2e',
    synonyms: ['Algorithm Line Numbers', 'Number Algorithm Lines', 'Toggle Pseudocode Line Numbers'],
    when: hasFiles,
    run: (app, _args, at) => runToggleAlgNumbers(app, at),
  },
  {
    id: 'audit-algorithm-labels-and-refs',
    name: 'Audit Algorithm Captions, Labels & References',
    title: 'Check every algorithm for a missing caption or label, duplicate labels and unreferenced alg: labels, and report a summary',
    synonyms: ['Audit Algorithms', 'Algorithm Label Audit', 'Check Algorithm References'],
    when: hasFiles,
    run: (app, _args, at) => runAuditAlgorithms(app, at),
  },
  {
    id: 'insert-code-listing-block',
    name: 'Insert Code Listing Block (lstlisting or minted)',
    title: 'Insert a lstlisting with language, caption and lst: label (minted when \\usepackage{minted} is loaded), wrapping the selection as the code',
    synonyms: ['Insert Code Listing', 'Insert Listing', 'Code Block', 'Insert Minted Block'],
    when: hasFiles,
    run: (app, _args, at) => runInsertListing(app, at),
  },
  {
    id: 'cycle-listing-language',
    name: 'Cycle Listing Language (Python, R, Julia, Stata, MATLAB, Rust, Bash, SQL, LaTeX)',
    title: 'Cycle the language of the enclosing lstlisting or minted block through Python, R, Julia, Stata, MATLAB, Rust, Bash, SQL and LaTeX',
    synonyms: ['Listing Language', 'Change Code Language', 'Cycle Code Language'],
    when: hasFiles,
    run: (app, _args, at) => runCycleListingLanguage(app, at),
  },
  {
    id: 'wrap-selection-inline-code',
    name: 'Wrap / Unwrap Selection in Inline Code (\\texttt or \\verb)',
    title: 'Wrap the selection or word at the caret in \\texttt{...}, or \\verb with a free delimiter when it contains raw LaTeX specials; unwrap when already wrapped',
    synonyms: ['Inline Code', 'Wrap in Texttt', 'Verbatim Inline', 'Monospace Selection'],
    when: hasFiles,
    run: (app, _args, at) => runWrapInlineCode(app, at),
  },
  {
    id: 'insert-appendix-section-scaffold',
    name: 'Insert Appendix Section Scaffold (\\appendix + labeled section)',
    title: 'Insert \\appendix (only if missing) and an appendix \\section with an app: label at the caret, or before \\end{document} when the caret is outside the body',
    synonyms: ['Appendix Scaffold', 'Add Appendix Section Here', 'New Appendix Section'],
    when: hasFiles,
    run: (app, _args, at) => runInsertAppendix(app, at),
  },
  {
    id: 'toggle-abstract-word-count-audit',
    name: 'Abstract Word Count Audit (words, characters, sentences, limits)',
    title: 'Report the abstract word count (excluding LaTeX commands), character count, sentence count and status against 100, 150 and 250-word limits',
    synonyms: ['Abstract Word Count', 'Audit Abstract', 'Abstract Length', 'Abstract Limit Check'],
    when: hasFiles,
    run: (app, _args, at) => runAbstractAudit(app, at),
  },
  {
    id: 'insert-jel-and-keywords-block',
    name: 'Insert Keywords & JEL Classification Block',
    title: 'Insert Keywords and JEL Classification lines right after \\end{abstract} (or at the caret when there is no abstract)',
    synonyms: ['JEL Codes', 'Insert Keywords', 'Keywords and JEL', 'Add JEL Classification'],
    when: hasFiles,
    run: (app, _args, at) => runInsertJel(app, at),
  },
]);

export const methods = {};
