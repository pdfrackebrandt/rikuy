// Power-user UI/UX wave 201 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. marvosym short sixty wash symbol notation ergonomics (src/ui/shortsixty201.js)
// 2. marvosym short forty wash symbol notation ergonomics (src/ui/shortforty201.js)
// 3. marvosym short ninety five wash symbol notation ergonomics (src/ui/shortninetyfive201.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertShortsixty201Edits, cycleShortsixty201Edits, openShortsixty201Audit } from '../ui/shortsixty201.js';
import { insertShortforty201Edits, cycleShortforty201Edits, openShortforty201Audit } from '../ui/shortforty201.js';
import { insertShortninetyfive201Edits, cycleShortninetyfive201Edits, openShortninetyfive201Audit } from '../ui/shortninetyfive201.js';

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
















// ---- 1. Marvosym Short Sixty Wash Symbol --------------------

function runInsertShortsixty201(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertShortsixty201Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-short-sixty-wash-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\ShortSixty' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleShortsixty201(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleShortsixty201Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym short sixty wash symbol such as \\ShortSixty or \\AtSixty.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-short-sixty-wash-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Short Sixty Wash Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditShortsixty201(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openShortsixty201Audit(app, ctx.f);
}


// ---- 2. Marvosym Short Forty Wash Symbol --------------------

function runInsertShortforty201(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertShortforty201Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-short-forty-wash-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\ShortForty' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleShortforty201(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleShortforty201Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym short forty wash symbol such as \\ShortForty or \\AtForty.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-short-forty-wash-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Short Forty Wash Symbol: ' + res.from + ' 🚿 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditShortforty201(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openShortforty201Audit(app, ctx.f);
}


// ---- 3. Marvosym Short Ninety Five Wash Symbol --------------------

function runInsertShortninetyfive201(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertShortninetyfive201Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-short-ninety-five-wash-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\ShortNinetyFive' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleShortninetyfive201(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleShortninetyfive201Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym short ninety five wash symbol such as \\ShortNinetyFive or \\AtNinetyFive.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-short-ninety-five-wash-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Short Ninety Five Wash Symbol: ' + res.from + ' 🧼 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditShortninetyfive201(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openShortninetyfive201Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-marvosym-short-sixty-wash-symbol', 'Insert Marvosym Short Sixty Wash Symbol',
    'Insert \\ShortSixty at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['ShortSixty Insert', 'Marvosym Short Sixty Wash Symbol Insert', 'ShortSixty Insert'], runInsertShortsixty201),
  cmd('cycle-marvosym-short-sixty-wash-symbol-at-caret', 'Cycle Marvosym Short Sixty Wash Symbol at Caret',
    'Cycle the marvosym short sixty wash symbol at the caret between \\ShortSixty and \\AtSixty (adds \\usepackage{amssymb} when needed)',
    ['ShortSixty AtSixty Cycle', 'Marvosym Short Sixty Wash Symbol Cycle', 'ShortSixty Cycle'], runCycleShortsixty201),
  cmd('audit-marvosym-short-sixty-wash-symbol-notation', 'Audit Marvosym Short Sixty Wash Symbol Notation',
    'Check math for pasted Unicode 🛀, and spelled-out "marvosym short sixty wash symbol" / "marvosym short sixty wash", with Jump buttons (read-only)',
    ['Unicode Marvosym Short Sixty Wash Symbol Check', 'Spelled Marvosym Short Sixty Wash Symbol Check', 'ShortSixty Check'], runAuditShortsixty201),
  cmd('insert-marvosym-short-forty-wash-symbol', 'Insert Marvosym Short Forty Wash Symbol',
    'Insert \\ShortForty at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['ShortForty Insert', 'Marvosym Short Forty Wash Symbol Insert', 'ShortForty Insert'], runInsertShortforty201),
  cmd('cycle-marvosym-short-forty-wash-symbol-at-caret', 'Cycle Marvosym Short Forty Wash Symbol at Caret',
    'Cycle the marvosym short forty wash symbol at the caret between \\ShortForty and \\AtForty (adds \\usepackage{amssymb} when needed)',
    ['ShortForty AtForty Cycle', 'Marvosym Short Forty Wash Symbol Cycle', 'ShortForty Cycle'], runCycleShortforty201),
  cmd('audit-marvosym-short-forty-wash-symbol-notation', 'Audit Marvosym Short Forty Wash Symbol Notation',
    'Check math for pasted Unicode 🚿, and spelled-out "marvosym short forty wash symbol" / "marvosym short forty wash", with Jump buttons (read-only)',
    ['Unicode Marvosym Short Forty Wash Symbol Check', 'Spelled Marvosym Short Forty Wash Symbol Check', 'ShortForty Check'], runAuditShortforty201),
  cmd('insert-marvosym-short-ninety-five-wash-symbol', 'Insert Marvosym Short Ninety Five Wash Symbol',
    'Insert \\ShortNinetyFive at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['ShortNinetyFive Insert', 'Marvosym Short Ninety Five Wash Symbol Insert', 'ShortNinetyFive Insert'], runInsertShortninetyfive201),
  cmd('cycle-marvosym-short-ninety-five-wash-symbol-at-caret', 'Cycle Marvosym Short Ninety Five Wash Symbol at Caret',
    'Cycle the marvosym short ninety five wash symbol at the caret between \\ShortNinetyFive and \\AtNinetyFive (adds \\usepackage{amssymb} when needed)',
    ['ShortNinetyFive AtNinetyFive Cycle', 'Marvosym Short Ninety Five Wash Symbol Cycle', 'ShortNinetyFive Cycle'], runCycleShortninetyfive201),
  cmd('audit-marvosym-short-ninety-five-wash-symbol-notation', 'Audit Marvosym Short Ninety Five Wash Symbol Notation',
    'Check math for pasted Unicode 🧼, and spelled-out "marvosym short ninety five wash symbol" / "marvosym short ninety five wash", with Jump buttons (read-only)',
    ['Unicode Marvosym Short Ninety Five Wash Symbol Check', 'Spelled Marvosym Short Ninety Five Wash Symbol Check', 'ShortNinetyFive Check'], runAuditShortninetyfive201),
]);

export const methods = {};
