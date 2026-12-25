// Power-user UI/UX wave 199 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. marvosym short thirty wash symbol notation ergonomics (src/ui/shortthirty199.js)
// 2. marvosym short fifty wash symbol notation ergonomics (src/ui/shortfifty199.js)
// 3. marvosym special forty wash symbol notation ergonomics (src/ui/specialforty199.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertShortthirty199Edits, cycleShortthirty199Edits, openShortthirty199Audit } from '../ui/shortthirty199.js';
import { insertShortfifty199Edits, cycleShortfifty199Edits, openShortfifty199Audit } from '../ui/shortfifty199.js';
import { insertSpecialforty199Edits, cycleSpecialforty199Edits, openSpecialforty199Audit } from '../ui/specialforty199.js';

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
















// ---- 1. Marvosym Short Thirty Wash Symbol --------------------

function runInsertShortthirty199(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertShortthirty199Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-short-thirty-wash-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\ShortThirty' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleShortthirty199(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleShortthirty199Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym short thirty wash symbol such as \\ShortThirty or \\Tumbler.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-short-thirty-wash-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Short Thirty Wash Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditShortthirty199(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openShortthirty199Audit(app, ctx.f);
}


// ---- 2. Marvosym Short Fifty Wash Symbol --------------------

function runInsertShortfifty199(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertShortfifty199Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-short-fifty-wash-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\ShortFifty' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleShortfifty199(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleShortfifty199Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym short fifty wash symbol such as \\ShortFifty or \\WashCotton.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-short-fifty-wash-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Short Fifty Wash Symbol: ' + res.from + ' ⚙ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditShortfifty199(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openShortfifty199Audit(app, ctx.f);
}


// ---- 3. Marvosym Special Forty Wash Symbol --------------------

function runInsertSpecialforty199(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertSpecialforty199Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-special-forty-wash-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\SpecialForty' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleSpecialforty199(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleSpecialforty199Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym special forty wash symbol such as \\SpecialForty or \\WashWool.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-special-forty-wash-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Special Forty Wash Symbol: ' + res.from + ' ⚗ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditSpecialforty199(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openSpecialforty199Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-marvosym-short-thirty-wash-symbol', 'Insert Marvosym Short Thirty Wash Symbol',
    'Insert \\ShortThirty at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['ShortThirty Insert', 'Marvosym Short Thirty Wash Symbol Insert', 'ShortThirty Insert'], runInsertShortthirty199),
  cmd('cycle-marvosym-short-thirty-wash-symbol-at-caret', 'Cycle Marvosym Short Thirty Wash Symbol at Caret',
    'Cycle the marvosym short thirty wash symbol at the caret between \\ShortThirty and \\Tumbler (adds \\usepackage{amssymb} when needed)',
    ['ShortThirty Tumbler Cycle', 'Marvosym Short Thirty Wash Symbol Cycle', 'ShortThirty Cycle'], runCycleShortthirty199),
  cmd('audit-marvosym-short-thirty-wash-symbol-notation', 'Audit Marvosym Short Thirty Wash Symbol Notation',
    'Check math for pasted Unicode ⚱, and spelled-out "marvosym short thirty wash symbol" / "marvosym short thirty wash", with Jump buttons (read-only)',
    ['Unicode Marvosym Short Thirty Wash Symbol Check', 'Spelled Marvosym Short Thirty Wash Symbol Check', 'ShortThirty Check'], runAuditShortthirty199),
  cmd('insert-marvosym-short-fifty-wash-symbol', 'Insert Marvosym Short Fifty Wash Symbol',
    'Insert \\ShortFifty at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['ShortFifty Insert', 'Marvosym Short Fifty Wash Symbol Insert', 'ShortFifty Insert'], runInsertShortfifty199),
  cmd('cycle-marvosym-short-fifty-wash-symbol-at-caret', 'Cycle Marvosym Short Fifty Wash Symbol at Caret',
    'Cycle the marvosym short fifty wash symbol at the caret between \\ShortFifty and \\WashCotton (adds \\usepackage{amssymb} when needed)',
    ['ShortFifty WashCotton Cycle', 'Marvosym Short Fifty Wash Symbol Cycle', 'ShortFifty Cycle'], runCycleShortfifty199),
  cmd('audit-marvosym-short-fifty-wash-symbol-notation', 'Audit Marvosym Short Fifty Wash Symbol Notation',
    'Check math for pasted Unicode ⚙, and spelled-out "marvosym short fifty wash symbol" / "marvosym short fifty wash", with Jump buttons (read-only)',
    ['Unicode Marvosym Short Fifty Wash Symbol Check', 'Spelled Marvosym Short Fifty Wash Symbol Check', 'ShortFifty Check'], runAuditShortfifty199),
  cmd('insert-marvosym-special-forty-wash-symbol', 'Insert Marvosym Special Forty Wash Symbol',
    'Insert \\SpecialForty at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['SpecialForty Insert', 'Marvosym Special Forty Wash Symbol Insert', 'SpecialForty Insert'], runInsertSpecialforty199),
  cmd('cycle-marvosym-special-forty-wash-symbol-at-caret', 'Cycle Marvosym Special Forty Wash Symbol at Caret',
    'Cycle the marvosym special forty wash symbol at the caret between \\SpecialForty and \\WashWool (adds \\usepackage{amssymb} when needed)',
    ['SpecialForty WashWool Cycle', 'Marvosym Special Forty Wash Symbol Cycle', 'SpecialForty Cycle'], runCycleSpecialforty199),
  cmd('audit-marvosym-special-forty-wash-symbol-notation', 'Audit Marvosym Special Forty Wash Symbol Notation',
    'Check math for pasted Unicode ⚗, and spelled-out "marvosym special forty wash symbol" / "marvosym special forty wash", with Jump buttons (read-only)',
    ['Unicode Marvosym Special Forty Wash Symbol Check', 'Spelled Marvosym Special Forty Wash Symbol Check', 'SpecialForty Check'], runAuditSpecialforty199),
]);

export const methods = {};
