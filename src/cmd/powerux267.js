// Power-user UI/UX wave 267 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. marvosym period symbol notation ergonomics (src/ui/mvperiod267.js)
// 2. marvosym left bracket symbol notation ergonomics (src/ui/mvleftbracket267.js)
// 3. marvosym right bracket symbol notation ergonomics (src/ui/mvrightbracket267.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertMvperiod267Edits, cycleMvperiod267Edits, openMvperiod267Audit } from '../ui/mvperiod267.js';
import { insertMvleftbracket267Edits, cycleMvleftbracket267Edits, openMvleftbracket267Audit } from '../ui/mvleftbracket267.js';
import { insertMvrightbracket267Edits, cycleMvrightbracket267Edits, openMvrightbracket267Audit } from '../ui/mvrightbracket267.js';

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
















// ---- 1. Marvosym Period Symbol --------------------

function runInsertMvperiod267(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMvperiod267Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-period-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\MVPeriod' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMvperiod267(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMvperiod267Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym period symbol such as \\MVPeriod or \\MVComma.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-period-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Period Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMvperiod267(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMvperiod267Audit(app, ctx.f);
}


// ---- 2. Marvosym Left Bracket Symbol --------------------

function runInsertMvleftbracket267(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMvleftbracket267Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-left-bracket-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\MVLeftBracket' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMvleftbracket267(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMvleftbracket267Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym left bracket symbol such as \\MVLeftBracket or \\MVRightBracket.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-left-bracket-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Left Bracket Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMvleftbracket267(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMvleftbracket267Audit(app, ctx.f);
}


// ---- 3. Marvosym Right Bracket Symbol --------------------

function runInsertMvrightbracket267(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMvrightbracket267Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-right-bracket-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\MVRightBracket' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMvrightbracket267(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMvrightbracket267Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym right bracket symbol such as \\MVRightBracket or \\MVLeftBracket.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-right-bracket-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Right Bracket Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMvrightbracket267(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMvrightbracket267Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-marvosym-period-symbol', 'Insert Marvosym Period Symbol',
    'Insert \\MVPeriod at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['MVPeriod Insert', 'Marvosym Period Symbol Insert', 'MVPeriod Insert'], runInsertMvperiod267),
  cmd('cycle-marvosym-period-symbol-at-caret', 'Cycle Marvosym Period Symbol at Caret',
    'Cycle the marvosym period symbol at the caret between \\MVPeriod and \\MVComma (adds \\usepackage{amssymb} when needed)',
    ['MVPeriod MVComma Cycle', 'Marvosym Period Symbol Cycle', 'MVPeriod Cycle'], runCycleMvperiod267),
  cmd('audit-marvosym-period-symbol-notation', 'Audit Marvosym Period Symbol Notation',
    'Check math for pasted Unicode ., and spelled-out "marvosym period symbol" / "marvosym period", with Jump buttons (read-only)',
    ['Unicode Marvosym Period Symbol Check', 'Spelled Marvosym Period Symbol Check', 'MVPeriod Check'], runAuditMvperiod267),
  cmd('insert-marvosym-left-bracket-symbol', 'Insert Marvosym Left Bracket Symbol',
    'Insert \\MVLeftBracket at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['MVLeftBracket Insert', 'Marvosym Left Bracket Symbol Insert', 'MVLeftBracket Insert'], runInsertMvleftbracket267),
  cmd('cycle-marvosym-left-bracket-symbol-at-caret', 'Cycle Marvosym Left Bracket Symbol at Caret',
    'Cycle the marvosym left bracket symbol at the caret between \\MVLeftBracket and \\MVRightBracket (adds \\usepackage{amssymb} when needed)',
    ['MVLeftBracket MVRightBracket Cycle', 'Marvosym Left Bracket Symbol Cycle', 'MVLeftBracket Cycle'], runCycleMvleftbracket267),
  cmd('audit-marvosym-left-bracket-symbol-notation', 'Audit Marvosym Left Bracket Symbol Notation',
    'Check math for pasted Unicode [, and spelled-out "marvosym left bracket symbol" / "marvosym left bracket", with Jump buttons (read-only)',
    ['Unicode Marvosym Left Bracket Symbol Check', 'Spelled Marvosym Left Bracket Symbol Check', 'MVLeftBracket Check'], runAuditMvleftbracket267),
  cmd('insert-marvosym-right-bracket-symbol', 'Insert Marvosym Right Bracket Symbol',
    'Insert \\MVRightBracket at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['MVRightBracket Insert', 'Marvosym Right Bracket Symbol Insert', 'MVRightBracket Insert'], runInsertMvrightbracket267),
  cmd('cycle-marvosym-right-bracket-symbol-at-caret', 'Cycle Marvosym Right Bracket Symbol at Caret',
    'Cycle the marvosym right bracket symbol at the caret between \\MVRightBracket and \\MVLeftBracket (adds \\usepackage{amssymb} when needed)',
    ['MVRightBracket MVLeftBracket Cycle', 'Marvosym Right Bracket Symbol Cycle', 'MVRightBracket Cycle'], runCycleMvrightbracket267),
  cmd('audit-marvosym-right-bracket-symbol-notation', 'Audit Marvosym Right Bracket Symbol Notation',
    'Check math for pasted Unicode ], and spelled-out "marvosym right bracket symbol" / "marvosym right bracket", with Jump buttons (read-only)',
    ['Unicode Marvosym Right Bracket Symbol Check', 'Spelled Marvosym Right Bracket Symbol Check', 'MVRightBracket Check'], runAuditMvrightbracket267),
]);

export const methods = {};
