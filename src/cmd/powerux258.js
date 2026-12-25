// Power-user UI/UX wave 258 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. math paragraph sign notation ergonomics (src/ui/mathparagraph258.js)
// 2. right guillemet notation ergonomics (src/ui/guillemotright258.js)
// 3. right single guillemet notation ergonomics (src/ui/guilsinglright258.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertMathparagraph258Edits, cycleMathparagraph258Edits, openMathparagraph258Audit } from '../ui/mathparagraph258.js';
import { insertGuillemotright258Edits, cycleGuillemotright258Edits, openGuillemotright258Audit } from '../ui/guillemotright258.js';
import { insertGuilsinglright258Edits, cycleGuilsinglright258Edits, openGuilsinglright258Audit } from '../ui/guilsinglright258.js';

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
















// ---- 1. Math Paragraph Sign --------------------

function runInsertMathparagraph258(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMathparagraph258Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-math-paragraph-sign', null, res.sel)) return false;
  toast(app, 'Inserted \\mathparagraph' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMathparagraph258(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMathparagraph258Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a math paragraph sign such as \\mathparagraph or \\textpilcrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-math-paragraph-sign-at-caret', res.pos)) return false;
  toast(app, 'Math Paragraph Sign: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMathparagraph258(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMathparagraph258Audit(app, ctx.f);
}


// ---- 2. Right Guillemet --------------------

function runInsertGuillemotright258(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertGuillemotright258Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-right-guillemet', null, res.sel)) return false;
  toast(app, 'Inserted \\guillemotright' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleGuillemotright258(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleGuillemotright258Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a right guillemet such as \\guillemotright or \\guillemotleft.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-right-guillemet-at-caret', res.pos)) return false;
  toast(app, 'Right Guillemet: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditGuillemotright258(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openGuillemotright258Audit(app, ctx.f);
}


// ---- 3. Right Single Guillemet --------------------

function runInsertGuilsinglright258(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertGuilsinglright258Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-right-single-guillemet', null, res.sel)) return false;
  toast(app, 'Inserted \\guilsinglright' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleGuilsinglright258(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleGuilsinglright258Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a right single guillemet such as \\guilsinglright or \\guilsinglleft.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-right-single-guillemet-at-caret', res.pos)) return false;
  toast(app, 'Right Single Guillemet: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditGuilsinglright258(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openGuilsinglright258Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-math-paragraph-sign', 'Insert Math Paragraph Sign',
    'Insert \\mathparagraph at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['mathparagraph Insert', 'Math Paragraph Sign Insert', 'mathparagraph Insert'], runInsertMathparagraph258),
  cmd('cycle-math-paragraph-sign-at-caret', 'Cycle Math Paragraph Sign at Caret',
    'Cycle the math paragraph sign at the caret between \\mathparagraph and \\textpilcrow (adds \\usepackage{amssymb} when needed)',
    ['mathparagraph textpilcrow Cycle', 'Math Paragraph Sign Cycle', 'mathparagraph Cycle'], runCycleMathparagraph258),
  cmd('audit-math-paragraph-sign-notation', 'Audit Math Paragraph Sign Notation',
    'Check math for pasted Unicode ¶, and spelled-out "math paragraph sign" / "math paragraph sign", with Jump buttons (read-only)',
    ['Unicode Math Paragraph Sign Check', 'Spelled Math Paragraph Sign Check', 'mathparagraph Check'], runAuditMathparagraph258),
  cmd('insert-right-guillemet', 'Insert Right Guillemet',
    'Insert \\guillemotright at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['guillemotright Insert', 'Right Guillemet Insert', 'guillemotright Insert'], runInsertGuillemotright258),
  cmd('cycle-right-guillemet-at-caret', 'Cycle Right Guillemet at Caret',
    'Cycle the right guillemet at the caret between \\guillemotright and \\guillemotleft (adds \\usepackage{amssymb} when needed)',
    ['guillemotright guillemotleft Cycle', 'Right Guillemet Cycle', 'guillemotright Cycle'], runCycleGuillemotright258),
  cmd('audit-right-guillemet-notation', 'Audit Right Guillemet Notation',
    'Check math for pasted Unicode », and spelled-out "right guillemet" / "right guillemet", with Jump buttons (read-only)',
    ['Unicode Right Guillemet Check', 'Spelled Right Guillemet Check', 'guillemotright Check'], runAuditGuillemotright258),
  cmd('insert-right-single-guillemet', 'Insert Right Single Guillemet',
    'Insert \\guilsinglright at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['guilsinglright Insert', 'Right Single Guillemet Insert', 'guilsinglright Insert'], runInsertGuilsinglright258),
  cmd('cycle-right-single-guillemet-at-caret', 'Cycle Right Single Guillemet at Caret',
    'Cycle the right single guillemet at the caret between \\guilsinglright and \\guilsinglleft (adds \\usepackage{amssymb} when needed)',
    ['guilsinglright guilsinglleft Cycle', 'Right Single Guillemet Cycle', 'guilsinglright Cycle'], runCycleGuilsinglright258),
  cmd('audit-right-single-guillemet-notation', 'Audit Right Single Guillemet Notation',
    'Check math for pasted Unicode ›, and spelled-out "right single guillemet" / "right single guillemet", with Jump buttons (read-only)',
    ['Unicode Right Single Guillemet Check', 'Spelled Right Single Guillemet Check', 'guilsinglright Check'], runAuditGuilsinglright258),
]);

export const methods = {};
