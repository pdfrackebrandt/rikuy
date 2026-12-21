// Power-user UI/UX wave 45 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Sectioning & Document Hierarchy Ergonomics (src/ui/secflow.js):
//    - Promote / Demote Section Heading by One Level
//    - Generate \label{...} for Unlabeled Section Headings
// 2. Quotation, Emphasis & Academic Prose Polish (src/ui/proseergo.js):
//    - Cycle Text Emphasis (\emph -> \textbf -> \textsc -> \underline -> plain)
//    - Convert Straight & LaTeX Quotes to \enquote{...}
//    - Audit Passive & Weasel Phrases (read-only)
// 3. Package Load Order & Preamble Setup (src/ui/buildhygiene.js):
//    - Audit Package Load Order (read-only)
//    - Insert / Remove TikZ Externalization in Preamble
//    - Insert / Remove siunitx Setup in Preamble
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { headingLevelEdit, sectionLabelEdits } from '../ui/secflow.js';
import { cycleEmphasisEdit, quoteConversionEdits, openWeaselAudit } from '../ui/proseergo.js';
import { openPackageOrderAudit, tikzExternalizeEdits, siunitxSetupEdits } from '../ui/buildhygiene.js';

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
  return { f: cur.f, cur, src };
}


const OPEN_FIRST = 'Open a document first.';
function toast(app, msg) { if (app && app.toast) app.toast(msg); }
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);

function projectTexts(app) {
  const out = [];
  if (app.files) for (const [, v] of app.files) {
    const t = typeof v === 'string' ? v : (v && typeof v.text === 'string' ? v.text : null);
    if (t != null) out.push(t);
  }
  return out;
}

// ---- 1. Sectioning -----------------------------------------------------------------------------

function runHeadingLevel(app, at, dir) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const mainSrc = app.src(app.main);
  const res = headingLevelEdit(ctx.src, ctx.cur.a, ctx.cur.b, dir, typeof mainSrc === 'string' ? mainSrc : ctx.src);
  if (res.error === 'no-heading') { toast(app, 'No section heading found on this line or above the caret.'); return false; }
  if (res.error === 'top') { toast(app, '\\' + res.cmd + ' is already at the top heading level' + (res.cmd === 'section' && res.top === 'section' ? ' (\\chapter exists only in book and report classes).' : '.')); return false; }
  if (res.error === 'bottom') { toast(app, '\\subparagraph is already the lowest heading level.'); return false; }
  commitEdits(app, ctx.cur, [{ f: ctx.f, ...res.edit }], dir < 0 ? 'promote-section-heading-level' : 'demote-section-heading-level');
  toast(app, (dir < 0 ? 'Promoted' : 'Demoted') + ' \\' + res.from + (res.star ? '*' : '') + ' to \\' + res.to + (res.star ? '*' : '') + ' (line ' + res.line + ').');
  return true;
}

function runSectionLabels(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = sectionLabelEdits(ctx.src, projectTexts(app));
  if (!res.headings) { toast(app, 'No chapter, section or subsection headings found in this file.'); return false; }
  if (!res.added.length) { toast(app, 'All headings already labeled.'); return false; }
  commitEdits(app, ctx.cur, res.edits.map((e) => ({ f: ctx.f, ...e })), 'generate-section-labels-from-titles');
  toast(app, 'Added ' + plural(res.added.length, 'section label', 'section labels') + ': ' + res.added.slice(0, 4).join(', ') + (res.added.length > 4 ? ', …' : '') + '.');
  return true;
}

// ---- 2. Prose -----------------------------------------------------------------------------------

function runCycleEmphasis(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleEmphasisEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Select some text, or place the caret in a word, to cycle its emphasis.'); return false; }
  commitEdits(app, ctx.cur, res.edits.map((e) => ({ f: ctx.f, ...e })), 'cycle-text-emphasis-command', null, res.sel);
  toast(app, res.to === 'plain' ? 'Removed \\' + res.from + '{...}: plain text.' : (res.from === 'plain' ? 'Wrapped in \\emph{...}.' : 'Changed \\' + res.from + '{...} to \\' + res.to + '{...}.'));
  return true;
}

function runQuoteConversion(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const mainSrc = app.src(app.main);
  const sel = ctx.cur.b > ctx.cur.a ? [ctx.cur.a, ctx.cur.b] : null;
  const res = quoteConversionEdits(ctx.src, sel, typeof mainSrc === 'string' ? mainSrc : ctx.src);
  if (!res.count) { toast(app, 'No quotes to convert' + (res.inSel ? ' in the selection.' : '.')); return false; }
  const eds = res.edits.map((e) => (e.main ? { f: app.main, ...e } : { f: ctx.f, ...e }));
  commitEdits(app, ctx.cur, eds, 'convert-straight-quotes-to-csquotes');
  toast(app, 'Converted ' + plural(res.count, 'quotation', 'quotations') + ' to \\enquote{...}' + (res.inSel ? ' in the selection' : '')
    + (res.notes && res.notes.length ? ' (' + res.notes.join(', ') + ')' : '') + '.');
  return true;
}

function runWeaselAudit(app, at) {
  const ctx = ctxOf(app, at);
  return openWeaselAudit(app, ctx ? ctx.f : null);
}

// ---- 3. Preamble --------------------------------------------------------------------------------

function runPackageOrderAudit(app) {
  return openPackageOrderAudit(app);
}

function runPreambleToggle(app, at, fn, kind, what) {
  const main = app.main;
  const mainSrc = app.src(main);
  if (typeof mainSrc !== 'string') { toast(app, OPEN_FIRST); return false; }
  const res = fn(mainSrc);
  if (res.error === 'no-preamble') { toast(app, 'The main file has no preamble (no \\begin{document}) to hold ' + what + '.'); return false; }
  if (!res.edits.length) { toast(app, 'Nothing to change for ' + what + '.'); return false; }
  const ctx = ctxOf(app, at);
  const cur = ctx ? ctx.cur : { f: main, a: 0, b: 0, fromSource: false };
  commitEdits(app, cur, res.edits.map((e) => ({ f: main, ...e })), kind);
  toast(app, (res.action === 'removed' ? 'Removed ' : 'Inserted ') + what + ' in the preamble'
    + (res.notes && res.notes.length ? ' (' + res.notes.join(', ') + ')' : '') + '.');
  return true;
}

register([
  {
    id: 'promote-section-heading-level',
    name: 'Promote Section Heading by One Level',
    title: 'Raise the heading on the current line (or the nearest heading above the caret) by one level, e.g. \\subsection to \\section, keeping * and [short title]',
    synonyms: ['Promote Heading', 'Raise Heading Level', 'Heading Level Up', 'Outdent Heading'],
    when: hasFiles,
    run: (app, _args, at) => runHeadingLevel(app, at, -1),
  },
  {
    id: 'demote-section-heading-level',
    name: 'Demote Section Heading by One Level',
    title: 'Lower the heading on the current line (or the nearest heading above the caret) by one level, e.g. \\section to \\subsection, keeping * and [short title]',
    synonyms: ['Demote Heading', 'Lower Heading Level', 'Heading Level Down', 'Indent Heading'],
    when: hasFiles,
    run: (app, _args, at) => runHeadingLevel(app, at, 1),
  },
  {
    id: 'generate-section-labels-from-titles',
    name: 'Generate Labels for Unlabeled Section Headings',
    title: 'Insert \\label{sec:...} (ch:, subsec:, subsubsec:) after every chapter/section/subsection heading without a label, slugged from its title and unique',
    synonyms: ['Auto Label Sections', 'Label All Headings', 'Section Labels from Titles', 'Add Missing Section Labels'],
    when: hasFiles,
    run: (app, _args, at) => runSectionLabels(app, at),
  },
  {
    id: 'cycle-text-emphasis-command',
    name: 'Cycle Text Emphasis (emph, bold, small caps, underline, plain)',
    title: 'Cycle the selection or word at the caret through \\emph, \\textbf, \\textsc, \\underline and plain text',
    synonyms: ['Cycle Emphasis', 'Emphasis Cycle', 'Toggle Emphasis Style', 'Rotate Text Style'],
    when: hasFiles,
    run: (app, _args, at) => runCycleEmphasis(app, at),
  },
  {
    id: 'convert-straight-quotes-to-csquotes',
    name: 'Convert Straight & LaTeX Quotes to \\enquote{...}',
    title: 'Turn "..." and ``...\'\' into \\enquote{...} in the selection or document body, skipping comments, math and verbatim, and load csquotes if missing',
    synonyms: ['Quotes to enquote', 'csquotes Quotes', 'Smart Quotes to enquote', 'Straight Quotes'],
    when: hasFiles,
    run: (app, _args, at) => runQuoteConversion(app, at),
  },
  {
    id: 'audit-passive-and-weasel-phrases',
    name: 'Audit Passive & Weasel Phrases',
    title: 'List hedging and filler phrases (very, basically, clearly, in order to, ...) in the document body with counts and Jump buttons (read-only)',
    synonyms: ['Weasel Words', 'Hedging Phrases', 'Filler Words Audit', 'Prose Audit'],
    when: hasFiles,
    run: (app, _args, at) => runWeaselAudit(app, at),
  },
  {
    id: 'audit-package-load-order',
    name: 'Audit Package Load Order',
    title: 'Check the preamble for packages loaded after hyperref, cleveref before hyperref, csquotes before babel, and duplicate \\usepackage lines (read-only)',
    synonyms: ['Package Order', 'Load Order Check', 'hyperref Order', 'Duplicate Packages'],
    when: hasFiles,
    run: (app) => runPackageOrderAudit(app),
  },
  {
    id: 'insert-tikz-externalize-preamble',
    name: 'Insert / Remove TikZ Externalization in Preamble',
    title: 'Toggle \\usetikzlibrary{external} and \\tikzexternalize[prefix=tikz-cache/] in the preamble, loading tikz if missing',
    synonyms: ['TikZ Externalize', 'Externalize TikZ Pictures', 'TikZ Cache', 'tikzexternalize'],
    when: hasFiles,
    run: (app, _args, at) => runPreambleToggle(app, at, tikzExternalizeEdits, 'insert-tikz-externalize-preamble', 'TikZ externalization'),
  },
  {
    id: 'insert-siunitx-setup-preamble',
    name: 'Insert / Remove siunitx Setup in Preamble',
    title: 'Toggle \\sisetup{detect-all, group-separator={,}, group-minimum-digits=4, table-align-text-post=false} in the preamble, loading siunitx if missing',
    synonyms: ['siunitx Setup', 'sisetup', 'Number Grouping Setup', 'siunitx Defaults'],
    when: hasFiles,
    run: (app, _args, at) => runPreambleToggle(app, at, siunitxSetupEdits, 'insert-siunitx-setup-preamble', 'the siunitx setup'),
  },
]);

export const methods = {};
