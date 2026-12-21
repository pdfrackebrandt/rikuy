// Power-user UI/UX wave 46 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Theorems, Proofs & Assumptions (src/ui/theoremproof.js):
//    - Insert Theorem & Proof Scaffold
//    - Cycle Theorem Environment Type
//    - Audit Theorems & Proofs (read-only modal with Jump)
// 2. Footnotes & Margin Notes (src/ui/footnoteaudit.js):
//    - Wrap Selection in Footnote
//    - Unwrap Footnote or Margin Note to Inline Text
//    - Audit Footnotes & Margin Notes (read-only modal with Jump)
// 3. Bibliography & .bib Hygiene (src/ui/bibaudit.js):
//    - Sort Bibliography Entries Alphabetically
//    - Audit Bibliography Entries & Missing Fields (read-only modal with Jump)
//    - Format Bibliography Entries Consistently
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import {
  insertTheoremProofEdits,
  cycleTheoremEnvEdits,
  openTheoremProofAudit,
} from '../ui/theoremproof.js';
import {
  wrapSelectionInFootnoteEdit,
  unwrapNoteAtCaretEdit,
  openNoteAudit,
} from '../ui/footnoteaudit.js';
import {
  sortBibTextEdit,
  sortThebibliographyEdit,
  formatBibFileEdit,
  openBibAuditModal,
} from '../ui/bibaudit.js';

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

function commitEdits(app, cur, edits, kind, explicit) {
  const f = cur ? cur.f : (app.cur || app.main);
  const list = edits
    .filter((e) => e && !(e.s === e.e && !e.t))
    .map((e) => ({ f: e.f || f, s: e.s, e: e.e, t: e.t }));
  if (!list.length) return false;
  list.sort((x, y) => (x.f === y.f ? x.s - y.s : String(x.f).localeCompare(String(y.f))));
  const sameFile = list.filter((e) => e.f === f);
  const pos = explicit != null ? explicit : (cur ? adjustPos(cur.a, sameFile) : null);
  let next = null;
  if (cur && !cur.fromSource && pos != null) {
    next = { f, p: pos, bias: -1 };
  }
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
  if (cur) {
    const src = app.src(cur.f);
    if (typeof src === 'string') return { f: cur.f, cur, src };
  }
  const f = app.srcFile || app.cur || app.main;
  const src = f ? app.src(f) : null;
  if (typeof src !== 'string') return null;
  return { f, cur: { f, a: 0, b: 0, collapsed: true, fromSource: !!(app.srcFile && app.srcFile === f && app.cm) }, src };
}

function projectTexTexts(app) {
  const out = [];
  if (app && app.files) {
    for (const [k] of app.files) {
      if (/\.(tex|ltx)$/i.test(k)) {
        const s = app.src(k);
        if (typeof s === 'string') out.push(s);
      }
    }
  }
  return out;
}

// ---- 1. Theorems, Proofs & Assumptions ---------------------------------------------------------

function runInsertTheoremProof(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const mainFile = app.main || ctx.f;
  const mainSrc = mainFile !== ctx.f ? app.src(mainFile) : null;
  const res = insertTheoremProofEdits(ctx.src, ctx.cur.a, ctx.cur.b, mainSrc, projectTexTexts(app));
  const edits = [{ f: ctx.f, ...res.bodyEdit }];
  for (const pe of res.preambleEdits) {
    edits.push({ f: res.preambleInMain ? mainFile : ctx.f, ...pe });
  }
  // Adjust cursorPos for any preamble edits in the same file before the body edit
  let cursorPos = res.cursorPos;
  if (!res.preambleInMain) {
    for (const pe of res.preambleEdits) {
      if (pe.e <= res.bodyEdit.s) cursorPos += pe.t.length - (pe.e - pe.s);
    }
  }
  commitEdits(app, ctx.cur, edits, 'theorem-proof-scaffold', cursorPos);
  toast(app, 'Inserted theorem & proof scaffold (' + res.label + ').');
  return true;
}

function runCycleTheoremEnv(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const mainFile = app.main || ctx.f;
  const mainSrc = mainFile !== ctx.f ? app.src(mainFile) : null;
  const res = cycleTheoremEnvEdits(ctx.src, ctx.cur.a, mainSrc, projectTexTexts(app));
  if (res.error === 'no-theorem') {
    toast(app, 'Place the caret inside a theorem, lemma, proposition, corollary, definition, assumption, or remark environment.');
    return false;
  }
  const edits = res.bodyEdits.map((e) => ({ f: ctx.f, ...e }));
  for (const pe of res.preambleEdits) {
    edits.push({ f: res.preambleInMain ? mainFile : ctx.f, ...pe });
  }
  commitEdits(app, ctx.cur, edits, 'cycle-theorem-env');
  const lblNote = res.updatedLabel ? ' (label ' + res.updatedLabel.from + ' → ' + res.updatedLabel.to + ')' : '';
  toast(app, 'Switched ' + res.from + ' → ' + res.to + lblNote + '.');
  return true;
}

function runAuditTheorems(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTheoremProofAudit(app, ctx.f, projectTexTexts(app));
}

// ---- 2. Footnotes & Margin Notes ---------------------------------------------------------------

function runWrapFootnote(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = wrapSelectionInFootnoteEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  commitEdits(app, ctx.cur, [{ f: ctx.f, ...res.edit }], 'wrap-selection-footnote', res.cursorPos);
  toast(app, res.wrapped ? 'Wrapped selection in \\footnote{...}.' : 'Inserted \\footnote{}.');
  return true;
}

function runUnwrapNote(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = unwrapNoteAtCaretEdit(ctx.src, ctx.cur.a);
  if (res.error === 'no-note') {
    toast(app, 'Place the caret inside or touching a \\footnote{...} or \\marginpar{...}.');
    return false;
  }
  commitEdits(app, ctx.cur, [{ f: ctx.f, ...res.edit }], 'unwrap-note-inline', res.cursorPos);
  toast(app, 'Unwrapped \\' + res.cmd + ' to inline text.');
  return true;
}

function runAuditNotes(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openNoteAudit(app, ctx.f);
}

// ---- 3. Bibliography & .bib Hygiene ------------------------------------------------------------

function activeBibOrTexContext(app, at) {
  // Prefer active source-pane file if it is a .bib file
  if (app && app.srcFile && /\.bib$/i.test(app.srcFile) && typeof app.src(app.srcFile) === 'string') {
    const cur = activeCursor(app, at);
    if (cur && cur.f === app.srcFile) return { f: cur.f, cur, src: app.src(cur.f) };
    return { f: app.srcFile, cur: { f: app.srcFile, a: 0, b: 0, collapsed: true, fromSource: !!app.cm }, src: app.src(app.srcFile) };
  }
  return ctxOf(app, at);
}

function runSortBib(app, at) {
  const ctx = activeBibOrTexContext(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  if (/\.bib$/i.test(ctx.f)) {
    const res = sortBibTextEdit(ctx.src);
    if (res.error) { toast(app, 'No BibTeX entries found in ' + ctx.f + '.'); return false; }
    if (res.already) { toast(app, 'BibTeX entries in ' + ctx.f + ' are already sorted alphabetically (' + res.count + ').'); return true; }
    commitEdits(app, ctx.cur, [{ f: ctx.f, ...res.edit }], 'sort-bib-entries', 0);
    toast(app, 'Sorted ' + res.count + ' BibTeX entries alphabetically in ' + ctx.f + '.');
    return true;
  }
  const res = sortThebibliographyEdit(ctx.src);
  if (res.error) {
    toast(app, 'Open a .bib file or a document with \\begin{thebibliography} to sort bibliography entries.');
    return false;
  }
  if (res.already) { toast(app, '\\bibitem entries are already sorted alphabetically (' + res.count + ').'); return true; }
  commitEdits(app, ctx.cur, [{ f: ctx.f, ...res.edit }], 'sort-bib-entries', res.edit.s);
  toast(app, 'Sorted ' + res.count + ' \\bibitem entries alphabetically.');
  return true;
}

function runAuditBib(app) {
  if (!hasFiles(app)) { toast(app, OPEN_FIRST); return false; }
  return openBibAuditModal(app);
}

function runFormatBib(app, at) {
  const ctx = activeBibOrTexContext(app, at);
  if (!ctx || !/\.bib$/i.test(ctx.f)) {
    toast(app, 'Open a .bib file first to format BibTeX entries.');
    return false;
  }
  const res = formatBibFileEdit(ctx.src);
  if (res.error) { toast(app, 'No BibTeX entries found in ' + ctx.f + '.'); return false; }
  if (res.already) { toast(app, 'BibTeX entries in ' + ctx.f + ' are already consistently formatted.'); return true; }
  commitEdits(app, ctx.cur, [{ f: ctx.f, ...res.edit }], 'format-bib-entries', 0);
  toast(app, 'Formatted ' + res.count + ' BibTeX entr' + (res.count === 1 ? 'y' : 'ies') + ' in ' + ctx.f + '.');
  return true;
}

// ---- Command registration (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------

register([
  {
    id: 'insert-theorem-proof-scaffold',
    name: 'Insert Theorem & Proof Scaffold',
    title: 'Insert a theorem and proof block with unique label and preamble setup',
    synonyms: ['Theorem scaffold', 'Insert theorem and proof', 'New theorem proof', 'amsthm scaffold'],
    group: 'Insert',
    when: hasFiles,
    run: (app, _args, at) => runInsertTheoremProof(app, at),
  },
  {
    id: 'cycle-theorem-environment-type',
    name: 'Cycle Theorem Environment Type',
    title: 'Cycle enclosing theorem-like environment (theorem, lemma, proposition, corollary, definition, assumption, remark)',
    synonyms: ['Switch theorem to lemma', 'Cycle lemma proposition', 'Change theorem type', 'Theorem environment cycle'],
    group: 'Edit',
    when: hasFiles,
    run: (app, _args, at) => runCycleTheoremEnv(app, at),
  },
  {
    id: 'audit-theorems-and-proofs',
    name: 'Audit Theorems & Proofs',
    title: 'Inspect all theorem-like blocks for missing labels, missing proofs, and reference counts',
    synonyms: ['Check theorems and proofs', 'Theorem proof audit', 'Missing proofs check', 'Theorem labels audit'],
    group: 'Review',
    when: hasFiles,
    run: (app, _args, at) => runAuditTheorems(app, at),
  },
  {
    id: 'wrap-selection-in-footnote',
    name: 'Wrap Selection in Footnote',
    title: 'Wrap the selection in \\footnote{...} (trimming preceding space) or insert an empty footnote',
    synonyms: ['Convert selection to footnote', 'Selection to footnote', 'Make footnote from selection'],
    group: 'Insert',
    when: hasFiles,
    run: (app, _args, at) => runWrapFootnote(app, at),
  },
  {
    id: 'unwrap-note-to-inline',
    name: 'Unwrap Footnote or Margin Note to Inline Text',
    title: 'Replace the enclosing \\footnote{...} or \\marginpar{...} with its inner text',
    synonyms: ['Unwrap footnote to inline', 'Remove footnote wrapper', 'Unwrap marginpar', 'Inline footnote'],
    group: 'Edit',
    when: hasFiles,
    run: (app, _args, at) => runUnwrapNote(app, at),
  },
  {
    id: 'audit-footnotes-and-marginnotes',
    name: 'Audit Footnotes & Margin Notes',
    title: 'List every footnote and margin note with word counts, long-note warnings, and punctuation checks',
    synonyms: ['Check footnotes and margin notes', 'Footnote punctuation audit', 'Long footnote check', 'Margin note audit'],
    group: 'Review',
    when: hasFiles,
    run: (app, _args, at) => runAuditNotes(app, at),
  },
  {
    id: 'sort-bib-entries-alphabetically',
    name: 'Sort Bibliography Entries Alphabetically',
    title: 'Sort @entries in the active .bib file or \\bibitem entries in thebibliography alphabetically by key',
    synonyms: ['Sort bib alphabetically', 'Alphabetize bibliography', 'Sort bibitem entries', 'Sort BibTeX by key'],
    group: 'References',
    when: hasFiles,
    run: (app, _args, at) => runSortBib(app, at),
  },
  {
    id: 'audit-bib-entries-and-fields',
    name: 'Audit Bibliography Entries & Missing Fields',
    title: 'Check project bibliography for duplicate keys, missing required fields, uncited entries, and undefined citations',
    synonyms: ['BibTeX field audit', 'Check missing bib fields', 'Duplicate bib keys', 'Audit bibliography'],
    group: 'Review',
    when: hasFiles,
    run: (app) => runAuditBib(app),
  },
  {
    id: 'format-bib-entries-consistently',
    name: 'Format Bibliography Entries Consistently',
    title: 'Normalize active .bib entries (lowercase @type, 2-space indent, aligned =, braces, trailing commas)',
    synonyms: ['Format bib consistently', 'Normalize BibTeX entries', 'Clean bib formatting', 'Pretty print bib'],
    group: 'References',
    when: hasFiles,
    run: (app, _args, at) => runFormatBib(app, at),
  },
]);

export const methods = {};
