// Power-user UI/UX wave 320 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. keystroke del symbol notation ergonomics (src/ui/keydel320.js)
// 2. keystroke home symbol notation ergonomics (src/ui/keyhome320.js)
// 3. keystroke end symbol notation ergonomics (src/ui/keyend320.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertkeydel320Edits, cyclekeydel320Edits, openkeydel320Audit } from '../ui/keydel320.js';
import { insertkeyhome320Edits, cyclekeyhome320Edits, openkeyhome320Audit } from '../ui/keyhome320.js';
import { insertKeyend320Edits, cycleKeyend320Edits, openKeyend320Audit } from '../ui/keyend320.js';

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
















// ---- 1. Keystroke Del Symbol --------------------

function runInsertkeydel320(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertkeydel320Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-keystroke-del-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Del' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclekeydel320(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclekeydel320Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a keystroke del symbol such as \\Del or \\Ins.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-keystroke-del-symbol-at-caret', res.pos)) return false;
  toast(app, 'Keystroke Del Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditkeydel320(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openkeydel320Audit(app, ctx.f);
}


// ---- 2. Keystroke Home Symbol --------------------

function runInsertkeyhome320(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertkeyhome320Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-keystroke-home-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Home' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclekeyhome320(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclekeyhome320Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a keystroke home symbol such as \\Home or \\End.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-keystroke-home-symbol-at-caret', res.pos)) return false;
  toast(app, 'Keystroke Home Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditkeyhome320(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openkeyhome320Audit(app, ctx.f);
}


// ---- 3. Keystroke End Symbol --------------------

function runInsertKeyend320(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertKeyend320Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-keystroke-end-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\End' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleKeyend320(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleKeyend320Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a keystroke end symbol such as \\End or \\Home.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-keystroke-end-symbol-at-caret', res.pos)) return false;
  toast(app, 'Keystroke End Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditKeyend320(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openKeyend320Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-keystroke-del-symbol', 'Insert Keystroke Del Symbol',
    'Insert \\Del at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Del Insert', 'Keystroke Del Symbol Insert', 'Del Insert'], runInsertkeydel320),
  cmd('cycle-keystroke-del-symbol-at-caret', 'Cycle Keystroke Del Symbol at Caret',
    'Cycle the keystroke del symbol at the caret between \\Del and \\Ins (adds \\usepackage{amssymb} when needed)',
    ['Del Ins Cycle', 'Keystroke Del Symbol Cycle', 'Del Cycle'], runCyclekeydel320),
  cmd('audit-keystroke-del-symbol-notation', 'Audit Keystroke Del Symbol Notation',
    'Check math for pasted Unicode ⌦, and spelled-out "keystroke del symbol" / "keystroke del", with Jump buttons (read-only)',
    ['Unicode Keystroke Del Symbol Check', 'Spelled Keystroke Del Symbol Check', 'Del Check'], runAuditkeydel320),
  cmd('insert-keystroke-home-symbol', 'Insert Keystroke Home Symbol',
    'Insert \\Home at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Home Insert', 'Keystroke Home Symbol Insert', 'Home Insert'], runInsertkeyhome320),
  cmd('cycle-keystroke-home-symbol-at-caret', 'Cycle Keystroke Home Symbol at Caret',
    'Cycle the keystroke home symbol at the caret between \\Home and \\End (adds \\usepackage{amssymb} when needed)',
    ['Home End Cycle', 'Keystroke Home Symbol Cycle', 'Home Cycle'], runCyclekeyhome320),
  cmd('audit-keystroke-home-symbol-notation', 'Audit Keystroke Home Symbol Notation',
    'Check math for pasted Unicode ↖, and spelled-out "keystroke home symbol" / "keystroke home", with Jump buttons (read-only)',
    ['Unicode Keystroke Home Symbol Check', 'Spelled Keystroke Home Symbol Check', 'Home Check'], runAuditkeyhome320),
  cmd('insert-keystroke-end-symbol', 'Insert Keystroke End Symbol',
    'Insert \\End at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['End Insert', 'Keystroke End Symbol Insert', 'End Insert'], runInsertKeyend320),
  cmd('cycle-keystroke-end-symbol-at-caret', 'Cycle Keystroke End Symbol at Caret',
    'Cycle the keystroke end symbol at the caret between \\End and \\Home (adds \\usepackage{amssymb} when needed)',
    ['End Home Cycle', 'Keystroke End Symbol Cycle', 'End Cycle'], runCycleKeyend320),
  cmd('audit-keystroke-end-symbol-notation', 'Audit Keystroke End Symbol Notation',
    'Check math for pasted Unicode ↘, and spelled-out "keystroke end symbol" / "keystroke end", with Jump buttons (read-only)',
    ['Unicode Keystroke End Symbol Check', 'Spelled Keystroke End Symbol Check', 'End Check'], runAuditKeyend320),
]);

export const methods = {};
