// Power-user UI/UX wave 91 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Bent arrow notation ergonomics (src/ui/bentarrow91.js)
// 2. Triple arrow notation ergonomics (src/ui/triplearrow91.js)
// 3. Curly logical operator notation ergonomics (src/ui/curlylogic91.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertBentArrowEdits, cycleBentArrowEdits, openBentArrowAudit } from '../ui/bentarrow91.js';
import { insertTripleArrowEdits, cycleTripleArrowEdits, openTripleArrowAudit } from '../ui/triplearrow91.js';
import { insertCurlyVeeEdits, cycleCurlyLogicEdits, openCurlyLogicAudit } from '../ui/curlylogic91.js';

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



// ---- 1. Bent arrows --------------------------------------------------------------------------------

function runInsertBentArrow(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertBentArrowEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-left-bent-arrow', null, res.sel)) return false;
  toast(app, 'Inserted \\Lsh' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleBentArrow(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleBentArrowEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a bent arrow such as \\Lsh or \\Rsh.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-bent-arrow-at-caret', res.pos)) return false;
  toast(app, 'Bent arrow: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditBentArrow(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openBentArrowAudit(app, ctx.f);
}

// ---- 2. Triple arrows ------------------------------------------------------------------------------

function runInsertTripleArrow(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTripleArrowEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-left-triple-arrow', null, res.sel)) return false;
  toast(app, 'Inserted \\Lleftarrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTripleArrow(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTripleArrowEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a triple arrow such as \\Lleftarrow or \\Rrightarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-triple-arrow-at-caret', res.pos)) return false;
  toast(app, 'Triple arrow: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTripleArrow(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTripleArrowAudit(app, ctx.f);
}

// ---- 3. Curly logical operators --------------------------------------------------------------------

function runInsertCurlyVee(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertCurlyVeeEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-curly-logical-or', null, res.sel)) return false;
  toast(app, 'Inserted \\curlyvee' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleCurlyLogic(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleCurlyLogicEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a curly logical operator such as \\curlyvee or \\curlywedge.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-curly-logical-operator-at-caret', res.pos)) return false;
  toast(app, 'Curly logical operator: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditCurlyLogic(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openCurlyLogicAudit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-left-bent-arrow', 'Insert Left Bent Arrow',
    'Insert \\Lsh at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Left Bent Arrow Insert', 'Bent Arrow Insert', 'Lsh Insert'], runInsertBentArrow),
  cmd('cycle-bent-arrow-at-caret', 'Cycle Bent Arrow at Caret',
    'Cycle the bent arrow at the caret between \\Lsh and \\Rsh (adds \\usepackage{amssymb} when needed)',
    ['Bent Arrow Cycle', 'Lsh Rsh Cycle', 'Bent Arrow Direction Cycle'], runCycleBentArrow),
  cmd('audit-bent-arrow-notation', 'Audit Bent Arrow Notation',
    'Check math for pasted Unicode \u21b0 \u21b1, and spelled-out "Lsh" / "Rsh" / "bent arrow" / "up arrow with tip left", with Jump buttons (read-only)',
    ['Unicode Bent Arrow Check', 'Spelled Bent Arrow Check', 'Lsh Check'], runAuditBentArrow),
  cmd('insert-left-triple-arrow', 'Insert Left Triple Arrow',
    'Insert \\Lleftarrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Left Triple Arrow Insert', 'Triple Arrow Insert', 'Lleftarrow Insert'], runInsertTripleArrow),
  cmd('cycle-triple-arrow-at-caret', 'Cycle Triple Arrow at Caret',
    'Cycle the triple arrow at the caret between \\Lleftarrow and \\Rrightarrow (adds \\usepackage{amssymb} when needed)',
    ['Triple Arrow Cycle', 'Lleftarrow Rrightarrow Cycle', 'Triple Arrow Direction Cycle'], runCycleTripleArrow),
  cmd('audit-triple-arrow-notation', 'Audit Triple Arrow Notation',
    'Check math for pasted Unicode \u21da \u21db, and spelled-out "Lleftarrow" / "Rrightarrow" / "triple arrow", with Jump buttons (read-only)',
    ['Unicode Triple Arrow Check', 'Spelled Triple Arrow Check', 'Lleftarrow Check'], runAuditTripleArrow),
  cmd('insert-curly-logical-or', 'Insert Curly Logical Or',
    'Insert \\curlyvee at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Curly Logical Or Insert', 'Curly Vee Insert', 'Curlyvee Insert'], runInsertCurlyVee),
  cmd('cycle-curly-logical-operator-at-caret', 'Cycle Curly Logical Operator at Caret',
    'Cycle the curly logical operator at the caret between \\curlyvee and \\curlywedge (adds \\usepackage{amssymb} when needed)',
    ['Curly Logical Operator Cycle', 'Curlyvee Curlywedge Cycle', 'Curly Vee Wedge Cycle'], runCycleCurlyLogic),
  cmd('audit-curly-logical-operator-notation', 'Audit Curly Logical Operator Notation',
    'Check math for pasted Unicode \u22ce \u22cf, and spelled-out "curlyvee" / "curlywedge" / "curly vee" / "curly wedge", with Jump buttons (read-only)',
    ['Unicode Curlyvee Check', 'Spelled Curlywedge Check', 'Curly Vee Check'], runAuditCurlyLogic),
]);

export const methods = {};
