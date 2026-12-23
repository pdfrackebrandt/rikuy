// Power-user UI/UX wave 96 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Short mid / parallel relation notation ergonomics (src/ui/shortmid96.js)
// 2. Triangle relation notation ergonomics (src/ui/trirel96.js)
// 3. Reversed similarity relation notation ergonomics (src/ui/simrel96.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertShortmidEdits, cycleShortmidEdits, openShortmidAudit } from '../ui/shortmid96.js';
import { insertVartriangleleftEdits, cycleTrirelEdits, openTrirelAudit } from '../ui/trirel96.js';
import { insertEqsimEdits, cycleSimrelEdits, openSimrelAudit } from '../ui/simrel96.js';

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



// ---- 1. Short mid / parallel relations --------------------

function runInsertShortmid(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertShortmidEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-shortmid-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\shortmid' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleShortmid(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleShortmidEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a short mid / parallel relation such as \\shortmid or \\shortparallel.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-shortmid-relation-at-caret', res.pos)) return false;
  toast(app, 'Short mid / parallel relation: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditShortmid(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openShortmidAudit(app, ctx.f);
}

// ---- 2. Triangle relations --------------------

function runInsertVartriangleleft(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertVartriangleleftEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-vartriangleleft-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\vartriangleleft' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTrirel(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTrirelEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a triangle relation such as \\vartriangleleft, \\trianglelefteq, \\vartriangleright or \\trianglerighteq.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-trirel-relation-at-caret', res.pos)) return false;
  toast(app, 'Triangle relation: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTrirel(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTrirelAudit(app, ctx.f);
}

// ---- 3. Reversed similarity relations --------------------

function runInsertEqsim(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertEqsimEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-eqsim-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\eqsim' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleSimrel(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleSimrelEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a reversed similarity relation such as \\eqsim, \\backsim or \\backsimeq.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-simrel-relation-at-caret', res.pos)) return false;
  toast(app, 'Reversed similarity relation: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditSimrel(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openSimrelAudit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-shortmid-relation', 'Insert Short Mid Relation',
    'Insert \\shortmid at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Short Mid Relation Insert', 'Shortmid Insert', 'Short Mid Insert'], runInsertShortmid),
  cmd('cycle-shortmid-relation-at-caret', 'Cycle Short Mid / Parallel Relation at Caret',
    'Cycle the short mid / parallel relation at the caret between \\shortmid and \\shortparallel (adds \\usepackage{amssymb} when needed)',
    ['Short Mid Parallel Relation Cycle', 'Shortmid Shortparallel Cycle', 'Short Parallel Cycle'], runCycleShortmid),
  cmd('audit-shortmid-relation-notation', 'Audit Short Mid / Parallel Relation Notation',
    'Check math for spelled-out "shortmid" / "short mid" / "shortparallel" / "short parallel", with Jump buttons (read-only)',
    ['Spelled Shortmid Check', 'Short Parallel Check', 'Shortmid Notation Check'], runAuditShortmid),
  cmd('insert-vartriangleleft-relation', 'Insert Triangle Left Relation',
    'Insert \\vartriangleleft at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Triangle Left Relation Insert', 'Vartriangleleft Insert', 'Triangle Relation Insert'], runInsertVartriangleleft),
  cmd('cycle-trirel-relation-at-caret', 'Cycle Triangle Relation at Caret',
    'Cycle the triangle relation at the caret through \\vartriangleleft, \\trianglelefteq, \\vartriangleright and \\trianglerighteq (adds \\usepackage{amssymb} when needed)',
    ['Triangle Relation Cycle', 'Vartriangleleft Trianglelefteq Cycle', 'Vartriangleright Trianglerighteq Cycle'], runCycleTrirel),
  cmd('audit-trirel-relation-notation', 'Audit Triangle Relation Notation',
    'Check math for pasted Unicode ⊲ ⊴ ⊳ ⊵, and spelled-out "triangle left" / "triangle right" / "vartriangleleft" / "trianglelefteq" / "vartriangleright" / "trianglerighteq", with Jump buttons (read-only)',
    ['Unicode Triangle Relation Check', 'Spelled Vartriangleleft Check', 'Trianglerighteq Check'], runAuditTrirel),
  cmd('insert-eqsim-relation', 'Insert Equal-Or-Similar Relation',
    'Insert \\eqsim at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Equal-Or-Similar Relation Insert', 'Eqsim Insert', 'Reversed Similarity Insert'], runInsertEqsim),
  cmd('cycle-simrel-relation-at-caret', 'Cycle Reversed Similarity Relation at Caret',
    'Cycle the reversed similarity relation at the caret through \\eqsim, \\backsim and \\backsimeq (adds \\usepackage{amssymb} when needed)',
    ['Reversed Similarity Relation Cycle', 'Eqsim Backsim Cycle', 'Backsimeq Cycle'], runCycleSimrel),
  cmd('audit-simrel-relation-notation', 'Audit Reversed Similarity Relation Notation',
    'Check math for pasted Unicode ≂ ∽ ⋍, and spelled-out "equal or similar" / "reverse similar" / "eqsim" / "backsimeq" / "backsim", with Jump buttons (read-only)',
    ['Unicode Reversed Similarity Check', 'Spelled Backsim Check', 'Backsimeq Check'], runAuditSimrel),
]);

export const methods = {};
