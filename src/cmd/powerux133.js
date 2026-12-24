// Power-user UI/UX wave 133 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Blackboard bold k symbol notation ergonomics (src/ui/bbbk133.js)
// 2. Black square symbol notation ergonomics (src/ui/blacksquare133.js)
// 3. Quadruple dot accent notation ergonomics (src/ui/ddddot133.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertBbbk133Edits, cycleBbbk133Edits, openBbbk133Audit } from '../ui/bbbk133.js';
import { insertBlacksquare133Edits, cycleBlacksquare133Edits, openBlacksquare133Audit } from '../ui/blacksquare133.js';
import { insertDdddot133Edits, cycleDdddot133Edits, openDdddot133Audit } from '../ui/ddddot133.js';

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
















// ---- 1. Blackboard Bold K Symbol --------------------

function runInsertBbbk133(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertBbbk133Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-blackboard-bold-k-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Bbbk' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleBbbk133(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleBbbk133Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a blackboard bold k symbol such as \\Bbbk or \\mathbb{k}.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-blackboard-bold-k-symbol-at-caret', res.pos)) return false;
  toast(app, 'Blackboard Bold K Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditBbbk133(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openBbbk133Audit(app, ctx.f);
}


// ---- 2. Black Square Symbol --------------------

function runInsertBlacksquare133(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertBlacksquare133Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-black-square-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\blacksquare' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleBlacksquare133(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleBlacksquare133Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a black square symbol such as \\blacksquare or \\square.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-black-square-symbol-at-caret', res.pos)) return false;
  toast(app, 'Black Square Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditBlacksquare133(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openBlacksquare133Audit(app, ctx.f);
}


// ---- 3. Quadruple Dot Accent --------------------

function runInsertDdddot133(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertDdddot133Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-quadruple-dot-accent', null, res.sel)) return false;
  toast(app, 'Inserted \\ddddot{}' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleDdddot133(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleDdddot133Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a quadruple dot accent such as \\ddddot or \\dddot.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-quadruple-dot-accent-at-caret', res.pos)) return false;
  toast(app, 'Quadruple Dot Accent: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditDdddot133(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openDdddot133Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-blackboard-bold-k-symbol', 'Insert Blackboard Bold K Symbol',
    'Insert \\Bbbk at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Bbbk Insert', 'Blackboard K Insert', 'Blackboard Bold K Insert'], runInsertBbbk133),
  cmd('cycle-blackboard-bold-k-symbol-at-caret', 'Cycle Blackboard Bold K Symbol at Caret',
    'Cycle the blackboard bold k symbol at the caret between \\Bbbk and \\mathbb{k} (adds \\usepackage{amssymb} when needed)',
    ['Bbbk Mathbb K Cycle', 'Blackboard K Cycle', 'Blackboard Bold K Cycle'], runCycleBbbk133),
  cmd('audit-blackboard-bold-k-symbol-notation', 'Audit Blackboard Bold K Symbol Notation',
    'Check math for pasted Unicode 𝕜, and spelled-out "Bbbk" / "blackboard k" / "blackboard bold k", with Jump buttons (read-only)',
    ['Unicode Blackboard K Check', 'Spelled Blackboard K Check', 'Bbbk Check'], runAuditBbbk133),
  cmd('insert-black-square-symbol', 'Insert Black Square Symbol',
    'Insert \\blacksquare at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Blacksquare Insert', 'Black Square Insert', 'Filled Square Insert'], runInsertBlacksquare133),
  cmd('cycle-black-square-symbol-at-caret', 'Cycle Black Square Symbol at Caret',
    'Cycle the black square symbol at the caret between \\blacksquare and \\square (adds \\usepackage{amssymb} when needed)',
    ['Blacksquare Square Cycle', 'Black Square Cycle', 'Filled Square Cycle'], runCycleBlacksquare133),
  cmd('audit-black-square-symbol-notation', 'Audit Black Square Symbol Notation',
    'Check math for pasted Unicode ■, and spelled-out "blacksquare" / "black square" / "filled square", with Jump buttons (read-only)',
    ['Unicode Black Square Check', 'Spelled Black Square Check', 'Blacksquare Check'], runAuditBlacksquare133),
  cmd('insert-quadruple-dot-accent', 'Insert Quadruple Dot Accent',
    'Insert \\ddddot{} at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Ddddot Insert', 'Quadruple Dot Insert', 'Four Dots Insert'], runInsertDdddot133),
  cmd('cycle-quadruple-dot-accent-at-caret', 'Cycle Quadruple Dot Accent at Caret',
    'Cycle the quadruple dot accent at the caret between \\ddddot and \\dddot (adds \\usepackage{amssymb} when needed)',
    ['Ddddot Dddot Cycle', 'Quadruple Dot Cycle', 'Four Dots Cycle'], runCycleDdddot133),
  cmd('audit-quadruple-dot-accent-notation', 'Audit Quadruple Dot Accent Notation',
    'Check math for pasted Unicode ⃜, and spelled-out "ddddot" / "quadruple dot" / "four dots", with Jump buttons (read-only)',
    ['Unicode Quadruple Dot Check', 'Spelled Quadruple Dot Check', 'Ddddot Check'], runAuditDdddot133),
]);

export const methods = {};
