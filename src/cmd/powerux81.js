// Power-user UI/UX wave 81 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Nabla (gradient / del) notation ergonomics (src/ui/nabla81.js)
// 2. Triangle symbol (symmetric difference / increment) ergonomics (src/ui/triangle81.js)
// 3. Harpoon arrow notation ergonomics (src/ui/harpoon81.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertNablaEdits, cycleNablaEdits, openNablaAudit } from '../ui/nabla81.js';
import { insertTriangleEdits, cycleTriangleEdits, openTriangleAudit } from '../ui/triangle81.js';
import { insertHarpoonEdits, cycleHarpoonEdits, openHarpoonAudit } from '../ui/harpoon81.js';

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

// ---- 1. Nabla notation ---------------------------------------------------------------------------

function runInsertNabla(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertNablaEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-nabla', null, res.sel)) return false;
  toast(app, 'Inserted \\nabla.');
  return true;
}

function runCycleNabla(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleNablaEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a nabla such as \\nabla or \\boldsymbol{\\nabla}.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-nabla-at-caret', res.pos)) return false;
  toast(app, 'Nabla: ' + res.from + ' → ' + res.to + (res.addedAms ? ' (added \\usepackage{amsmath})' : '') + '.');
  return true;
}

function runAuditNabla(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openNablaAudit(app, ctx.f);
}

// ---- 2. Triangle symbol --------------------------------------------------------------------------

function runInsertTriangle(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTriangleEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-triangle', null, res.sel)) return false;
  toast(app, 'Inserted \\triangle.');
  return true;
}

function runCycleTriangle(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTriangleEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a triangle symbol such as \\triangle, \\bigtriangleup, \\bigtriangledown or \\triangledown.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-triangle-at-caret', res.pos)) return false;
  toast(app, 'Triangle: ' + res.from + ' → ' + res.to + '.');
  return true;
}

function runAuditTriangle(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTriangleAudit(app, ctx.f);
}

// ---- 3. Harpoon arrows ---------------------------------------------------------------------------

function runInsertHarpoon(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertHarpoonEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-harpoon', null, res.sel)) return false;
  toast(app, 'Inserted \\rightharpoonup.');
  return true;
}

function runCycleHarpoon(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleHarpoonEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a harpoon arrow such as \\rightharpoonup, \\leftharpoondown or \\rightleftharpoons.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-harpoon-at-caret', res.pos)) return false;
  toast(app, 'Harpoon: ' + res.from + ' → ' + res.to + '.');
  return true;
}

function runAuditHarpoon(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openHarpoonAudit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-nabla', 'Insert Nabla',
    'Insert \\nabla at the caret (replacing the selection; in $...$ outside math)',
    ['Nabla Symbol Insert', 'Gradient Symbol Insert', 'Del Operator Insert'], runInsertNabla),
  cmd('cycle-nabla-at-caret', 'Cycle Nabla Style at Caret',
    'Switch the nabla at the caret between \\nabla and \\boldsymbol{\\nabla} (adds \\usepackage{amsmath} when needed)',
    ['Nabla Bold Toggle', 'Bold Gradient Switch', 'Nabla Style Cycle'], runCycleNabla),
  cmd('audit-nabla-notation', 'Audit Nabla Notation',
    'Check math for italic "grad" used as a gradient, pasted Unicode ∇, and spelled-out "nabla", with Jump buttons (read-only)',
    ['Italic Grad Check', 'Unicode Nabla Check', 'Spelled Nabla Check'], runAuditNabla),
  cmd('insert-triangle', 'Insert Triangle',
    'Insert \\triangle at the caret (replacing the selection; in $...$ outside math)',
    ['Triangle Symbol Insert', 'Symmetric Difference Insert', 'Increment Symbol Insert'], runInsertTriangle),
  cmd('cycle-triangle-at-caret', 'Cycle Triangle Symbol at Caret',
    'Cycle the triangle symbol at the caret through \\triangle, \\bigtriangleup, \\bigtriangledown and \\triangledown',
    ['Triangle Symbol Cycle', 'Symmetric Difference Cycle', 'Triangle Up Down Cycle'], runCycleTriangle),
  cmd('audit-triangle-notation', 'Audit Triangle Notation',
    'Check math for ASCII "/\\\\" used as a triangle, pasted Unicode △ ▽ ▲ ▼, and spelled-out "triangle" / "triangledown", with Jump buttons (read-only)',
    ['ASCII Triangle Check', 'Unicode Triangle Check', 'Spelled Triangle Check'], runAuditTriangle),
  cmd('insert-harpoon', 'Insert Right Harpoon',
    'Insert \\rightharpoonup at the caret (replacing the selection; in $...$ outside math)',
    ['Harpoon Arrow Insert', 'Weak Convergence Arrow Insert', 'Harpoon Insert'], runInsertHarpoon),
  cmd('cycle-harpoon-at-caret', 'Cycle Harpoon Arrow at Caret',
    'Cycle the harpoon arrow at the caret through \\rightharpoonup, \\rightharpoondown, \\leftharpoonup, \\leftharpoondown and \\rightleftharpoons',
    ['Harpoon Arrow Cycle', 'Harpoon Direction Cycle', 'Equilibrium Harpoon Cycle'], runCycleHarpoon),
  cmd('audit-harpoon-notation', 'Audit Harpoon Notation',
    'Check math for pasted Unicode ⇀ ⇁ ↼ ↽ ⇌ and spelled-out harpoon names such as "rightharpoonup" / "rightleftharpoons", with Jump buttons (read-only)',
    ['Unicode Harpoon Check', 'Spelled Harpoon Check', 'Harpoon Consistency Check'], runAuditHarpoon),
]);

export const methods = {};
