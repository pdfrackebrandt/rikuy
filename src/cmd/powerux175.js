// Power-user UI/UX wave 175 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. cent sign symbol notation ergonomics (src/ui/centsign175.js)
// 2. apl star symbol notation ergonomics (src/ui/aplstar175.js)
// 3. filled circle symbol notation ergonomics (src/ui/filledcircle175.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertCentsign175Edits, cycleCentsign175Edits, openCentsign175Audit } from '../ui/centsign175.js';
import { insertAplstar175Edits, cycleAplstar175Edits, openAplstar175Audit } from '../ui/aplstar175.js';
import { insertFilledcircle175Edits, cycleFilledcircle175Edits, openFilledcircle175Audit } from '../ui/filledcircle175.js';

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
















// ---- 1. Cent Sign Symbol --------------------

function runInsertCentsign175(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertCentsign175Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-cent-sign-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\cent' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleCentsign175(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleCentsign175Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a cent sign symbol such as \\cent or \\currency.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-cent-sign-symbol-at-caret', res.pos)) return false;
  toast(app, 'Cent Sign Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditCentsign175(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openCentsign175Audit(app, ctx.f);
}


// ---- 2. APL Star Symbol --------------------

function runInsertAplstar175(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertAplstar175Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-apl-star-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\APLstar' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleAplstar175(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleAplstar175Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a apl star symbol such as \\APLstar or \\APLlog.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-apl-star-symbol-at-caret', res.pos)) return false;
  toast(app, 'APL Star Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditAplstar175(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openAplstar175Audit(app, ctx.f);
}


// ---- 3. Filled Circle Symbol --------------------

function runInsertFilledcircle175(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertFilledcircle175Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-filled-circle-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\CIRCLE' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleFilledcircle175(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleFilledcircle175Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an filled circle symbol such as \\CIRCLE or \\Circle.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-filled-circle-symbol-at-caret', res.pos)) return false;
  toast(app, 'Filled Circle Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditFilledcircle175(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openFilledcircle175Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-cent-sign-symbol', 'Insert Cent Sign Symbol',
    'Insert \\cent at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['cent Insert', 'Cent Sign Symbol Insert', 'cent Insert'], runInsertCentsign175),
  cmd('cycle-cent-sign-symbol-at-caret', 'Cycle Cent Sign Symbol at Caret',
    'Cycle the cent sign symbol at the caret between \\cent and \\currency (adds \\usepackage{amssymb} when needed)',
    ['cent currency Cycle', 'Cent Sign Symbol Cycle', 'cent Cycle'], runCycleCentsign175),
  cmd('audit-cent-sign-symbol-notation', 'Audit Cent Sign Symbol Notation',
    'Check math for pasted Unicode ¢, and spelled-out "cent sign symbol" / "cent sign", with Jump buttons (read-only)',
    ['Unicode Cent Sign Symbol Check', 'Spelled Cent Sign Symbol Check', 'cent Check'], runAuditCentsign175),
  cmd('insert-apl-star-symbol', 'Insert APL Star Symbol',
    'Insert \\APLstar at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['APLstar Insert', 'APL Star Symbol Insert', 'APLstar Insert'], runInsertAplstar175),
  cmd('cycle-apl-star-symbol-at-caret', 'Cycle APL Star Symbol at Caret',
    'Cycle the apl star symbol at the caret between \\APLstar and \\APLlog (adds \\usepackage{amssymb} when needed)',
    ['APLstar APLlog Cycle', 'APL Star Symbol Cycle', 'APLstar Cycle'], runCycleAplstar175),
  cmd('audit-apl-star-symbol-notation', 'Audit APL Star Symbol Notation',
    'Check math for pasted Unicode ⋆, and spelled-out "APL star symbol" / "APL star", with Jump buttons (read-only)',
    ['Unicode APL Star Symbol Check', 'Spelled APL Star Symbol Check', 'APLstar Check'], runAuditAplstar175),
  cmd('insert-filled-circle-symbol', 'Insert Filled Circle Symbol',
    'Insert \\CIRCLE at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['CIRCLE Insert', 'Filled Circle Symbol Insert', 'CIRCLE Insert'], runInsertFilledcircle175),
  cmd('cycle-filled-circle-symbol-at-caret', 'Cycle Filled Circle Symbol at Caret',
    'Cycle the filled circle symbol at the caret between \\CIRCLE and \\Circle (adds \\usepackage{amssymb} when needed)',
    ['CIRCLE Circle Cycle', 'Filled Circle Symbol Cycle', 'CIRCLE Cycle'], runCycleFilledcircle175),
  cmd('audit-filled-circle-symbol-notation', 'Audit Filled Circle Symbol Notation',
    'Check math for pasted Unicode ●, and spelled-out "filled circle symbol" / "filled circle", with Jump buttons (read-only)',
    ['Unicode Filled Circle Symbol Check', 'Spelled Filled Circle Symbol Check', 'CIRCLE Check'], runAuditFilledcircle175),
]);

export const methods = {};
