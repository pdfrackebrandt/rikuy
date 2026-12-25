// Power-user UI/UX wave 319 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. keystroke shift symbol notation ergonomics (src/ui/keyshift319.js)
// 2. keystroke ctrl symbol notation ergonomics (src/ui/keyctrl319.js)
// 3. keystroke alt symbol notation ergonomics (src/ui/keyalt319.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertkeyshift319Edits, cyclekeyshift319Edits, openkeyshift319Audit } from '../ui/keyshift319.js';
import { insertkeyctrl319Edits, cyclekeyctrl319Edits, openkeyctrl319Audit } from '../ui/keyctrl319.js';
import { insertKeyalt319Edits, cycleKeyalt319Edits, openKeyalt319Audit } from '../ui/keyalt319.js';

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
















// ---- 1. Keystroke Shift Symbol --------------------

function runInsertkeyshift319(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertkeyshift319Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-keystroke-shift-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Shift' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclekeyshift319(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclekeyshift319Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a keystroke shift symbol such as \\Shift or \\Ctrl.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-keystroke-shift-symbol-at-caret', res.pos)) return false;
  toast(app, 'Keystroke Shift Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditkeyshift319(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openkeyshift319Audit(app, ctx.f);
}


// ---- 2. Keystroke Ctrl Symbol --------------------

function runInsertkeyctrl319(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertkeyctrl319Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-keystroke-ctrl-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Ctrl' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclekeyctrl319(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclekeyctrl319Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a keystroke ctrl symbol such as \\Ctrl or \\Shift.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-keystroke-ctrl-symbol-at-caret', res.pos)) return false;
  toast(app, 'Keystroke Ctrl Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditkeyctrl319(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openkeyctrl319Audit(app, ctx.f);
}


// ---- 3. Keystroke Alt Symbol --------------------

function runInsertKeyalt319(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertKeyalt319Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-keystroke-alt-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Alt' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleKeyalt319(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleKeyalt319Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a keystroke alt symbol such as \\Alt or \\Ctrl.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-keystroke-alt-symbol-at-caret', res.pos)) return false;
  toast(app, 'Keystroke Alt Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditKeyalt319(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openKeyalt319Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-keystroke-shift-symbol', 'Insert Keystroke Shift Symbol',
    'Insert \\Shift at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Shift Insert', 'Keystroke Shift Symbol Insert', 'Shift Insert'], runInsertkeyshift319),
  cmd('cycle-keystroke-shift-symbol-at-caret', 'Cycle Keystroke Shift Symbol at Caret',
    'Cycle the keystroke shift symbol at the caret between \\Shift and \\Ctrl (adds \\usepackage{amssymb} when needed)',
    ['Shift Ctrl Cycle', 'Keystroke Shift Symbol Cycle', 'Shift Cycle'], runCyclekeyshift319),
  cmd('audit-keystroke-shift-symbol-notation', 'Audit Keystroke Shift Symbol Notation',
    'Check math for pasted Unicode ⇧, and spelled-out "keystroke shift symbol" / "keystroke shift", with Jump buttons (read-only)',
    ['Unicode Keystroke Shift Symbol Check', 'Spelled Keystroke Shift Symbol Check', 'Shift Check'], runAuditkeyshift319),
  cmd('insert-keystroke-ctrl-symbol', 'Insert Keystroke Ctrl Symbol',
    'Insert \\Ctrl at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Ctrl Insert', 'Keystroke Ctrl Symbol Insert', 'Ctrl Insert'], runInsertkeyctrl319),
  cmd('cycle-keystroke-ctrl-symbol-at-caret', 'Cycle Keystroke Ctrl Symbol at Caret',
    'Cycle the keystroke ctrl symbol at the caret between \\Ctrl and \\Shift (adds \\usepackage{amssymb} when needed)',
    ['Ctrl Shift Cycle', 'Keystroke Ctrl Symbol Cycle', 'Ctrl Cycle'], runCyclekeyctrl319),
  cmd('audit-keystroke-ctrl-symbol-notation', 'Audit Keystroke Ctrl Symbol Notation',
    'Check math for pasted Unicode ⌃, and spelled-out "keystroke ctrl symbol" / "keystroke ctrl", with Jump buttons (read-only)',
    ['Unicode Keystroke Ctrl Symbol Check', 'Spelled Keystroke Ctrl Symbol Check', 'Ctrl Check'], runAuditkeyctrl319),
  cmd('insert-keystroke-alt-symbol', 'Insert Keystroke Alt Symbol',
    'Insert \\Alt at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Alt Insert', 'Keystroke Alt Symbol Insert', 'Alt Insert'], runInsertKeyalt319),
  cmd('cycle-keystroke-alt-symbol-at-caret', 'Cycle Keystroke Alt Symbol at Caret',
    'Cycle the keystroke alt symbol at the caret between \\Alt and \\Ctrl (adds \\usepackage{amssymb} when needed)',
    ['Alt Ctrl Cycle', 'Keystroke Alt Symbol Cycle', 'Alt Cycle'], runCycleKeyalt319),
  cmd('audit-keystroke-alt-symbol-notation', 'Audit Keystroke Alt Symbol Notation',
    'Check math for pasted Unicode ⌥, and spelled-out "keystroke alt symbol" / "keystroke alt", with Jump buttons (read-only)',
    ['Unicode Keystroke Alt Symbol Check', 'Spelled Keystroke Alt Symbol Check', 'Alt Check'], runAuditKeyalt319),
]);

export const methods = {};
