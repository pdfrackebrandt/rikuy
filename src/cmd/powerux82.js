// Power-user UI/UX wave 82 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Degree symbol notation ergonomics (src/ui/degree82.js)
// 2. Diagonal arrow notation ergonomics (src/ui/diagarrow82.js)
// 3. Real & imaginary part notation ergonomics (src/ui/reim82.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertDegreeEdits, cycleDegreeEdits, openDegreeAudit } from '../ui/degree82.js';
import { insertDiagArrowEdits, cycleDiagArrowEdits, openDiagArrowAudit } from '../ui/diagarrow82.js';
import { insertReImEdits, cycleReImEdits, openReImAudit } from '../ui/reim82.js';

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

// ---- 1. Degree symbol ----------------------------------------------------------------------------

function runInsertDegree(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertDegreeEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-degree', null, res.sel)) return false;
  toast(app, 'Inserted ^{\\circ}.');
  return true;
}

function runCycleDegree(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleDegreeEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a degree sign such as ^{\\circ}, ^\\circ or \\degree.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-degree-at-caret', res.pos)) return false;
  toast(app, 'Degree: ' + res.from + ' → ' + res.to + (res.addedGensymb ? ' (added \\usepackage{gensymb})' : '') + '.');
  return true;
}

function runAuditDegree(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openDegreeAudit(app, ctx.f);
}

// ---- 2. Diagonal arrows --------------------------------------------------------------------------

function runInsertDiagArrow(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertDiagArrowEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-diagarrow', null, res.sel)) return false;
  toast(app, 'Inserted \\nearrow.');
  return true;
}

function runCycleDiagArrow(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleDiagArrowEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a diagonal arrow such as \\nearrow, \\searrow, \\swarrow or \\nwarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-diagarrow-at-caret', res.pos)) return false;
  toast(app, 'Diagonal arrow: ' + res.from + ' → ' + res.to + '.');
  return true;
}

function runAuditDiagArrow(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openDiagArrowAudit(app, ctx.f);
}

// ---- 3. Real & imaginary parts -------------------------------------------------------------------

function runInsertReIm(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertReImEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-real-part', null, res.sel)) return false;
  toast(app, 'Inserted \\Re.');
  return true;
}

function runCycleReIm(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleReImEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a real or imaginary part such as \\Re, \\Im, \\operatorname{Re} or \\mathrm{Im}.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-reim-at-caret', res.pos)) return false;
  toast(app, 'Real / imaginary part: ' + res.from + ' → ' + res.to + (res.addedAms ? ' (added \\usepackage{amsmath})' : '') + '.');
  return true;
}

function runAuditReIm(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openReImAudit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-degree', 'Insert Degree Symbol',
    'Insert ^{\\circ} at the caret (replacing the selection; in $...$ outside math)',
    ['Degree Sign Insert', 'Degrees Symbol Insert', 'Circ Degree Insert'], runInsertDegree),
  cmd('cycle-degree-at-caret', 'Cycle Degree Symbol at Caret',
    'Cycle the degree sign at the caret through ^{\\circ}, ^\\circ and \\degree (adds \\usepackage{gensymb} when needed)',
    ['Degree Sign Cycle', 'Degrees Style Cycle', 'Circ Degree Cycle'], runCycleDegree),
  cmd('audit-degree-notation', 'Audit Degree Notation',
    'Check math for a superscript letter o used as a degree sign, pasted Unicode °, and spelled-out "degree" / "degrees", with Jump buttons (read-only)',
    ['Superscript Letter Degree Check', 'Unicode Degree Check', 'Spelled Degree Check'], runAuditDegree),
  cmd('insert-diagarrow', 'Insert Northeast Arrow',
    'Insert \\nearrow at the caret (replacing the selection; in $...$ outside math)',
    ['Diagonal Arrow Insert', 'Northeast Diagonal Arrow Insert', 'Increasing Arrow Insert'], runInsertDiagArrow),
  cmd('cycle-diagarrow-at-caret', 'Cycle Diagonal Arrow at Caret',
    'Cycle the diagonal arrow at the caret through \\nearrow, \\searrow, \\swarrow and \\nwarrow',
    ['Diagonal Arrow Cycle', 'Diagonal Arrow Direction Cycle', 'Northeast Southeast Cycle'], runCycleDiagArrow),
  cmd('audit-diagarrow-notation', 'Audit Diagonal Arrow Notation',
    'Check math for pasted Unicode ↗ ↘ ↙ ↖ and spelled-out diagonal arrow names such as "nearrow" / "searrow", with Jump buttons (read-only)',
    ['Unicode Diagonal Arrow Check', 'Spelled Diagonal Arrow Check', 'Diagonal Arrow Consistency Check'], runAuditDiagArrow),
  cmd('insert-real-part', 'Insert Real Part',
    'Insert \\Re at the caret (replacing the selection; in $...$ outside math)',
    ['Real Part Symbol Insert', 'Complex Real Part Insert', 'Fraktur Real Part Insert'], runInsertReIm),
  cmd('cycle-reim-at-caret', 'Cycle Real / Imaginary Part at Caret',
    'Cycle the real or imaginary part at the caret through \\Re, \\operatorname{Re} and \\mathrm{Re} (or \\Im, \\operatorname{Im} and \\mathrm{Im}; adds \\usepackage{amsmath} when needed)',
    ['Real Part Style Cycle', 'Imaginary Part Style Cycle', 'Complex Part Operator Cycle'], runCycleReIm),
  cmd('audit-reim-notation', 'Audit Real & Imaginary Part Notation',
    'Check math for italic "Re" / "Im" used as an operator, pasted Unicode ℜ ℑ, and spelled-out "real part" / "imaginary part", with Jump buttons (read-only)',
    ['Italic Real Part Check', 'Unicode Imaginary Part Check', 'Spelled Real Part Check'], runAuditReIm),
]);

export const methods = {};
