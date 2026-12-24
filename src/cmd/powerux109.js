// Power-user UI/UX wave 109 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Thick similarity relation notation ergonomics (src/ui/thicksim109.js)
// 2. Thick approx & not-approx relation notation ergonomics (src/ui/thickapprox109.js)
// 3. Not-approx & thick similarity family relation notation ergonomics (src/ui/thicksimfam109.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertThicksimEdits, cycleThickSimEdits, openThickSimAudit } from '../ui/thicksim109.js';
import { insertThickapproxEdits, cycleThickApproxEdits, openThickApproxAudit } from '../ui/thickapprox109.js';
import { insertNapproxEdits, cycleThickSimFamEdits, openThickSimFamAudit } from '../ui/thicksimfam109.js';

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


// ---- 1. Thick Similarity --------------------

function runInsertThicksim(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertThicksimEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-thicksim-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\thicksim' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleThickSim(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleThickSimEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a thick similarity relation such as \\thicksim or \\thickapprox.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-thicksim-relation-at-caret', res.pos)) return false;
  toast(app, 'Thick Similarity: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditThickSim(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openThickSimAudit(app, ctx.f);
}

// ---- 2. Thick Approx & Not-Approx --------------------

function runInsertThickapprox(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertThickapproxEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-thickapprox-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\thickapprox' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleThickApprox(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleThickApproxEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a thick approx or not-approx relation such as \\thickapprox or \\napprox.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-thickapprox-relation-at-caret', res.pos)) return false;
  toast(app, 'Thick Approx & Not-Approx: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditThickapprox(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openThickApproxAudit(app, ctx.f);
}

// ---- 3. Not-Approx & Thick Similarity Family --------------------

function runInsertNapprox(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertNapproxEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-napprox-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\napprox' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleThickSimFam(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleThickSimFamEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a thick similarity relation such as \\thicksim, \\thickapprox, or \\napprox.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-thicksim-family-relation-at-caret', res.pos)) return false;
  toast(app, 'Thick Similarity Family: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditThickSimFam(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openThickSimFamAudit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-thicksim-relation', 'Insert Thick Similar Relation',
    'Insert \\thicksim at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Thick Similar Insert', 'Thicksim Insert', 'Bold Similar Insert'], runInsertThicksim),
  cmd('cycle-thicksim-relation-at-caret', 'Cycle Thick Similarity Relation at Caret',
    'Cycle the thick similarity relation at the caret through \\thicksim and \\thickapprox (adds \\usepackage{amssymb} when needed)',
    ['Thick Similarity Cycle', 'Thicksim Thickapprox Cycle', 'Thickapprox Cycle'], runCycleThickSim),
  cmd('audit-thicksim-relation-notation', 'Audit Thick Similarity Relation Notation',
    'Check math for spelled-out "thicksim" / "thickapprox", with Jump buttons (read-only)',
    ['Spelled Thicksim Check', 'Thickapprox Notation Check', 'Thick Similar Check'], runAuditThickSim),
  cmd('insert-thickapprox-relation', 'Insert Thick Approx Relation',
    'Insert \\thickapprox at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Thick Approx Insert', 'Thickapprox Insert Symbol', 'Bold Approx Insert'], runInsertThickapprox),
  cmd('cycle-thickapprox-relation-at-caret', 'Cycle Thick Approx / Not-Approx Relation at Caret',
    'Cycle the thick approx / not-approx relation at the caret through \\thickapprox and \\napprox (adds \\usepackage{amssymb} when needed)',
    ['Thick Approx Not-Approx Cycle', 'Thickapprox Napprox Cycle', 'Napprox Cycle'], runCycleThickApprox),
  cmd('audit-thickapprox-relation-notation', 'Audit Thick Approx & Not-Approx Relation Notation',
    'Check math for pasted Unicode \u2249, and spelled-out "thickapprox" / "napprox", with Jump buttons (read-only)',
    ['Unicode Not Approx Check', 'Spelled Thickapprox Check', 'Napprox Notation Check'], runAuditThickapprox),
  cmd('insert-napprox-relation', 'Insert Not-Approx Relation',
    'Insert \\napprox at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Not Approx Insert', 'Napprox Insert', 'Not Approximately Equal Insert'], runInsertNapprox),
  cmd('cycle-thicksim-family-relation-at-caret', 'Cycle Thick Similarity Family Relation at Caret',
    'Cycle the thick similarity relation at the caret through \\thicksim, \\thickapprox, and \\napprox (adds \\usepackage{amssymb} when needed)',
    ['Thick Similarity Family Cycle', 'Thicksim Thickapprox Napprox Cycle', 'Thick Family Cycle'], runCycleThickSimFam),
  cmd('audit-thicksim-family-relation-notation', 'Audit Thick Similarity Family Relation Notation',
    'Check math for pasted Unicode \u2249, and spelled-out "thicksim" / "thickapprox" / "napprox", with Jump buttons (read-only)',
    ['Unicode Thick Similarity Family Check', 'Spelled Thick Similarity Family Check', 'Not Approximately Equal Notation Check'], runAuditThickSimFam),
]);

export const methods = {};
