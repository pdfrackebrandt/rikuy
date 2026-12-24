// Power-user UI/UX wave 141 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Clock symbol notation ergonomics (src/ui/clock141.js)
// 2. Ankh symbol notation ergonomics (src/ui/ankh141.js)
// 3. Football symbol notation ergonomics (src/ui/football141.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertClock141Edits, cycleClock141Edits, openClock141Audit } from '../ui/clock141.js';
import { insertAnkh141Edits, cycleAnkh141Edits, openAnkh141Audit } from '../ui/ankh141.js';
import { insertFootball141Edits, cycleFootball141Edits, openFootball141Audit } from '../ui/football141.js';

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
















// ---- 1. Clock Symbol --------------------

function runInsertClock141(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertClock141Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-clock-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\clock' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleClock141(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleClock141Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a clock symbol such as \\clock or \\ClockLogo.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-clock-symbol-at-caret', res.pos)) return false;
  toast(app, 'Clock Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditClock141(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openClock141Audit(app, ctx.f);
}


// ---- 2. Ankh Symbol --------------------

function runInsertAnkh141(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertAnkh141Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-ankh-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Ankh' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleAnkh141(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleAnkh141Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a ankh symbol such as \\Ankh or \\kreuz.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-ankh-symbol-at-caret', res.pos)) return false;
  toast(app, 'Ankh Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditAnkh141(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openAnkh141Audit(app, ctx.f);
}


// ---- 3. Football Symbol --------------------

function runInsertFootball141(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertFootball141Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-football-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Football' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleFootball141(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleFootball141Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a football symbol such as \\Football or \\octagon.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-football-symbol-at-caret', res.pos)) return false;
  toast(app, 'Football Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditFootball141(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openFootball141Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-clock-symbol', 'Insert Clock Symbol',
    'Insert \\clock at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Clock Insert', 'Clock Symbol Insert', 'Wristwatch Symbol Insert'], runInsertClock141),
  cmd('cycle-clock-symbol-at-caret', 'Cycle Clock Symbol at Caret',
    'Cycle the clock symbol at the caret between \\clock and \\ClockLogo (adds \\usepackage{amssymb} when needed)',
    ['Clock ClockLogo Cycle', 'Clock Symbol Cycle', 'Wristwatch Symbol Cycle'], runCycleClock141),
  cmd('audit-clock-symbol-notation', 'Audit Clock Symbol Notation',
    'Check math for pasted Unicode ⌚, and spelled-out "clock symbol" / "wristwatch symbol" / "clock", with Jump buttons (read-only)',
    ['Unicode Clock Symbol Check', 'Spelled Clock Symbol Check', 'Clock Check'], runAuditClock141),
  cmd('insert-ankh-symbol', 'Insert Ankh Symbol',
    'Insert \\Ankh at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Ankh Insert', 'Ankh Symbol Insert', 'Ankh Sign Insert'], runInsertAnkh141),
  cmd('cycle-ankh-symbol-at-caret', 'Cycle Ankh Symbol at Caret',
    'Cycle the ankh symbol at the caret between \\Ankh and \\kreuz (adds \\usepackage{amssymb} when needed)',
    ['Ankh Kreuz Cycle', 'Ankh Symbol Cycle', 'Ankh Sign Cycle'], runCycleAnkh141),
  cmd('audit-ankh-symbol-notation', 'Audit Ankh Symbol Notation',
    'Check math for pasted Unicode ☥, and spelled-out "ankh symbol" / "ankh sign" / "ankh" / "Ankh", with Jump buttons (read-only)',
    ['Unicode Ankh Symbol Check', 'Spelled Ankh Symbol Check', 'Ankh Check'], runAuditAnkh141),
  cmd('insert-football-symbol', 'Insert Football Symbol',
    'Insert \\Football at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Football Insert', 'Football Symbol Insert', 'Soccer Ball Insert'], runInsertFootball141),
  cmd('cycle-football-symbol-at-caret', 'Cycle Football Symbol at Caret',
    'Cycle the football symbol at the caret between \\Football and \\octagon (adds \\usepackage{amssymb} when needed)',
    ['Football Octagon Cycle', 'Football Symbol Cycle', 'Soccer Ball Cycle'], runCycleFootball141),
  cmd('audit-football-symbol-notation', 'Audit Football Symbol Notation',
    'Check math for pasted Unicode ⚽, and spelled-out "football symbol" / "soccer ball" / "football" / "Football", with Jump buttons (read-only)',
    ['Unicode Football Symbol Check', 'Spelled Football Symbol Check', 'Football Check'], runAuditFootball141),
]);

export const methods = {};
