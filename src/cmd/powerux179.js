// Power-user UI/UX wave 179 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. full moon symbol notation ergonomics (src/ui/fullmoon179.js)
// 2. new moon symbol notation ergonomics (src/ui/newmoon179.js)
// 3. vernal symbol notation ergonomics (src/ui/vernal179.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertFullmoon179Edits, cycleFullmoon179Edits, openFullmoon179Audit } from '../ui/fullmoon179.js';
import { insertNewmoon179Edits, cycleNewmoon179Edits, openNewmoon179Audit } from '../ui/newmoon179.js';
import { insertVernal179Edits, cycleVernal179Edits, openVernal179Audit } from '../ui/vernal179.js';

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
















// ---- 1. Full Moon Symbol --------------------

function runInsertFullmoon179(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertFullmoon179Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-full-moon-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\fullmoon' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleFullmoon179(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleFullmoon179Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a full moon symbol such as \\fullmoon or \\newmoon.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-full-moon-symbol-at-caret', res.pos)) return false;
  toast(app, 'Full Moon Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditFullmoon179(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openFullmoon179Audit(app, ctx.f);
}


// ---- 2. New Moon Symbol --------------------

function runInsertNewmoon179(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertNewmoon179Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-new-moon-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\newmoon' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleNewmoon179(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleNewmoon179Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a new moon symbol such as \\newmoon or \\fullmoon.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-new-moon-symbol-at-caret', res.pos)) return false;
  toast(app, 'New Moon Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditNewmoon179(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openNewmoon179Audit(app, ctx.f);
}


// ---- 3. Vernal Symbol --------------------

function runInsertVernal179(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertVernal179Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-vernal-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\vernal' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleVernal179(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleVernal179Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an vernal symbol such as \\vernal or \\ascnode.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-vernal-symbol-at-caret', res.pos)) return false;
  toast(app, 'Vernal Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditVernal179(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openVernal179Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-full-moon-symbol', 'Insert Full Moon Symbol',
    'Insert \\fullmoon at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['fullmoon Insert', 'Full Moon Symbol Insert', 'fullmoon Insert'], runInsertFullmoon179),
  cmd('cycle-full-moon-symbol-at-caret', 'Cycle Full Moon Symbol at Caret',
    'Cycle the full moon symbol at the caret between \\fullmoon and \\newmoon (adds \\usepackage{amssymb} when needed)',
    ['fullmoon newmoon Cycle', 'Full Moon Symbol Cycle', 'fullmoon Cycle'], runCycleFullmoon179),
  cmd('audit-full-moon-symbol-notation', 'Audit Full Moon Symbol Notation',
    'Check math for pasted Unicode 🌕, and spelled-out "full moon symbol" / "full moon", with Jump buttons (read-only)',
    ['Unicode Full Moon Symbol Check', 'Spelled Full Moon Symbol Check', 'fullmoon Check'], runAuditFullmoon179),
  cmd('insert-new-moon-symbol', 'Insert New Moon Symbol',
    'Insert \\newmoon at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['newmoon Insert', 'New Moon Symbol Insert', 'newmoon Insert'], runInsertNewmoon179),
  cmd('cycle-new-moon-symbol-at-caret', 'Cycle New Moon Symbol at Caret',
    'Cycle the new moon symbol at the caret between \\newmoon and \\fullmoon (adds \\usepackage{amssymb} when needed)',
    ['newmoon fullmoon Cycle', 'New Moon Symbol Cycle', 'newmoon Cycle'], runCycleNewmoon179),
  cmd('audit-new-moon-symbol-notation', 'Audit New Moon Symbol Notation',
    'Check math for pasted Unicode 🌑, and spelled-out "new moon symbol" / "new moon", with Jump buttons (read-only)',
    ['Unicode New Moon Symbol Check', 'Spelled New Moon Symbol Check', 'newmoon Check'], runAuditNewmoon179),
  cmd('insert-vernal-symbol', 'Insert Vernal Symbol',
    'Insert \\vernal at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['vernal Insert', 'Vernal Symbol Insert', 'vernal Insert'], runInsertVernal179),
  cmd('cycle-vernal-symbol-at-caret', 'Cycle Vernal Symbol at Caret',
    'Cycle the vernal symbol at the caret between \\vernal and \\ascnode (adds \\usepackage{amssymb} when needed)',
    ['vernal ascnode Cycle', 'Vernal Symbol Cycle', 'vernal Cycle'], runCycleVernal179),
  cmd('audit-vernal-symbol-notation', 'Audit Vernal Symbol Notation',
    'Check math for pasted Unicode ♈, and spelled-out "vernal symbol" / "vernal equinox", with Jump buttons (read-only)',
    ['Unicode Vernal Symbol Check', 'Spelled Vernal Symbol Check', 'vernal Check'], runAuditVernal179),
]);

export const methods = {};
