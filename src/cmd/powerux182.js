// Power-user UI/UX wave 182 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. pentagon symbol notation ergonomics (src/ui/pentagon182.js)
// 2. hexagon symbol notation ergonomics (src/ui/hexagon182.js)
// 3. half note symbol notation ergonomics (src/ui/halfnote182.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertPentagon182Edits, cyclePentagon182Edits, openPentagon182Audit } from '../ui/pentagon182.js';
import { insertHexagon182Edits, cycleHexagon182Edits, openHexagon182Audit } from '../ui/hexagon182.js';
import { insertHalfnote182Edits, cycleHalfnote182Edits, openHalfnote182Audit } from '../ui/halfnote182.js';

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
















// ---- 1. Pentagon Symbol --------------------

function runInsertPentagon182(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertPentagon182Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-pentagon-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\pentagon' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclePentagon182(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclePentagon182Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a pentagon symbol such as \\pentagon or \\hexagon.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-pentagon-symbol-at-caret', res.pos)) return false;
  toast(app, 'Pentagon Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditPentagon182(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openPentagon182Audit(app, ctx.f);
}


// ---- 2. Hexagon Symbol --------------------

function runInsertHexagon182(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertHexagon182Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-hexagon-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\hexagon' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleHexagon182(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleHexagon182Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a hexagon symbol such as \\hexagon or \\varhexagon.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-hexagon-symbol-at-caret', res.pos)) return false;
  toast(app, 'Hexagon Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditHexagon182(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openHexagon182Audit(app, ctx.f);
}


// ---- 3. Half Note Symbol --------------------

function runInsertHalfnote182(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertHalfnote182Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-half-note-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\halfnote' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleHalfnote182(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleHalfnote182Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an half note symbol such as \\halfnote or \\fullnote.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-half-note-symbol-at-caret', res.pos)) return false;
  toast(app, 'Half Note Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditHalfnote182(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openHalfnote182Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-pentagon-symbol', 'Insert Pentagon Symbol',
    'Insert \\pentagon at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['pentagon Insert', 'Pentagon Symbol Insert', 'pentagon Insert'], runInsertPentagon182),
  cmd('cycle-pentagon-symbol-at-caret', 'Cycle Pentagon Symbol at Caret',
    'Cycle the pentagon symbol at the caret between \\pentagon and \\hexagon (adds \\usepackage{amssymb} when needed)',
    ['pentagon hexagon Cycle', 'Pentagon Symbol Cycle', 'pentagon Cycle'], runCyclePentagon182),
  cmd('audit-pentagon-symbol-notation', 'Audit Pentagon Symbol Notation',
    'Check math for pasted Unicode ⬠, and spelled-out "pentagon symbol" / "pentagon", with Jump buttons (read-only)',
    ['Unicode Pentagon Symbol Check', 'Spelled Pentagon Symbol Check', 'pentagon Check'], runAuditPentagon182),
  cmd('insert-hexagon-symbol', 'Insert Hexagon Symbol',
    'Insert \\hexagon at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['hexagon Insert', 'Hexagon Symbol Insert', 'hexagon Insert'], runInsertHexagon182),
  cmd('cycle-hexagon-symbol-at-caret', 'Cycle Hexagon Symbol at Caret',
    'Cycle the hexagon symbol at the caret between \\hexagon and \\varhexagon (adds \\usepackage{amssymb} when needed)',
    ['hexagon varhexagon Cycle', 'Hexagon Symbol Cycle', 'hexagon Cycle'], runCycleHexagon182),
  cmd('audit-hexagon-symbol-notation', 'Audit Hexagon Symbol Notation',
    'Check math for pasted Unicode ⬡, and spelled-out "hexagon symbol" / "hexagon", with Jump buttons (read-only)',
    ['Unicode Hexagon Symbol Check', 'Spelled Hexagon Symbol Check', 'hexagon Check'], runAuditHexagon182),
  cmd('insert-half-note-symbol', 'Insert Half Note Symbol',
    'Insert \\halfnote at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['halfnote Insert', 'Half Note Symbol Insert', 'halfnote Insert'], runInsertHalfnote182),
  cmd('cycle-half-note-symbol-at-caret', 'Cycle Half Note Symbol at Caret',
    'Cycle the half note symbol at the caret between \\halfnote and \\fullnote (adds \\usepackage{amssymb} when needed)',
    ['halfnote fullnote Cycle', 'Half Note Symbol Cycle', 'halfnote Cycle'], runCycleHalfnote182),
  cmd('audit-half-note-symbol-notation', 'Audit Half Note Symbol Notation',
    'Check math for pasted Unicode 𝅗𝅥, and spelled-out "half note symbol" / "half note", with Jump buttons (read-only)',
    ['Unicode Half Note Symbol Check', 'Spelled Half Note Symbol Check', 'halfnote Check'], runAuditHalfnote182),
]);

export const methods = {};
