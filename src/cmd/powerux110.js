// Power-user UI/UX wave 110 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Vertical negated inequality relation notation ergonomics (src/ui/lvertneqq110.js)
// 2. Not-approximately inequality relation notation ergonomics (src/ui/lnapprox110.js)
// 3. Vertical negated inequality family relation notation ergonomics (src/ui/lvnfam110.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertLvertneqqEdits, cycleLvertneqqEdits, openLvertneqqAudit } from '../ui/lvertneqq110.js';
import { insertLnapproxEdits, cycleLnapproxEdits, openLnapproxAudit } from '../ui/lnapprox110.js';
import { insertGvertneqqEdits, cycleLvnFamEdits, openLvnFamAudit } from '../ui/lvnfam110.js';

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


// ---- 1. Vertical Negated Inequalities --------------------

function runInsertLvertneqq(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLvertneqqEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-lvertneqq-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\lvertneqq' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLvertneqq(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLvertneqqEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a vertical negated inequality such as \\lvertneqq or \\gvertneqq.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-lvertneqq-relation-at-caret', res.pos)) return false;
  toast(app, 'Vertical Negated Inequality: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLvertneqq(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLvertneqqAudit(app, ctx.f);
}

// ---- 2. Not-Approximately Inequalities --------------------

function runInsertLnapprox(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLnapproxEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-lnapprox-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\lnapprox' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLnapprox(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLnapproxEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a not-approximately inequality such as \\lnapprox or \\gnapprox.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-lnapprox-relation-at-caret', res.pos)) return false;
  toast(app, 'Not-Approximately Inequality: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLnapprox(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLnapproxAudit(app, ctx.f);
}

// ---- 3. Vertical Negated Inequality Family --------------------

function runInsertLvnFam(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertGvertneqqEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-gvertneqq-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\gvertneqq' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLvnFam(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLvnFamEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a vertical negated inequality such as \\lvertneqq, \\gvertneqq, \\lnapprox, or \\gnapprox.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-lvnfam-relation-at-caret', res.pos)) return false;
  toast(app, 'Vertical Negated Inequality Family: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLvnFam(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLvnFamAudit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-lvertneqq-relation', 'Insert Less-But-Not-Equal Vertical Relation',
    'Insert \\lvertneqq at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Vertical Negated Inequality Insert', 'Lvertneqq Insert', 'Less Vertical Stroke Insert'], runInsertLvertneqq),
  cmd('cycle-lvertneqq-relation-at-caret', 'Cycle Vertical Negated Inequality Relation at Caret',
    'Cycle the vertical negated inequality at the caret through \\lvertneqq and \\gvertneqq (adds \\usepackage{amssymb} when needed)',
    ['Vertical Negated Inequality Cycle', 'Lvertneqq Gvertneqq Cycle', 'Gvertneqq Cycle'], runCycleLvertneqq),
  cmd('audit-lvertneqq-relation-notation', 'Audit Vertical Negated Inequality Relation Notation',
    'Check math for pasted Unicode \u2268\uFE00 \u2269\uFE00, and spelled-out "lvertneqq" / "gvertneqq", with Jump buttons (read-only)',
    ['Unicode Vertical Negated Inequality Check', 'Spelled Lvertneqq Check', 'Gvertneqq Notation Check'], runAuditLvertneqq),
  cmd('insert-lnapprox-relation', 'Insert Less-And-Not-Approximately Relation',
    'Insert \\lnapprox at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Not-Approximately Inequality Insert', 'Lnapprox Insert', 'Less Not Approx Insert'], runInsertLnapprox),
  cmd('cycle-lnapprox-relation-at-caret', 'Cycle Not-Approximately Inequality Relation at Caret',
    'Cycle the not-approximately inequality at the caret through \\lnapprox and \\gnapprox (adds \\usepackage{amssymb} when needed)',
    ['Not-Approximately Inequality Cycle', 'Lnapprox Gnapprox Cycle', 'Gnapprox Cycle'], runCycleLnapprox),
  cmd('audit-lnapprox-relation-notation', 'Audit Not-Approximately Inequality Relation Notation',
    'Check math for pasted Unicode \u2A89 \u2A8A, and spelled-out "lnapprox" / "gnapprox", with Jump buttons (read-only)',
    ['Unicode Not-Approximately Inequality Check', 'Spelled Lnapprox Check', 'Gnapprox Notation Check'], runAuditLnapprox),
  cmd('insert-gvertneqq-relation', 'Insert Greater-But-Not-Equal Vertical Relation',
    'Insert \\gvertneqq at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Greater Vertical Stroke Insert', 'Gvertneqq Insert', 'Vertical Negated Greater Insert'], runInsertLvnFam),
  cmd('cycle-lvnfam-relation-at-caret', 'Cycle Vertical Negated Inequality Family Relation at Caret',
    'Cycle the vertical negated inequality at the caret through the vertical not-equal and not-approximately forms \\lvertneqq, \\gvertneqq, \\lnapprox, and \\gnapprox (adds \\usepackage{amssymb} when needed)',
    ['Vertical Negated Inequality Family Cycle', 'Vertical Not-Equal And Not-Approximately Cycle', 'Lvertneqq Family Cycle'], runCycleLvnFam),
  cmd('audit-lvnfam-relation-notation', 'Audit Vertical Negated Inequality Family Relation Notation',
    'Check math for pasted Unicode \u2268\uFE00 \u2269\uFE00 \u2A89 \u2A8A, and spelled-out "lvertneqq" / "gvertneqq" / "lnapprox" / "gnapprox", with Jump buttons (read-only)',
    ['Unicode Vertical Negated Inequality Family Check', 'Spelled Vertical Negated Inequality Family Check', 'Vertical Negated Inequality Notation Check'], runAuditLvnFam),
]);

export const methods = {};
