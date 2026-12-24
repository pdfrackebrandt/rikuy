// Power-user UI/UX wave 137 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Sun symbol notation ergonomics (src/ui/sun137.js)
// 2. Left moon symbol notation ergonomics (src/ui/leftmoon137.js)
// 3. Eighth note symbol notation ergonomics (src/ui/eighthnote137.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertSun137Edits, cycleSun137Edits, openSun137Audit } from '../ui/sun137.js';
import { insertLeftmoon137Edits, cycleLeftmoon137Edits, openLeftmoon137Audit } from '../ui/leftmoon137.js';
import { insertEighthnote137Edits, cycleEighthnote137Edits, openEighthnote137Audit } from '../ui/eighthnote137.js';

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
















// ---- 1. Sun Symbol --------------------

function runInsertSun137(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertSun137Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-sun-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\sun' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleSun137(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleSun137Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a sun symbol such as \\sun or \\astrosun.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-sun-symbol-at-caret', res.pos)) return false;
  toast(app, 'Sun Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditSun137(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openSun137Audit(app, ctx.f);
}


// ---- 2. Left Moon Symbol --------------------

function runInsertLeftmoon137(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLeftmoon137Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-left-moon-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\leftmoon' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLeftmoon137(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLeftmoon137Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a left moon symbol such as \\leftmoon or \\rightmoon.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-left-moon-symbol-at-caret', res.pos)) return false;
  toast(app, 'Left Moon Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLeftmoon137(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLeftmoon137Audit(app, ctx.f);
}


// ---- 3. Eighth Note Symbol --------------------

function runInsertEighthnote137(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertEighthnote137Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-eighth-note-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\eighthnote' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleEighthnote137(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleEighthnote137Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a eighth note symbol such as \\eighthnote or \\quarternote.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-eighth-note-symbol-at-caret', res.pos)) return false;
  toast(app, 'Eighth Note Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditEighthnote137(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openEighthnote137Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-sun-symbol', 'Insert Sun Symbol',
    'Insert \\sun at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Sun Insert', 'Sun Symbol Insert', 'Sun Sign Insert'], runInsertSun137),
  cmd('cycle-sun-symbol-at-caret', 'Cycle Sun Symbol at Caret',
    'Cycle the sun symbol at the caret between \\sun and \\astrosun (adds \\usepackage{amssymb} when needed)',
    ['Sun Astrosun Cycle', 'Sun Symbol Cycle', 'Sun Sign Cycle'], runCycleSun137),
  cmd('audit-sun-symbol-notation', 'Audit Sun Symbol Notation',
    'Check math for pasted Unicode ☀, and spelled-out "sun symbol" / "sun sign" / "sun", with Jump buttons (read-only)',
    ['Unicode Sun Symbol Check', 'Spelled Sun Symbol Check', 'Sun Check'], runAuditSun137),
  cmd('insert-left-moon-symbol', 'Insert Left Moon Symbol',
    'Insert \\leftmoon at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Leftmoon Insert', 'Left Moon Symbol Insert', 'Moon Symbol Insert'], runInsertLeftmoon137),
  cmd('cycle-left-moon-symbol-at-caret', 'Cycle Left Moon Symbol at Caret',
    'Cycle the left moon symbol at the caret between \\leftmoon and \\rightmoon (adds \\usepackage{amssymb} when needed)',
    ['Leftmoon Rightmoon Cycle', 'Left Moon Symbol Cycle', 'Moon Symbol Cycle'], runCycleLeftmoon137),
  cmd('audit-left-moon-symbol-notation', 'Audit Left Moon Symbol Notation',
    'Check math for pasted Unicode ☾, and spelled-out "left moon symbol" / "moon symbol" / "left moon" / "leftmoon", with Jump buttons (read-only)',
    ['Unicode Left Moon Symbol Check', 'Spelled Left Moon Symbol Check', 'Leftmoon Check'], runAuditLeftmoon137),
  cmd('insert-eighth-note-symbol', 'Insert Eighth Note Symbol',
    'Insert \\eighthnote at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Eighthnote Insert', 'Eighth Note Symbol Insert', 'Musical Note Insert'], runInsertEighthnote137),
  cmd('cycle-eighth-note-symbol-at-caret', 'Cycle Eighth Note Symbol at Caret',
    'Cycle the eighth note symbol at the caret between \\eighthnote and \\quarternote (adds \\usepackage{amssymb} when needed)',
    ['Eighthnote Quarternote Cycle', 'Eighth Note Symbol Cycle', 'Musical Note Cycle'], runCycleEighthnote137),
  cmd('audit-eighth-note-symbol-notation', 'Audit Eighth Note Symbol Notation',
    'Check math for pasted Unicode ♪, and spelled-out "eighth note symbol" / "musical note" / "eighth note" / "eighthnote", with Jump buttons (read-only)',
    ['Unicode Eighth Note Symbol Check', 'Spelled Eighth Note Symbol Check', 'Eighthnote Check'], runAuditEighthnote137),
]);

export const methods = {};
