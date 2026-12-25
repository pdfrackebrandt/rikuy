// Power-user UI/UX wave 284 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. varo plus symbol notation ergonomics (src/ui/varoplus284.js)
// 2. varo times symbol notation ergonomics (src/ui/varotimes284.js)
// 3. varo minus symbol notation ergonomics (src/ui/varominus284.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertvaroplus284Edits, cyclevaroplus284Edits, openvaroplus284Audit } from '../ui/varoplus284.js';
import { insertvarotimes284Edits, cyclevarotimes284Edits, openvarotimes284Audit } from '../ui/varotimes284.js';
import { insertVarominus284Edits, cycleVarominus284Edits, openVarominus284Audit } from '../ui/varominus284.js';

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
















// ---- 1. Varo Plus Symbol --------------------

function runInsertvaroplus284(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertvaroplus284Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-varo-plus-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\varoplus' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclevaroplus284(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclevaroplus284Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a varo plus symbol such as \\varoplus or \\oplus.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-varo-plus-symbol-at-caret', res.pos)) return false;
  toast(app, 'Varo Plus Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditvaroplus284(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openvaroplus284Audit(app, ctx.f);
}


// ---- 2. Varo Times Symbol --------------------

function runInsertvarotimes284(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertvarotimes284Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-varo-times-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\varotimes' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclevarotimes284(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclevarotimes284Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a varo times symbol such as \\varotimes or \\otimes.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-varo-times-symbol-at-caret', res.pos)) return false;
  toast(app, 'Varo Times Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditvarotimes284(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openvarotimes284Audit(app, ctx.f);
}


// ---- 3. Varo Minus Symbol --------------------

function runInsertVarominus284(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertVarominus284Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-varo-minus-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\varominus' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleVarominus284(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleVarominus284Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a varo minus symbol such as \\varominus or \\ominus.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-varo-minus-symbol-at-caret', res.pos)) return false;
  toast(app, 'Varo Minus Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditVarominus284(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openVarominus284Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-varo-plus-symbol', 'Insert Varo Plus Symbol',
    'Insert \\varoplus at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['varoplus Insert', 'Varo Plus Symbol Insert', 'varoplus Insert'], runInsertvaroplus284),
  cmd('cycle-varo-plus-symbol-at-caret', 'Cycle Varo Plus Symbol at Caret',
    'Cycle the varo plus symbol at the caret between \\varoplus and \\oplus (adds \\usepackage{amssymb} when needed)',
    ['varoplus oplus Cycle', 'Varo Plus Symbol Cycle', 'varoplus Cycle'], runCyclevaroplus284),
  cmd('audit-varo-plus-symbol-notation', 'Audit Varo Plus Symbol Notation',
    'Check math for pasted Unicode ⊕, and spelled-out "varo plus symbol" / "varo plus", with Jump buttons (read-only)',
    ['Unicode Varo Plus Symbol Check', 'Spelled Varo Plus Symbol Check', 'varoplus Check'], runAuditvaroplus284),
  cmd('insert-varo-times-symbol', 'Insert Varo Times Symbol',
    'Insert \\varotimes at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['varotimes Insert', 'Varo Times Symbol Insert', 'varotimes Insert'], runInsertvarotimes284),
  cmd('cycle-varo-times-symbol-at-caret', 'Cycle Varo Times Symbol at Caret',
    'Cycle the varo times symbol at the caret between \\varotimes and \\otimes (adds \\usepackage{amssymb} when needed)',
    ['varotimes otimes Cycle', 'Varo Times Symbol Cycle', 'varotimes Cycle'], runCyclevarotimes284),
  cmd('audit-varo-times-symbol-notation', 'Audit Varo Times Symbol Notation',
    'Check math for pasted Unicode ⊗, and spelled-out "varo times symbol" / "varo times", with Jump buttons (read-only)',
    ['Unicode Varo Times Symbol Check', 'Spelled Varo Times Symbol Check', 'varotimes Check'], runAuditvarotimes284),
  cmd('insert-varo-minus-symbol', 'Insert Varo Minus Symbol',
    'Insert \\varominus at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['varominus Insert', 'Varo Minus Symbol Insert', 'varominus Insert'], runInsertVarominus284),
  cmd('cycle-varo-minus-symbol-at-caret', 'Cycle Varo Minus Symbol at Caret',
    'Cycle the varo minus symbol at the caret between \\varominus and \\ominus (adds \\usepackage{amssymb} when needed)',
    ['varominus ominus Cycle', 'Varo Minus Symbol Cycle', 'varominus Cycle'], runCycleVarominus284),
  cmd('audit-varo-minus-symbol-notation', 'Audit Varo Minus Symbol Notation',
    'Check math for pasted Unicode ⊖, and spelled-out "varo minus symbol" / "varo minus", with Jump buttons (read-only)',
    ['Unicode Varo Minus Symbol Check', 'Spelled Varo Minus Symbol Check', 'varominus Check'], runAuditVarominus284),
]);

export const methods = {};
