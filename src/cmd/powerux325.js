// Power-user UI/UX wave 325 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. keystroke larrow symbol notation ergonomics (src/ui/keylarrow325.js)
// 2. keystroke rarrow symbol notation ergonomics (src/ui/keyrarrow325.js)
// 3. halloweenmath big pumpkin symbol notation ergonomics (src/ui/hwmbigpumpkin325.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertkeylarrow325Edits, cyclekeylarrow325Edits, openkeylarrow325Audit } from '../ui/keylarrow325.js';
import { insertkeyrarrow325Edits, cyclekeyrarrow325Edits, openkeyrarrow325Audit } from '../ui/keyrarrow325.js';
import { insertHwmbigpumpkin325Edits, cycleHwmbigpumpkin325Edits, openHwmbigpumpkin325Audit } from '../ui/hwmbigpumpkin325.js';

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
















// ---- 1. Keystroke LArrow Symbol --------------------

function runInsertkeylarrow325(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertkeylarrow325Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-keystroke-larrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\LArrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclekeylarrow325(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclekeylarrow325Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a keystroke larrow symbol such as \\LArrow or \\RArrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-keystroke-larrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Keystroke LArrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditkeylarrow325(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openkeylarrow325Audit(app, ctx.f);
}


// ---- 2. Keystroke RArrow Symbol --------------------

function runInsertkeyrarrow325(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertkeyrarrow325Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-keystroke-rarrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\RArrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclekeyrarrow325(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclekeyrarrow325Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a keystroke rarrow symbol such as \\RArrow or \\LArrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-keystroke-rarrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Keystroke RArrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditkeyrarrow325(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openkeyrarrow325Audit(app, ctx.f);
}


// ---- 3. Halloweenmath Big Pumpkin Symbol --------------------

function runInsertHwmbigpumpkin325(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertHwmbigpumpkin325Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-big-pumpkin-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\bigpumpkin' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleHwmbigpumpkin325(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleHwmbigpumpkin325Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath big pumpkin symbol such as \\bigpumpkin or \\pumpkin.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-big-pumpkin-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Big Pumpkin Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditHwmbigpumpkin325(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openHwmbigpumpkin325Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-keystroke-larrow-symbol', 'Insert Keystroke LArrow Symbol',
    'Insert \\LArrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['LArrow Insert', 'Keystroke LArrow Symbol Insert', 'LArrow Insert'], runInsertkeylarrow325),
  cmd('cycle-keystroke-larrow-symbol-at-caret', 'Cycle Keystroke LArrow Symbol at Caret',
    'Cycle the keystroke larrow symbol at the caret between \\LArrow and \\RArrow (adds \\usepackage{amssymb} when needed)',
    ['LArrow RArrow Cycle', 'Keystroke LArrow Symbol Cycle', 'LArrow Cycle'], runCyclekeylarrow325),
  cmd('audit-keystroke-larrow-symbol-notation', 'Audit Keystroke LArrow Symbol Notation',
    'Check math for pasted Unicode ←, and spelled-out "keystroke larrow symbol" / "keystroke larrow", with Jump buttons (read-only)',
    ['Unicode Keystroke LArrow Symbol Check', 'Spelled Keystroke LArrow Symbol Check', 'LArrow Check'], runAuditkeylarrow325),
  cmd('insert-keystroke-rarrow-symbol', 'Insert Keystroke RArrow Symbol',
    'Insert \\RArrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['RArrow Insert', 'Keystroke RArrow Symbol Insert', 'RArrow Insert'], runInsertkeyrarrow325),
  cmd('cycle-keystroke-rarrow-symbol-at-caret', 'Cycle Keystroke RArrow Symbol at Caret',
    'Cycle the keystroke rarrow symbol at the caret between \\RArrow and \\LArrow (adds \\usepackage{amssymb} when needed)',
    ['RArrow LArrow Cycle', 'Keystroke RArrow Symbol Cycle', 'RArrow Cycle'], runCyclekeyrarrow325),
  cmd('audit-keystroke-rarrow-symbol-notation', 'Audit Keystroke RArrow Symbol Notation',
    'Check math for pasted Unicode →, and spelled-out "keystroke rarrow symbol" / "keystroke rarrow", with Jump buttons (read-only)',
    ['Unicode Keystroke RArrow Symbol Check', 'Spelled Keystroke RArrow Symbol Check', 'RArrow Check'], runAuditkeyrarrow325),
  cmd('insert-halloweenmath-big-pumpkin-symbol', 'Insert Halloweenmath Big Pumpkin Symbol',
    'Insert \\bigpumpkin at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['bigpumpkin Insert', 'Halloweenmath Big Pumpkin Symbol Insert', 'bigpumpkin Insert'], runInsertHwmbigpumpkin325),
  cmd('cycle-halloweenmath-big-pumpkin-symbol-at-caret', 'Cycle Halloweenmath Big Pumpkin Symbol at Caret',
    'Cycle the halloweenmath big pumpkin symbol at the caret between \\bigpumpkin and \\pumpkin (adds \\usepackage{amssymb} when needed)',
    ['bigpumpkin pumpkin Cycle', 'Halloweenmath Big Pumpkin Symbol Cycle', 'bigpumpkin Cycle'], runCycleHwmbigpumpkin325),
  cmd('audit-halloweenmath-big-pumpkin-symbol-notation', 'Audit Halloweenmath Big Pumpkin Symbol Notation',
    'Check math for pasted Unicode 🎃, and spelled-out "halloweenmath big pumpkin symbol" / "halloweenmath big pumpkin", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Big Pumpkin Symbol Check', 'Spelled Halloweenmath Big Pumpkin Symbol Check', 'bigpumpkin Check'], runAuditHwmbigpumpkin325),
]);

export const methods = {};
