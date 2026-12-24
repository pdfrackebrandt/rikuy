// Power-user UI/UX wave 155 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. rewind symbol notation ergonomics (src/ui/rewind155.js)
// 2. forward symbol notation ergonomics (src/ui/forward155.js)
// 3. earth symbol notation ergonomics (src/ui/earth155.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertRewind155Edits, cycleRewind155Edits, openRewind155Audit } from '../ui/rewind155.js';
import { insertForward155Edits, cycleForward155Edits, openForward155Audit } from '../ui/forward155.js';
import { insertEarth155Edits, cycleEarth155Edits, openEarth155Audit } from '../ui/earth155.js';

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
















// ---- 1. Rewind Symbol --------------------

function runInsertRewind155(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertRewind155Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-rewind-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Rewind' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleRewind155(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleRewind155Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a rewind symbol such as \\Rewind or \\RewindToStart.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-rewind-symbol-at-caret', res.pos)) return false;
  toast(app, 'Rewind Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditRewind155(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openRewind155Audit(app, ctx.f);
}


// ---- 2. Forward Symbol --------------------

function runInsertForward155(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertForward155Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-forward-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Forward' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleForward155(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleForward155Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a forward symbol such as \\Forward or \\ForwardToEnd.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-forward-symbol-at-caret', res.pos)) return false;
  toast(app, 'Forward Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditForward155(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openForward155Audit(app, ctx.f);
}


// ---- 3. Earth Symbol --------------------

function runInsertEarth155(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertEarth155Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-earth-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Earth' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleEarth155(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleEarth155Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an earth symbol such as \\Earth or \\Mundus.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-earth-symbol-at-caret', res.pos)) return false;
  toast(app, 'Earth Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditEarth155(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openEarth155Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-rewind-symbol', 'Insert Rewind Symbol',
    'Insert \\Rewind at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Rewind Insert', 'Rewind Symbol Insert', 'Rewind Insert'], runInsertRewind155),
  cmd('cycle-rewind-symbol-at-caret', 'Cycle Rewind Symbol at Caret',
    'Cycle the rewind symbol at the caret between \\Rewind and \\RewindToStart (adds \\usepackage{amssymb} when needed)',
    ['Rewind RewindToStart Cycle', 'Rewind Symbol Cycle', 'Rewind Cycle'], runCycleRewind155),
  cmd('audit-rewind-symbol-notation', 'Audit Rewind Symbol Notation',
    'Check math for pasted Unicode ⏪, and spelled-out "rewind symbol" / "rewind", with Jump buttons (read-only)',
    ['Unicode Rewind Symbol Check', 'Spelled Rewind Symbol Check', 'Rewind Check'], runAuditRewind155),
  cmd('insert-forward-symbol', 'Insert Forward Symbol',
    'Insert \\Forward at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Forward Insert', 'Forward Symbol Insert', 'Forward Insert'], runInsertForward155),
  cmd('cycle-forward-symbol-at-caret', 'Cycle Forward Symbol at Caret',
    'Cycle the forward symbol at the caret between \\Forward and \\ForwardToEnd (adds \\usepackage{amssymb} when needed)',
    ['Forward ForwardToEnd Cycle', 'Forward Symbol Cycle', 'Forward Cycle'], runCycleForward155),
  cmd('audit-forward-symbol-notation', 'Audit Forward Symbol Notation',
    'Check math for pasted Unicode ⏩, and spelled-out "forward symbol" / "forward", with Jump buttons (read-only)',
    ['Unicode Forward Symbol Check', 'Spelled Forward Symbol Check', 'Forward Check'], runAuditForward155),
  cmd('insert-earth-symbol', 'Insert Earth Symbol',
    'Insert \\Earth at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Earth Insert', 'Earth Symbol Insert', 'Earth Insert'], runInsertEarth155),
  cmd('cycle-earth-symbol-at-caret', 'Cycle Earth Symbol at Caret',
    'Cycle the earth symbol at the caret between \\Earth and \\Mundus (adds \\usepackage{amssymb} when needed)',
    ['Earth Mundus Cycle', 'Earth Symbol Cycle', 'Earth Cycle'], runCycleEarth155),
  cmd('audit-earth-symbol-notation', 'Audit Earth Symbol Notation',
    'Check math for pasted Unicode ♁, and spelled-out "earth symbol" / "earth", with Jump buttons (read-only)',
    ['Unicode Earth Symbol Check', 'Spelled Earth Symbol Check', 'Earth Check'], runAuditEarth155),
]);

export const methods = {};
