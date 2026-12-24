// Power-user UI/UX wave 135 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Lightning symbol notation ergonomics (src/ui/lightning135.js)
// 2. Checked symbol notation ergonomics (src/ui/checked135.js)
// 3. Yen symbol notation ergonomics (src/ui/yen135.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertLightning135Edits, cycleLightning135Edits, openLightning135Audit } from '../ui/lightning135.js';
import { insertChecked135Edits, cycleChecked135Edits, openChecked135Audit } from '../ui/checked135.js';
import { insertYen135Edits, cycleYen135Edits, openYen135Audit } from '../ui/yen135.js';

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
















// ---- 1. Lightning Symbol --------------------

function runInsertLightning135(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLightning135Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-lightning-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\lightning' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLightning135(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLightning135Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a lightning symbol such as \\lightning or \\Lightning.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-lightning-symbol-at-caret', res.pos)) return false;
  toast(app, 'Lightning Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLightning135(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLightning135Audit(app, ctx.f);
}


// ---- 2. Checked Symbol --------------------

function runInsertChecked135(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertChecked135Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-checked-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\checked' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleChecked135(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleChecked135Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a checked symbol such as \\checked or \\checkmark.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-checked-symbol-at-caret', res.pos)) return false;
  toast(app, 'Checked Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditChecked135(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openChecked135Audit(app, ctx.f);
}


// ---- 3. Yen Symbol --------------------

function runInsertYen135(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertYen135Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-yen-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\yen' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleYen135(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleYen135Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a yen symbol such as \\yen or \\textyen.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-yen-symbol-at-caret', res.pos)) return false;
  toast(app, 'Yen Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditYen135(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openYen135Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-lightning-symbol', 'Insert Lightning Symbol',
    'Insert \\lightning at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Lightning Insert', 'Lightning Symbol Insert', 'Lightning Bolt Insert'], runInsertLightning135),
  cmd('cycle-lightning-symbol-at-caret', 'Cycle Lightning Symbol at Caret',
    'Cycle the lightning symbol at the caret between \\lightning and \\Lightning (adds \\usepackage{amssymb} when needed)',
    ['Lightning Capital Cycle', 'Lightning Symbol Cycle', 'Lightning Bolt Cycle'], runCycleLightning135),
  cmd('audit-lightning-symbol-notation', 'Audit Lightning Symbol Notation',
    'Check math for pasted Unicode ⚡, and spelled-out "lightning" / "lightning symbol" / "lightning bolt", with Jump buttons (read-only)',
    ['Unicode Lightning Symbol Check', 'Spelled Lightning Symbol Check', 'Lightning Check'], runAuditLightning135),
  cmd('insert-checked-symbol', 'Insert Checked Symbol',
    'Insert \\checked at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Checked Insert', 'Checked Symbol Insert', 'Wasysym Check Insert'], runInsertChecked135),
  cmd('cycle-checked-symbol-at-caret', 'Cycle Checked Symbol at Caret',
    'Cycle the checked symbol at the caret between \\checked and \\checkmark (adds \\usepackage{amssymb} when needed)',
    ['Checked Checkmark Cycle', 'Checked Symbol Cycle', 'Wasysym Check Cycle'], runCycleChecked135),
  cmd('audit-checked-symbol-notation', 'Audit Checked Symbol Notation',
    'Check math for pasted Unicode ✓, and spelled-out "checked" / "checked symbol" / "wasysym check", with Jump buttons (read-only)',
    ['Unicode Checked Symbol Check', 'Spelled Checked Symbol Check', 'Checked Check'], runAuditChecked135),
  cmd('insert-yen-symbol', 'Insert Yen Symbol',
    'Insert \\yen at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Yen Insert', 'Yen Symbol Insert', 'Yen Sign Insert'], runInsertYen135),
  cmd('cycle-yen-symbol-at-caret', 'Cycle Yen Symbol at Caret',
    'Cycle the yen symbol at the caret between \\yen and \\textyen (adds \\usepackage{amssymb} when needed)',
    ['Yen Textyen Cycle', 'Yen Symbol Cycle', 'Yen Sign Cycle'], runCycleYen135),
  cmd('audit-yen-symbol-notation', 'Audit Yen Symbol Notation',
    'Check math for pasted Unicode ¥, and spelled-out "yen" / "yen symbol" / "yen sign", with Jump buttons (read-only)',
    ['Unicode Yen Symbol Check', 'Spelled Yen Symbol Check', 'Yen Check'], runAuditYen135),
]);

export const methods = {};
