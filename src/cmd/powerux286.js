// Power-user UI/UX wave 286 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. varo ast symbol notation ergonomics (src/ui/varoast286.js)
// 2. varo bar symbol notation ergonomics (src/ui/varobar286.js)
// 3. varo circle symbol notation ergonomics (src/ui/varocircle286.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertvaroast286Edits, cyclevaroast286Edits, openvaroast286Audit } from '../ui/varoast286.js';
import { insertvarobar286Edits, cyclevarobar286Edits, openvarobar286Audit } from '../ui/varobar286.js';
import { insertVarocircle286Edits, cycleVarocircle286Edits, openVarocircle286Audit } from '../ui/varocircle286.js';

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
















// ---- 1. Varo Ast Symbol --------------------

function runInsertvaroast286(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertvaroast286Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-varo-ast-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\varoast' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclevaroast286(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclevaroast286Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a varo ast symbol such as \\varoast or \\varotimes.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-varo-ast-symbol-at-caret', res.pos)) return false;
  toast(app, 'Varo Ast Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditvaroast286(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openvaroast286Audit(app, ctx.f);
}


// ---- 2. Varo Bar Symbol --------------------

function runInsertvarobar286(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertvarobar286Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-varo-bar-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\varobar' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclevarobar286(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclevarobar286Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a varo bar symbol such as \\varobar or \\varominus.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-varo-bar-symbol-at-caret', res.pos)) return false;
  toast(app, 'Varo Bar Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditvarobar286(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openvarobar286Audit(app, ctx.f);
}


// ---- 3. Varo Circle Symbol --------------------

function runInsertVarocircle286(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertVarocircle286Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-varo-circle-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\varocircle' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleVarocircle286(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleVarocircle286Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a varo circle symbol such as \\varocircle or \\varodot.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-varo-circle-symbol-at-caret', res.pos)) return false;
  toast(app, 'Varo Circle Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditVarocircle286(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openVarocircle286Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-varo-ast-symbol', 'Insert Varo Ast Symbol',
    'Insert \\varoast at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['varoast Insert', 'Varo Ast Symbol Insert', 'varoast Insert'], runInsertvaroast286),
  cmd('cycle-varo-ast-symbol-at-caret', 'Cycle Varo Ast Symbol at Caret',
    'Cycle the varo ast symbol at the caret between \\varoast and \\varotimes (adds \\usepackage{amssymb} when needed)',
    ['varoast varotimes Cycle', 'Varo Ast Symbol Cycle', 'varoast Cycle'], runCyclevaroast286),
  cmd('audit-varo-ast-symbol-notation', 'Audit Varo Ast Symbol Notation',
    'Check math for pasted Unicode ⊛, and spelled-out "varo ast symbol" / "varo ast", with Jump buttons (read-only)',
    ['Unicode Varo Ast Symbol Check', 'Spelled Varo Ast Symbol Check', 'varoast Check'], runAuditvaroast286),
  cmd('insert-varo-bar-symbol', 'Insert Varo Bar Symbol',
    'Insert \\varobar at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['varobar Insert', 'Varo Bar Symbol Insert', 'varobar Insert'], runInsertvarobar286),
  cmd('cycle-varo-bar-symbol-at-caret', 'Cycle Varo Bar Symbol at Caret',
    'Cycle the varo bar symbol at the caret between \\varobar and \\varominus (adds \\usepackage{amssymb} when needed)',
    ['varobar varominus Cycle', 'Varo Bar Symbol Cycle', 'varobar Cycle'], runCyclevarobar286),
  cmd('audit-varo-bar-symbol-notation', 'Audit Varo Bar Symbol Notation',
    'Check math for pasted Unicode ⊝, and spelled-out "varo bar symbol" / "varo bar", with Jump buttons (read-only)',
    ['Unicode Varo Bar Symbol Check', 'Spelled Varo Bar Symbol Check', 'varobar Check'], runAuditvarobar286),
  cmd('insert-varo-circle-symbol', 'Insert Varo Circle Symbol',
    'Insert \\varocircle at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['varocircle Insert', 'Varo Circle Symbol Insert', 'varocircle Insert'], runInsertVarocircle286),
  cmd('cycle-varo-circle-symbol-at-caret', 'Cycle Varo Circle Symbol at Caret',
    'Cycle the varo circle symbol at the caret between \\varocircle and \\varodot (adds \\usepackage{amssymb} when needed)',
    ['varocircle varodot Cycle', 'Varo Circle Symbol Cycle', 'varocircle Cycle'], runCycleVarocircle286),
  cmd('audit-varo-circle-symbol-notation', 'Audit Varo Circle Symbol Notation',
    'Check math for pasted Unicode ⊚, and spelled-out "varo circle symbol" / "varo circle", with Jump buttons (read-only)',
    ['Unicode Varo Circle Symbol Check', 'Spelled Varo Circle Symbol Check', 'varocircle Check'], runAuditVarocircle286),
]);

export const methods = {};
