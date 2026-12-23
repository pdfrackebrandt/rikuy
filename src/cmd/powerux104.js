// Power-user UI/UX wave 104 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. H-slash symbol notation ergonomics (src/ui/hslash104.js)
// 2. Mho symbol notation ergonomics (src/ui/mho104.js)
// 3. Eth symbol notation ergonomics (src/ui/eth104.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertHslash104Edits, cycleHslash104Edits, openHslash104Audit } from '../ui/hslash104.js';
import { insertMho104Edits, cycleMho104Edits, openMho104Audit } from '../ui/mho104.js';
import { insertEth104Edits, cycleEth104Edits, openEth104Audit } from '../ui/eth104.js';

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


// ---- 1. H-Slash symbols --------------------

function runInsertHslash104(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertHslash104Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-hslash-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\hslash' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleHslash104(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleHslash104Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an h-slash symbol such as \\hslash or \\hbar.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-hslash-symbol-at-caret', res.pos)) return false;
  toast(app, 'H-Slash: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditHslash104(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openHslash104Audit(app, ctx.f);
}

// ---- 2. Mho symbols --------------------

function runInsertMho104(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMho104Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-mho-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\mho' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMho104(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMho104Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a mho symbol such as \\mho or \\Omega.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-mho-symbol-at-caret', res.pos)) return false;
  toast(app, 'Mho: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMho104(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMho104Audit(app, ctx.f);
}

// ---- 3. Eth symbols --------------------

function runInsertEth104(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertEth104Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-eth-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\eth' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleEth104(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleEth104Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an eth symbol such as \\eth or \\partial.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-eth-symbol-at-caret', res.pos)) return false;
  toast(app, 'Eth: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditEth104(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openEth104Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-hslash-symbol', 'Insert H-Slash Symbol',
    'Insert \\hslash at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Hslash Insert', 'Planck Constant Insert', 'H Stroke Symbol Insert'], runInsertHslash104),
  cmd('cycle-hslash-symbol-at-caret', 'Cycle H-Slash Symbol at Caret',
    'Cycle the h-slash symbol at the caret between \\hslash and \\hbar (adds \\usepackage{amssymb} when needed)',
    ['Hslash Hbar Cycle', 'Hbar Hslash Cycle', 'Planck Constant Cycle'], runCycleHslash104),
  cmd('audit-hslash-symbol-notation', 'Audit H-Slash Symbol Notation',
    'Check math for pasted Unicode ℏ, and spelled-out "hslash" / "h bar" / "hbar", with Jump buttons (read-only)',
    ['Unicode Hslash Check', 'Spelled Hslash Check', 'H Bar Notation Check'], runAuditHslash104),
  cmd('insert-mho-symbol', 'Insert Mho Symbol',
    'Insert \\mho at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Mho Insert', 'Inverted Ohm Insert', 'Conductance Symbol Insert'], runInsertMho104),
  cmd('cycle-mho-symbol-at-caret', 'Cycle Mho Symbol at Caret',
    'Cycle the mho symbol at the caret between \\mho and \\Omega (adds \\usepackage{amssymb} when needed)',
    ['Mho Omega Cycle', 'Omega Mho Cycle', 'Inverted Ohm Cycle'], runCycleMho104),
  cmd('audit-mho-symbol-notation', 'Audit Mho Symbol Notation',
    'Check math for pasted Unicode ℧, and spelled-out "mho", with Jump buttons (read-only)',
    ['Unicode Mho Check', 'Spelled Mho Check', 'Inverted Ohm Check'], runAuditMho104),
  cmd('insert-eth-symbol', 'Insert Eth Symbol',
    'Insert \\eth at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Eth Insert', 'Crossed D Insert', 'Eth Letter Insert'], runInsertEth104),
  cmd('cycle-eth-symbol-at-caret', 'Cycle Eth Symbol at Caret',
    'Cycle the eth symbol at the caret between \\eth and \\partial (adds \\usepackage{amssymb} when needed)',
    ['Eth Partial Cycle', 'Partial Eth Cycle', 'Crossed D Cycle'], runCycleEth104),
  cmd('audit-eth-symbol-notation', 'Audit Eth Symbol Notation',
    'Check math for pasted Unicode ð, and spelled-out "eth", with Jump buttons (read-only)',
    ['Unicode Eth Check', 'Spelled Eth Check', 'Crossed D Check'], runAuditEth104),
]);

export const methods = {};
