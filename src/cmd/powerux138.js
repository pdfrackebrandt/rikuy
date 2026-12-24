// Power-user UI/UX wave 138 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Diameter symbol notation ergonomics (src/ui/diameter138.js)
// 2. Permil symbol notation ergonomics (src/ui/permil138.js)
// 3. Phone symbol notation ergonomics (src/ui/phone138.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertDiameter138Edits, cycleDiameter138Edits, openDiameter138Audit } from '../ui/diameter138.js';
import { insertPermil138Edits, cyclePermil138Edits, openPermil138Audit } from '../ui/permil138.js';
import { insertPhone138Edits, cyclePhone138Edits, openPhone138Audit } from '../ui/phone138.js';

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
















// ---- 1. Diameter Symbol --------------------

function runInsertDiameter138(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertDiameter138Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-diameter-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\diameter' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleDiameter138(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleDiameter138Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a diameter symbol such as \\diameter or \\invdiameter.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-diameter-symbol-at-caret', res.pos)) return false;
  toast(app, 'Diameter Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditDiameter138(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openDiameter138Audit(app, ctx.f);
}


// ---- 2. Permil Symbol --------------------

function runInsertPermil138(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertPermil138Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-permil-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\permil' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclePermil138(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclePermil138Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a permil symbol such as \\permil or \\textperthousand.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-permil-symbol-at-caret', res.pos)) return false;
  toast(app, 'Permil Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditPermil138(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openPermil138Audit(app, ctx.f);
}


// ---- 3. Phone Symbol --------------------

function runInsertPhone138(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertPhone138Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-phone-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\phone' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclePhone138(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclePhone138Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a phone symbol such as \\phone or \\Telefon.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-phone-symbol-at-caret', res.pos)) return false;
  toast(app, 'Phone Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditPhone138(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openPhone138Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-diameter-symbol', 'Insert Diameter Symbol',
    'Insert \\diameter at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Diameter Insert', 'Diameter Symbol Insert', 'Diameter Sign Insert'], runInsertDiameter138),
  cmd('cycle-diameter-symbol-at-caret', 'Cycle Diameter Symbol at Caret',
    'Cycle the diameter symbol at the caret between \\diameter and \\invdiameter (adds \\usepackage{amssymb} when needed)',
    ['Diameter Invdiameter Cycle', 'Diameter Symbol Cycle', 'Diameter Sign Cycle'], runCycleDiameter138),
  cmd('audit-diameter-symbol-notation', 'Audit Diameter Symbol Notation',
    'Check math for pasted Unicode ⌀, and spelled-out "diameter symbol" / "diameter sign" / "diameter", with Jump buttons (read-only)',
    ['Unicode Diameter Symbol Check', 'Spelled Diameter Symbol Check', 'Diameter Check'], runAuditDiameter138),
  cmd('insert-permil-symbol', 'Insert Permil Symbol',
    'Insert \\permil at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Permil Insert', 'Permil Symbol Insert', 'Per Mille Insert'], runInsertPermil138),
  cmd('cycle-permil-symbol-at-caret', 'Cycle Permil Symbol at Caret',
    'Cycle the permil symbol at the caret between \\permil and \\textperthousand (adds \\usepackage{amssymb} when needed)',
    ['Permil Textperthousand Cycle', 'Permil Symbol Cycle', 'Per Mille Cycle'], runCyclePermil138),
  cmd('audit-permil-symbol-notation', 'Audit Permil Symbol Notation',
    'Check math for pasted Unicode ‰, and spelled-out "permil symbol" / "per mille" / "permil", with Jump buttons (read-only)',
    ['Unicode Permil Symbol Check', 'Spelled Permil Symbol Check', 'Permil Check'], runAuditPermil138),
  cmd('insert-phone-symbol', 'Insert Phone Symbol',
    'Insert \\phone at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Phone Insert', 'Phone Symbol Insert', 'Telephone Symbol Insert'], runInsertPhone138),
  cmd('cycle-phone-symbol-at-caret', 'Cycle Phone Symbol at Caret',
    'Cycle the phone symbol at the caret between \\phone and \\Telefon (adds \\usepackage{amssymb} when needed)',
    ['Phone Telefon Cycle', 'Phone Symbol Cycle', 'Telephone Symbol Cycle'], runCyclePhone138),
  cmd('audit-phone-symbol-notation', 'Audit Phone Symbol Notation',
    'Check math for pasted Unicode ☎, and spelled-out "phone symbol" / "telephone symbol" / "phone", with Jump buttons (read-only)',
    ['Unicode Phone Symbol Check', 'Spelled Phone Symbol Check', 'Phone Check'], runAuditPhone138),
]);

export const methods = {};
