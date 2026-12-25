// Power-user UI/UX wave 202 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. marvosym wash synthetics symbol notation ergonomics (src/ui/washsynthetics202.js)
// 2. marvosym wash wool symbol notation ergonomics (src/ui/washwool202.js)
// 3. marvosym no ironing symbol notation ergonomics (src/ui/noironing202.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertWashsynthetics202Edits, cycleWashsynthetics202Edits, openWashsynthetics202Audit } from '../ui/washsynthetics202.js';
import { insertWashwool202Edits, cycleWashwool202Edits, openWashwool202Audit } from '../ui/washwool202.js';
import { insertNoironing202Edits, cycleNoironing202Edits, openNoironing202Audit } from '../ui/noironing202.js';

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
















// ---- 1. Marvosym Wash Synthetics Symbol --------------------

function runInsertWashsynthetics202(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWashsynthetics202Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-wash-synthetics-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\WashSynthetics' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWashsynthetics202(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWashsynthetics202Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym wash synthetics symbol such as \\WashSynthetics or \\WashCotton.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-wash-synthetics-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Wash Synthetics Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWashsynthetics202(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWashsynthetics202Audit(app, ctx.f);
}


// ---- 2. Marvosym Wash Wool Symbol --------------------

function runInsertWashwool202(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWashwool202Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-wash-wool-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\WashWool' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWashwool202(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWashwool202Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym wash wool symbol such as \\WashWool or \\HandWash.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-wash-wool-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Wash Wool Symbol: ' + res.from + ' 🐑 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWashwool202(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWashwool202Audit(app, ctx.f);
}


// ---- 3. Marvosym No Ironing Symbol --------------------

function runInsertNoironing202(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertNoironing202Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-no-ironing-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\NoIroning' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleNoironing202(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleNoironing202Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym no ironing symbol such as \\NoIroning or \\Ironing.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-no-ironing-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym No Ironing Symbol: ' + res.from + ' 👔 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditNoironing202(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openNoironing202Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-marvosym-wash-synthetics-symbol', 'Insert Marvosym Wash Synthetics Symbol',
    'Insert \\WashSynthetics at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['WashSynthetics Insert', 'Marvosym Wash Synthetics Symbol Insert', 'WashSynthetics Insert'], runInsertWashsynthetics202),
  cmd('cycle-marvosym-wash-synthetics-symbol-at-caret', 'Cycle Marvosym Wash Synthetics Symbol at Caret',
    'Cycle the marvosym wash synthetics symbol at the caret between \\WashSynthetics and \\WashCotton (adds \\usepackage{amssymb} when needed)',
    ['WashSynthetics WashCotton Cycle', 'Marvosym Wash Synthetics Symbol Cycle', 'WashSynthetics Cycle'], runCycleWashsynthetics202),
  cmd('audit-marvosym-wash-synthetics-symbol-notation', 'Audit Marvosym Wash Synthetics Symbol Notation',
    'Check math for pasted Unicode 🧶, and spelled-out "marvosym wash synthetics symbol" / "marvosym wash synthetics", with Jump buttons (read-only)',
    ['Unicode Marvosym Wash Synthetics Symbol Check', 'Spelled Marvosym Wash Synthetics Symbol Check', 'WashSynthetics Check'], runAuditWashsynthetics202),
  cmd('insert-marvosym-wash-wool-symbol', 'Insert Marvosym Wash Wool Symbol',
    'Insert \\WashWool at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['WashWool Insert', 'Marvosym Wash Wool Symbol Insert', 'WashWool Insert'], runInsertWashwool202),
  cmd('cycle-marvosym-wash-wool-symbol-at-caret', 'Cycle Marvosym Wash Wool Symbol at Caret',
    'Cycle the marvosym wash wool symbol at the caret between \\WashWool and \\HandWash (adds \\usepackage{amssymb} when needed)',
    ['WashWool HandWash Cycle', 'Marvosym Wash Wool Symbol Cycle', 'WashWool Cycle'], runCycleWashwool202),
  cmd('audit-marvosym-wash-wool-symbol-notation', 'Audit Marvosym Wash Wool Symbol Notation',
    'Check math for pasted Unicode 🐑, and spelled-out "marvosym wash wool symbol" / "marvosym wash wool", with Jump buttons (read-only)',
    ['Unicode Marvosym Wash Wool Symbol Check', 'Spelled Marvosym Wash Wool Symbol Check', 'WashWool Check'], runAuditWashwool202),
  cmd('insert-marvosym-no-ironing-symbol', 'Insert Marvosym No Ironing Symbol',
    'Insert \\NoIroning at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['NoIroning Insert', 'Marvosym No Ironing Symbol Insert', 'NoIroning Insert'], runInsertNoironing202),
  cmd('cycle-marvosym-no-ironing-symbol-at-caret', 'Cycle Marvosym No Ironing Symbol at Caret',
    'Cycle the marvosym no ironing symbol at the caret between \\NoIroning and \\Ironing (adds \\usepackage{amssymb} when needed)',
    ['NoIroning Ironing Cycle', 'Marvosym No Ironing Symbol Cycle', 'NoIroning Cycle'], runCycleNoironing202),
  cmd('audit-marvosym-no-ironing-symbol-notation', 'Audit Marvosym No Ironing Symbol Notation',
    'Check math for pasted Unicode 👔, and spelled-out "marvosym no ironing symbol" / "marvosym no ironing", with Jump buttons (read-only)',
    ['Unicode Marvosym No Ironing Symbol Check', 'Spelled Marvosym No Ironing Symbol Check', 'NoIroning Check'], runAuditNoironing202),
]);

export const methods = {};
