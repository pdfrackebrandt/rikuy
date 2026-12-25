// Power-user UI/UX wave 195 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. marvosym plus symbol notation ergonomics (src/ui/mvplus195.js)
// 2. wasy hf symbol notation ergonomics (src/ui/wasyhf195.js)
// 3. wasy vhf symbol notation ergonomics (src/ui/wasyvhf195.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertMvplus195Edits, cycleMvplus195Edits, openMvplus195Audit } from '../ui/mvplus195.js';
import { insertWasyhf195Edits, cycleWasyhf195Edits, openWasyhf195Audit } from '../ui/wasyhf195.js';
import { insertWasyvhf195Edits, cycleWasyvhf195Edits, openWasyvhf195Audit } from '../ui/wasyvhf195.js';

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
















// ---- 1. Marvosym Plus Symbol --------------------

function runInsertMvplus195(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMvplus195Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-plus-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\MVPlus' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMvplus195(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMvplus195Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym plus symbol such as \\MVPlus or \\dotplus.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-plus-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Plus Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMvplus195(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMvplus195Audit(app, ctx.f);
}


// ---- 2. Wasy HF Symbol --------------------

function runInsertWasyhf195(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWasyhf195Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wasy-hf-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\HF' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWasyhf195(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWasyhf195Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a wasy hf symbol such as \\HF or \\sim.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wasy-hf-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wasy HF Symbol: ' + res.from + ' ∼ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWasyhf195(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWasyhf195Audit(app, ctx.f);
}


// ---- 3. Wasy VHF Symbol --------------------

function runInsertWasyvhf195(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWasyvhf195Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wasy-vhf-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\VHF' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWasyvhf195(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWasyvhf195Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a wasy vhf symbol such as \\VHF or \\approx.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wasy-vhf-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wasy VHF Symbol: ' + res.from + ' ≈ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWasyvhf195(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWasyvhf195Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-marvosym-plus-symbol', 'Insert Marvosym Plus Symbol',
    'Insert \\MVPlus at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['MVPlus Insert', 'Marvosym Plus Symbol Insert', 'MVPlus Insert'], runInsertMvplus195),
  cmd('cycle-marvosym-plus-symbol-at-caret', 'Cycle Marvosym Plus Symbol at Caret',
    'Cycle the marvosym plus symbol at the caret between \\MVPlus and \\dotplus (adds \\usepackage{amssymb} when needed)',
    ['MVPlus dotplus Cycle', 'Marvosym Plus Symbol Cycle', 'MVPlus Cycle'], runCycleMvplus195),
  cmd('audit-marvosym-plus-symbol-notation', 'Audit Marvosym Plus Symbol Notation',
    'Check math for pasted Unicode +, and spelled-out "marvosym plus symbol" / "marvosym plus", with Jump buttons (read-only)',
    ['Unicode Marvosym Plus Symbol Check', 'Spelled Marvosym Plus Symbol Check', 'MVPlus Check'], runAuditMvplus195),
  cmd('insert-wasy-hf-symbol', 'Insert Wasy HF Symbol',
    'Insert \\HF at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['HF Insert', 'Wasy HF Symbol Insert', 'HF Insert'], runInsertWasyhf195),
  cmd('cycle-wasy-hf-symbol-at-caret', 'Cycle Wasy HF Symbol at Caret',
    'Cycle the wasy hf symbol at the caret between \\HF and \\sim (adds \\usepackage{amssymb} when needed)',
    ['HF sim Cycle', 'Wasy HF Symbol Cycle', 'HF Cycle'], runCycleWasyhf195),
  cmd('audit-wasy-hf-symbol-notation', 'Audit Wasy HF Symbol Notation',
    'Check math for pasted Unicode ∼, and spelled-out "wasy hf symbol" / "wasy hf", with Jump buttons (read-only)',
    ['Unicode Wasy HF Symbol Check', 'Spelled Wasy HF Symbol Check', 'HF Check'], runAuditWasyhf195),
  cmd('insert-wasy-vhf-symbol', 'Insert Wasy VHF Symbol',
    'Insert \\VHF at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['VHF Insert', 'Wasy VHF Symbol Insert', 'VHF Insert'], runInsertWasyvhf195),
  cmd('cycle-wasy-vhf-symbol-at-caret', 'Cycle Wasy VHF Symbol at Caret',
    'Cycle the wasy vhf symbol at the caret between \\VHF and \\approx (adds \\usepackage{amssymb} when needed)',
    ['VHF approx Cycle', 'Wasy VHF Symbol Cycle', 'VHF Cycle'], runCycleWasyvhf195),
  cmd('audit-wasy-vhf-symbol-notation', 'Audit Wasy VHF Symbol Notation',
    'Check math for pasted Unicode ≈, and spelled-out "wasy vhf symbol" / "wasy vhf", with Jump buttons (read-only)',
    ['Unicode Wasy VHF Symbol Check', 'Spelled Wasy VHF Symbol Check', 'VHF Check'], runAuditWasyvhf195),
]);

export const methods = {};
