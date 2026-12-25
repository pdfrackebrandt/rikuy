// Power-user UI/UX wave 165 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. t steel symbol notation ergonomics (src/ui/tsteel165.js)
// 2. double t steel symbol notation ergonomics (src/ui/ttsteel165.js)
// 3. rounded l steel symbol notation ergonomics (src/ui/roundedlsteel165.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTsteel165Edits, cycleTsteel165Edits, openTsteel165Audit } from '../ui/tsteel165.js';
import { insertTtsteel165Edits, cycleTtsteel165Edits, openTtsteel165Audit } from '../ui/ttsteel165.js';
import { insertRoundedlsteel165Edits, cycleRoundedlsteel165Edits, openRoundedlsteel165Audit } from '../ui/roundedlsteel165.js';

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
















// ---- 1. T Steel Symbol --------------------

function runInsertTsteel165(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTsteel165Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-t-steel-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\TSteel' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTsteel165(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTsteel165Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a t steel symbol such as \\TSteel or \\Tsteel.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-t-steel-symbol-at-caret', res.pos)) return false;
  toast(app, 'T Steel Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTsteel165(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTsteel165Audit(app, ctx.f);
}


// ---- 2. Double T Steel Symbol --------------------

function runInsertTtsteel165(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTtsteel165Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-double-t-steel-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\TTSteel' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTtsteel165(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTtsteel165Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a double t steel symbol such as \\TTSteel or \\TTsteel.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-double-t-steel-symbol-at-caret', res.pos)) return false;
  toast(app, 'Double T Steel Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTtsteel165(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTtsteel165Audit(app, ctx.f);
}


// ---- 3. Rounded L Steel Symbol --------------------

function runInsertRoundedlsteel165(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertRoundedlsteel165Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-rounded-l-steel-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\RoundedLSteel' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleRoundedlsteel165(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleRoundedlsteel165Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a rounded l steel symbol such as \\RoundedLSteel or \\RoundedLsteel.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-rounded-l-steel-symbol-at-caret', res.pos)) return false;
  toast(app, 'Rounded L Steel Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditRoundedlsteel165(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openRoundedlsteel165Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-t-steel-symbol', 'Insert T Steel Symbol',
    'Insert \\TSteel at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['TSteel Insert', 'T Steel Symbol Insert', 'TSteel Insert'], runInsertTsteel165),
  cmd('cycle-t-steel-symbol-at-caret', 'Cycle T Steel Symbol at Caret',
    'Cycle the t steel symbol at the caret between \\TSteel and \\Tsteel (adds \\usepackage{amssymb} when needed)',
    ['TSteel Tsteel Cycle', 'T Steel Symbol Cycle', 'TSteel Cycle'], runCycleTsteel165),
  cmd('audit-t-steel-symbol-notation', 'Audit T Steel Symbol Notation',
    'Check math for pasted Unicode ⊤, and spelled-out "T steel symbol" / "T steel", with Jump buttons (read-only)',
    ['Unicode T Steel Symbol Check', 'Spelled T Steel Symbol Check', 'TSteel Check'], runAuditTsteel165),
  cmd('insert-double-t-steel-symbol', 'Insert Double T Steel Symbol',
    'Insert \\TTSteel at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['TTSteel Insert', 'Double T Steel Symbol Insert', 'TTSteel Insert'], runInsertTtsteel165),
  cmd('cycle-double-t-steel-symbol-at-caret', 'Cycle Double T Steel Symbol at Caret',
    'Cycle the double t steel symbol at the caret between \\TTSteel and \\TTsteel (adds \\usepackage{amssymb} when needed)',
    ['TTSteel TTsteel Cycle', 'Double T Steel Symbol Cycle', 'TTSteel Cycle'], runCycleTtsteel165),
  cmd('audit-double-t-steel-symbol-notation', 'Audit Double T Steel Symbol Notation',
    'Check math for pasted Unicode ⌶, and spelled-out "double T steel symbol" / "double T steel", with Jump buttons (read-only)',
    ['Unicode Double T Steel Symbol Check', 'Spelled Double T Steel Symbol Check', 'TTSteel Check'], runAuditTtsteel165),
  cmd('insert-rounded-l-steel-symbol', 'Insert Rounded L Steel Symbol',
    'Insert \\RoundedLSteel at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['RoundedLSteel Insert', 'Rounded L Steel Symbol Insert', 'RoundedLSteel Insert'], runInsertRoundedlsteel165),
  cmd('cycle-rounded-l-steel-symbol-at-caret', 'Cycle Rounded L Steel Symbol at Caret',
    'Cycle the rounded l steel symbol at the caret between \\RoundedLSteel and \\RoundedLsteel (adds \\usepackage{amssymb} when needed)',
    ['RoundedLSteel RoundedLsteel Cycle', 'Rounded L Steel Symbol Cycle', 'RoundedLSteel Cycle'], runCycleRoundedlsteel165),
  cmd('audit-rounded-l-steel-symbol-notation', 'Audit Rounded L Steel Symbol Notation',
    'Check math for pasted Unicode ⌞, and spelled-out "rounded L steel symbol" / "rounded L steel", with Jump buttons (read-only)',
    ['Unicode Rounded L Steel Symbol Check', 'Spelled Rounded L Steel Symbol Check', 'RoundedLSteel Check'], runAuditRoundedlsteel165),
]);

export const methods = {};
