// Power-user UI/UX wave 209 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. marvosym no tumbler symbol notation ergonomics (src/ui/notumbler209.js)
// 2. marvosym cleaning a symbol notation ergonomics (src/ui/cleaninga209.js)
// 3. marvosym bse free symbol notation ergonomics (src/ui/bsefree209.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertNotumbler209Edits, cycleNotumbler209Edits, openNotumbler209Audit } from '../ui/notumbler209.js';
import { insertCleaninga209Edits, cycleCleaninga209Edits, openCleaninga209Audit } from '../ui/cleaninga209.js';
import { insertBsefree209Edits, cycleBsefree209Edits, openBsefree209Audit } from '../ui/bsefree209.js';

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
















// ---- 1. Marvosym No Tumbler Symbol --------------------

function runInsertNotumbler209(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertNotumbler209Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-no-tumbler-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\NoTumbler' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleNotumbler209(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleNotumbler209Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym no tumbler symbol such as \\NoTumbler or \\Tumbler.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-no-tumbler-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym No Tumbler Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditNotumbler209(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openNotumbler209Audit(app, ctx.f);
}


// ---- 2. Marvosym Cleaning A Symbol --------------------

function runInsertCleaninga209(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertCleaninga209Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-cleaning-a-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\CleaningA' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleCleaninga209(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleCleaninga209Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym cleaning a symbol such as \\CleaningA or \\CleaningP.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-cleaning-a-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Cleaning A Symbol: ' + res.from + ' 🅐 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditCleaninga209(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openCleaninga209Audit(app, ctx.f);
}


// ---- 3. Marvosym BSE Free Symbol --------------------

function runInsertBsefree209(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertBsefree209Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-bse-free-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\BSEFree' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleBsefree209(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleBsefree209Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym bse free symbol such as \\BSEFree or \\BSEfree.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-bse-free-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym BSE Free Symbol: ' + res.from + ' 🐄 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditBsefree209(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openBsefree209Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-marvosym-no-tumbler-symbol', 'Insert Marvosym No Tumbler Symbol',
    'Insert \\NoTumbler at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['NoTumbler Insert', 'Marvosym No Tumbler Symbol Insert', 'NoTumbler Insert'], runInsertNotumbler209),
  cmd('cycle-marvosym-no-tumbler-symbol-at-caret', 'Cycle Marvosym No Tumbler Symbol at Caret',
    'Cycle the marvosym no tumbler symbol at the caret between \\NoTumbler and \\Tumbler (adds \\usepackage{amssymb} when needed)',
    ['NoTumbler Tumbler Cycle', 'Marvosym No Tumbler Symbol Cycle', 'NoTumbler Cycle'], runCycleNotumbler209),
  cmd('audit-marvosym-no-tumbler-symbol-notation', 'Audit Marvosym No Tumbler Symbol Notation',
    'Check math for pasted Unicode 🌀, and spelled-out "marvosym no tumbler symbol" / "marvosym no tumbler", with Jump buttons (read-only)',
    ['Unicode Marvosym No Tumbler Symbol Check', 'Spelled Marvosym No Tumbler Symbol Check', 'NoTumbler Check'], runAuditNotumbler209),
  cmd('insert-marvosym-cleaning-a-symbol', 'Insert Marvosym Cleaning A Symbol',
    'Insert \\CleaningA at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['CleaningA Insert', 'Marvosym Cleaning A Symbol Insert', 'CleaningA Insert'], runInsertCleaninga209),
  cmd('cycle-marvosym-cleaning-a-symbol-at-caret', 'Cycle Marvosym Cleaning A Symbol at Caret',
    'Cycle the marvosym cleaning a symbol at the caret between \\CleaningA and \\CleaningP (adds \\usepackage{amssymb} when needed)',
    ['CleaningA CleaningP Cycle', 'Marvosym Cleaning A Symbol Cycle', 'CleaningA Cycle'], runCycleCleaninga209),
  cmd('audit-marvosym-cleaning-a-symbol-notation', 'Audit Marvosym Cleaning A Symbol Notation',
    'Check math for pasted Unicode 🅐, and spelled-out "marvosym cleaning a symbol" / "marvosym cleaning a", with Jump buttons (read-only)',
    ['Unicode Marvosym Cleaning A Symbol Check', 'Spelled Marvosym Cleaning A Symbol Check', 'CleaningA Check'], runAuditCleaninga209),
  cmd('insert-marvosym-bse-free-symbol', 'Insert Marvosym BSE Free Symbol',
    'Insert \\BSEFree at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['BSEFree Insert', 'Marvosym BSE Free Symbol Insert', 'BSEFree Insert'], runInsertBsefree209),
  cmd('cycle-marvosym-bse-free-symbol-at-caret', 'Cycle Marvosym BSE Free Symbol at Caret',
    'Cycle the marvosym bse free symbol at the caret between \\BSEFree and \\BSEfree (adds \\usepackage{amssymb} when needed)',
    ['BSEFree BSEfree Cycle', 'Marvosym BSE Free Symbol Cycle', 'BSEFree Cycle'], runCycleBsefree209),
  cmd('audit-marvosym-bse-free-symbol-notation', 'Audit Marvosym BSE Free Symbol Notation',
    'Check math for pasted Unicode 🐄, and spelled-out "marvosym bse free symbol" / "marvosym bse free", with Jump buttons (read-only)',
    ['Unicode Marvosym BSE Free Symbol Check', 'Spelled Marvosym BSE Free Symbol Check', 'BSEFree Check'], runAuditBsefree209),
]);

export const methods = {};
