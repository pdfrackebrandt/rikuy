// Power-user UI/UX wave 49 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Empirical Tables & Replication Polish (src/ui/empiricalpolish.js):
//    - Insert Summary Statistics Grid
//    - Insert Covariate Balance Grid
//    - Audit Floats: Captions, Rules & Labels (read-only)
// 2. Quotations, Footnote Citations & TeX Spacing (src/ui/quoteergo.js):
//    - Wrap Selection in Block Quote (quote / quotation)
//    - Toggle Inline Citation vs. Footnote Citation
//    - Audit Latin Abbreviations & Inter-Word Spacing (read-only)
// 3. Referee Responses, Disclosures & Outline Depth (src/ui/refereeergo.js):
//    - Insert Referee Response Letter Scaffold
//    - Insert Acknowledgments & Funding Disclosure
//    - Audit Document Outline & Section Depth (read-only)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertSummaryStatsTableEdits, insertBalanceTableEdits, openTablesAudit } from '../ui/empiricalpolish.js';
import { insertBlockQuoteEdits, toggleInlineFootnoteCiteEdits, openAbbrevSpacingAudit } from '../ui/quoteergo.js';
import { insertRefereeResponseEdits, insertAcknowledgmentsEdits, openDocumentOutlineAudit } from '../ui/refereeergo.js';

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

// ---- 1. Empirical Tables & Replication Polish ---------------------------------------------------

function runInsertSummaryStats(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const mainSrc = app.src(app.main);
  if (typeof mainSrc !== 'string') { toast(app, OPEN_FIRST); return false; }
  const a = Math.min(ctx.cur.a, ctx.cur.b);
  const b = Math.max(ctx.cur.a, ctx.cur.b);
  const r = insertSummaryStatsTableEdits(mainSrc, ctx.src, ctx.f === app.main, a, b);
  if (r.error === 'in-preamble') { toast(app, 'Place the caret in the document body to insert a summary statistics grid.'); return false; }
  commitEdits(app, ctx.cur, r.edits, 'insert-summary-stats-table-template', null, r.sel);
  toast(app, 'Inserted summary statistics grid (' + r.label + ')' + (r.addedBooktabs ? ' and added booktabs.' : '.'));
  return true;
}

function runInsertBalanceGrid(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const mainSrc = app.src(app.main);
  if (typeof mainSrc !== 'string') { toast(app, OPEN_FIRST); return false; }
  const a = Math.min(ctx.cur.a, ctx.cur.b);
  const b = Math.max(ctx.cur.a, ctx.cur.b);
  const r = insertBalanceTableEdits(mainSrc, ctx.src, ctx.f === app.main, a, b);
  if (r.error === 'in-preamble') { toast(app, 'Place the caret in the document body to insert a covariate balance grid.'); return false; }
  commitEdits(app, ctx.cur, r.edits, 'insert-balance-table-template', null, r.sel);
  toast(app, 'Inserted covariate balance grid (' + r.label + ')' + (r.addedBooktabs ? ' and added booktabs.' : '.'));
  return true;
}

function runAuditTables(app, at) {
  const cur = activeCursor(app, at);
  return openTablesAudit(app, cur ? cur.f : app.main);
}

// ---- 2. Quotations, Footnote Citations & TeX Spacing --------------------------------------------

function runBlockQuote(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const a = Math.min(ctx.cur.a, ctx.cur.b);
  const b = Math.max(ctx.cur.a, ctx.cur.b);
  const r = insertBlockQuoteEdits(ctx.src, a, b);
  commitEdits(app, ctx.cur, r.edits, 'insert-block-quote-environment', r.pos != null ? r.pos : null);
  if (r.mode === 'wrapped') toast(app, 'Wrapped selection in \\begin{quote}.');
  else if (r.mode === 'toggled') toast(app, 'Switched \\begin{' + r.from + '} to \\begin{' + r.to + '}.');
  else toast(app, 'Inserted \\begin{quote} block.');
  return true;
}

function runToggleFootnoteCite(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const a = Math.min(ctx.cur.a, ctx.cur.b);
  const b = Math.max(ctx.cur.a, ctx.cur.b);
  const r = toggleInlineFootnoteCiteEdits(ctx.src, a, b);
  if (r.error === 'no-cite') { toast(app, 'Place the caret on a \\cite{...} command or inside a citation \\footnote{...}.'); return false; }
  commitEdits(app, ctx.cur, r.edits, 'convert-inline-cite-to-footnote-cite', r.pos);
  toast(app, r.mode === 'wrapped' ? 'Converted inline citation to footnote citation.' : 'Unwrapped footnote citation back to inline.');
  return true;
}

function runAuditAbbrevSpacing(app, at) {
  const cur = activeCursor(app, at);
  return openAbbrevSpacingAudit(app, cur ? cur.f : app.main);
}

// ---- 3. Referee Responses, Disclosures & Outline Depth ------------------------------------------

function runRefereeResponse(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const a = Math.min(ctx.cur.a, ctx.cur.b);
  const b = Math.max(ctx.cur.a, ctx.cur.b);
  const r = insertRefereeResponseEdits(ctx.src, a, b);
  if (r.error === 'in-preamble') { toast(app, 'Place the caret in the document body to insert a referee response scaffold.'); return false; }
  commitEdits(app, ctx.cur, r.edits, 'insert-referee-response-scaffold', null, r.sel);
  toast(app, r.wrapped ? 'Wrapped selection as Referee ' + r.refNum + ' comment.' : 'Inserted Response to Referee ' + r.refNum + ' scaffold.');
  return true;
}

function runAcknowledgments(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const a = Math.min(ctx.cur.a, ctx.cur.b);
  const b = Math.max(ctx.cur.a, ctx.cur.b);
  const r = insertAcknowledgmentsEdits(ctx.src, a, b);
  if (r.error === 'in-preamble') { toast(app, 'Place the caret in the document body to insert an acknowledgments block.'); return false; }
  commitEdits(app, ctx.cur, r.edits, 'insert-acknowledgments-and-funding-block', null, r.sel);
  toast(app, 'Inserted Acknowledgments & Funding Disclosure block.');
  return true;
}

function runOutlineAudit(app, at) {
  const cur = activeCursor(app, at);
  return openDocumentOutlineAudit(app, cur ? cur.f : app.main);
}

register([
  {
    id: 'insert-summary-stats-table-template',
    name: 'Insert Summary Statistics Grid',
    title: 'Insert a publication-grade booktabs summary statistics float (Variable, N, Mean, SD, Min, Max) with unique label and notes',
    synonyms: ['Summary Statistics', 'Descriptive Statistics', 'Sumstats Grid', 'Empirical Summary'],
    when: hasFiles,
    run: (app, _args, at) => runInsertSummaryStats(app, at),
  },
  {
    id: 'insert-balance-table-template',
    name: 'Insert Covariate Balance Grid',
    title: 'Insert an RCT / DiD covariate balance booktabs float (Variable, Control, Treated, Diff., p-value) with unique label and notes',
    synonyms: ['Balance Check', 'Covariate Balance', 'RCT Balance', 'Treatment Control Balance'],
    when: hasFiles,
    run: (app, _args, at) => runInsertBalanceGrid(app, at),
  },
  {
    id: 'audit-tables-captions-and-notes',
    name: 'Audit Floats: Captions, Rules & Labels',
    title: 'Inspect every table, longtable, and sidewaystable float for caption, tab: label, booktabs vs \\hline rules, and in-text references (read-only)',
    synonyms: ['Audit Float Captions', 'Check Booktabs Rules', 'Unreferenced Floats', 'Replication Float Check'],
    when: hasFiles,
    run: (app, _args, at) => runAuditTables(app, at),
  },
  {
    id: 'insert-block-quote-environment',
    name: 'Wrap Selection in Block Quote (quote / quotation)',
    title: 'Wrap selection in \\begin{quote}, insert a quote scaffold at caret, or toggle an enclosing quote / quotation environment',
    synonyms: ['Block Quote', 'Quote Environment', 'Quotation Environment', 'Toggle Quote Quotation'],
    when: hasFiles,
    run: (app, _args, at) => runBlockQuote(app, at),
  },
  {
    id: 'convert-inline-cite-to-footnote-cite',
    name: 'Toggle Inline Citation vs. Footnote Citation',
    title: 'Wrap the citation at the caret inside \\footnote{...} or unwrap a single-citation \\footnote{...} back to an inline citation',
    synonyms: ['Footnote Citation', 'Inline to Footnote Cite', 'Unwrap Footnote Cite', 'Cite Footnote Toggle'],
    when: hasFiles,
    run: (app, _args, at) => runToggleFootnoteCite(app, at),
  },
  {
    id: 'audit-abbreviations-and-spacing',
    name: 'Audit Latin Abbreviations & Inter-Word Spacing',
    title: 'Scan prose for e.g., i.e., et al., cf., vs., etc. sentence-space pitfalls and accidental double spaces (read-only)',
    synonyms: ['Abbreviation Spacing', 'Latin Abbreviations', 'Double Space Audit', 'Inter-Word Spacing'],
    when: hasFiles,
    run: (app, _args, at) => runAuditAbbrevSpacing(app, at),
  },
  {
    id: 'insert-referee-response-scaffold',
    name: 'Insert Referee Response Letter Scaffold',
    title: 'Insert a structured Point-by-Point Response to Referees block (wrapping selected text as the referee comment if present)',
    synonyms: ['Referee Response', 'Point by Point Response', 'Rebuttal Letter', 'Reviewer Reply'],
    when: hasFiles,
    run: (app, _args, at) => runRefereeResponse(app, at),
  },
  {
    id: 'insert-acknowledgments-and-funding-block',
    name: 'Insert Acknowledgments & Funding Disclosure',
    title: 'Insert an Acknowledgments section with funding, conflict-of-interest, and data/code availability placeholders',
    synonyms: ['Acknowledgments Block', 'Funding Disclosure', 'COI Disclosure', 'Replication Statement'],
    when: hasFiles,
    run: (app, _args, at) => runAcknowledgments(app, at),
  },
  {
    id: 'audit-document-structure-and-depth',
    name: 'Audit Document Outline & Section Depth',
    title: 'Display the full heading hierarchy with per-section word counts, flagging skipped heading levels and near-empty sections (read-only)',
    synonyms: ['Outline Depth Audit', 'Section Hierarchy', 'Skipped Heading Levels', 'Empty Sections Audit'],
    when: hasFiles,
    run: (app, _args, at) => runOutlineAudit(app, at),
  },
]);

export const methods = {};
