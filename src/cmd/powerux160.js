// Power-user UI/UX wave 160 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. fixed bearing symbol notation ergonomics (src/ui/fixedbearing160.js)
// 2. no chemical cleaning symbol notation ergonomics (src/ui/nochemcleaning160.js)
// 3. packing waste symbol notation ergonomics (src/ui/packingwaste160.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertFixedbearing160Edits, cycleFixedbearing160Edits, openFixedbearing160Audit } from '../ui/fixedbearing160.js';
import { insertNochemcleaning160Edits, cycleNochemcleaning160Edits, openNochemcleaning160Audit } from '../ui/nochemcleaning160.js';
import { insertPackingwaste160Edits, cyclePackingwaste160Edits, openPackingwaste160Audit } from '../ui/packingwaste160.js';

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
















// ---- 1. Fixed Bearing Symbol --------------------

function runInsertFixedbearing160(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertFixedbearing160Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-fixed-bearing-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\FixedBearing' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleFixedbearing160(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleFixedbearing160Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an fixed bearing symbol such as \\FixedBearing or \\LooseBearing.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-fixed-bearing-symbol-at-caret', res.pos)) return false;
  toast(app, 'Fixed Bearing Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditFixedbearing160(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openFixedbearing160Audit(app, ctx.f);
}


// ---- 2. No Chemical Cleaning Symbol --------------------

function runInsertNochemcleaning160(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertNochemcleaning160Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-no-chemical-cleaning-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\NoChemicalCleaning' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleNochemcleaning160(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleNochemcleaning160Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a no chemical cleaning symbol such as \\NoChemicalCleaning or \\CleaningFF.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-no-chemical-cleaning-symbol-at-caret', res.pos)) return false;
  toast(app, 'No Chemical Cleaning Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditNochemcleaning160(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openNochemcleaning160Audit(app, ctx.f);
}


// ---- 3. Packing Waste Symbol --------------------

function runInsertPackingwaste160(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertPackingwaste160Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-packing-waste-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\PackingWaste' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclePackingwaste160(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclePackingwaste160Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a packing waste symbol such as \\PackingWaste or \\Pickup.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-packing-waste-symbol-at-caret', res.pos)) return false;
  toast(app, 'Packing Waste Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditPackingwaste160(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openPackingwaste160Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-fixed-bearing-symbol', 'Insert Fixed Bearing Symbol',
    'Insert \\FixedBearing at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['FixedBearing Insert', 'Fixed Bearing Symbol Insert', 'FixedBearing Insert'], runInsertFixedbearing160),
  cmd('cycle-fixed-bearing-symbol-at-caret', 'Cycle Fixed Bearing Symbol at Caret',
    'Cycle the fixed bearing symbol at the caret between \\FixedBearing and \\LooseBearing (adds \\usepackage{amssymb} when needed)',
    ['FixedBearing LooseBearing Cycle', 'Fixed Bearing Symbol Cycle', 'FixedBearing Cycle'], runCycleFixedbearing160),
  cmd('audit-fixed-bearing-symbol-notation', 'Audit Fixed Bearing Symbol Notation',
    'Check math for pasted Unicode ⚓, and spelled-out "fixed bearing symbol" / "fixed bearing", with Jump buttons (read-only)',
    ['Unicode Fixed Bearing Symbol Check', 'Spelled Fixed Bearing Symbol Check', 'FixedBearing Check'], runAuditFixedbearing160),
  cmd('insert-no-chemical-cleaning-symbol', 'Insert No Chemical Cleaning Symbol',
    'Insert \\NoChemicalCleaning at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['NoChemicalCleaning Insert', 'No Chemical Cleaning Symbol Insert', 'NoChemicalCleaning Insert'], runInsertNochemcleaning160),
  cmd('cycle-no-chemical-cleaning-symbol-at-caret', 'Cycle No Chemical Cleaning Symbol at Caret',
    'Cycle the no chemical cleaning symbol at the caret between \\NoChemicalCleaning and \\CleaningFF (adds \\usepackage{amssymb} when needed)',
    ['NoChemicalCleaning CleaningFF Cycle', 'No Chemical Cleaning Symbol Cycle', 'NoChemicalCleaning Cycle'], runCycleNochemcleaning160),
  cmd('audit-no-chemical-cleaning-symbol-notation', 'Audit No Chemical Cleaning Symbol Notation',
    'Check math for pasted Unicode Ⓕ, and spelled-out "no chemical cleaning symbol" / "no chemical cleaning", with Jump buttons (read-only)',
    ['Unicode No Chemical Cleaning Symbol Check', 'Spelled No Chemical Cleaning Symbol Check', 'NoChemicalCleaning Check'], runAuditNochemcleaning160),
  cmd('insert-packing-waste-symbol', 'Insert Packing Waste Symbol',
    'Insert \\PackingWaste at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['PackingWaste Insert', 'Packing Waste Symbol Insert', 'PackingWaste Insert'], runInsertPackingwaste160),
  cmd('cycle-packing-waste-symbol-at-caret', 'Cycle Packing Waste Symbol at Caret',
    'Cycle the packing waste symbol at the caret between \\PackingWaste and \\Pickup (adds \\usepackage{amssymb} when needed)',
    ['PackingWaste Pickup Cycle', 'Packing Waste Symbol Cycle', 'PackingWaste Cycle'], runCyclePackingwaste160),
  cmd('audit-packing-waste-symbol-notation', 'Audit Packing Waste Symbol Notation',
    'Check math for pasted Unicode 🚮, and spelled-out "packing waste symbol" / "packing waste", with Jump buttons (read-only)',
    ['Unicode Packing Waste Symbol Check', 'Spelled Packing Waste Symbol Check', 'PackingWaste Check'], runAuditPackingwaste160),
]);

export const methods = {};
