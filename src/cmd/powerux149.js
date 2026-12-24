// Power-user UI/UX wave 149 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Keyboard symbol notation ergonomics (src/ui/keyboard149.js)
// 2. Printer symbol notation ergonomics (src/ui/printer149.js)
// 3. Letter symbol notation ergonomics (src/ui/letter149.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertKeyboard149Edits, cycleKeyboard149Edits, openKeyboard149Audit } from '../ui/keyboard149.js';
import { insertPrinter149Edits, cyclePrinter149Edits, openPrinter149Audit } from '../ui/printer149.js';
import { insertLetter149Edits, cycleLetter149Edits, openLetter149Audit } from '../ui/letter149.js';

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
















// ---- 1. Keyboard Symbol --------------------

function runInsertKeyboard149(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertKeyboard149Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-keyboard-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Keyboard' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleKeyboard149(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleKeyboard149Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a keyboard symbol such as \\Keyboard or \\ComputerMouse.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-keyboard-symbol-at-caret', res.pos)) return false;
  toast(app, 'Keyboard Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditKeyboard149(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openKeyboard149Audit(app, ctx.f);
}


// ---- 2. Printer Symbol --------------------

function runInsertPrinter149(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertPrinter149Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-printer-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Printer' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclePrinter149(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclePrinter149Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a printer symbol such as \\Printer or \\Fax.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-printer-symbol-at-caret', res.pos)) return false;
  toast(app, 'Printer Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditPrinter149(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openPrinter149Audit(app, ctx.f);
}


// ---- 3. Letter Symbol --------------------

function runInsertLetter149(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLetter149Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-letter-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Letter' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLetter149(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLetter149Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a letter symbol such as \\Letter or \\Email.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-letter-symbol-at-caret', res.pos)) return false;
  toast(app, 'Letter Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLetter149(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLetter149Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-keyboard-symbol', 'Insert Keyboard Symbol',
    'Insert \\Keyboard at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Keyboard Insert', 'Keyboard Symbol Insert', 'Marvosym Keyboard Insert'], runInsertKeyboard149),
  cmd('cycle-keyboard-symbol-at-caret', 'Cycle Keyboard Symbol at Caret',
    'Cycle the keyboard symbol at the caret between \\Keyboard and \\ComputerMouse (adds \\usepackage{amssymb} when needed)',
    ['Keyboard ComputerMouse Cycle', 'Keyboard Symbol Cycle', 'Marvosym Keyboard Cycle'], runCycleKeyboard149),
  cmd('audit-keyboard-symbol-notation', 'Audit Keyboard Symbol Notation',
    'Check math for pasted Unicode ⌨, and spelled-out "keyboard symbol" / "keyboard" / "Keyboard", with Jump buttons (read-only)',
    ['Unicode Keyboard Symbol Check', 'Spelled Keyboard Symbol Check', 'Keyboard Check'], runAuditKeyboard149),
  cmd('insert-printer-symbol', 'Insert Printer Symbol',
    'Insert \\Printer at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Printer Insert', 'Printer Symbol Insert', 'Marvosym Printer Insert'], runInsertPrinter149),
  cmd('cycle-printer-symbol-at-caret', 'Cycle Printer Symbol at Caret',
    'Cycle the printer symbol at the caret between \\Printer and \\Fax (adds \\usepackage{amssymb} when needed)',
    ['Printer Fax Cycle', 'Printer Symbol Cycle', 'Marvosym Printer Cycle'], runCyclePrinter149),
  cmd('audit-printer-symbol-notation', 'Audit Printer Symbol Notation',
    'Check math for pasted Unicode 🖨, and spelled-out "printer symbol" / "printer" / "Printer", with Jump buttons (read-only)',
    ['Unicode Printer Symbol Check', 'Spelled Printer Symbol Check', 'Printer Check'], runAuditPrinter149),
  cmd('insert-letter-symbol', 'Insert Letter Symbol',
    'Insert \\Letter at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Letter Insert', 'Letter Symbol Insert', 'Marvosym Letter Insert'], runInsertLetter149),
  cmd('cycle-letter-symbol-at-caret', 'Cycle Letter Symbol at Caret',
    'Cycle the letter symbol at the caret between \\Letter and \\Email (adds \\usepackage{amssymb} when needed)',
    ['Letter Email Cycle', 'Letter Symbol Cycle', 'Marvosym Letter Cycle'], runCycleLetter149),
  cmd('audit-letter-symbol-notation', 'Audit Letter Symbol Notation',
    'Check math for pasted Unicode ✉, and spelled-out "letter symbol" / "letter" / "Letter", with Jump buttons (read-only)',
    ['Unicode Letter Symbol Check', 'Spelled Letter Symbol Check', 'Letter Check'], runAuditLetter149),
]);

export const methods = {};
