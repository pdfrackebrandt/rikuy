// Power-user UI/UX wave 327 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. halloweenmath math right bat symbol notation ergonomics (src/ui/hwmmathrightbat327.js)
// 2. halloweenmath math left ghost symbol notation ergonomics (src/ui/hwmmathleftghost327.js)
// 3. halloweenmath math right ghost symbol notation ergonomics (src/ui/hwmmathrightghost327.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserthwmmathrightbat327Edits, cyclehwmmathrightbat327Edits, openhwmmathrightbat327Audit } from '../ui/hwmmathrightbat327.js';
import { inserthwmmathleftghost327Edits, cyclehwmmathleftghost327Edits, openhwmmathleftghost327Audit } from '../ui/hwmmathleftghost327.js';
import { insertHwmmathrightghost327Edits, cycleHwmmathrightghost327Edits, openHwmmathrightghost327Audit } from '../ui/hwmmathrightghost327.js';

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
















// ---- 1. Halloweenmath Math Right Bat Symbol --------------------

function runInserthwmmathrightbat327(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmmathrightbat327Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-math-right-bat-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\mathrightbat' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmmathrightbat327(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmmathrightbat327Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath math right bat symbol such as \\mathrightbat or \\mathbat.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-math-right-bat-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Math Right Bat Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmmathrightbat327(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmmathrightbat327Audit(app, ctx.f);
}


// ---- 2. Halloweenmath Math Left Ghost Symbol --------------------

function runInserthwmmathleftghost327(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmmathleftghost327Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-math-left-ghost-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\mathleftghost' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmmathleftghost327(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmmathleftghost327Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath math left ghost symbol such as \\mathleftghost or \\mathghost.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-math-left-ghost-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Math Left Ghost Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmmathleftghost327(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmmathleftghost327Audit(app, ctx.f);
}


// ---- 3. Halloweenmath Math Right Ghost Symbol --------------------

function runInsertHwmmathrightghost327(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertHwmmathrightghost327Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-math-right-ghost-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\mathrightghost' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleHwmmathrightghost327(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleHwmmathrightghost327Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath math right ghost symbol such as \\mathrightghost or \\mathghost.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-math-right-ghost-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Math Right Ghost Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditHwmmathrightghost327(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openHwmmathrightghost327Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-halloweenmath-math-right-bat-symbol', 'Insert Halloweenmath Math Right Bat Symbol',
    'Insert \\mathrightbat at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['mathrightbat Insert', 'Halloweenmath Math Right Bat Symbol Insert', 'mathrightbat Insert'], runInserthwmmathrightbat327),
  cmd('cycle-halloweenmath-math-right-bat-symbol-at-caret', 'Cycle Halloweenmath Math Right Bat Symbol at Caret',
    'Cycle the halloweenmath math right bat symbol at the caret between \\mathrightbat and \\mathbat (adds \\usepackage{amssymb} when needed)',
    ['mathrightbat mathbat Cycle', 'Halloweenmath Math Right Bat Symbol Cycle', 'mathrightbat Cycle'], runCyclehwmmathrightbat327),
  cmd('audit-halloweenmath-math-right-bat-symbol-notation', 'Audit Halloweenmath Math Right Bat Symbol Notation',
    'Check math for pasted Unicode 🦇, and spelled-out "halloweenmath math right bat symbol" / "halloweenmath math right bat", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Math Right Bat Symbol Check', 'Spelled Halloweenmath Math Right Bat Symbol Check', 'mathrightbat Check'], runAudithwmmathrightbat327),
  cmd('insert-halloweenmath-math-left-ghost-symbol', 'Insert Halloweenmath Math Left Ghost Symbol',
    'Insert \\mathleftghost at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['mathleftghost Insert', 'Halloweenmath Math Left Ghost Symbol Insert', 'mathleftghost Insert'], runInserthwmmathleftghost327),
  cmd('cycle-halloweenmath-math-left-ghost-symbol-at-caret', 'Cycle Halloweenmath Math Left Ghost Symbol at Caret',
    'Cycle the halloweenmath math left ghost symbol at the caret between \\mathleftghost and \\mathghost (adds \\usepackage{amssymb} when needed)',
    ['mathleftghost mathghost Cycle', 'Halloweenmath Math Left Ghost Symbol Cycle', 'mathleftghost Cycle'], runCyclehwmmathleftghost327),
  cmd('audit-halloweenmath-math-left-ghost-symbol-notation', 'Audit Halloweenmath Math Left Ghost Symbol Notation',
    'Check math for pasted Unicode 👻, and spelled-out "halloweenmath math left ghost symbol" / "halloweenmath math left ghost", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Math Left Ghost Symbol Check', 'Spelled Halloweenmath Math Left Ghost Symbol Check', 'mathleftghost Check'], runAudithwmmathleftghost327),
  cmd('insert-halloweenmath-math-right-ghost-symbol', 'Insert Halloweenmath Math Right Ghost Symbol',
    'Insert \\mathrightghost at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['mathrightghost Insert', 'Halloweenmath Math Right Ghost Symbol Insert', 'mathrightghost Insert'], runInsertHwmmathrightghost327),
  cmd('cycle-halloweenmath-math-right-ghost-symbol-at-caret', 'Cycle Halloweenmath Math Right Ghost Symbol at Caret',
    'Cycle the halloweenmath math right ghost symbol at the caret between \\mathrightghost and \\mathghost (adds \\usepackage{amssymb} when needed)',
    ['mathrightghost mathghost Cycle', 'Halloweenmath Math Right Ghost Symbol Cycle', 'mathrightghost Cycle'], runCycleHwmmathrightghost327),
  cmd('audit-halloweenmath-math-right-ghost-symbol-notation', 'Audit Halloweenmath Math Right Ghost Symbol Notation',
    'Check math for pasted Unicode 👻, and spelled-out "halloweenmath math right ghost symbol" / "halloweenmath math right ghost", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Math Right Ghost Symbol Check', 'Spelled Halloweenmath Math Right Ghost Symbol Check', 'mathrightghost Check'], runAuditHwmmathrightghost327),
]);

export const methods = {};
