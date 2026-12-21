// Power-user UI/UX wave 29 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Math & Operator Ergonomics:
//    - Toggle \limits / \nolimits on Big Operator
//    - Wrap Selection in cases Environment
//    - Cycle Math Symbol Style at Caret
// 2. Label Hygiene & Navigation:
//    - Audit Unused Labels in Document
//    - Normalize Semantic Label Prefixes (Document)
//    - Jump to Label Definition at Caret
// 3. Revise-and-Resubmit Polish:
//    - Insert Reviewer Comment & Response Block
//    - Toggle Revision Highlight (\textcolor{blue}{...})
//    - Accept All Revision Highlights (\textcolor{blue}{...} -> Plain)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { toggleOperatorLimitsEdit, wrapSelectionInCasesEdit, cycleMathSymbolStyleEdit } from '../ui/calcpower.js';
import { openUnusedLabelsAudit, normalizeLabelPrefixesEdits, jumpToLabelDefinition } from '../ui/labelhygiene.js';
import { reviewerBlockEdit, toggleRevisionHighlightEdit, acceptRevisionHighlightsEdits } from '../ui/revpolish.js';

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

function packageEdits(app, names) {
  if (!names.length || !app.packageEdits) return [];
  return app.packageEdits(names) || [];
}

// ---- 1. Math & Operator Ergonomics --------------------------------------------------------------

function runToggleOperatorLimits(app, at) {
  const ctx = ctxOf(app, at);
  const res = ctx ? toggleOperatorLimitsEdit(ctx.src, ctx.cur.a) : { error: 'no-operator' };
  if (res.error) { app.toast('No big operator (\\sum, \\int, \\lim, ...) at the caret.'); return false; }
  commitEdits(app, ctx.cur, res.edits.map((e) => ({ f: ctx.f, ...e })), 'toggle-operator-limits', res.caret);
  app.toast('\\' + res.name + ' limits: ' + (res.state === 'default' ? 'default' : res.state) + '.');
  return true;
}

function runWrapSelectionInCases(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx || ctx.cur.b <= ctx.cur.a) { app.toast('Select the lines to wrap in a cases environment first.'); return false; }
  const res = wrapSelectionInCasesEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error === 'empty') { app.toast('Select the lines to wrap in a cases environment first.'); return false; }
  if (res.error === 'already-cases') { app.toast('The selection is already a cases environment.'); return false; }
  const pk = packageEdits(app, ['amsmath']);
  commitEdits(app, ctx.cur, [{ f: ctx.f, ...res.edit }, ...pk], 'wrap-cases', res.caret);
  app.toast('Wrapped ' + res.rows + ' row' + (res.rows === 1 ? '' : 's') + ' in cases' + (pk.length ? ' (added \\usepackage{amsmath})' : '') + '.');
  return true;
}

function runCycleMathSymbolStyle(app, at) {
  const ctx = ctxOf(app, at);
  const res = ctx ? cycleMathSymbolStyleEdit(ctx.src, ctx.cur.a, ctx.cur.b) : { error: 'no-symbol' };
  if (res.error === 'not-math') { app.toast('Put the caret on a symbol inside math mode.'); return false; }
  if (res.error) { app.toast('No symbol or selection at the caret to restyle.'); return false; }
  const pk = packageEdits(app, res.needs);
  // (a package line added in the preamble moves the body caret along with it)
  const shift = pk.filter((e) => e.f === ctx.f && e.e <= res.edit.s).reduce((d, e) => d + e.t.length - (e.e - e.s), 0);
  commitEdits(app, ctx.cur, [{ f: ctx.f, ...res.edit }, ...pk], 'cycle-math-symbol-style', res.caret + shift);
  app.toast('Math symbol style: ' + (res.next === 'plain' ? 'plain' : '\\' + res.next) + (pk.length ? ' (added \\usepackage{' + res.needs.join('}, \\usepackage{') + '})' : '') + '.');
  return true;
}

// ---- 2. Label Hygiene & Navigation --------------------------------------------------------------

function runNormalizeLabelPrefixes(app, at) {
  if (!hasFiles(app)) return false;
  const cur = activeCursor(app, at);
  const res = normalizeLabelPrefixesEdits(app);
  if (!res.count) {
    app.toast(res.skipped ? 'No label prefixes normalized (' + res.skipped + ' skipped to avoid collisions).' : 'Every label already has a semantic prefix or no known context.');
    return false;
  }
  const c = cur || { f: app.cur || app.main, a: 0, b: 0, fromSource: false };
  commitEdits(app, c, res.edits, 'normalize-label-prefixes');
  app.toast('Normalized ' + res.count + ' label prefix' + (res.count === 1 ? '' : 'es') + (res.skipped ? ' (' + res.skipped + ' skipped to avoid collisions)' : '') + '.');
  return true;
}

// ---- 3. Revise-and-Resubmit Polish --------------------------------------------------------------

function runInsertReviewerBlock(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) return false;
  const res = reviewerBlockEdit(ctx.src, ctx.cur.b);
  commitEdits(app, ctx.cur, [{ f: ctx.f, ...res.edit }], 'reviewer-block', null, res.sel);
  app.toast('Inserted reviewer comment and response block.');
  return true;
}

function runToggleRevisionHighlight(app, at) {
  const ctx = ctxOf(app, at);
  const res = ctx ? toggleRevisionHighlightEdit(ctx.src, ctx.cur.a, ctx.cur.b) : { error: 'no-selection' };
  if (res.error) { app.toast('Select text to highlight, or put the caret inside \\textcolor{...}{...}.'); return false; }
  const pk = res.action === 'wrap' ? packageEdits(app, ['xcolor']) : [];
  commitEdits(app, ctx.cur, [...res.edits.map((e) => ({ f: ctx.f, ...e })), ...pk], 'toggle-revision-highlight', res.caret, res.sel);
  app.toast(res.action === 'wrap' ? 'Highlighted selection as a revision' + (pk.length ? ' (added \\usepackage{xcolor})' : '') + '.' : 'Removed revision highlight.');
  return true;
}

function runAcceptAllRevisionHighlights(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) return false;
  const res = acceptRevisionHighlightsEdits(ctx.src);
  if (!res.count) { app.toast('No \\textcolor{blue}{...} revision highlights in the document body.'); return false; }
  commitEdits(app, ctx.cur, res.edits.map((e) => ({ f: ctx.f, ...e })), 'accept-revision-highlights');
  app.toast('Accepted ' + res.count + ' revision highlight' + (res.count === 1 ? '' : 's') + '.');
  return true;
}

register([
  {
    id: 'toggle-operator-limits',
    name: 'Toggle \\limits / \\nolimits on Big Operator',
    title: 'Cycle the big operator (\\sum, \\prod, \\int, \\lim, ...) at or before the caret: default, \\limits, \\nolimits, default',
    synonyms: ['Toggle Limits', 'Operator Limits', 'Nolimits', 'Limits on Sum', 'Toggle Nolimits'],
    when: hasFiles,
    run: (app, _args, at) => runToggleOperatorLimits(app, at),
  },
  {
    id: 'wrap-selection-in-cases',
    name: 'Wrap Selection in cases Environment',
    title: 'Turn the selected lines (or \\\\-separated expressions) into \\begin{cases}...\\end{cases}, splitting " if ", " for " or ", " into conditions',
    synonyms: ['Wrap in Cases', 'Selection to Cases', 'Piecewise Cases', 'Make Cases'],
    when: hasFiles,
    run: (app, _args, at) => runWrapSelectionInCases(app, at),
  },
  {
    id: 'cycle-math-symbol-style',
    name: 'Cycle Math Symbol Style at Caret',
    title: 'Cycle the selection or symbol in math through plain, \\mathbf, \\boldsymbol, \\mathbb, \\mathcal',
    synonyms: ['Cycle Math Style', 'Bold Math Symbol', 'Mathbb Symbol', 'Mathcal Symbol', 'Boldsymbol'],
    when: hasFiles,
    run: (app, _args, at) => runCycleMathSymbolStyle(app, at),
  },
  {
    id: 'audit-unused-labels',
    name: 'Audit Unused Labels in Document',
    title: 'List \\label{...} never referenced, with Jump and Remove All Unused Labels',
    synonyms: ['Unused Labels', 'Find Unused Labels', 'Label Audit', 'Orphan Labels'],
    when: hasFiles,
    run: (app) => openUnusedLabelsAudit(app),
  },
  {
    id: 'normalize-label-prefixes',
    name: 'Normalize Semantic Label Prefixes (Document)',
    title: 'Add sec:, eq:, fig:, tab:, thm:, lem:, prop:, cor:, def: to unprefixed labels and their references',
    synonyms: ['Normalize Labels', 'Label Prefixes', 'Semantic Labels', 'Add Label Prefixes'],
    when: hasFiles,
    run: (app, _args, at) => runNormalizeLabelPrefixes(app, at),
  },
  {
    id: 'jump-to-label-definition',
    name: 'Jump to Label Definition at Caret',
    title: 'From a \\ref, \\eqref, \\cref, ... at the caret, jump to its \\label{...} (Ctrl+Alt+Left returns)',
    synonyms: ['Go to Label', 'Jump to Label', 'Go to Definition', 'Find Label Definition'],
    when: hasFiles,
    run: (app, _args, at) => { const cur = activeCursor(app, at); return cur ? jumpToLabelDefinition(app, cur) : false; },
  },
  {
    id: 'insert-reviewer-response-block',
    name: 'Insert Reviewer Comment & Response Block',
    title: 'Insert \\paragraph{Reviewer Comment.}, \\paragraph{Response.} and a quote, caret on the first placeholder',
    synonyms: ['Reviewer Response', 'Referee Response', 'R&R Response Block', 'Response to Reviewers'],
    when: hasFiles,
    run: (app, _args, at) => runInsertReviewerBlock(app, at),
  },
  {
    id: 'toggle-revision-highlight',
    name: 'Toggle Revision Highlight (\\textcolor{blue}{...})',
    title: 'Wrap the selection in \\textcolor{blue}{...} (adds xcolor), or unwrap the \\textcolor{...}{...} around the caret',
    synonyms: ['Toggle Revision Highlight', 'Revision Highlight', 'Highlight Revision', 'Blue Highlight Toggle'],
    when: hasFiles,
    run: (app, _args, at) => runToggleRevisionHighlight(app, at),
  },
  {
    id: 'accept-all-revision-highlights',
    name: 'Accept All Revision Highlights (\\textcolor{blue}{...} -> Plain)',
    title: 'Unwrap every \\textcolor{blue}{...} in the document body, keeping the highlighted text',
    synonyms: ['Accept Revision Highlights', 'Remove Blue Highlights', 'Clear Revision Highlights', 'Accept Highlights'],
    when: hasFiles,
    run: (app, _args, at) => runAcceptAllRevisionHighlights(app, at),
  },
]);

export const methods = {};
