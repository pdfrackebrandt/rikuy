// Power-user UI/UX wave 191 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. circled a symbol notation ergonomics (src/ui/circleda191.js)
// 2. arrow over symbol notation ergonomics (src/ui/arrowover191.js)
// 3. bar over symbol notation ergonomics (src/ui/barover191.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertCircleda191Edits, cycleCircleda191Edits, openCircleda191Audit } from '../ui/circleda191.js';
import { insertArrowover191Edits, cycleArrowover191Edits, openArrowover191Audit } from '../ui/arrowover191.js';
import { insertBarover191Edits, cycleBarover191Edits, openBarover191Audit } from '../ui/barover191.js';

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
















// ---- 1. Circled A Symbol --------------------

function runInsertCircleda191(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertCircleda191Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-circled-a-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\CircledA' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleCircleda191(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleCircleda191Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a circled a symbol such as \\CircledA or \\textcircled{A}.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-circled-a-symbol-at-caret', res.pos)) return false;
  toast(app, 'Circled A Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditCircleda191(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openCircleda191Audit(app, ctx.f);
}


// ---- 2. Arrow Over Symbol --------------------

function runInsertArrowover191(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertArrowover191Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-arrow-over-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\ArrowOver' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleArrowover191(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleArrowover191Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an arrow over symbol such as \\ArrowOver or \\Vectorarrowhigh.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-arrow-over-symbol-at-caret', res.pos)) return false;
  toast(app, 'Arrow Over Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditArrowover191(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openArrowover191Audit(app, ctx.f);
}


// ---- 3. Bar Over Symbol --------------------

function runInsertBarover191(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertBarover191Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-bar-over-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\BarOver' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleBarover191(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleBarover191Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a bar over symbol such as \\BarOver or \\textasciimacron.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-bar-over-symbol-at-caret', res.pos)) return false;
  toast(app, 'Bar Over Symbol: ' + res.from + ' ¯ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditBarover191(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openBarover191Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-circled-a-symbol', 'Insert Circled A Symbol',
    'Insert \\CircledA at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['CircledA Insert', 'Circled A Symbol Insert', 'CircledA Insert'], runInsertCircleda191),
  cmd('cycle-circled-a-symbol-at-caret', 'Cycle Circled A Symbol at Caret',
    'Cycle the circled a symbol at the caret between \\CircledA and \\textcircled{A} (adds \\usepackage{amssymb} when needed)',
    ['CircledA textcircled Cycle', 'Circled A Symbol Cycle', 'CircledA Cycle'], runCycleCircleda191),
  cmd('audit-circled-a-symbol-notation', 'Audit Circled A Symbol Notation',
    'Check math for pasted Unicode Ⓐ, and spelled-out "circled a symbol" / "circled a", with Jump buttons (read-only)',
    ['Unicode Circled A Symbol Check', 'Spelled Circled A Symbol Check', 'CircledA Check'], runAuditCircleda191),
  cmd('insert-arrow-over-symbol', 'Insert Arrow Over Symbol',
    'Insert \\ArrowOver at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['ArrowOver Insert', 'Arrow Over Symbol Insert', 'ArrowOver Insert'], runInsertArrowover191),
  cmd('cycle-arrow-over-symbol-at-caret', 'Cycle Arrow Over Symbol at Caret',
    'Cycle the arrow over symbol at the caret between \\ArrowOver and \\Vectorarrowhigh (adds \\usepackage{amssymb} when needed)',
    ['ArrowOver Vectorarrowhigh Cycle', 'Arrow Over Symbol Cycle', 'ArrowOver Cycle'], runCycleArrowover191),
  cmd('audit-arrow-over-symbol-notation', 'Audit Arrow Over Symbol Notation',
    'Check math for pasted Unicode →, and spelled-out "arrow over symbol" / "arrow over", with Jump buttons (read-only)',
    ['Unicode Arrow Over Symbol Check', 'Spelled Arrow Over Symbol Check', 'ArrowOver Check'], runAuditArrowover191),
  cmd('insert-bar-over-symbol', 'Insert Bar Over Symbol',
    'Insert \\BarOver at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['BarOver Insert', 'Bar Over Symbol Insert', 'BarOver Insert'], runInsertBarover191),
  cmd('cycle-bar-over-symbol-at-caret', 'Cycle Bar Over Symbol at Caret',
    'Cycle the bar over symbol at the caret between \\BarOver and \\textasciimacron (adds \\usepackage{amssymb} when needed)',
    ['BarOver textasciimacron Cycle', 'Bar Over Symbol Cycle', 'BarOver Cycle'], runCycleBarover191),
  cmd('audit-bar-over-symbol-notation', 'Audit Bar Over Symbol Notation',
    'Check math for pasted Unicode ¯, and spelled-out "bar over symbol" / "bar over", with Jump buttons (read-only)',
    ['Unicode Bar Over Symbol Check', 'Spelled Bar Over Symbol Check', 'BarOver Check'], runAuditBarover191),
]);

export const methods = {};
