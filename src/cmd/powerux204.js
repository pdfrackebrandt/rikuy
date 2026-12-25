// Power-user UI/UX wave 204 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. marvosym mundus symbol notation ergonomics (src/ui/mundus204.js)
// 2. marvosym ladiesroom symbol notation ergonomics (src/ui/ladiesroom204.js)
// 3. marvosym hermaphrodite symbol notation ergonomics (src/ui/hermaphrodite204.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertMundus204Edits, cycleMundus204Edits, openMundus204Audit } from '../ui/mundus204.js';
import { insertLadiesroom204Edits, cycleLadiesroom204Edits, openLadiesroom204Audit } from '../ui/ladiesroom204.js';
import { insertHermaphrodite204Edits, cycleHermaphrodite204Edits, openHermaphrodite204Audit } from '../ui/hermaphrodite204.js';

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
















// ---- 1. Marvosym Mundus Symbol --------------------

function runInsertMundus204(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMundus204Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-mundus-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Mundus' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMundus204(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMundus204Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym mundus symbol such as \\Mundus or \\Earth.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-mundus-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Mundus Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMundus204(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMundus204Audit(app, ctx.f);
}


// ---- 2. Marvosym Ladiesroom Symbol --------------------

function runInsertLadiesroom204(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLadiesroom204Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-ladiesroom-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Ladiesroom' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLadiesroom204(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLadiesroom204Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym ladiesroom symbol such as \\Ladiesroom or \\Gentsroom.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-ladiesroom-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Ladiesroom Symbol: ' + res.from + ' 🚺 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLadiesroom204(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLadiesroom204Audit(app, ctx.f);
}


// ---- 3. Marvosym Hermaphrodite Symbol --------------------

function runInsertHermaphrodite204(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertHermaphrodite204Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-hermaphrodite-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Hermaphrodite' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleHermaphrodite204(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleHermaphrodite204Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym hermaphrodite symbol such as \\Hermaphrodite or \\Neutral.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-hermaphrodite-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Hermaphrodite Symbol: ' + res.from + ' ⚥ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditHermaphrodite204(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openHermaphrodite204Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-marvosym-mundus-symbol', 'Insert Marvosym Mundus Symbol',
    'Insert \\Mundus at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Mundus Insert', 'Marvosym Mundus Symbol Insert', 'Mundus Insert'], runInsertMundus204),
  cmd('cycle-marvosym-mundus-symbol-at-caret', 'Cycle Marvosym Mundus Symbol at Caret',
    'Cycle the marvosym mundus symbol at the caret between \\Mundus and \\Earth (adds \\usepackage{amssymb} when needed)',
    ['Mundus Earth Cycle', 'Marvosym Mundus Symbol Cycle', 'Mundus Cycle'], runCycleMundus204),
  cmd('audit-marvosym-mundus-symbol-notation', 'Audit Marvosym Mundus Symbol Notation',
    'Check math for pasted Unicode 🌍, and spelled-out "marvosym mundus symbol" / "marvosym mundus", with Jump buttons (read-only)',
    ['Unicode Marvosym Mundus Symbol Check', 'Spelled Marvosym Mundus Symbol Check', 'Mundus Check'], runAuditMundus204),
  cmd('insert-marvosym-ladiesroom-symbol', 'Insert Marvosym Ladiesroom Symbol',
    'Insert \\Ladiesroom at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Ladiesroom Insert', 'Marvosym Ladiesroom Symbol Insert', 'Ladiesroom Insert'], runInsertLadiesroom204),
  cmd('cycle-marvosym-ladiesroom-symbol-at-caret', 'Cycle Marvosym Ladiesroom Symbol at Caret',
    'Cycle the marvosym ladiesroom symbol at the caret between \\Ladiesroom and \\Gentsroom (adds \\usepackage{amssymb} when needed)',
    ['Ladiesroom Gentsroom Cycle', 'Marvosym Ladiesroom Symbol Cycle', 'Ladiesroom Cycle'], runCycleLadiesroom204),
  cmd('audit-marvosym-ladiesroom-symbol-notation', 'Audit Marvosym Ladiesroom Symbol Notation',
    'Check math for pasted Unicode 🚺, and spelled-out "marvosym ladiesroom symbol" / "marvosym ladiesroom", with Jump buttons (read-only)',
    ['Unicode Marvosym Ladiesroom Symbol Check', 'Spelled Marvosym Ladiesroom Symbol Check', 'Ladiesroom Check'], runAuditLadiesroom204),
  cmd('insert-marvosym-hermaphrodite-symbol', 'Insert Marvosym Hermaphrodite Symbol',
    'Insert \\Hermaphrodite at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Hermaphrodite Insert', 'Marvosym Hermaphrodite Symbol Insert', 'Hermaphrodite Insert'], runInsertHermaphrodite204),
  cmd('cycle-marvosym-hermaphrodite-symbol-at-caret', 'Cycle Marvosym Hermaphrodite Symbol at Caret',
    'Cycle the marvosym hermaphrodite symbol at the caret between \\Hermaphrodite and \\Neutral (adds \\usepackage{amssymb} when needed)',
    ['Hermaphrodite Neutral Cycle', 'Marvosym Hermaphrodite Symbol Cycle', 'Hermaphrodite Cycle'], runCycleHermaphrodite204),
  cmd('audit-marvosym-hermaphrodite-symbol-notation', 'Audit Marvosym Hermaphrodite Symbol Notation',
    'Check math for pasted Unicode ⚥, and spelled-out "marvosym hermaphrodite symbol" / "marvosym hermaphrodite", with Jump buttons (read-only)',
    ['Unicode Marvosym Hermaphrodite Symbol Check', 'Spelled Marvosym Hermaphrodite Symbol Check', 'Hermaphrodite Check'], runAuditHermaphrodite204),
]);

export const methods = {};
