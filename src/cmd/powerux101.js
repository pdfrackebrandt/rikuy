// Power-user UI/UX wave 101 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Precedence / succession not-equal relation notation ergonomics (src/ui/precneqq101.js)
// 2. Less / greater not-similar relation notation ergonomics (src/ui/lnsim101.js)
// 3. Not less / greater similar relation notation ergonomics (src/ui/nlesssim101.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertPrecNeqQEdits, cyclePrecNeqQEdits, openPrecNeqQAudit } from '../ui/precneqq101.js';
import { insertLnSimEdits, cycleLnSimEdits, openLnSimAudit } from '../ui/lnsim101.js';
import { insertNLessimEdits, cycleNLessimEdits, openNLessimAudit } from '../ui/nlesssim101.js';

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


// ---- 1. Precedence / Succession Not-Equal relations --------------------

function runInsertPrecNeqQ(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertPrecNeqQEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-precneqq-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\precneqq' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclePrecNeqQ(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclePrecNeqQEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a precedence / succession not-equal relation such as \\precneqq or \\succneqq.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-precneqq-relation-at-caret', res.pos)) return false;
  toast(app, 'Precedence Not-Equal: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditPrecNeqQ(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openPrecNeqQAudit(app, ctx.f);
}

// ---- 2. Less / Greater Not-Similar relations --------------------

function runInsertLnSim(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLnSimEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-lnsim-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\lnsim' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLnSim(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLnSimEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a less / greater not-similar relation such as \\lnsim or \\gnsim.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-lnsim-relation-at-caret', res.pos)) return false;
  toast(app, 'Less Not-Similar: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLnSim(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLnSimAudit(app, ctx.f);
}

// ---- 3. Not Less / Greater Similar relations --------------------

function runInsertNLessim(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertNLessimEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-nlesssim-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\nlesssim' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleNLessim(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleNLessimEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a not less / greater similar relation such as \\nlesssim or \\ngtrsim.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-nlesssim-relation-at-caret', res.pos)) return false;
  toast(app, 'Not Less-Similar: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditNLessim(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openNLessimAudit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-precneqq-relation', 'Insert Precedes-Not-Equal Relation',
    'Insert \\precneqq at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Precedence Not-Equal Insert', 'Precneqq Insert', 'Precedes Not Equal Insert'], runInsertPrecNeqQ),
  cmd('cycle-precneqq-relation-at-caret', 'Cycle Precedence / Succession Not-Equal Relation at Caret',
    'Cycle the precedence / succession not-equal relation at the caret through \\precneqq and \\succneqq (adds \\usepackage{amssymb} when needed)',
    ['Precedence Not-Equal Cycle', 'Precneqq Succneqq Cycle', 'Succneqq Cycle'], runCyclePrecNeqQ),
  cmd('audit-precneqq-relation-notation', 'Audit Precedence / Succession Not-Equal Relation Notation',
    'Check math for pasted Unicode ⪵ ⪶, and spelled-out "precneqq" / "succneqq", with Jump buttons (read-only)',
    ['Unicode Precedence Not-Equal Check', 'Spelled Precneqq Check', 'Succneqq Check'], runAuditPrecNeqQ),
  cmd('insert-lnsim-relation', 'Insert Less-Not-Similar Relation',
    'Insert \\lnsim at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Less Not-Similar Insert', 'Lnsim Insert', 'Less Not Similar Insert'], runInsertLnSim),
  cmd('cycle-lnsim-relation-at-caret', 'Cycle Less / Greater Not-Similar Relation at Caret',
    'Cycle the less / greater not-similar relation at the caret through \\lnsim and \\gnsim (adds \\usepackage{amssymb} when needed)',
    ['Less Not-Similar Cycle', 'Lnsim Gnsim Cycle', 'Gnsim Cycle'], runCycleLnSim),
  cmd('audit-lnsim-relation-notation', 'Audit Less / Greater Not-Similar Relation Notation',
    'Check math for pasted Unicode ⋦ ⋧, and spelled-out "lnsim" / "gnsim", with Jump buttons (read-only)',
    ['Unicode Less Not-Similar Check', 'Spelled Lnsim Check', 'Gnsim Check'], runAuditLnSim),
  cmd('insert-nlesssim-relation', 'Insert Not-Less-Similar Relation',
    'Insert \\nlesssim at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Not Less-Similar Insert', 'Nlesssim Insert', 'Not Less Similar Insert'], runInsertNLessim),
  cmd('cycle-nlesssim-relation-at-caret', 'Cycle Not Less / Greater Similar Relation at Caret',
    'Cycle the not less / greater similar relation at the caret through \\nlesssim and \\ngtrsim (adds \\usepackage{amssymb} when needed)',
    ['Not Less-Similar Cycle', 'Nlesssim Ngtrsim Cycle', 'Ngtrsim Cycle'], runCycleNLessim),
  cmd('audit-nlesssim-relation-notation', 'Audit Not Less / Greater Similar Relation Notation',
    'Check math for pasted Unicode ≴ ≵, and spelled-out "nlesssim" / "ngtrsim", with Jump buttons (read-only)',
    ['Unicode Not Less-Similar Check', 'Spelled Nlesssim Check', 'Ngtrsim Check'], runAuditNLessim),
]);

export const methods = {};
