// Power-user UI/UX wave 166 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. rounded T steel symbol notation ergonomics (src/ui/roundedtsteel166.js)
// 2. rounded double T steel symbol notation ergonomics (src/ui/roundedttsteel166.js)
// 3. octagon steel symbol notation ergonomics (src/ui/oktosteel166.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertRoundedtsteel166Edits, cycleRoundedtsteel166Edits, openRoundedtsteel166Audit } from '../ui/roundedtsteel166.js';
import { insertRoundedttsteel166Edits, cycleRoundedttsteel166Edits, openRoundedttsteel166Audit } from '../ui/roundedttsteel166.js';
import { insertOktosteel166Edits, cycleOktosteel166Edits, openOktosteel166Audit } from '../ui/oktosteel166.js';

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
















// ---- 1. Rounded T Steel Symbol --------------------

function runInsertRoundedtsteel166(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertRoundedtsteel166Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-rounded-t-steel-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\RoundedTSteel' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleRoundedtsteel166(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleRoundedtsteel166Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a rounded t steel symbol such as \\RoundedTSteel or \\RoundedTsteel.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-rounded-t-steel-symbol-at-caret', res.pos)) return false;
  toast(app, 'Rounded T Steel Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditRoundedtsteel166(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openRoundedtsteel166Audit(app, ctx.f);
}


// ---- 2. Rounded Double T Steel Symbol --------------------

function runInsertRoundedttsteel166(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertRoundedttsteel166Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-rounded-double-t-steel-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\RoundedTTSteel' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleRoundedttsteel166(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleRoundedttsteel166Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a rounded double t steel symbol such as \\RoundedTTSteel or \\RoundedTTsteel.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-rounded-double-t-steel-symbol-at-caret', res.pos)) return false;
  toast(app, 'Rounded Double T Steel Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditRoundedttsteel166(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openRoundedttsteel166Audit(app, ctx.f);
}


// ---- 3. Octagon Steel Symbol --------------------

function runInsertOktosteel166(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertOktosteel166Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-octagon-steel-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\OktoSteel' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleOktosteel166(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleOktosteel166Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an octagon steel symbol such as \\OktoSteel or \\Octosteel.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-octagon-steel-symbol-at-caret', res.pos)) return false;
  toast(app, 'Octagon Steel Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditOktosteel166(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openOktosteel166Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-rounded-t-steel-symbol', 'Insert Rounded T Steel Symbol',
    'Insert \\RoundedTSteel at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['RoundedTSteel Insert', 'Rounded T Steel Symbol Insert', 'RoundedTSteel Insert'], runInsertRoundedtsteel166),
  cmd('cycle-rounded-t-steel-symbol-at-caret', 'Cycle Rounded T Steel Symbol at Caret',
    'Cycle the rounded t steel symbol at the caret between \\RoundedTSteel and \\RoundedTsteel (adds \\usepackage{amssymb} when needed)',
    ['RoundedTSteel RoundedTsteel Cycle', 'Rounded T Steel Symbol Cycle', 'RoundedTSteel Cycle'], runCycleRoundedtsteel166),
  cmd('audit-rounded-t-steel-symbol-notation', 'Audit Rounded T Steel Symbol Notation',
    'Check math for pasted Unicode ⊤, and spelled-out "rounded T steel symbol" / "rounded T steel", with Jump buttons (read-only)',
    ['Unicode Rounded T Steel Symbol Check', 'Spelled Rounded T Steel Symbol Check', 'RoundedTSteel Check'], runAuditRoundedtsteel166),
  cmd('insert-rounded-double-t-steel-symbol', 'Insert Rounded Double T Steel Symbol',
    'Insert \\RoundedTTSteel at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['RoundedTTSteel Insert', 'Rounded Double T Steel Symbol Insert', 'RoundedTTSteel Insert'], runInsertRoundedttsteel166),
  cmd('cycle-rounded-double-t-steel-symbol-at-caret', 'Cycle Rounded Double T Steel Symbol at Caret',
    'Cycle the rounded double t steel symbol at the caret between \\RoundedTTSteel and \\RoundedTTsteel (adds \\usepackage{amssymb} when needed)',
    ['RoundedTTSteel RoundedTTsteel Cycle', 'Rounded Double T Steel Symbol Cycle', 'RoundedTTSteel Cycle'], runCycleRoundedttsteel166),
  cmd('audit-rounded-double-t-steel-symbol-notation', 'Audit Rounded Double T Steel Symbol Notation',
    'Check math for pasted Unicode ⌶, and spelled-out "rounded double T steel symbol" / "rounded double T steel", with Jump buttons (read-only)',
    ['Unicode Rounded Double T Steel Symbol Check', 'Spelled Rounded Double T Steel Symbol Check', 'RoundedTTSteel Check'], runAuditRoundedttsteel166),
  cmd('insert-octagon-steel-symbol', 'Insert Octagon Steel Symbol',
    'Insert \\OktoSteel at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['OktoSteel Insert', 'Octagon Steel Symbol Insert', 'OktoSteel Insert'], runInsertOktosteel166),
  cmd('cycle-octagon-steel-symbol-at-caret', 'Cycle Octagon Steel Symbol at Caret',
    'Cycle the octagon steel symbol at the caret between \\OktoSteel and \\Octosteel (adds \\usepackage{amssymb} when needed)',
    ['OktoSteel Octosteel Cycle', 'Octagon Steel Symbol Cycle', 'OktoSteel Cycle'], runCycleOktosteel166),
  cmd('audit-octagon-steel-symbol-notation', 'Audit Octagon Steel Symbol Notation',
    'Check math for pasted Unicode 🛑, and spelled-out "octagon steel symbol" / "octagon steel", with Jump buttons (read-only)',
    ['Unicode Octagon Steel Symbol Check', 'Spelled Octagon Steel Symbol Check', 'OktoSteel Check'], runAuditOktosteel166),
]);

export const methods = {};
