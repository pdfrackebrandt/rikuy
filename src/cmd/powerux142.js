// Power-user UI/UX wave 142 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Recycling symbol notation ergonomics (src/ui/recycling142.js)
// 2. Bicycle symbol notation ergonomics (src/ui/bicycle142.js)
// 3. Wheelchair symbol notation ergonomics (src/ui/wheelchair142.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertRecycling142Edits, cycleRecycling142Edits, openRecycling142Audit } from '../ui/recycling142.js';
import { insertBicycle142Edits, cycleBicycle142Edits, openBicycle142Audit } from '../ui/bicycle142.js';
import { insertWheelchair142Edits, cycleWheelchair142Edits, openWheelchair142Audit } from '../ui/wheelchair142.js';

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
















// ---- 1. Recycling Symbol --------------------

function runInsertRecycling142(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertRecycling142Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-recycling-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Recycling' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleRecycling142(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleRecycling142Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a recycling symbol such as \\Recycling or \\Mundus.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-recycling-symbol-at-caret', res.pos)) return false;
  toast(app, 'Recycling Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditRecycling142(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openRecycling142Audit(app, ctx.f);
}


// ---- 2. Bicycle Symbol --------------------

function runInsertBicycle142(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertBicycle142Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-bicycle-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Bicycle' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleBicycle142(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleBicycle142Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a bicycle symbol such as \\Bicycle or \\Coffeecup.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-bicycle-symbol-at-caret', res.pos)) return false;
  toast(app, 'Bicycle Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditBicycle142(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openBicycle142Audit(app, ctx.f);
}


// ---- 3. Wheelchair Symbol --------------------

function runInsertWheelchair142(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWheelchair142Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wheelchair-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Wheelchair' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWheelchair142(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWheelchair142Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a wheelchair symbol such as \\Wheelchair or \\Bat.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wheelchair-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wheelchair Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWheelchair142(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWheelchair142Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-recycling-symbol', 'Insert Recycling Symbol',
    'Insert \\Recycling at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Recycling Insert', 'Recycling Symbol Insert', 'Recycle Symbol Insert'], runInsertRecycling142),
  cmd('cycle-recycling-symbol-at-caret', 'Cycle Recycling Symbol at Caret',
    'Cycle the recycling symbol at the caret between \\Recycling and \\Mundus (adds \\usepackage{amssymb} when needed)',
    ['Recycling Mundus Cycle', 'Recycling Symbol Cycle', 'Recycle Symbol Cycle'], runCycleRecycling142),
  cmd('audit-recycling-symbol-notation', 'Audit Recycling Symbol Notation',
    'Check math for pasted Unicode ♻, and spelled-out "recycling symbol" / "recycle symbol" / "recycling" / "Recycling", with Jump buttons (read-only)',
    ['Unicode Recycling Symbol Check', 'Spelled Recycling Symbol Check', 'Recycling Check'], runAuditRecycling142),
  cmd('insert-bicycle-symbol', 'Insert Bicycle Symbol',
    'Insert \\Bicycle at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Bicycle Insert', 'Bicycle Symbol Insert', 'Bicycle Sign Insert'], runInsertBicycle142),
  cmd('cycle-bicycle-symbol-at-caret', 'Cycle Bicycle Symbol at Caret',
    'Cycle the bicycle symbol at the caret between \\Bicycle and \\Coffeecup (adds \\usepackage{amssymb} when needed)',
    ['Bicycle Coffeecup Cycle', 'Bicycle Symbol Cycle', 'Bicycle Sign Cycle'], runCycleBicycle142),
  cmd('audit-bicycle-symbol-notation', 'Audit Bicycle Symbol Notation',
    'Check math for pasted Unicode 🚲, and spelled-out "bicycle symbol" / "bicycle sign" / "bicycle" / "Bicycle", with Jump buttons (read-only)',
    ['Unicode Bicycle Symbol Check', 'Spelled Bicycle Symbol Check', 'Bicycle Check'], runAuditBicycle142),
  cmd('insert-wheelchair-symbol', 'Insert Wheelchair Symbol',
    'Insert \\Wheelchair at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Wheelchair Insert', 'Wheelchair Symbol Insert', 'Wheelchair Sign Insert'], runInsertWheelchair142),
  cmd('cycle-wheelchair-symbol-at-caret', 'Cycle Wheelchair Symbol at Caret',
    'Cycle the wheelchair symbol at the caret between \\Wheelchair and \\Bat (adds \\usepackage{amssymb} when needed)',
    ['Wheelchair Bat Cycle', 'Wheelchair Symbol Cycle', 'Wheelchair Sign Cycle'], runCycleWheelchair142),
  cmd('audit-wheelchair-symbol-notation', 'Audit Wheelchair Symbol Notation',
    'Check math for pasted Unicode ♿, and spelled-out "wheelchair symbol" / "wheelchair sign" / "wheelchair" / "Wheelchair", with Jump buttons (read-only)',
    ['Unicode Wheelchair Symbol Check', 'Spelled Wheelchair Symbol Check', 'Wheelchair Check'], runAuditWheelchair142),
]);

export const methods = {};
