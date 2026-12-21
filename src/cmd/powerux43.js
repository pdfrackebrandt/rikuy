// Power-user UI/UX wave 43 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Citation & Bibliography Ergonomics (src/ui/citeergo.js):
//    - Cycle Natbib Citation Command (\cite -> \citep -> \citet -> \citeauthor -> \citeyear -> \citealp)
//    - Merge Adjacent Citations at the Selection / Caret
//    - Split Multi-Key Citation into individual citations
// 2. Page Geometry, Margins & Columns (src/ui/layoutpower.js):
//    - Toggle Two-Column Layout (twocolumn class option)
//    - Cycle Geometry Margins (1in -> 1.25in -> 0.75in -> 2.5cm)
//    - Toggle Landscape Page Block (pdflscape)
// 3. Color Callouts, Todos & Revision Polish (src/ui/reviewergo.js):
//    - Wrap Selection in Color Highlight (\textcolor red -> blue -> teal -> plain)
//    - Insert Inline Todo Note (\todo or \textcolor{red}{[TODO: ...]})
//    - Audit Todo & Fixme Markers (read-only)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { cycleNatbibCiteEdit, mergeAdjacentCitationsEdit, splitMultiKeyCitationEdit } from '../ui/citeergo.js';
import { toggleTwocolumnEdit, cycleGeometryMarginsEdit, toggleLandscapeEdit } from '../ui/layoutpower.js';
import { wrapColorHighlightEdit, insertInlineTodoEdit, auditTodoSummary } from '../ui/reviewergo.js';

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

// ---- 1. Citations ------------------------------------------------------------------------------

function runCycleCite(app, at) {
  const ctx = texCtx(app, at, 'the citation is');
  if (!ctx) return false;
  const res = cycleNatbibCiteEdit(ctx.src, ctx.cur.b > ctx.cur.a ? ctx.cur.a : ctx.cur.a);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'cycle-natbib-cite-command', res.caret);
  toast(app, 'Citation command: \\' + res.from + ' \u2192 \\' + res.to + '.');
  return true;
}

function runMergeCites(app, at) {
  const ctx = texCtx(app, at, 'the citations are');
  if (!ctx) return false;
  const res = mergeAdjacentCitationsEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'merge-adjacent-citations-selection', res.caret);
  toast(app, 'Merged ' + res.count + ' adjacent citations into \\' + res.name + '{' + res.keys.join(', ') + '}'
    + (res.dropped ? ' (' + res.dropped + ' duplicate key' + (res.dropped === 1 ? '' : 's') + ' removed)' : '') + '.');
  return true;
}

function runSplitCite(app, at) {
  const ctx = texCtx(app, at, 'the citation is');
  if (!ctx) return false;
  const res = splitMultiKeyCitationEdit(ctx.src, ctx.cur.a);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'split-multi-key-citation', res.caret);
  toast(app, 'Split \\' + res.name + ' into ' + res.count + ' separate citations.');
  return true;
}

// ---- 2. Layout ---------------------------------------------------------------------------------

function runToggleTwocolumn(app, at) {
  const ctx = texCtx(app, at, 'the document is');
  if (!ctx) return false;
  const res = toggleTwocolumnEdit(ctx.src);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'toggle-twocolumn-layout');
  toast(app, res.on ? 'Two-column layout on (twocolumn added to \\documentclass).' : 'Two-column layout off (twocolumn removed from \\documentclass).');
  return true;
}

function runCycleMargins(app, at) {
  const ctx = texCtx(app, at, 'the document is');
  if (!ctx) return false;
  const res = cycleGeometryMarginsEdit(ctx.src);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'cycle-geometry-margins');
  toast(app, res.added ? 'Loaded geometry with margin=' + res.to + '.'
    : 'Geometry margin: ' + (res.from ? res.from + ' \u2192 ' : '') + res.to + '.');
  return true;
}

function runToggleLandscape(app, at) {
  const ctx = texCtx(app, at, 'the landscape block is');
  if (!ctx) return false;
  const res = toggleLandscapeEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'toggle-landscape-page-block', res.caret);
  toast(app, res.unwrap ? 'Removed the landscape block (content kept).'
    : 'Wrapped the ' + res.what + ' in a landscape page' + pkgsMsg(res.added) + '.');
  return true;
}

// ---- 3. Review ---------------------------------------------------------------------------------

function runHighlight(app, at) {
  const ctx = texCtx(app, at, 'the text to highlight is');
  if (!ctx) return false;
  const res = wrapColorHighlightEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, res.error); return false; }
  commitEdits(app, ctx.cur, res.edits, 'wrap-selection-color-highlight', res.caret);
  toast(app, res.action === 'unwrap' ? 'Removed the ' + res.from + ' color highlight.'
    : res.action === 'cycle' ? 'Highlight color: ' + res.from + ' \u2192 ' + res.to + '.'
      : 'Highlighted in red (\\textcolor{red})' + pkgsMsg(res.added) + '.');
  return true;
}

function runInsertTodo(app, at) {
  const ctx = texCtx(app, at, 'the note should go');
  if (!ctx) return false;
  const res = insertInlineTodoEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  commitEdits(app, ctx.cur, res.edits, 'insert-inline-todo-note', res.caret, res.sel);
  toast(app, 'Inserted ' + (res.kind === 'todo' ? 'a \\todo note' : 'a \\textcolor{red}{[TODO: ...]} note')
    + (res.wrapped ? ' with the selected text' : '') + pkgsMsg(res.added) + '.');
  return true;
}

function runAuditTodos(app, at) {
  const cur = activeCursor(app, at);
  const curFile = cur ? cur.f : (app && app.main);
  const files = [];
  if (app && app.files) {
    for (const f of [...app.files.keys()].sort()) {
      if (/\.tex$/i.test(f) && typeof app.src(f) === 'string') files.push([f, app.src(f)]);
    }
  }
  if (!files.length && curFile != null && typeof app.src(curFile) === 'string') files.push([curFile, app.src(curFile)]);
  if (!files.length) { toast(app, 'Open a document to audit its TODO / FIXME markers.'); return false; }
  files.sort((x, y) => (x[0] === app.main ? -1 : y[0] === app.main ? 1 : x[0].localeCompare(y[0])));
  toast(app, auditTodoSummary(files, files.length > 1));
  return true;
}

// ---- Command Registry (Tell Me / Alt+Q only: zero new keyboard shortcuts) -----------------------

register([
  {
    id: 'cycle-natbib-cite-command',
    name: 'Cycle Natbib Citation Command (\\cite, \\citep, \\citet, \\citeauthor, \\citeyear, \\citealp)',
    title: 'Cycle the citation command at the caret through \\cite, \\citep, \\citet, \\citeauthor, \\citeyear and \\citealp, keeping its optional notes and keys',
    synonyms: ['Cycle Citation Command', 'Switch Cite Style', 'Natbib Cite Cycle', 'Change Citation Command'],
    when: hasFiles,
    run: (app, _args, at) => runCycleCite(app, at),
  },
  {
    id: 'merge-adjacent-citations-selection',
    name: 'Merge Adjacent Citations at Selection / Caret',
    title: 'Merge adjacent citation commands in the selection (or next to the caret) into one citation with deduplicated keys in order',
    synonyms: ['Merge Citations Here', 'Combine Neighbouring Citations', 'Join Adjacent Cites'],
    when: hasFiles,
    run: (app, _args, at) => runMergeCites(app, at),
  },
  {
    id: 'split-multi-key-citation',
    name: 'Split Multi-Key Citation into Separate Citations',
    title: 'Split the multi-key citation at the caret (\\citep{a, b, c}) into \\citep{a}, \\citep{b}, \\citep{c}, keeping the command name',
    synonyms: ['Split Citation', 'Separate Citation Keys', 'Unmerge Citations'],
    when: hasFiles,
    run: (app, _args, at) => runSplitCite(app, at),
  },
  {
    id: 'toggle-twocolumn-layout',
    name: 'Toggle Two-Column Layout (twocolumn class option)',
    title: 'Add or remove the twocolumn option in \\documentclass[...]{...}, creating or cleaning up the option list as needed',
    synonyms: ['Two Column Layout', 'Twocolumn', 'Toggle Two Columns'],
    when: hasFiles,
    run: (app, _args, at) => runToggleTwocolumn(app, at),
  },
  {
    id: 'cycle-geometry-margins',
    name: 'Cycle Geometry Margins (1in, 1.25in, 0.75in, 2.5cm)',
    title: 'Cycle the geometry margin through 1in, 1.25in, 0.75in and 2.5cm, loading \\usepackage[margin=1in]{geometry} when geometry is not loaded',
    synonyms: ['Cycle Margins', 'Geometry Margin Presets', 'Change Page Margins'],
    when: hasFiles,
    run: (app, _args, at) => runCycleMargins(app, at),
  },
  {
    id: 'toggle-landscape-page-block',
    name: 'Toggle Landscape Page Block (pdflscape)',
    title: 'Wrap the selection or the enclosing table/figure in a landscape environment (loading pdflscape if missing), or unwrap an enclosing landscape block',
    synonyms: ['Landscape Block', 'Landscape Page', 'Wrap in Landscape'],
    when: hasFiles,
    run: (app, _args, at) => runToggleLandscape(app, at),
  },
  {
    id: 'wrap-selection-color-highlight',
    name: 'Wrap Selection in Color Highlight (red, blue, teal)',
    title: 'Wrap the selection or word at the caret in \\textcolor{red}{...}; inside a highlight, cycle red, blue, teal and then back to plain text',
    synonyms: ['Color Highlight', 'Highlight Selection', 'Textcolor Highlight'],
    when: hasFiles,
    run: (app, _args, at) => runHighlight(app, at),
  },
  {
    id: 'insert-inline-todo-note',
    name: 'Insert Inline Todo Note (\\todo or [TODO: ...])',
    title: 'Insert \\todo{...} when todonotes is loaded, otherwise \\textcolor{red}{[TODO: ...]} (loading xcolor if missing), wrapping the selected text',
    synonyms: ['Inline Todo', 'Add Todo Note', 'Insert TODO Marker'],
    when: hasFiles,
    run: (app, _args, at) => runInsertTodo(app, at),
  },
  {
    id: 'audit-todo-and-fixme-markers',
    name: 'Audit Todo & Fixme Markers (\\todo, \\fxnote, % TODO, % FIXME)',
    title: 'Count \\todo, \\fxnote, % TODO, % FIXME and [TODO: markers in this document and the project\'s .tex files, listing where they are (read-only)',
    synonyms: ['Audit Todos', 'Find TODO Markers', 'FIXME Audit', 'List Todo Notes'],
    when: hasFiles,
    run: (app, _args, at) => runAuditTodos(app, at),
  },
]);

export const methods = {};
