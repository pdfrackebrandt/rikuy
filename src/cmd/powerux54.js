// Power-user UI/UX wave 54 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Beamer & Presentation Ergonomics (src/ui/beamer54.js):
//    - Insert Beamer Itemize Frame Scaffold
//    - Insert Beamer Columns Layout (Two Columns)
//    - Audit Beamer Frames: Titles, Overlays & Density (read-only)
// 2. BibTeX & Bibliography Hygiene (src/ui/bibhygiene54.js):
//    - Insert BibTeX @article Entry Scaffold
//    - Insert BibTeX Working Paper (@unpublished) Entry
//    - Audit Citations vs. .bib Entries (read-only)
// 3. Theorem, Proof & Cross-Reference Polish (src/ui/thmproof54.js):
//    - Toggle \qedhere at End of Proof Math
//    - Wrap Selection in Lemma & Proof Block
//    - Audit Duplicate & Unreferenced \labels (read-only)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import {
  insertBeamerItemizeFrameEdits,
  insertBeamerTwoColumnsEdits,
  openBeamerFramesAudit,
} from '../ui/beamer54.js';
import {
  insertBibArticleEdits,
  insertBibWorkingPaperEdits,
  openCitationsBibAudit,
} from '../ui/bibhygiene54.js';
import {
  toggleQedhereEdits,
  wrapLemmaProofEdits,
  openLabelsAudit,
} from '../ui/thmproof54.js';

const hasFiles = (app) => !!(app && app.files && app.files.size);
const OPEN_FIRST = 'Open a document first.';
function toast(app, msg) { if (app && app.toast) app.toast(msg); }

function commitEdits(app, cur, edits, kind, explicit, sel) {
  const f = cur ? cur.f : (app.cur || app.main);
  const list = edits.filter((e) => e && !(e.s === e.e && !e.t)).map((e) => ({ f: e.f || f, s: e.s, e: e.e, t: e.t }));
  if (!list.length) return false;
  list.sort((x, y) => (x.f === y.f ? x.s - y.s : String(x.f).localeCompare(String(y.f))));
  const sameFile = list.filter((e) => e.f === f);
  const pos = explicit != null ? explicit : null;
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

function mainOf(app, ctx) {
  const m = app.src(app.main);
  return typeof m === 'string' ? m : ctx.src;
}

function allTexts(app) {
  const out = [];
  try { for (const [k, v] of app.files) out.push(typeof v === 'string' ? v : (v && typeof v.text === 'string' ? v.text : app.src(k))); } catch { /* ignore */ }
  return out.filter((t) => typeof t === 'string');
}

// ---- 1. Beamer ------------------------------------------------------------------------------------

function runBeamerFrame(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertBeamerItemizeFrameEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  commitEdits(app, ctx.cur, mapEdits(app, ctx.f, res.edits), 'insert-beamer-itemize-frame-scaffold', null, res.sel);
  toast(app, 'Inserted Beamer frame scaffold (title selected).');
  return true;
}

function runBeamerColumns(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertBeamerTwoColumnsEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  commitEdits(app, ctx.cur, mapEdits(app, ctx.f, res.edits), 'insert-beamer-two-column-layout', null, res.sel);
  toast(app, 'Inserted Beamer two-column layout (columns[T], two 0.48\\textwidth columns).');
  return true;
}

function runAuditBeamer(app, at) {
  const ctx = ctxOf(app, at);
  return openBeamerFramesAudit(app, ctx ? ctx.f : null);
}

// ---- 2. BibTeX ------------------------------------------------------------------------------------

function runBib(app, at, fn, kind, what) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  if (/\.bib$/i.test(ctx.f)) {
    const res = fn(ctx.src, ctx.cur.a, ctx.cur.b, allTexts(app));
    commitEdits(app, ctx.cur, mapEdits(app, ctx.f, res.edits), kind, null, res.sel);
    toast(app, 'Inserted ' + what + ' entry ' + res.key + (res.uniquified ? ' (citekey uniquified).' : '.'));
    return true;
  }
  // From a .tex file: append the entry at the end of the project's first .bib file.
  const bib = [...app.files.keys()].filter((n) => /\.bib$/i.test(n) && typeof app.src(n) === 'string').sort()[0];
  if (!bib) {
    toast(app, 'No .bib file in this project. Open or add a .bib file to insert a BibTeX entry.');
    return false;
  }
  const bsrc = app.src(bib);
  const res = fn(bsrc, bsrc.length, bsrc.length, allTexts(app));
  const edits = res.edits.map((e) => ({ f: bib, s: e.s, e: e.e, t: e.t }));
  commitEdits(app, { ...ctx.cur, f: bib, fromSource: true }, edits, kind);
  toast(app, 'Appended ' + what + ' entry ' + res.key + ' to ' + bib + (res.uniquified ? ' (citekey uniquified).' : '.'));
  return true;
}

function runAuditCitations(app, at) {
  const ctx = ctxOf(app, at);
  return openCitationsBibAudit(app, ctx ? ctx.f : null);
}

// ---- 3. Proofs & labels ---------------------------------------------------------------------------

function runQedhere(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  let res;
  try { res = toggleQedhereEdits(ctx.src, ctx.cur.b); } catch { res = { edits: [], error: 'noproof' }; }
  if (!res.edits.length) {
    toast(app, res.error === 'nomath'
      ? 'This proof does not end with display math (\\[...\\], equation*, align*, gather* or multline*) before \\end{proof}.'
      : 'Place the caret inside a proof environment that ends with display math.');
    return false;
  }
  commitEdits(app, ctx.cur, mapEdits(app, ctx.f, res.edits), 'toggle-proof-qedhere-placement', res.removed ? res.caret : null);
  toast(app, res.removed ? 'Removed \\qedhere from the final display math.' : 'Added \\qedhere before the closing display-math delimiter.');
  return true;
}

function runLemmaProof(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = wrapLemmaProofEdits(ctx.src, ctx.cur.a, ctx.cur.b, mainOf(app, ctx), allTexts(app));
  commitEdits(app, ctx.cur, mapEdits(app, ctx.f, res.edits), 'wrap-selection-in-lemma-proof', res.sel ? null : res.caret, res.sel);
  const notes = [];
  if (res.addedPkg) notes.push('added amsthm');
  if (res.addedDecl) notes.push('declared lemma');
  toast(app, 'Wrapped in lemma (' + res.label + ') and proof' + (notes.length ? ' (' + notes.join(', ') + ').' : '.'));
  return true;
}

function runAuditLabels(app, at) {
  const ctx = ctxOf(app, at);
  return openLabelsAudit(app, ctx ? ctx.f : null);
}

register([
  {
    id: 'insert-beamer-itemize-frame-scaffold',
    name: 'Insert Beamer Frame Scaffold with Itemize',
    title: 'Insert \\begin{frame}{Slide Title} with an itemize list and one \\item, selecting the slide title',
    synonyms: ['Beamer Itemize Frame', 'Slide with Bullet List', 'New Frame with Itemize'],
    when: hasFiles,
    run: (app, _args, at) => runBeamerFrame(app, at),
  },
  {
    id: 'insert-beamer-two-column-layout',
    name: 'Insert Beamer Two-Column Layout (columns[T])',
    title: 'Insert a \\begin{columns}[T] block with two \\begin{column}{0.48\\textwidth} columns at the caret',
    synonyms: ['Beamer Columns Block', 'Two Column Slide Layout', 'Side by Side Slide Columns'],
    when: hasFiles,
    run: (app, _args, at) => runBeamerColumns(app, at),
  },
  {
    id: 'audit-beamer-titles-overlays-density',
    name: 'Audit Beamer Frames: Titles, Overlays & Density',
    title: 'Scan Beamer frames for missing titles and dense slides (over 80 prose words) and count overlays (\\pause, <1->), with Jump buttons',
    synonyms: ['Beamer Titles and Overlays Audit', 'Slide Overlay Count', 'Frame Title Check'],
    when: hasFiles,
    run: (app, _args, at) => runAuditBeamer(app, at),
  },
  {
    id: 'insert-bibtex-article-entry',
    name: 'Insert BibTeX @article Entry Scaffold',
    title: 'Insert an @article{author2026short, ...} entry with author, title, journal, year, volume, number, pages and doi, uniquifying the citekey if taken',
    synonyms: ['BibTeX Article Scaffold', 'New Article Bib Entry', 'Journal Article BibTeX'],
    when: hasFiles,
    run: (app, _args, at) => runBib(app, at, insertBibArticleEdits, 'insert-bibtex-article-entry', '@article'),
  },
  {
    id: 'insert-bibtex-working-paper-entry',
    name: 'Insert BibTeX Working Paper (@unpublished) Entry',
    title: 'Insert an @unpublished working paper entry with author, title, note, year and url, uniquifying the citekey if taken',
    synonyms: ['BibTeX Working Paper', 'Unpublished Bib Entry', 'Working Paper Scaffold'],
    when: hasFiles,
    run: (app, _args, at) => runBib(app, at, insertBibWorkingPaperEdits, 'insert-bibtex-working-paper-entry', '@unpublished working paper'),
  },
  {
    id: 'audit-citations-against-bib',
    name: 'Audit Citations vs. .bib Entries',
    title: 'Cross-check every \\cite key in this .tex file against the @type{key,} entries of the project .bib files, flagging missing keys and unused entries, with Jump buttons',
    synonyms: ['Citations versus Bib', 'Missing Bib Keys Audit', 'Check Citations Against Bibliography'],
    when: hasFiles,
    run: (app, _args, at) => runAuditCitations(app, at),
  },
  {
    id: 'toggle-proof-qedhere-placement',
    name: 'Toggle \\qedhere at End of Proof Math',
    title: 'Inside a proof that ends with display math, add or remove \\qedhere right before the closing math delimiter so the QED box sits on the last equation line',
    synonyms: ['QED Here Toggle', 'Proof QED Placement', 'QED on Last Equation Line'],
    when: hasFiles,
    run: (app, _args, at) => runQedhere(app, at),
  },
  {
    id: 'wrap-selection-in-lemma-proof',
    name: 'Wrap Selection in Lemma & Proof Block',
    title: 'Wrap the selection (or insert a placeholder) in \\begin{lemma}\\label{lem:N} ... \\end{lemma} followed by a proof, with a unique lem:N and amsthm / \\newtheorem{lemma} added to the main preamble if missing',
    synonyms: ['Lemma and Proof Block', 'Wrap in Lemma Proof', 'New Lemma with Proof'],
    when: hasFiles,
    run: (app, _args, at) => runLemmaProof(app, at),
  },
  {
    id: 'audit-duplicate-and-unused-labels',
    name: 'Audit Duplicate & Unreferenced \\labels',
    title: 'Flag \\label names defined more than once and labels never referenced by \\ref, \\eqref, \\pageref, \\cref, \\Cref, \\autoref or \\nameref, with Jump buttons',
    synonyms: ['Duplicate Labels Audit', 'Unreferenced Labels', 'Label Hygiene Check'],
    when: hasFiles,
    run: (app, _args, at) => runAuditLabels(app, at),
  },
]);

export const methods = {};
