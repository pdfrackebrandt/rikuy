// Power-user UI/UX wave 314 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. wasysym lhd symbol notation ergonomics (src/ui/wasylhd314.js)
// 2. wasysym rhd symbol notation ergonomics (src/ui/wasyrhd314.js)
// 3. wasysym text lhd symbol notation ergonomics (src/ui/wasytextlhd314.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertwasylhd314Edits, cyclewasylhd314Edits, openwasylhd314Audit } from '../ui/wasylhd314.js';
import { insertwasyrhd314Edits, cyclewasyrhd314Edits, openwasyrhd314Audit } from '../ui/wasyrhd314.js';
import { insertWasytextlhd314Edits, cycleWasytextlhd314Edits, openWasytextlhd314Audit } from '../ui/wasytextlhd314.js';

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
















// ---- 1. Wasysym LHD Symbol --------------------

function runInsertwasylhd314(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertwasylhd314Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wasysym-lhd-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\LHD' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclewasylhd314(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclewasylhd314Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a wasysym lhd symbol such as \\LHD or \\RHD.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wasysym-lhd-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wasysym LHD Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditwasylhd314(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openwasylhd314Audit(app, ctx.f);
}


// ---- 2. Wasysym RHD Symbol --------------------

function runInsertwasyrhd314(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertwasyrhd314Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wasysym-rhd-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\RHD' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclewasyrhd314(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclewasyrhd314Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a wasysym rhd symbol such as \\RHD or \\LHD.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wasysym-rhd-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wasysym RHD Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditwasyrhd314(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openwasyrhd314Audit(app, ctx.f);
}


// ---- 3. Wasysym Text LHD Symbol --------------------

function runInsertWasytextlhd314(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWasytextlhd314Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wasysym-text-lhd-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textLHD' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWasytextlhd314(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWasytextlhd314Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a wasysym text lhd symbol such as \\textLHD or \\textRHD.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wasysym-text-lhd-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wasysym Text LHD Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWasytextlhd314(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWasytextlhd314Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-wasysym-lhd-symbol', 'Insert Wasysym LHD Symbol',
    'Insert \\LHD at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['LHD Insert', 'Wasysym LHD Symbol Insert', 'LHD Insert'], runInsertwasylhd314),
  cmd('cycle-wasysym-lhd-symbol-at-caret', 'Cycle Wasysym LHD Symbol at Caret',
    'Cycle the wasysym lhd symbol at the caret between \\LHD and \\RHD (adds \\usepackage{amssymb} when needed)',
    ['LHD RHD Cycle', 'Wasysym LHD Symbol Cycle', 'LHD Cycle'], runCyclewasylhd314),
  cmd('audit-wasysym-lhd-symbol-notation', 'Audit Wasysym LHD Symbol Notation',
    'Check math for pasted Unicode ⊲, and spelled-out "wasysym lhd symbol" / "wasysym lhd", with Jump buttons (read-only)',
    ['Unicode Wasysym LHD Symbol Check', 'Spelled Wasysym LHD Symbol Check', 'LHD Check'], runAuditwasylhd314),
  cmd('insert-wasysym-rhd-symbol', 'Insert Wasysym RHD Symbol',
    'Insert \\RHD at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['RHD Insert', 'Wasysym RHD Symbol Insert', 'RHD Insert'], runInsertwasyrhd314),
  cmd('cycle-wasysym-rhd-symbol-at-caret', 'Cycle Wasysym RHD Symbol at Caret',
    'Cycle the wasysym rhd symbol at the caret between \\RHD and \\LHD (adds \\usepackage{amssymb} when needed)',
    ['RHD LHD Cycle', 'Wasysym RHD Symbol Cycle', 'RHD Cycle'], runCyclewasyrhd314),
  cmd('audit-wasysym-rhd-symbol-notation', 'Audit Wasysym RHD Symbol Notation',
    'Check math for pasted Unicode ⊳, and spelled-out "wasysym rhd symbol" / "wasysym rhd", with Jump buttons (read-only)',
    ['Unicode Wasysym RHD Symbol Check', 'Spelled Wasysym RHD Symbol Check', 'RHD Check'], runAuditwasyrhd314),
  cmd('insert-wasysym-text-lhd-symbol', 'Insert Wasysym Text LHD Symbol',
    'Insert \\textLHD at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textLHD Insert', 'Wasysym Text LHD Symbol Insert', 'textLHD Insert'], runInsertWasytextlhd314),
  cmd('cycle-wasysym-text-lhd-symbol-at-caret', 'Cycle Wasysym Text LHD Symbol at Caret',
    'Cycle the wasysym text lhd symbol at the caret between \\textLHD and \\textRHD (adds \\usepackage{amssymb} when needed)',
    ['textLHD textRHD Cycle', 'Wasysym Text LHD Symbol Cycle', 'textLHD Cycle'], runCycleWasytextlhd314),
  cmd('audit-wasysym-text-lhd-symbol-notation', 'Audit Wasysym Text LHD Symbol Notation',
    'Check math for pasted Unicode ⊲, and spelled-out "wasysym text lhd symbol" / "wasysym text lhd", with Jump buttons (read-only)',
    ['Unicode Wasysym Text LHD Symbol Check', 'Spelled Wasysym Text LHD Symbol Check', 'textLHD Check'], runAuditWasytextlhd314),
]);

export const methods = {};
