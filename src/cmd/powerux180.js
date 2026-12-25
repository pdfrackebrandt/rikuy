// Power-user UI/UX wave 180 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. apl box symbol notation ergonomics (src/ui/aplbox180.js)
// 2. apl inverse symbol notation ergonomics (src/ui/aplinv180.js)
// 3. apl up symbol notation ergonomics (src/ui/aplup180.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertAplbox180Edits, cycleAplbox180Edits, openAplbox180Audit } from '../ui/aplbox180.js';
import { insertAplinv180Edits, cycleAplinv180Edits, openAplinv180Audit } from '../ui/aplinv180.js';
import { insertAplup180Edits, cycleAplup180Edits, openAplup180Audit } from '../ui/aplup180.js';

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
















// ---- 1. APL Box Symbol --------------------

function runInsertAplbox180(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertAplbox180Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-apl-box-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\APLbox' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleAplbox180(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleAplbox180Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a apl box symbol such as \\APLbox or \\APLcomment.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-apl-box-symbol-at-caret', res.pos)) return false;
  toast(app, 'APL Box Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditAplbox180(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openAplbox180Audit(app, ctx.f);
}


// ---- 2. APL Inverse Symbol --------------------

function runInsertAplinv180(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertAplinv180Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-apl-inverse-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\APLinv' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleAplinv180(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleAplinv180Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a apl inverse symbol such as \\APLinv or \\APLdown.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-apl-inverse-symbol-at-caret', res.pos)) return false;
  toast(app, 'APL Inverse Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditAplinv180(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openAplinv180Audit(app, ctx.f);
}


// ---- 3. APL Up Symbol --------------------

function runInsertAplup180(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertAplup180Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-apl-up-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\APLup' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleAplup180(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleAplup180Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an apl up symbol such as \\APLup or \\APLdown.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-apl-up-symbol-at-caret', res.pos)) return false;
  toast(app, 'APL Up Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditAplup180(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openAplup180Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-apl-box-symbol', 'Insert APL Box Symbol',
    'Insert \\APLbox at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['APLbox Insert', 'APL Box Symbol Insert', 'APLbox Insert'], runInsertAplbox180),
  cmd('cycle-apl-box-symbol-at-caret', 'Cycle APL Box Symbol at Caret',
    'Cycle the apl box symbol at the caret between \\APLbox and \\APLcomment (adds \\usepackage{amssymb} when needed)',
    ['APLbox APLcomment Cycle', 'APL Box Symbol Cycle', 'APLbox Cycle'], runCycleAplbox180),
  cmd('audit-apl-box-symbol-notation', 'Audit APL Box Symbol Notation',
    'Check math for pasted Unicode ⎕, and spelled-out "APL box symbol" / "APL box", with Jump buttons (read-only)',
    ['Unicode APL Box Symbol Check', 'Spelled APL Box Symbol Check', 'APLbox Check'], runAuditAplbox180),
  cmd('insert-apl-inverse-symbol', 'Insert APL Inverse Symbol',
    'Insert \\APLinv at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['APLinv Insert', 'APL Inverse Symbol Insert', 'APLinv Insert'], runInsertAplinv180),
  cmd('cycle-apl-inverse-symbol-at-caret', 'Cycle APL Inverse Symbol at Caret',
    'Cycle the apl inverse symbol at the caret between \\APLinv and \\APLdown (adds \\usepackage{amssymb} when needed)',
    ['APLinv APLdown Cycle', 'APL Inverse Symbol Cycle', 'APLinv Cycle'], runCycleAplinv180),
  cmd('audit-apl-inverse-symbol-notation', 'Audit APL Inverse Symbol Notation',
    'Check math for pasted Unicode ⌹, and spelled-out "APL inverse symbol" / "APL inverse", with Jump buttons (read-only)',
    ['Unicode APL Inverse Symbol Check', 'Spelled APL Inverse Symbol Check', 'APLinv Check'], runAuditAplinv180),
  cmd('insert-apl-up-symbol', 'Insert APL Up Symbol',
    'Insert \\APLup at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['APLup Insert', 'APL Up Symbol Insert', 'APLup Insert'], runInsertAplup180),
  cmd('cycle-apl-up-symbol-at-caret', 'Cycle APL Up Symbol at Caret',
    'Cycle the apl up symbol at the caret between \\APLup and \\APLdown (adds \\usepackage{amssymb} when needed)',
    ['APLup APLdown Cycle', 'APL Up Symbol Cycle', 'APLup Cycle'], runCycleAplup180),
  cmd('audit-apl-up-symbol-notation', 'Audit APL Up Symbol Notation',
    'Check math for pasted Unicode ⍋, and spelled-out "APL up symbol" / "APL up", with Jump buttons (read-only)',
    ['Unicode APL Up Symbol Check', 'Spelled APL Up Symbol Check', 'APLup Check'], runAuditAplup180),
]);

export const methods = {};
