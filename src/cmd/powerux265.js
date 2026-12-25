// Power-user UI/UX wave 265 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. marvosym six symbol notation ergonomics (src/ui/mvsix265.js)
// 2. marvosym seven symbol notation ergonomics (src/ui/mvseven265.js)
// 3. marvosym eight symbol notation ergonomics (src/ui/mveight265.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertMvsix265Edits, cycleMvsix265Edits, openMvsix265Audit } from '../ui/mvsix265.js';
import { insertMvseven265Edits, cycleMvseven265Edits, openMvseven265Audit } from '../ui/mvseven265.js';
import { insertMveight265Edits, cycleMveight265Edits, openMveight265Audit } from '../ui/mveight265.js';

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
















// ---- 1. Marvosym Six Symbol --------------------

function runInsertMvsix265(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMvsix265Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-six-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\MVSix' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMvsix265(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMvsix265Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym six symbol such as \\MVSix or \\MVSeven.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-six-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Six Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMvsix265(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMvsix265Audit(app, ctx.f);
}


// ---- 2. Marvosym Seven Symbol --------------------

function runInsertMvseven265(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMvseven265Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-seven-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\MVSeven' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMvseven265(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMvseven265Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym seven symbol such as \\MVSeven or \\MVEight.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-seven-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Seven Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMvseven265(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMvseven265Audit(app, ctx.f);
}


// ---- 3. Marvosym Eight Symbol --------------------

function runInsertMveight265(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMveight265Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-eight-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\MVEight' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMveight265(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMveight265Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym eight symbol such as \\MVEight or \\MVNine.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-eight-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Eight Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMveight265(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMveight265Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-marvosym-six-symbol', 'Insert Marvosym Six Symbol',
    'Insert \\MVSix at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['MVSix Insert', 'Marvosym Six Symbol Insert', 'MVSix Insert'], runInsertMvsix265),
  cmd('cycle-marvosym-six-symbol-at-caret', 'Cycle Marvosym Six Symbol at Caret',
    'Cycle the marvosym six symbol at the caret between \\MVSix and \\MVSeven (adds \\usepackage{amssymb} when needed)',
    ['MVSix MVSeven Cycle', 'Marvosym Six Symbol Cycle', 'MVSix Cycle'], runCycleMvsix265),
  cmd('audit-marvosym-six-symbol-notation', 'Audit Marvosym Six Symbol Notation',
    'Check math for pasted Unicode 6, and spelled-out "marvosym six symbol" / "marvosym six", with Jump buttons (read-only)',
    ['Unicode Marvosym Six Symbol Check', 'Spelled Marvosym Six Symbol Check', 'MVSix Check'], runAuditMvsix265),
  cmd('insert-marvosym-seven-symbol', 'Insert Marvosym Seven Symbol',
    'Insert \\MVSeven at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['MVSeven Insert', 'Marvosym Seven Symbol Insert', 'MVSeven Insert'], runInsertMvseven265),
  cmd('cycle-marvosym-seven-symbol-at-caret', 'Cycle Marvosym Seven Symbol at Caret',
    'Cycle the marvosym seven symbol at the caret between \\MVSeven and \\MVEight (adds \\usepackage{amssymb} when needed)',
    ['MVSeven MVEight Cycle', 'Marvosym Seven Symbol Cycle', 'MVSeven Cycle'], runCycleMvseven265),
  cmd('audit-marvosym-seven-symbol-notation', 'Audit Marvosym Seven Symbol Notation',
    'Check math for pasted Unicode 7, and spelled-out "marvosym seven symbol" / "marvosym seven", with Jump buttons (read-only)',
    ['Unicode Marvosym Seven Symbol Check', 'Spelled Marvosym Seven Symbol Check', 'MVSeven Check'], runAuditMvseven265),
  cmd('insert-marvosym-eight-symbol', 'Insert Marvosym Eight Symbol',
    'Insert \\MVEight at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['MVEight Insert', 'Marvosym Eight Symbol Insert', 'MVEight Insert'], runInsertMveight265),
  cmd('cycle-marvosym-eight-symbol-at-caret', 'Cycle Marvosym Eight Symbol at Caret',
    'Cycle the marvosym eight symbol at the caret between \\MVEight and \\MVNine (adds \\usepackage{amssymb} when needed)',
    ['MVEight MVNine Cycle', 'Marvosym Eight Symbol Cycle', 'MVEight Cycle'], runCycleMveight265),
  cmd('audit-marvosym-eight-symbol-notation', 'Audit Marvosym Eight Symbol Notation',
    'Check math for pasted Unicode 8, and spelled-out "marvosym eight symbol" / "marvosym eight", with Jump buttons (read-only)',
    ['Unicode Marvosym Eight Symbol Check', 'Spelled Marvosym Eight Symbol Check', 'MVEight Check'], runAuditMveight265),
]);

export const methods = {};
