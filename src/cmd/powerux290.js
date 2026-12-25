// Power-user UI/UX wave 290 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. stmaryrd baro symbol notation ergonomics (src/ui/stmarybaro290.js)
// 2. stmaryrd tall oblong symbol notation ergonomics (src/ui/stmarytalloblong290.js)
// 3. stmaryrd bin ampersand symbol notation ergonomics (src/ui/stmarybinampersand290.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertstmarybaro290Edits, cyclestmarybaro290Edits, openstmarybaro290Audit } from '../ui/stmarybaro290.js';
import { insertstmarytalloblong290Edits, cyclestmarytalloblong290Edits, openstmarytalloblong290Audit } from '../ui/stmarytalloblong290.js';
import { insertStmarybinampersand290Edits, cycleStmarybinampersand290Edits, openStmarybinampersand290Audit } from '../ui/stmarybinampersand290.js';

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
















// ---- 1. Stmaryrd Baro Symbol --------------------

function runInsertstmarybaro290(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmarybaro290Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-baro-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\baro' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmarybaro290(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmarybaro290Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd baro symbol such as \\baro or \\obar.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-baro-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Baro Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmarybaro290(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmarybaro290Audit(app, ctx.f);
}


// ---- 2. Stmaryrd Tall Oblong Symbol --------------------

function runInsertstmarytalloblong290(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmarytalloblong290Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-tall-oblong-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\talloblong' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmarytalloblong290(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmarytalloblong290Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd tall oblong symbol such as \\talloblong or \\oblong.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-tall-oblong-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Tall Oblong Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmarytalloblong290(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmarytalloblong290Audit(app, ctx.f);
}


// ---- 3. Stmaryrd Bin Ampersand Symbol --------------------

function runInsertStmarybinampersand290(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertStmarybinampersand290Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-bin-ampersand-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\binampersand' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleStmarybinampersand290(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleStmarybinampersand290Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd bin ampersand symbol such as \\binampersand or \\bindnasrepma.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-bin-ampersand-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Bin Ampersand Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditStmarybinampersand290(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openStmarybinampersand290Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-stmaryrd-baro-symbol', 'Insert Stmaryrd Baro Symbol',
    'Insert \\baro at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['baro Insert', 'Stmaryrd Baro Symbol Insert', 'baro Insert'], runInsertstmarybaro290),
  cmd('cycle-stmaryrd-baro-symbol-at-caret', 'Cycle Stmaryrd Baro Symbol at Caret',
    'Cycle the stmaryrd baro symbol at the caret between \\baro and \\obar (adds \\usepackage{amssymb} when needed)',
    ['baro obar Cycle', 'Stmaryrd Baro Symbol Cycle', 'baro Cycle'], runCyclestmarybaro290),
  cmd('audit-stmaryrd-baro-symbol-notation', 'Audit Stmaryrd Baro Symbol Notation',
    'Check math for pasted Unicode ⦵, and spelled-out "stmaryrd baro symbol" / "stmaryrd baro", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Baro Symbol Check', 'Spelled Stmaryrd Baro Symbol Check', 'baro Check'], runAuditstmarybaro290),
  cmd('insert-stmaryrd-tall-oblong-symbol', 'Insert Stmaryrd Tall Oblong Symbol',
    'Insert \\talloblong at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['talloblong Insert', 'Stmaryrd Tall Oblong Symbol Insert', 'talloblong Insert'], runInsertstmarytalloblong290),
  cmd('cycle-stmaryrd-tall-oblong-symbol-at-caret', 'Cycle Stmaryrd Tall Oblong Symbol at Caret',
    'Cycle the stmaryrd tall oblong symbol at the caret between \\talloblong and \\oblong (adds \\usepackage{amssymb} when needed)',
    ['talloblong oblong Cycle', 'Stmaryrd Tall Oblong Symbol Cycle', 'talloblong Cycle'], runCyclestmarytalloblong290),
  cmd('audit-stmaryrd-tall-oblong-symbol-notation', 'Audit Stmaryrd Tall Oblong Symbol Notation',
    'Check math for pasted Unicode ⫾, and spelled-out "stmaryrd tall oblong symbol" / "stmaryrd tall oblong", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Tall Oblong Symbol Check', 'Spelled Stmaryrd Tall Oblong Symbol Check', 'talloblong Check'], runAuditstmarytalloblong290),
  cmd('insert-stmaryrd-bin-ampersand-symbol', 'Insert Stmaryrd Bin Ampersand Symbol',
    'Insert \\binampersand at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['binampersand Insert', 'Stmaryrd Bin Ampersand Symbol Insert', 'binampersand Insert'], runInsertStmarybinampersand290),
  cmd('cycle-stmaryrd-bin-ampersand-symbol-at-caret', 'Cycle Stmaryrd Bin Ampersand Symbol at Caret',
    'Cycle the stmaryrd bin ampersand symbol at the caret between \\binampersand and \\bindnasrepma (adds \\usepackage{amssymb} when needed)',
    ['binampersand bindnasrepma Cycle', 'Stmaryrd Bin Ampersand Symbol Cycle', 'binampersand Cycle'], runCycleStmarybinampersand290),
  cmd('audit-stmaryrd-bin-ampersand-symbol-notation', 'Audit Stmaryrd Bin Ampersand Symbol Notation',
    'Check math for pasted Unicode &, and spelled-out "stmaryrd bin ampersand symbol" / "stmaryrd bin ampersand", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Bin Ampersand Symbol Check', 'Spelled Stmaryrd Bin Ampersand Symbol Check', 'binampersand Check'], runAuditStmarybinampersand290),
]);

export const methods = {};
