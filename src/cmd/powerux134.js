// Power-user UI/UX wave 134 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Double contour integral notation ergonomics (src/ui/varoiint134.js)
// 2. Big square cap notation ergonomics (src/ui/bigsqcap134.js)
// 3. Clockwise contour integral notation ergonomics (src/ui/ointclockwise134.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertVaroiint134Edits, cycleVaroiint134Edits, openVaroiint134Audit } from '../ui/varoiint134.js';
import { insertBigsqcap134Edits, cycleBigsqcap134Edits, openBigsqcap134Audit } from '../ui/bigsqcap134.js';
import { insertOintclockwise134Edits, cycleOintclockwise134Edits, openOintclockwise134Audit } from '../ui/ointclockwise134.js';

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
















// ---- 1. Double Contour Integral --------------------

function runInsertVaroiint134(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertVaroiint134Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-double-contour-integral', null, res.sel)) return false;
  toast(app, 'Inserted \\varoiint' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleVaroiint134(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleVaroiint134Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a double contour integral such as \\varoiint or \\oiint.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-double-contour-integral-at-caret', res.pos)) return false;
  toast(app, 'Double Contour Integral: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditVaroiint134(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openVaroiint134Audit(app, ctx.f);
}


// ---- 2. Big Square Cap --------------------

function runInsertBigsqcap134(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertBigsqcap134Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-big-square-cap', null, res.sel)) return false;
  toast(app, 'Inserted \\bigsqcap' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleBigsqcap134(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleBigsqcap134Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a big square cap such as \\bigsqcap or \\sqcap.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-big-square-cap-at-caret', res.pos)) return false;
  toast(app, 'Big Square Cap: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditBigsqcap134(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openBigsqcap134Audit(app, ctx.f);
}


// ---- 3. Clockwise Contour Integral --------------------

function runInsertOintclockwise134(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertOintclockwise134Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-clockwise-contour-integral', null, res.sel)) return false;
  toast(app, 'Inserted \\ointclockwise' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleOintclockwise134(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleOintclockwise134Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a clockwise contour integral such as \\ointclockwise or \\ointctrclockwise.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-clockwise-contour-integral-at-caret', res.pos)) return false;
  toast(app, 'Clockwise Contour Integral: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditOintclockwise134(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openOintclockwise134Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-double-contour-integral', 'Insert Double Contour Integral',
    'Insert \\varoiint at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Varoiint Insert', 'Double Contour Integral Insert', 'Clockwise Double Integral Insert'], runInsertVaroiint134),
  cmd('cycle-double-contour-integral-at-caret', 'Cycle Double Contour Integral at Caret',
    'Cycle the double contour integral at the caret between \\varoiint and \\oiint (adds \\usepackage{amssymb} when needed)',
    ['Varoiint Oiint Cycle', 'Double Contour Integral Cycle', 'Clockwise Double Integral Cycle'], runCycleVaroiint134),
  cmd('audit-double-contour-integral-notation', 'Audit Double Contour Integral Notation',
    'Check math for pasted Unicode ∯, and spelled-out "varoiint" / "double contour integral" / "clockwise double integral", with Jump buttons (read-only)',
    ['Unicode Double Contour Integral Check', 'Spelled Double Contour Integral Check', 'Varoiint Check'], runAuditVaroiint134),
  cmd('insert-big-square-cap', 'Insert Big Square Cap',
    'Insert \\bigsqcap at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Bigsqcap Insert', 'Big Square Cap Insert', 'Big Square Intersection Insert'], runInsertBigsqcap134),
  cmd('cycle-big-square-cap-at-caret', 'Cycle Big Square Cap at Caret',
    'Cycle the big square cap at the caret between \\bigsqcap and \\sqcap (adds \\usepackage{amssymb} when needed)',
    ['Bigsqcap Sqcap Cycle', 'Big Square Cap Cycle', 'Big Square Intersection Cycle'], runCycleBigsqcap134),
  cmd('audit-big-square-cap-notation', 'Audit Big Square Cap Notation',
    'Check math for pasted Unicode ⨅, and spelled-out "bigsqcap" / "big square cap" / "big square intersection", with Jump buttons (read-only)',
    ['Unicode Big Square Cap Check', 'Spelled Big Square Cap Check', 'Bigsqcap Check'], runAuditBigsqcap134),
  cmd('insert-clockwise-contour-integral', 'Insert Clockwise Contour Integral',
    'Insert \\ointclockwise at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Ointclockwise Insert', 'Clockwise Contour Integral Insert', 'Clockwise Oint Insert'], runInsertOintclockwise134),
  cmd('cycle-clockwise-contour-integral-at-caret', 'Cycle Clockwise Contour Integral at Caret',
    'Cycle the clockwise contour integral at the caret between \\ointclockwise and \\ointctrclockwise (adds \\usepackage{amssymb} when needed)',
    ['Ointclockwise Ointctrclockwise Cycle', 'Clockwise Contour Integral Cycle', 'Clockwise Oint Cycle'], runCycleOintclockwise134),
  cmd('audit-clockwise-contour-integral-notation', 'Audit Clockwise Contour Integral Notation',
    'Check math for pasted Unicode ∲, and spelled-out "ointclockwise" / "clockwise contour integral" / "clockwise oint", with Jump buttons (read-only)',
    ['Unicode Clockwise Contour Integral Check', 'Spelled Clockwise Contour Integral Check', 'Ointclockwise Check'], runAuditOintclockwise134),
]);

export const methods = {};
