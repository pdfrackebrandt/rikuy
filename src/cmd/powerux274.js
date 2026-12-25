// Power-user UI/UX wave 274 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. wasy down arrow symbol notation ergonomics (src/ui/wasydownarrow274.js)
// 2. wasy up arrow symbol notation ergonomics (src/ui/wasyuparrow274.js)
// 3. wasy left arrow symbol notation ergonomics (src/ui/wasleftarrow274.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertWasydownarrow274Edits, cycleWasydownarrow274Edits, openWasydownarrow274Audit } from '../ui/wasydownarrow274.js';
import { insertWasyuparrow274Edits, cycleWasyuparrow274Edits, openWasyuparrow274Audit } from '../ui/wasyuparrow274.js';
import { insertWasleftarrow274Edits, cycleWasleftarrow274Edits, openWasleftarrow274Audit } from '../ui/wasleftarrow274.js';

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
















// ---- 1. Wasy Down Arrow Symbol --------------------

function runInsertWasydownarrow274(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWasydownarrow274Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wasy-down-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\DOWNarrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWasydownarrow274(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWasydownarrow274Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a wasy down arrow symbol such as \\DOWNarrow or \\UParrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wasy-down-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wasy Down Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWasydownarrow274(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWasydownarrow274Audit(app, ctx.f);
}


// ---- 2. Wasy Up Arrow Symbol --------------------

function runInsertWasyuparrow274(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWasyuparrow274Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wasy-up-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\UParrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWasyuparrow274(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWasyuparrow274Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a wasy up arrow symbol such as \\UParrow or \\DOWNarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wasy-up-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wasy Up Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWasyuparrow274(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWasyuparrow274Audit(app, ctx.f);
}


// ---- 3. Wasy Left Arrow Symbol --------------------

function runInsertWasleftarrow274(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWasleftarrow274Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wasy-left-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\LEFTarrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWasleftarrow274(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWasleftarrow274Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a wasy left arrow symbol such as \\LEFTarrow or \\RIGHTarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wasy-left-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wasy Left Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWasleftarrow274(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWasleftarrow274Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-wasy-down-arrow-symbol', 'Insert Wasy Down Arrow Symbol',
    'Insert \\DOWNarrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['DOWNarrow Insert', 'Wasy Down Arrow Symbol Insert', 'DOWNarrow Insert'], runInsertWasydownarrow274),
  cmd('cycle-wasy-down-arrow-symbol-at-caret', 'Cycle Wasy Down Arrow Symbol at Caret',
    'Cycle the wasy down arrow symbol at the caret between \\DOWNarrow and \\UParrow (adds \\usepackage{amssymb} when needed)',
    ['DOWNarrow UParrow Cycle', 'Wasy Down Arrow Symbol Cycle', 'DOWNarrow Cycle'], runCycleWasydownarrow274),
  cmd('audit-wasy-down-arrow-symbol-notation', 'Audit Wasy Down Arrow Symbol Notation',
    'Check math for pasted Unicode ↓, and spelled-out "wasy down arrow symbol" / "wasy down arrow", with Jump buttons (read-only)',
    ['Unicode Wasy Down Arrow Symbol Check', 'Spelled Wasy Down Arrow Symbol Check', 'DOWNarrow Check'], runAuditWasydownarrow274),
  cmd('insert-wasy-up-arrow-symbol', 'Insert Wasy Up Arrow Symbol',
    'Insert \\UParrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['UParrow Insert', 'Wasy Up Arrow Symbol Insert', 'UParrow Insert'], runInsertWasyuparrow274),
  cmd('cycle-wasy-up-arrow-symbol-at-caret', 'Cycle Wasy Up Arrow Symbol at Caret',
    'Cycle the wasy up arrow symbol at the caret between \\UParrow and \\DOWNarrow (adds \\usepackage{amssymb} when needed)',
    ['UParrow DOWNarrow Cycle', 'Wasy Up Arrow Symbol Cycle', 'UParrow Cycle'], runCycleWasyuparrow274),
  cmd('audit-wasy-up-arrow-symbol-notation', 'Audit Wasy Up Arrow Symbol Notation',
    'Check math for pasted Unicode ↑, and spelled-out "wasy up arrow symbol" / "wasy up arrow", with Jump buttons (read-only)',
    ['Unicode Wasy Up Arrow Symbol Check', 'Spelled Wasy Up Arrow Symbol Check', 'UParrow Check'], runAuditWasyuparrow274),
  cmd('insert-wasy-left-arrow-symbol', 'Insert Wasy Left Arrow Symbol',
    'Insert \\LEFTarrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['LEFTarrow Insert', 'Wasy Left Arrow Symbol Insert', 'LEFTarrow Insert'], runInsertWasleftarrow274),
  cmd('cycle-wasy-left-arrow-symbol-at-caret', 'Cycle Wasy Left Arrow Symbol at Caret',
    'Cycle the wasy left arrow symbol at the caret between \\LEFTarrow and \\RIGHTarrow (adds \\usepackage{amssymb} when needed)',
    ['LEFTarrow RIGHTarrow Cycle', 'Wasy Left Arrow Symbol Cycle', 'LEFTarrow Cycle'], runCycleWasleftarrow274),
  cmd('audit-wasy-left-arrow-symbol-notation', 'Audit Wasy Left Arrow Symbol Notation',
    'Check math for pasted Unicode ←, and spelled-out "wasy left arrow symbol" / "wasy left arrow", with Jump buttons (read-only)',
    ['Unicode Wasy Left Arrow Symbol Check', 'Spelled Wasy Left Arrow Symbol Check', 'LEFTarrow Check'], runAuditWasleftarrow274),
]);

export const methods = {};
