// Power-user UI/UX wave 279 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. long left right double arrow symbol notation ergonomics (src/ui/Longleftrightarrow279.js)
// 2. implied by symbol notation ergonomics (src/ui/impliedby279.js)
// 3. gets arrow symbol notation ergonomics (src/ui/gets279.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertLongleftrightarrow279Edits, cycleLongleftrightarrow279Edits, openLongleftrightarrow279Audit } from '../ui/Longleftrightarrow279.js';
import { insertimpliedby279Edits, cycleimpliedby279Edits, openimpliedby279Audit } from '../ui/impliedby279.js';
import { insertGets279Edits, cycleGets279Edits, openGets279Audit } from '../ui/gets279.js';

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
















// ---- 1. Long Left Right Double Arrow Symbol --------------------

function runInsertLongleftrightarrow279(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLongleftrightarrow279Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-long-left-right-double-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Longleftrightarrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLongleftrightarrow279(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLongleftrightarrow279Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a long left right double arrow symbol such as \\Longleftrightarrow or \\Longleftarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-long-left-right-double-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Long Left Right Double Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLongleftrightarrow279(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLongleftrightarrow279Audit(app, ctx.f);
}


// ---- 2. Implied By Symbol --------------------

function runInsertimpliedby279(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertimpliedby279Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-implied-by-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\impliedby' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleimpliedby279(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleimpliedby279Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a implied by symbol such as \\impliedby or \\implies.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-implied-by-symbol-at-caret', res.pos)) return false;
  toast(app, 'Implied By Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditimpliedby279(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openimpliedby279Audit(app, ctx.f);
}


// ---- 3. Gets Arrow Symbol --------------------

function runInsertGets279(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertGets279Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-gets-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\gets' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleGets279(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleGets279Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a gets arrow symbol such as \\gets or \\leftarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-gets-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Gets Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditGets279(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openGets279Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-long-left-right-double-arrow-symbol', 'Insert Long Left Right Double Arrow Symbol',
    'Insert \\Longleftrightarrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Longleftrightarrow Insert', 'Long Left Right Double Arrow Symbol Insert', 'Longleftrightarrow Insert'], runInsertLongleftrightarrow279),
  cmd('cycle-long-left-right-double-arrow-symbol-at-caret', 'Cycle Long Left Right Double Arrow Symbol at Caret',
    'Cycle the long left right double arrow symbol at the caret between \\Longleftrightarrow and \\Longleftarrow (adds \\usepackage{amssymb} when needed)',
    ['Longleftrightarrow Longleftarrow Cycle', 'Long Left Right Double Arrow Symbol Cycle', 'Longleftrightarrow Cycle'], runCycleLongleftrightarrow279),
  cmd('audit-long-left-right-double-arrow-symbol-notation', 'Audit Long Left Right Double Arrow Symbol Notation',
    'Check math for pasted Unicode ⟺, and spelled-out "long left right double arrow symbol" / "long left right double arrow", with Jump buttons (read-only)',
    ['Unicode Long Left Right Double Arrow Symbol Check', 'Spelled Long Left Right Double Arrow Symbol Check', 'Longleftrightarrow Check'], runAuditLongleftrightarrow279),
  cmd('insert-implied-by-symbol', 'Insert Implied By Symbol',
    'Insert \\impliedby at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['impliedby Insert', 'Implied By Symbol Insert', 'impliedby Insert'], runInsertimpliedby279),
  cmd('cycle-implied-by-symbol-at-caret', 'Cycle Implied By Symbol at Caret',
    'Cycle the implied by symbol at the caret between \\impliedby and \\implies (adds \\usepackage{amssymb} when needed)',
    ['impliedby implies Cycle', 'Implied By Symbol Cycle', 'impliedby Cycle'], runCycleimpliedby279),
  cmd('audit-implied-by-symbol-notation', 'Audit Implied By Symbol Notation',
    'Check math for pasted Unicode ⟸, and spelled-out "implied by symbol" / "implied by", with Jump buttons (read-only)',
    ['Unicode Implied By Symbol Check', 'Spelled Implied By Symbol Check', 'impliedby Check'], runAuditimpliedby279),
  cmd('insert-gets-arrow-symbol', 'Insert Gets Arrow Symbol',
    'Insert \\gets at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['gets Insert', 'Gets Arrow Symbol Insert', 'gets Insert'], runInsertGets279),
  cmd('cycle-gets-arrow-symbol-at-caret', 'Cycle Gets Arrow Symbol at Caret',
    'Cycle the gets arrow symbol at the caret between \\gets and \\leftarrow (adds \\usepackage{amssymb} when needed)',
    ['gets leftarrow Cycle', 'Gets Arrow Symbol Cycle', 'gets Cycle'], runCycleGets279),
  cmd('audit-gets-arrow-symbol-notation', 'Audit Gets Arrow Symbol Notation',
    'Check math for pasted Unicode ←, and spelled-out "gets arrow symbol" / "gets arrow", with Jump buttons (read-only)',
    ['Unicode Gets Arrow Symbol Check', 'Spelled Gets Arrow Symbol Check', 'gets Check'], runAuditGets279),
]);

export const methods = {};
