// Power-user UI/UX wave 95 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Curly equivalence & similar precedence relation notation ergonomics (src/ui/curlyprec95.js)
// 2. Slanted less-or-equal & less-equal-greater relation notation ergonomics (src/ui/slantrel95.js)
// 3. Rising & falling dotted equality notation ergonomics (src/ui/dotseq95.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertCurlyeqprecEdits, cycleCurlyprecEdits, openCurlyprecAudit } from '../ui/curlyprec95.js';
import { insertEqslantlessEdits, cycleSlantrelEdits, openSlantrelAudit } from '../ui/slantrel95.js';
import { insertRisingdotseqEdits, cycleDotseqEdits, openDotseqAudit } from '../ui/dotseq95.js';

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



// ---- 1. Curly precedence relations ------------------------------------------------------------

function runInsertCurlyeqprec(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertCurlyeqprecEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-curlyeqprec-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\curlyeqprec' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleCurlyprec(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleCurlyprecEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a curly precedence relation such as \\curlyeqprec, \\curlyeqsucc, \\precsim or \\succsim.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-curlyprec-relation-at-caret', res.pos)) return false;
  toast(app, 'Curly precedence relation: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditCurlyprec(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openCurlyprecAudit(app, ctx.f);
}

// ---- 2. Slanted less / greater relations ------------------------------------------------------------

function runInsertEqslantless(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertEqslantlessEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-eqslantless-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\eqslantless' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleSlantrel(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleSlantrelEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a slanted less / greater relation such as \\eqslantless, \\eqslantgtr, \\lesseqgtr or \\gtreqless.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-slantrel-relation-at-caret', res.pos)) return false;
  toast(app, 'Slanted less / greater relation: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditSlantrel(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openSlantrelAudit(app, ctx.f);
}

// ---- 3. Rising & falling dotted equality ------------------------------------------------------------

function runInsertRisingdotseq(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertRisingdotseqEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-risingdotseq-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\risingdotseq' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleDotseq(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleDotseqEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a dotted equality such as \\risingdotseq or \\fallingdotseq.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-dotseq-relation-at-caret', res.pos)) return false;
  toast(app, 'Dotted equality: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditDotseq(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openDotseqAudit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-curlyeqprec-relation', 'Insert Curly Equivalence Precedence',
    'Insert \\curlyeqprec at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Curly Equivalence Precedence Insert', 'Curlyeqprec Insert', 'Curly Precedence Insert'], runInsertCurlyeqprec),
  cmd('cycle-curlyprec-relation-at-caret', 'Cycle Curly Precedence Relation at Caret',
    'Cycle the curly precedence relation at the caret through \\curlyeqprec, \\curlyeqsucc, \\precsim and \\succsim (adds \\usepackage{amssymb} when needed)',
    ['Curly Precedence Relation Cycle', 'Curlyeqprec Curlyeqsucc Cycle', 'Precsim Succsim Cycle'], runCycleCurlyprec),
  cmd('audit-curlyprec-relation-notation', 'Audit Curly Precedence Relation Notation',
    'Check math for pasted Unicode ⋞ ⋟ ≾ ≿, and spelled-out "curlyeqprec" / "curlyeqsucc" / "precsim" / "succsim" / "curly precedence", with Jump buttons (read-only)',
    ['Unicode Curly Precedence Check', 'Spelled Curlyeqprec Check', 'Precsim Check'], runAuditCurlyprec),
  cmd('insert-eqslantless-relation', 'Insert Slanted Less-Or-Equal',
    'Insert \\eqslantless at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Slanted Less-Or-Equal Insert', 'Eqslantless Insert', 'Slanted Less Insert'], runInsertEqslantless),
  cmd('cycle-slantrel-relation-at-caret', 'Cycle Slanted Less / Greater Relation at Caret',
    'Cycle the slanted less / greater relation at the caret through \\eqslantless, \\eqslantgtr, \\lesseqgtr and \\gtreqless (adds \\usepackage{amssymb} when needed)',
    ['Slanted Less Greater Relation Cycle', 'Eqslantless Eqslantgtr Cycle', 'Lesseqgtr Gtreqless Cycle'], runCycleSlantrel),
  cmd('audit-slantrel-relation-notation', 'Audit Slanted Less / Greater Relation Notation',
    'Check math for pasted Unicode ⪕ ⪖ ⋚ ⋛, and spelled-out "eqslantless" / "eqslantgtr" / "lesseqgtr" / "gtreqless" / "slanted less", with Jump buttons (read-only)',
    ['Unicode Slanted Less Check', 'Spelled Eqslantless Check', 'Lesseqgtr Check'], runAuditSlantrel),
  cmd('insert-risingdotseq-relation', 'Insert Rising Dotted Equality',
    'Insert \\risingdotseq at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Rising Dotted Equality Insert', 'Risingdotseq Insert', 'Dotted Equality Insert'], runInsertRisingdotseq),
  cmd('cycle-dotseq-relation-at-caret', 'Cycle Dotted Equality at Caret',
    'Cycle the dotted equality at the caret between \\risingdotseq and \\fallingdotseq (adds \\usepackage{amssymb} when needed)',
    ['Dotted Equality Cycle', 'Risingdotseq Fallingdotseq Cycle', 'Rising Falling Dots Cycle'], runCycleDotseq),
  cmd('audit-dotseq-relation-notation', 'Audit Dotted Equality Notation',
    'Check math for pasted Unicode ≓ ≒, and spelled-out "risingdotseq" / "fallingdotseq" / "rising dots" / "falling dots", with Jump buttons (read-only)',
    ['Unicode Dotted Equality Check', 'Spelled Risingdotseq Check', 'Fallingdotseq Check'], runAuditDotseq),
]);

export const methods = {};
