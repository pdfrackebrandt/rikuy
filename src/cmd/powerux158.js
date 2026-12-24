// Power-user UI/UX wave 158 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. bleach symbol notation ergonomics (src/ui/bleach158.js)
// 2. tumbler symbol notation ergonomics (src/ui/tumbler158.js)
// 3. hand wash symbol notation ergonomics (src/ui/handwash158.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertBleach158Edits, cycleBleach158Edits, openBleach158Audit } from '../ui/bleach158.js';
import { insertTumbler158Edits, cycleTumbler158Edits, openTumbler158Audit } from '../ui/tumbler158.js';
import { insertHandwash158Edits, cycleHandwash158Edits, openHandwash158Audit } from '../ui/handwash158.js';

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
















// ---- 1. Bleach Symbol --------------------

function runInsertBleach158(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertBleach158Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-bleach-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Bleech' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleBleach158(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleBleach158Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an bleach symbol such as \\Bleech or \\NoBleech.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-bleach-symbol-at-caret', res.pos)) return false;
  toast(app, 'Bleach Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditBleach158(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openBleach158Audit(app, ctx.f);
}


// ---- 2. Tumbler Symbol --------------------

function runInsertTumbler158(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTumbler158Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-tumbler-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Tumbler' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTumbler158(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTumbler158Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a tumbler symbol such as \\Tumbler or \\NoTumbler.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-tumbler-symbol-at-caret', res.pos)) return false;
  toast(app, 'Tumbler Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTumbler158(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTumbler158Audit(app, ctx.f);
}


// ---- 3. Hand Wash Symbol --------------------

function runInsertHandwash158(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertHandwash158Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-hand-wash-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\HandWash' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleHandwash158(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleHandwash158Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a hand wash symbol such as \\HandWash or \\NoWash.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-hand-wash-symbol-at-caret', res.pos)) return false;
  toast(app, 'Hand Wash Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditHandwash158(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openHandwash158Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-bleach-symbol', 'Insert Bleach Symbol',
    'Insert \\Bleech at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Bleech Insert', 'Bleach Symbol Insert', 'Bleech Insert'], runInsertBleach158),
  cmd('cycle-bleach-symbol-at-caret', 'Cycle Bleach Symbol at Caret',
    'Cycle the bleach symbol at the caret between \\Bleech and \\NoBleech (adds \\usepackage{amssymb} when needed)',
    ['Bleech NoBleech Cycle', 'Bleach Symbol Cycle', 'Bleech Cycle'], runCycleBleach158),
  cmd('audit-bleach-symbol-notation', 'Audit Bleach Symbol Notation',
    'Check math for pasted Unicode △, and spelled-out "bleach symbol" / "bleach", with Jump buttons (read-only)',
    ['Unicode Bleach Symbol Check', 'Spelled Bleach Symbol Check', 'Bleech Check'], runAuditBleach158),
  cmd('insert-tumbler-symbol', 'Insert Tumbler Symbol',
    'Insert \\Tumbler at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Tumbler Insert', 'Tumbler Symbol Insert', 'Tumbler Insert'], runInsertTumbler158),
  cmd('cycle-tumbler-symbol-at-caret', 'Cycle Tumbler Symbol at Caret',
    'Cycle the tumbler symbol at the caret between \\Tumbler and \\NoTumbler (adds \\usepackage{amssymb} when needed)',
    ['Tumbler NoTumbler Cycle', 'Tumbler Symbol Cycle', 'Tumbler Cycle'], runCycleTumbler158),
  cmd('audit-tumbler-symbol-notation', 'Audit Tumbler Symbol Notation',
    'Check math for pasted Unicode ⊙, and spelled-out "tumbler symbol" / "tumbler", with Jump buttons (read-only)',
    ['Unicode Tumbler Symbol Check', 'Spelled Tumbler Symbol Check', 'Tumbler Check'], runAuditTumbler158),
  cmd('insert-hand-wash-symbol', 'Insert Hand Wash Symbol',
    'Insert \\HandWash at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['HandWash Insert', 'Hand Wash Symbol Insert', 'HandWash Insert'], runInsertHandwash158),
  cmd('cycle-hand-wash-symbol-at-caret', 'Cycle Hand Wash Symbol at Caret',
    'Cycle the hand wash symbol at the caret between \\HandWash and \\NoWash (adds \\usepackage{amssymb} when needed)',
    ['HandWash NoWash Cycle', 'Hand Wash Symbol Cycle', 'HandWash Cycle'], runCycleHandwash158),
  cmd('audit-hand-wash-symbol-notation', 'Audit Hand Wash Symbol Notation',
    'Check math for pasted Unicode ✋, and spelled-out "hand wash symbol" / "hand wash", with Jump buttons (read-only)',
    ['Unicode Hand Wash Symbol Check', 'Spelled Hand Wash Symbol Check', 'HandWash Check'], runAuditHandwash158),
]);

export const methods = {};
