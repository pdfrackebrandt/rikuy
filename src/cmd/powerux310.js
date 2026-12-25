// Power-user UI/UX wave 310 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. stmaryrd curly vee up arrow symbol notation ergonomics (src/ui/stmarycurlyveeuparrow310.js)
// 2. stmaryrd curly vee down arrow symbol notation ergonomics (src/ui/stmarycurlyveedownarrow310.js)
// 3. stmaryrd curly wedge up arrow symbol notation ergonomics (src/ui/stmarycurlywedgeuparrow310.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertstmarycurlyveeuparrow310Edits, cyclestmarycurlyveeuparrow310Edits, openstmarycurlyveeuparrow310Audit } from '../ui/stmarycurlyveeuparrow310.js';
import { insertstmarycurlyveedownarrow310Edits, cyclestmarycurlyveedownarrow310Edits, openstmarycurlyveedownarrow310Audit } from '../ui/stmarycurlyveedownarrow310.js';
import { insertStmarycurlywedgeuparrow310Edits, cycleStmarycurlywedgeuparrow310Edits, openStmarycurlywedgeuparrow310Audit } from '../ui/stmarycurlywedgeuparrow310.js';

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
















// ---- 1. Stmaryrd Curly Vee Up Arrow Symbol --------------------

function runInsertstmarycurlyveeuparrow310(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmarycurlyveeuparrow310Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-curly-vee-up-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\curlyveeuparrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmarycurlyveeuparrow310(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmarycurlyveeuparrow310Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd curly vee up arrow symbol such as \\curlyveeuparrow or \\curlyveedownarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-curly-vee-up-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Curly Vee Up Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmarycurlyveeuparrow310(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmarycurlyveeuparrow310Audit(app, ctx.f);
}


// ---- 2. Stmaryrd Curly Vee Down Arrow Symbol --------------------

function runInsertstmarycurlyveedownarrow310(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmarycurlyveedownarrow310Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-curly-vee-down-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\curlyveedownarrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmarycurlyveedownarrow310(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmarycurlyveedownarrow310Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd curly vee down arrow symbol such as \\curlyveedownarrow or \\curlyveeuparrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-curly-vee-down-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Curly Vee Down Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmarycurlyveedownarrow310(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmarycurlyveedownarrow310Audit(app, ctx.f);
}


// ---- 3. Stmaryrd Curly Wedge Up Arrow Symbol --------------------

function runInsertStmarycurlywedgeuparrow310(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertStmarycurlywedgeuparrow310Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-curly-wedge-up-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\curlywedgeuparrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleStmarycurlywedgeuparrow310(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleStmarycurlywedgeuparrow310Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd curly wedge up arrow symbol such as \\curlywedgeuparrow or \\curlywedgedownarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-curly-wedge-up-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Curly Wedge Up Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditStmarycurlywedgeuparrow310(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openStmarycurlywedgeuparrow310Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-stmaryrd-curly-vee-up-arrow-symbol', 'Insert Stmaryrd Curly Vee Up Arrow Symbol',
    'Insert \\curlyveeuparrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['curlyveeuparrow Insert', 'Stmaryrd Curly Vee Up Arrow Symbol Insert', 'curlyveeuparrow Insert'], runInsertstmarycurlyveeuparrow310),
  cmd('cycle-stmaryrd-curly-vee-up-arrow-symbol-at-caret', 'Cycle Stmaryrd Curly Vee Up Arrow Symbol at Caret',
    'Cycle the stmaryrd curly vee up arrow symbol at the caret between \\curlyveeuparrow and \\curlyveedownarrow (adds \\usepackage{amssymb} when needed)',
    ['curlyveeuparrow curlyveedownarrow Cycle', 'Stmaryrd Curly Vee Up Arrow Symbol Cycle', 'curlyveeuparrow Cycle'], runCyclestmarycurlyveeuparrow310),
  cmd('audit-stmaryrd-curly-vee-up-arrow-symbol-notation', 'Audit Stmaryrd Curly Vee Up Arrow Symbol Notation',
    'Check math for pasted Unicode ↑, and spelled-out "stmaryrd curly vee up arrow symbol" / "stmaryrd curly vee up arrow", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Curly Vee Up Arrow Symbol Check', 'Spelled Stmaryrd Curly Vee Up Arrow Symbol Check', 'curlyveeuparrow Check'], runAuditstmarycurlyveeuparrow310),
  cmd('insert-stmaryrd-curly-vee-down-arrow-symbol', 'Insert Stmaryrd Curly Vee Down Arrow Symbol',
    'Insert \\curlyveedownarrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['curlyveedownarrow Insert', 'Stmaryrd Curly Vee Down Arrow Symbol Insert', 'curlyveedownarrow Insert'], runInsertstmarycurlyveedownarrow310),
  cmd('cycle-stmaryrd-curly-vee-down-arrow-symbol-at-caret', 'Cycle Stmaryrd Curly Vee Down Arrow Symbol at Caret',
    'Cycle the stmaryrd curly vee down arrow symbol at the caret between \\curlyveedownarrow and \\curlyveeuparrow (adds \\usepackage{amssymb} when needed)',
    ['curlyveedownarrow curlyveeuparrow Cycle', 'Stmaryrd Curly Vee Down Arrow Symbol Cycle', 'curlyveedownarrow Cycle'], runCyclestmarycurlyveedownarrow310),
  cmd('audit-stmaryrd-curly-vee-down-arrow-symbol-notation', 'Audit Stmaryrd Curly Vee Down Arrow Symbol Notation',
    'Check math for pasted Unicode ↓, and spelled-out "stmaryrd curly vee down arrow symbol" / "stmaryrd curly vee down arrow", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Curly Vee Down Arrow Symbol Check', 'Spelled Stmaryrd Curly Vee Down Arrow Symbol Check', 'curlyveedownarrow Check'], runAuditstmarycurlyveedownarrow310),
  cmd('insert-stmaryrd-curly-wedge-up-arrow-symbol', 'Insert Stmaryrd Curly Wedge Up Arrow Symbol',
    'Insert \\curlywedgeuparrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['curlywedgeuparrow Insert', 'Stmaryrd Curly Wedge Up Arrow Symbol Insert', 'curlywedgeuparrow Insert'], runInsertStmarycurlywedgeuparrow310),
  cmd('cycle-stmaryrd-curly-wedge-up-arrow-symbol-at-caret', 'Cycle Stmaryrd Curly Wedge Up Arrow Symbol at Caret',
    'Cycle the stmaryrd curly wedge up arrow symbol at the caret between \\curlywedgeuparrow and \\curlywedgedownarrow (adds \\usepackage{amssymb} when needed)',
    ['curlywedgeuparrow curlywedgedownarrow Cycle', 'Stmaryrd Curly Wedge Up Arrow Symbol Cycle', 'curlywedgeuparrow Cycle'], runCycleStmarycurlywedgeuparrow310),
  cmd('audit-stmaryrd-curly-wedge-up-arrow-symbol-notation', 'Audit Stmaryrd Curly Wedge Up Arrow Symbol Notation',
    'Check math for pasted Unicode ↑, and spelled-out "stmaryrd curly wedge up arrow symbol" / "stmaryrd curly wedge up arrow", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Curly Wedge Up Arrow Symbol Check', 'Spelled Stmaryrd Curly Wedge Up Arrow Symbol Check', 'curlywedgeuparrow Check'], runAuditStmarycurlywedgeuparrow310),
]);

export const methods = {};
