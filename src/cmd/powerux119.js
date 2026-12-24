// Power-user UI/UX wave 119 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Check mark symbol notation ergonomics (src/ui/checkmark119.js)
// 2. Not congruent relation notation ergonomics (src/ui/ncong119.js)
// 3. Not similar relation notation ergonomics (src/ui/nsim119.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertCheckmark119Edits, cycleCheckmark119Edits, openCheckmark119Audit } from '../ui/checkmark119.js';
import { insertNcong119Edits, cycleNcong119Edits, openNcong119Audit } from '../ui/ncong119.js';
import { insertNsim119Edits, cycleNsim119Edits, openNsim119Audit } from '../ui/nsim119.js';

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




// ---- 1. Check Mark Symbol --------------------

function runInsertCheckmark119(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertCheckmark119Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-check-mark-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\checkmark' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleCheckmark119(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleCheckmark119Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a check mark symbol such as \\checkmark or \\surd.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-check-mark-symbol-at-caret', res.pos)) return false;
  toast(app, 'Check Mark: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditCheckmark119(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openCheckmark119Audit(app, ctx.f);
}


// ---- 2. Not Congruent Relation --------------------

function runInsertNcong119(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertNcong119Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-not-congruent-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\ncong' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleNcong119(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleNcong119Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a not congruent relation such as \\ncong or \\cong.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-not-congruent-relation-at-caret', res.pos)) return false;
  toast(app, 'Not Congruent: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditNcong119(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openNcong119Audit(app, ctx.f);
}


// ---- 3. Not Similar Relation --------------------

function runInsertNsim119(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertNsim119Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-not-similar-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\nsim' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleNsim119(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleNsim119Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a not similar relation such as \\nsim or \\sim.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-not-similar-relation-at-caret', res.pos)) return false;
  toast(app, 'Not Similar: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditNsim119(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openNsim119Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-check-mark-symbol', 'Insert Check Mark Symbol',
    'Insert \\checkmark at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Checkmark Insert', 'Check Mark Insert', 'Tick Mark Insert'], runInsertCheckmark119),
  cmd('cycle-check-mark-symbol-at-caret', 'Cycle Check Mark Symbol at Caret',
    'Cycle the check mark symbol at the caret between \\checkmark and \\surd (adds \\usepackage{amssymb} when needed)',
    ['Checkmark Surd Cycle', 'Check Mark Cycle', 'Tick Mark Cycle'], runCycleCheckmark119),
  cmd('audit-check-mark-symbol-notation', 'Audit Check Mark Symbol Notation',
    'Check math for pasted Unicode ✓ / ✔, and spelled-out "checkmark" / "check mark" / "tick mark", with Jump buttons (read-only)',
    ['Unicode Check Mark Check', 'Spelled Check Mark Check', 'Tick Mark Check'], runAuditCheckmark119),
  cmd('insert-not-congruent-relation', 'Insert Not Congruent Relation',
    'Insert \\ncong at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Ncong Insert', 'Not Congruent Insert', 'Not Cong Insert'], runInsertNcong119),
  cmd('cycle-not-congruent-relation-at-caret', 'Cycle Not Congruent Relation at Caret',
    'Cycle the not congruent relation at the caret between \\ncong and \\cong (adds \\usepackage{amssymb} when needed)',
    ['Ncong Cong Cycle', 'Not Congruent Cycle', 'Congruent Negation Cycle'], runCycleNcong119),
  cmd('audit-not-congruent-relation-notation', 'Audit Not Congruent Relation Notation',
    'Check math for pasted Unicode ≇, and spelled-out "ncong" / "not congruent" / "not cong", with Jump buttons (read-only)',
    ['Unicode Not Congruent Check', 'Spelled Not Congruent Check', 'Ncong Check'], runAuditNcong119),
  cmd('insert-not-similar-relation', 'Insert Not Similar Relation',
    'Insert \\nsim at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Nsim Insert', 'Not Similar Insert', 'Not Sim Insert'], runInsertNsim119),
  cmd('cycle-not-similar-relation-at-caret', 'Cycle Not Similar Relation at Caret',
    'Cycle the not similar relation at the caret between \\nsim and \\sim (adds \\usepackage{amssymb} when needed)',
    ['Nsim Sim Cycle', 'Not Similar Cycle', 'Similar Negation Cycle'], runCycleNsim119),
  cmd('audit-not-similar-relation-notation', 'Audit Not Similar Relation Notation',
    'Check math for pasted Unicode ≁, and spelled-out "nsim" / "not similar" / "not sim", with Jump buttons (read-only)',
    ['Unicode Not Similar Check', 'Spelled Not Similar Check', 'Nsim Check'], runAuditNsim119),
]);

export const methods = {};
