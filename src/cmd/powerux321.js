// Power-user UI/UX wave 321 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. keystroke ins symbol notation ergonomics (src/ui/keyins321.js)
// 2. keystroke pgup symbol notation ergonomics (src/ui/keypgup321.js)
// 3. keystroke pgdown symbol notation ergonomics (src/ui/keypgdown321.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertkeyins321Edits, cyclekeyins321Edits, openkeyins321Audit } from '../ui/keyins321.js';
import { insertkeypgup321Edits, cyclekeypgup321Edits, openkeypgup321Audit } from '../ui/keypgup321.js';
import { insertKeypgdown321Edits, cycleKeypgdown321Edits, openKeypgdown321Audit } from '../ui/keypgdown321.js';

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
















// ---- 1. Keystroke Ins Symbol --------------------

function runInsertkeyins321(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertkeyins321Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-keystroke-ins-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Ins' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclekeyins321(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclekeyins321Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a keystroke ins symbol such as \\Ins or \\Del.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-keystroke-ins-symbol-at-caret', res.pos)) return false;
  toast(app, 'Keystroke Ins Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditkeyins321(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openkeyins321Audit(app, ctx.f);
}


// ---- 2. Keystroke PgUp Symbol --------------------

function runInsertkeypgup321(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertkeypgup321Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-keystroke-pgup-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\PgUp' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclekeypgup321(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclekeypgup321Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a keystroke pgup symbol such as \\PgUp or \\PgDown.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-keystroke-pgup-symbol-at-caret', res.pos)) return false;
  toast(app, 'Keystroke PgUp Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditkeypgup321(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openkeypgup321Audit(app, ctx.f);
}


// ---- 3. Keystroke PgDown Symbol --------------------

function runInsertKeypgdown321(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertKeypgdown321Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-keystroke-pgdown-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\PgDown' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleKeypgdown321(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleKeypgdown321Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a keystroke pgdown symbol such as \\PgDown or \\PgUp.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-keystroke-pgdown-symbol-at-caret', res.pos)) return false;
  toast(app, 'Keystroke PgDown Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditKeypgdown321(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openKeypgdown321Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-keystroke-ins-symbol', 'Insert Keystroke Ins Symbol',
    'Insert \\Ins at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Ins Insert', 'Keystroke Ins Symbol Insert', 'Ins Insert'], runInsertkeyins321),
  cmd('cycle-keystroke-ins-symbol-at-caret', 'Cycle Keystroke Ins Symbol at Caret',
    'Cycle the keystroke ins symbol at the caret between \\Ins and \\Del (adds \\usepackage{amssymb} when needed)',
    ['Ins Del Cycle', 'Keystroke Ins Symbol Cycle', 'Ins Cycle'], runCyclekeyins321),
  cmd('audit-keystroke-ins-symbol-notation', 'Audit Keystroke Ins Symbol Notation',
    'Check math for pasted Unicode ⎀, and spelled-out "keystroke ins symbol" / "keystroke ins", with Jump buttons (read-only)',
    ['Unicode Keystroke Ins Symbol Check', 'Spelled Keystroke Ins Symbol Check', 'Ins Check'], runAuditkeyins321),
  cmd('insert-keystroke-pgup-symbol', 'Insert Keystroke PgUp Symbol',
    'Insert \\PgUp at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['PgUp Insert', 'Keystroke PgUp Symbol Insert', 'PgUp Insert'], runInsertkeypgup321),
  cmd('cycle-keystroke-pgup-symbol-at-caret', 'Cycle Keystroke PgUp Symbol at Caret',
    'Cycle the keystroke pgup symbol at the caret between \\PgUp and \\PgDown (adds \\usepackage{amssymb} when needed)',
    ['PgUp PgDown Cycle', 'Keystroke PgUp Symbol Cycle', 'PgUp Cycle'], runCyclekeypgup321),
  cmd('audit-keystroke-pgup-symbol-notation', 'Audit Keystroke PgUp Symbol Notation',
    'Check math for pasted Unicode ⇞, and spelled-out "keystroke pgup symbol" / "keystroke pgup", with Jump buttons (read-only)',
    ['Unicode Keystroke PgUp Symbol Check', 'Spelled Keystroke PgUp Symbol Check', 'PgUp Check'], runAuditkeypgup321),
  cmd('insert-keystroke-pgdown-symbol', 'Insert Keystroke PgDown Symbol',
    'Insert \\PgDown at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['PgDown Insert', 'Keystroke PgDown Symbol Insert', 'PgDown Insert'], runInsertKeypgdown321),
  cmd('cycle-keystroke-pgdown-symbol-at-caret', 'Cycle Keystroke PgDown Symbol at Caret',
    'Cycle the keystroke pgdown symbol at the caret between \\PgDown and \\PgUp (adds \\usepackage{amssymb} when needed)',
    ['PgDown PgUp Cycle', 'Keystroke PgDown Symbol Cycle', 'PgDown Cycle'], runCycleKeypgdown321),
  cmd('audit-keystroke-pgdown-symbol-notation', 'Audit Keystroke PgDown Symbol Notation',
    'Check math for pasted Unicode ⇟, and spelled-out "keystroke pgdown symbol" / "keystroke pgdown", with Jump buttons (read-only)',
    ['Unicode Keystroke PgDown Symbol Check', 'Spelled Keystroke PgDown Symbol Check', 'PgDown Check'], runAuditKeypgdown321),
]);

export const methods = {};
