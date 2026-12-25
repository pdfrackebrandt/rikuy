// Power-user UI/UX wave 318 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. keystroke enter symbol notation ergonomics (src/ui/keyenter318.js)
// 2. keystroke tab symbol notation ergonomics (src/ui/keytab318.js)
// 3. keystroke esc symbol notation ergonomics (src/ui/keyesc318.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertkeyenter318Edits, cyclekeyenter318Edits, openkeyenter318Audit } from '../ui/keyenter318.js';
import { insertkeytab318Edits, cyclekeytab318Edits, openkeytab318Audit } from '../ui/keytab318.js';
import { insertKeyesc318Edits, cycleKeyesc318Edits, openKeyesc318Audit } from '../ui/keyesc318.js';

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
















// ---- 1. Keystroke Enter Symbol --------------------

function runInsertkeyenter318(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertkeyenter318Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-keystroke-enter-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Enter' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclekeyenter318(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclekeyenter318Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a keystroke enter symbol such as \\Enter or \\Tab.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-keystroke-enter-symbol-at-caret', res.pos)) return false;
  toast(app, 'Keystroke Enter Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditkeyenter318(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openkeyenter318Audit(app, ctx.f);
}


// ---- 2. Keystroke Tab Symbol --------------------

function runInsertkeytab318(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertkeytab318Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-keystroke-tab-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Tab' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclekeytab318(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclekeytab318Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a keystroke tab symbol such as \\Tab or \\Enter.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-keystroke-tab-symbol-at-caret', res.pos)) return false;
  toast(app, 'Keystroke Tab Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditkeytab318(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openkeytab318Audit(app, ctx.f);
}


// ---- 3. Keystroke Esc Symbol --------------------

function runInsertKeyesc318(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertKeyesc318Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-keystroke-esc-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Esc' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleKeyesc318(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleKeyesc318Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a keystroke esc symbol such as \\Esc or \\Enter.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-keystroke-esc-symbol-at-caret', res.pos)) return false;
  toast(app, 'Keystroke Esc Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditKeyesc318(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openKeyesc318Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-keystroke-enter-symbol', 'Insert Keystroke Enter Symbol',
    'Insert \\Enter at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Enter Insert', 'Keystroke Enter Symbol Insert', 'Enter Insert'], runInsertkeyenter318),
  cmd('cycle-keystroke-enter-symbol-at-caret', 'Cycle Keystroke Enter Symbol at Caret',
    'Cycle the keystroke enter symbol at the caret between \\Enter and \\Tab (adds \\usepackage{amssymb} when needed)',
    ['Enter Tab Cycle', 'Keystroke Enter Symbol Cycle', 'Enter Cycle'], runCyclekeyenter318),
  cmd('audit-keystroke-enter-symbol-notation', 'Audit Keystroke Enter Symbol Notation',
    'Check math for pasted Unicode ⏎, and spelled-out "keystroke enter symbol" / "keystroke enter", with Jump buttons (read-only)',
    ['Unicode Keystroke Enter Symbol Check', 'Spelled Keystroke Enter Symbol Check', 'Enter Check'], runAuditkeyenter318),
  cmd('insert-keystroke-tab-symbol', 'Insert Keystroke Tab Symbol',
    'Insert \\Tab at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Tab Insert', 'Keystroke Tab Symbol Insert', 'Tab Insert'], runInsertkeytab318),
  cmd('cycle-keystroke-tab-symbol-at-caret', 'Cycle Keystroke Tab Symbol at Caret',
    'Cycle the keystroke tab symbol at the caret between \\Tab and \\Enter (adds \\usepackage{amssymb} when needed)',
    ['Tab Enter Cycle', 'Keystroke Tab Symbol Cycle', 'Tab Cycle'], runCyclekeytab318),
  cmd('audit-keystroke-tab-symbol-notation', 'Audit Keystroke Tab Symbol Notation',
    'Check math for pasted Unicode ⇥, and spelled-out "keystroke tab symbol" / "keystroke tab", with Jump buttons (read-only)',
    ['Unicode Keystroke Tab Symbol Check', 'Spelled Keystroke Tab Symbol Check', 'Tab Check'], runAuditkeytab318),
  cmd('insert-keystroke-esc-symbol', 'Insert Keystroke Esc Symbol',
    'Insert \\Esc at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Esc Insert', 'Keystroke Esc Symbol Insert', 'Esc Insert'], runInsertKeyesc318),
  cmd('cycle-keystroke-esc-symbol-at-caret', 'Cycle Keystroke Esc Symbol at Caret',
    'Cycle the keystroke esc symbol at the caret between \\Esc and \\Enter (adds \\usepackage{amssymb} when needed)',
    ['Esc Enter Cycle', 'Keystroke Esc Symbol Cycle', 'Esc Cycle'], runCycleKeyesc318),
  cmd('audit-keystroke-esc-symbol-notation', 'Audit Keystroke Esc Symbol Notation',
    'Check math for pasted Unicode ⎋, and spelled-out "keystroke esc symbol" / "keystroke esc", with Jump buttons (read-only)',
    ['Unicode Keystroke Esc Symbol Check', 'Spelled Keystroke Esc Symbol Check', 'Esc Check'], runAuditKeyesc318),
]);

export const methods = {};
