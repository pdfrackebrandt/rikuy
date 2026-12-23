// Power-user UI/UX wave 93 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Curve arrow notation ergonomics (src/ui/curvearrow93.js)
// 2. Vertical harpoon notation ergonomics (src/ui/vharpoon93.js)
// 3. Two-headed arrow notation ergonomics (src/ui/twohead93.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertCurveArrowLeftEdits, cycleCurveArrowEdits, openCurveArrowAudit } from '../ui/curvearrow93.js';
import { insertUpHarpoonLeftEdits, cycleVertHarpoonEdits, openVertHarpoonAudit } from '../ui/vharpoon93.js';
import { insertTwoHeadLeftEdits, cycleTwoHeadArrowEdits, openTwoHeadArrowAudit } from '../ui/twohead93.js';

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



// ---- 1. Curve arrows ------------------------------------------------------------

function runInsertCurveArrowLeft(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertCurveArrowLeftEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-left-curve-arrow', null, res.sel)) return false;
  toast(app, 'Inserted \\curvearrowleft' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleCurveArrow(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleCurveArrowEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a curve arrow such as \\curvearrowleft or \\curvearrowright.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-curve-arrow-at-caret', res.pos)) return false;
  toast(app, 'Curve arrow: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditCurveArrows(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openCurveArrowAudit(app, ctx.f);
}

// ---- 2. Vertical harpoons ------------------------------------------------------------

function runInsertUpHarpoonLeft(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertUpHarpoonLeftEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-up-harpoon-with-barb-left', null, res.sel)) return false;
  toast(app, 'Inserted \\upharpoonleft' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleVertHarpoon(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleVertHarpoonEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a vertical harpoon such as \\upharpoonleft, \\upharpoonright, \\downharpoonleft or \\downharpoonright.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-vertical-harpoon-at-caret', res.pos)) return false;
  toast(app, 'Vertical harpoon: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditVertHarpoons(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openVertHarpoonAudit(app, ctx.f);
}

// ---- 3. Two-headed arrows ------------------------------------------------------------

function runInsertTwoHeadLeft(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTwoHeadLeftEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-left-two-headed-arrow', null, res.sel)) return false;
  toast(app, 'Inserted \\twoheadleftarrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTwoHeadArrow(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTwoHeadArrowEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a two-headed arrow such as \\twoheadleftarrow or \\twoheadrightarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-two-headed-arrow-at-caret', res.pos)) return false;
  toast(app, 'Two-headed arrow: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTwoHeadArrows(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTwoHeadArrowAudit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-left-curve-arrow', 'Insert Left Curve Arrow',
    'Insert \\curvearrowleft at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Left Curve Arrow Insert', 'Curve Arrow Insert', 'Curvearrowleft Insert'], runInsertCurveArrowLeft),
  cmd('cycle-curve-arrow-at-caret', 'Cycle Curve Arrow at Caret',
    'Cycle the curve arrow at the caret between \\curvearrowleft and \\curvearrowright (adds \\usepackage{amssymb} when needed)',
    ['Curve Arrow Cycle', 'Curvearrowleft Curvearrowright Cycle', 'Curve Arrow Direction Cycle'], runCycleCurveArrow),
  cmd('audit-curve-arrow-notation', 'Audit Curve Arrow Notation',
    'Check math for pasted Unicode \u21b6 \u21b7, and spelled-out "curvearrowleft" / "curvearrowright" / "curve arrow" / "curved arrow", with Jump buttons (read-only)',
    ['Unicode Curve Arrow Check', 'Spelled Curve Arrow Check', 'Curvearrowleft Check'], runAuditCurveArrows),
  cmd('insert-up-harpoon-with-barb-left', 'Insert Up Harpoon With Barb Left',
    'Insert \\upharpoonleft at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Up Harpoon Insert', 'Vertical Harpoon Insert', 'Upharpoonleft Insert'], runInsertUpHarpoonLeft),
  cmd('cycle-vertical-harpoon-at-caret', 'Cycle Vertical Harpoon at Caret',
    'Cycle the vertical harpoon at the caret through \\upharpoonleft, \\upharpoonright, \\downharpoonleft and \\downharpoonright (adds \\usepackage{amssymb} when needed)',
    ['Vertical Harpoon Cycle', 'Up Harpoon Down Harpoon Cycle', 'Upharpoonleft Upharpoonright Cycle'], runCycleVertHarpoon),
  cmd('audit-vertical-harpoon-notation', 'Audit Vertical Harpoon Notation',
    'Check math for pasted Unicode \u21bf \u21be \u21c3 \u21c2, and spelled-out "upharpoonleft" / "upharpoonright" / "downharpoonleft" / "downharpoonright" / "vertical harpoon", with Jump buttons (read-only)',
    ['Unicode Vertical Harpoon Check', 'Spelled Vertical Harpoon Check', 'Upharpoonleft Check'], runAuditVertHarpoons),
  cmd('insert-left-two-headed-arrow', 'Insert Left Two-Headed Arrow',
    'Insert \\twoheadleftarrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Left Two-Headed Arrow Insert', 'Two-Headed Arrow Insert', 'Twoheadleftarrow Insert'], runInsertTwoHeadLeft),
  cmd('cycle-two-headed-arrow-at-caret', 'Cycle Two-Headed Arrow at Caret',
    'Cycle the two-headed arrow at the caret between \\twoheadleftarrow and \\twoheadrightarrow (adds \\usepackage{amssymb} when needed)',
    ['Two-Headed Arrow Cycle', 'Twoheadleftarrow Twoheadrightarrow Cycle', 'Two-Headed Arrow Direction Cycle'], runCycleTwoHeadArrow),
  cmd('audit-two-headed-arrow-notation', 'Audit Two-Headed Arrow Notation',
    'Check math for pasted Unicode \u219e \u21a0, and spelled-out "twoheadleftarrow" / "twoheadrightarrow" / "two-headed arrow" / "double-headed arrow", with Jump buttons (read-only)',
    ['Unicode Two-Headed Arrow Check', 'Spelled Two-Headed Arrow Check', 'Twoheadleftarrow Check'], runAuditTwoHeadArrows),
]);

export const methods = {};
