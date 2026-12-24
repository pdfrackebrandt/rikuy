// Power-user UI/UX wave 111 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Lower corner delimiter notation ergonomics (src/ui/lcorner111.js)
// 2. Upper corner delimiter notation ergonomics (src/ui/ucorner111.js)
// 3. Corner quote (Quine corner) notation ergonomics (src/ui/cornerquote111.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertLowerCornerEdits, cycleLowerCornerEdits, openLowerCornerAudit } from '../ui/lcorner111.js';
import { insertUpperCornerEdits, cycleUpperCornerEdits, openUpperCornerAudit } from '../ui/ucorner111.js';
import { insertCornerQuoteEdits, cycleCornerQuoteEdits, openCornerQuoteAudit } from '../ui/cornerquote111.js';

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



// ---- 1. Lower Corner --------------------

function runInsertLowerCorner(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLowerCornerEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-llcorner-delimiter', null, res.sel)) return false;
  toast(app, 'Inserted \\llcorner' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLowerCorner(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLowerCornerEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a lower corner delimiter such as \\llcorner or \\lrcorner.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-llcorner-delimiter-at-caret', res.pos)) return false;
  toast(app, 'Lower Corner: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLowerCorner(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLowerCornerAudit(app, ctx.f);
}

// ---- 2. Upper Corner --------------------

function runInsertUpperCorner(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertUpperCornerEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-ulcorner-delimiter', null, res.sel)) return false;
  toast(app, 'Inserted \\ulcorner' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleUpperCorner(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleUpperCornerEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an upper corner delimiter such as \\ulcorner or \\urcorner.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-ulcorner-delimiter-at-caret', res.pos)) return false;
  toast(app, 'Upper Corner: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditUpperCorner(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openUpperCornerAudit(app, ctx.f);
}

// ---- 3. Corner Quote --------------------

function runInsertCornerQuote(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertCornerQuoteEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-corner-quotes', null, res.sel)) return false;
  toast(app, 'Inserted \\ulcorner ' + res.inner + ' \\urcorner' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleCornerQuote(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleCornerQuoteEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a corner quote pair such as \\ulcorner x \\urcorner or \\llcorner x \\lrcorner.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-corner-quotes-at-caret', res.pos)) return false;
  toast(app, 'Corner Quote: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditCornerQuote(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openCornerQuoteAudit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-llcorner-delimiter', 'Insert Lower-Left Corner Delimiter',
    'Insert \\llcorner at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Lower Corner Delimiter Insert', 'Llcorner Insert', 'Bottom Left Corner Insert'], runInsertLowerCorner),
  cmd('cycle-lower-corner-delimiter-at-caret', 'Cycle Lower Corner Delimiter at Caret',
    'Cycle the lower corner delimiter at the caret through \\llcorner and \\lrcorner (adds \\usepackage{amssymb} when needed)',
    ['Lower Corner Delimiter Cycle', 'Llcorner Lrcorner Cycle', 'Lrcorner Cycle'], runCycleLowerCorner),
  cmd('audit-lower-corner-delimiter-notation', 'Audit Lower Corner Delimiter Notation',
    'Check math for pasted Unicode ⌞ ⌟, and spelled-out "llcorner" / "lrcorner", with Jump buttons (read-only)',
    ['Unicode Lower Corner Check', 'Spelled Llcorner Check', 'Lrcorner Notation Check'], runAuditLowerCorner),
  cmd('insert-ulcorner-delimiter', 'Insert Upper-Left Corner Delimiter',
    'Insert \\ulcorner at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Upper Corner Delimiter Insert', 'Ulcorner Insert', 'Top Left Corner Insert'], runInsertUpperCorner),
  cmd('cycle-upper-corner-delimiter-at-caret', 'Cycle Upper Corner Delimiter at Caret',
    'Cycle the upper corner delimiter at the caret through \\ulcorner and \\urcorner (adds \\usepackage{amssymb} when needed)',
    ['Upper Corner Delimiter Cycle', 'Ulcorner Urcorner Cycle', 'Urcorner Cycle'], runCycleUpperCorner),
  cmd('audit-upper-corner-delimiter-notation', 'Audit Upper Corner Delimiter Notation',
    'Check math for pasted Unicode ⌜ ⌝, and spelled-out "ulcorner" / "urcorner", with Jump buttons (read-only)',
    ['Unicode Upper Corner Check', 'Spelled Ulcorner Check', 'Urcorner Notation Check'], runAuditUpperCorner),
  cmd('insert-corner-quotes', 'Insert Corner Quotes',
    'Insert \\ulcorner x \\urcorner at the caret (wrapping the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed), with the content selected',
    ['Corner Quote Insert', 'Quine Corners Insert', 'Corner Delimiter Pair Insert'], runInsertCornerQuote),
  cmd('cycle-corner-quotes-at-caret', 'Cycle Corner Quotes at Caret',
    'Cycle the corner quote pair at the caret through \\ulcorner x \\urcorner, \\llcorner x \\lrcorner, \\left\\ulcorner x \\right\\urcorner and \\left\\llcorner x \\right\\lrcorner (adds \\usepackage{amssymb} when needed)',
    ['Corner Quote Cycle', 'Quine Corners Cycle', 'Corner Delimiter Pair Cycle'], runCycleCornerQuote),
  cmd('audit-corner-quote-notation', 'Audit Corner Quote Notation',
    'Check math for unmatched \\ulcorner / \\urcorner or \\llcorner / \\lrcorner, mixed upper and lower corners in one pair, and \\left / \\right on only one side, with Jump buttons (read-only)',
    ['Unmatched Corner Quote Check', 'Mixed Corner Pair Check', 'Quine Corners Check'], runAuditCornerQuote),
]);

export const methods = {};
