// Power-user UI/UX wave 84 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Star & heavy-dot operator notation ergonomics (src/ui/star84.js)
// 2. Musical accidental notation ergonomics (src/ui/accid84.js)
// 3. Square & diamond symbol notation ergonomics (src/ui/sqdia84.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertStarEdits, cycleStarOpEdits, openStarOpAudit } from '../ui/star84.js';
import { insertSharpEdits, cycleAccidentalEdits, openAccidentalAudit } from '../ui/accid84.js';
import { insertDiamondEdits, cycleSquareDiamondEdits, openSquareDiamondAudit } from '../ui/sqdia84.js';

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


// ---- 1. Star & heavy-dot operators ---------------------------------------------------------------

function runInsertStar(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertStarEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-star-operator', null, res.sel)) return false;
  toast(app, 'Inserted \\star.');
  return true;
}

function runCycleStarOp(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleStarOpEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a star or heavy-dot operator such as \\star or \\bullet.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-star-op-at-caret', res.pos)) return false;
  toast(app, 'Star / heavy-dot operator: ' + res.from + ' \u2192 ' + res.to + '.');
  return true;
}

function runAuditStarOp(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openStarOpAudit(app, ctx.f);
}

// ---- 2. Musical accidentals ----------------------------------------------------------------------

function runInsertSharp(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertSharpEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-sharp-accidental', null, res.sel)) return false;
  toast(app, 'Inserted \\sharp.');
  return true;
}

function runCycleAccidental(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleAccidentalEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an accidental such as \\sharp, \\flat or \\natural.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-accidental-at-caret', res.pos)) return false;
  toast(app, 'Accidental: ' + res.from + ' \u2192 ' + res.to + '.');
  return true;
}

function runAuditAccidental(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openAccidentalAudit(app, ctx.f);
}

// ---- 3. Square & diamond symbols -----------------------------------------------------------------

function runInsertDiamond(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertDiamondEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-diamond-operator', null, res.sel)) return false;
  toast(app, 'Inserted \\diamond.');
  return true;
}

function runCycleSquareDiamond(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleSquareDiamondEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a square or diamond symbol such as \\diamond, \\square, \\Diamond or \\lozenge.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-sqdia-at-caret', res.pos)) return false;
  toast(app, 'Square / diamond symbol: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditSquareDiamond(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openSquareDiamondAudit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-star-operator', 'Insert Star Operator',
    'Insert \\star at the caret (replacing the selection; in $...$ outside math)',
    ['Star Operator Insert', 'Five-Pointed Star Symbol Insert', 'Hodge Star Insert'], runInsertStar),
  cmd('cycle-star-op-at-caret', 'Cycle Star / Heavy-Dot Operator at Caret',
    'Cycle the star or heavy-dot operator at the caret between \\star and \\bullet',
    ['Star Operator Cycle', 'Heavy Dot Operator Cycle', 'Star Heavy Dot Toggle'], runCycleStarOp),
  cmd('audit-star-op-notation', 'Audit Star & Heavy-Dot Notation',
    'Check math for pasted Unicode \u22c6 \u2022, spelled-out "star operator" / "star symbol" / "bullet operator", and a literal "*" right after an operand, with Jump buttons (read-only)',
    ['Unicode Star Operator Check', 'Spelled Star Operator Check', 'Literal Star Mark Check'], runAuditStarOp),
  cmd('insert-sharp-accidental', 'Insert Sharp Accidental',
    'Insert \\sharp at the caret (replacing the selection; in $...$ outside math)',
    ['Sharp Accidental Insert', 'Musical Sharp Insert', 'Accidental Sharp Insert'], runInsertSharp),
  cmd('cycle-accidental-at-caret', 'Cycle Accidental at Caret',
    'Cycle the musical accidental at the caret through \\sharp, \\flat and \\natural',
    ['Sharp Flat Natural Cycle', 'Musical Accidental Cycle', 'Accidental Toggle'], runCycleAccidental),
  cmd('audit-accidental-notation', 'Audit Accidental Notation',
    'Check math for pasted Unicode \u266f \u266d \u266e, ASCII "#" used as a sharp after a note letter, and spelled-out "sharp sign" / "flat sign" / "natural sign", with Jump buttons (read-only)',
    ['Unicode Accidental Check', 'ASCII Sharp Check', 'Spelled Accidental Check'], runAuditAccidental),
  cmd('insert-diamond-operator', 'Insert Diamond Operator',
    'Insert \\diamond at the caret (replacing the selection; in $...$ outside math)',
    ['Diamond Operator Insert', 'Diamond Symbol Insert', 'Lozenge Operator Insert'], runInsertDiamond),
  cmd('cycle-sqdia-at-caret', 'Cycle Square / Diamond Symbol at Caret',
    'Cycle the square or diamond symbol at the caret through \\diamond, \\square, \\Diamond and \\lozenge (adds \\usepackage{amssymb} when needed)',
    ['Diamond Symbol Cycle', 'Square Symbol Cycle', 'Lozenge Cycle'], runCycleSquareDiamond),
  cmd('audit-sqdia-notation', 'Audit Square & Diamond Notation',
    'Check math for pasted Unicode \u22c4 \u25a1 \u25ca \u2666, and spelled-out "diamond operator" / "diamond symbol" / "square symbol" / "lozenge", with Jump buttons (read-only)',
    ['Unicode Diamond Check', 'Unicode Square Check', 'Spelled Lozenge Check'], runAuditSquareDiamond),
]);

export const methods = {};
