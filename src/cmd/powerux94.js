// Power-user UI/UX wave 94 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Tailed arrow notation ergonomics (src/ui/tailedarrow94.js)
// 2. Dashed arrow notation ergonomics (src/ui/dashedarrow94.js)
// 3. Less-similar & less-approximate relation notation ergonomics (src/ui/lesssim94.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertLeftTailedArrowEdits, cycleTailedArrowEdits, openTailedArrowAudit } from '../ui/tailedarrow94.js';
import { insertRightDashedArrowEdits, cycleDashedArrowEdits, openDashedArrowAudit } from '../ui/dashedarrow94.js';
import { insertLesssimEdits, cycleLesssimEdits, openLesssimAudit } from '../ui/lesssim94.js';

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



// ---- 1. Tailed arrows ------------------------------------------------------------

function runInsertLeftTailedArrow(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLeftTailedArrowEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-left-tailed-arrow', null, res.sel)) return false;
  toast(app, 'Inserted \\leftarrowtail' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTailedArrow(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTailedArrowEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a tailed arrow such as \\leftarrowtail or \\rightarrowtail.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-tailed-arrow-at-caret', res.pos)) return false;
  toast(app, 'Tailed arrow: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTailedArrows(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTailedArrowAudit(app, ctx.f);
}

// ---- 2. Dashed arrows ------------------------------------------------------------

function runInsertRightDashedArrow(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertRightDashedArrowEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-right-dashed-arrow', null, res.sel)) return false;
  toast(app, 'Inserted \\dashrightarrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleDashedArrow(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleDashedArrowEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a dashed arrow such as \\dashrightarrow or \\dashleftarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-dashed-arrow-at-caret', res.pos)) return false;
  toast(app, 'Dashed arrow: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditDashedArrows(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openDashedArrowAudit(app, ctx.f);
}

// ---- 3. Less-similar relations ------------------------------------------------------------

function runInsertLesssim(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLesssimEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-lesssim-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\lesssim' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLesssim(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLesssimEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a less-similar relation such as \\lesssim, \\gtrsim, \\lessapprox or \\gtrapprox.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-lesssim-relation-at-caret', res.pos)) return false;
  toast(app, 'Less-similar relation: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLesssim(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLesssimAudit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-left-tailed-arrow', 'Insert Left Tailed Arrow',
    'Insert \\leftarrowtail at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Left Tailed Arrow Insert', 'Tailed Arrow Insert', 'Leftarrowtail Insert'], runInsertLeftTailedArrow),
  cmd('cycle-tailed-arrow-at-caret', 'Cycle Tailed Arrow at Caret',
    'Cycle the tailed arrow at the caret between \\leftarrowtail and \\rightarrowtail (adds \\usepackage{amssymb} when needed)',
    ['Tailed Arrow Cycle', 'Leftarrowtail Rightarrowtail Cycle', 'Tailed Arrow Direction Cycle'], runCycleTailedArrow),
  cmd('audit-tailed-arrow-notation', 'Audit Tailed Arrow Notation',
    'Check math for pasted Unicode \u21a2 \u21a3, and spelled-out "leftarrowtail" / "rightarrowtail" / "tailed arrow", with Jump buttons (read-only)',
    ['Unicode Tailed Arrow Check', 'Spelled Tailed Arrow Check', 'Leftarrowtail Check'], runAuditTailedArrows),
  cmd('insert-right-dashed-arrow', 'Insert Right Dashed Arrow',
    'Insert \\dashrightarrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Right Dashed Arrow Insert', 'Dashed Arrow Insert', 'Dashrightarrow Insert'], runInsertRightDashedArrow),
  cmd('cycle-dashed-arrow-at-caret', 'Cycle Dashed Arrow at Caret',
    'Cycle the dashed arrow at the caret between \\dashrightarrow and \\dashleftarrow (adds \\usepackage{amssymb} when needed)',
    ['Dashed Arrow Cycle', 'Dashrightarrow Dashleftarrow Cycle', 'Dashed Arrow Direction Cycle'], runCycleDashedArrow),
  cmd('audit-dashed-arrow-notation', 'Audit Dashed Arrow Notation',
    'Check math for pasted Unicode \u21e2 \u21e0, and spelled-out "dashrightarrow" / "dashleftarrow" / "dasharrow" / "dashed arrow", with Jump buttons (read-only)',
    ['Unicode Dashed Arrow Check', 'Spelled Dashed Arrow Check', 'Dashrightarrow Check'], runAuditDashedArrows),
  cmd('insert-lesssim-relation', 'Insert Less-Similar Relation',
    'Insert \\lesssim at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Less-Similar Relation Insert', 'Lesssim Insert', 'Less-Than or Similar Insert'], runInsertLesssim),
  cmd('cycle-lesssim-relation-at-caret', 'Cycle Less-Similar Relation at Caret',
    'Cycle the less-similar relation at the caret through \\lesssim, \\gtrsim, \\lessapprox and \\gtrapprox (adds \\usepackage{amssymb} when needed)',
    ['Less-Similar Relation Cycle', 'Lesssim Gtrsim Cycle', 'Lessapprox Gtrapprox Cycle'], runCycleLesssim),
  cmd('audit-lesssim-relation-notation', 'Audit Less-Similar Relation Notation',
    'Check math for pasted Unicode \u2272 \u2273 \u2a85 \u2a86, and spelled-out "lesssim" / "gtrsim" / "lessapprox" / "gtrapprox" / "less similar", with Jump buttons (read-only)',
    ['Unicode Less-Similar Check', 'Spelled Lesssim Check', 'Lessapprox Check'], runAuditLesssim),
]);

export const methods = {};
