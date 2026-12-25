// Power-user UI/UX wave 225 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. marvosym florin symbol notation ergonomics (src/ui/mvflorin225.js)
// 2. marvosym cleaning pp symbol notation ergonomics (src/ui/cleaningpp225.js)
// 3. wasy propto symbol notation ergonomics (src/ui/wasypropto225.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertMvflorin225Edits, cycleMvflorin225Edits, openMvflorin225Audit } from '../ui/mvflorin225.js';
import { insertCleaningpp225Edits, cycleCleaningpp225Edits, openCleaningpp225Audit } from '../ui/cleaningpp225.js';
import { insertWasypropto225Edits, cycleWasypropto225Edits, openWasypropto225Audit } from '../ui/wasypropto225.js';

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
















// ---- 1. Marvosym Florin Symbol --------------------

function runInsertMvflorin225(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMvflorin225Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-florin-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Florin' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMvflorin225(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMvflorin225Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym florin symbol such as \\Florin or \\textflorin.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-florin-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Florin Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMvflorin225(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMvflorin225Audit(app, ctx.f);
}


// ---- 2. Marvosym Cleaning PP Symbol --------------------

function runInsertCleaningpp225(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertCleaningpp225Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-cleaning-pp-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\CleaningPP' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleCleaningpp225(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleCleaningpp225Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym cleaning pp symbol such as \\CleaningPP or \\CleaningP.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-cleaning-pp-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Cleaning PP Symbol: ' + res.from + ' Ⓟ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditCleaningpp225(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openCleaningpp225Audit(app, ctx.f);
}


// ---- 3. Wasy Propto Symbol --------------------

function runInsertWasypropto225(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWasypropto225Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wasy-propto-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\wasypropto' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWasypropto225(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWasypropto225Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a wasy propto symbol such as \\wasypropto or \\propto.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wasy-propto-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wasy Propto Symbol: ' + res.from + ' ∝ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWasypropto225(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWasypropto225Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-marvosym-florin-symbol', 'Insert Marvosym Florin Symbol',
    'Insert \\Florin at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Florin Insert', 'Marvosym Florin Symbol Insert', 'Florin Insert'], runInsertMvflorin225),
  cmd('cycle-marvosym-florin-symbol-at-caret', 'Cycle Marvosym Florin Symbol at Caret',
    'Cycle the marvosym florin symbol at the caret between \\Florin and \\textflorin (adds \\usepackage{amssymb} when needed)',
    ['Florin textflorin Cycle', 'Marvosym Florin Symbol Cycle', 'Florin Cycle'], runCycleMvflorin225),
  cmd('audit-marvosym-florin-symbol-notation', 'Audit Marvosym Florin Symbol Notation',
    'Check math for pasted Unicode ƒ, and spelled-out "marvosym florin symbol" / "marvosym florin", with Jump buttons (read-only)',
    ['Unicode Marvosym Florin Symbol Check', 'Spelled Marvosym Florin Symbol Check', 'Florin Check'], runAuditMvflorin225),
  cmd('insert-marvosym-cleaning-pp-symbol', 'Insert Marvosym Cleaning PP Symbol',
    'Insert \\CleaningPP at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['CleaningPP Insert', 'Marvosym Cleaning PP Symbol Insert', 'CleaningPP Insert'], runInsertCleaningpp225),
  cmd('cycle-marvosym-cleaning-pp-symbol-at-caret', 'Cycle Marvosym Cleaning PP Symbol at Caret',
    'Cycle the marvosym cleaning pp symbol at the caret between \\CleaningPP and \\CleaningP (adds \\usepackage{amssymb} when needed)',
    ['CleaningPP CleaningP Cycle', 'Marvosym Cleaning PP Symbol Cycle', 'CleaningPP Cycle'], runCycleCleaningpp225),
  cmd('audit-marvosym-cleaning-pp-symbol-notation', 'Audit Marvosym Cleaning PP Symbol Notation',
    'Check math for pasted Unicode Ⓟ, and spelled-out "marvosym cleaning pp symbol" / "marvosym cleaning pp", with Jump buttons (read-only)',
    ['Unicode Marvosym Cleaning PP Symbol Check', 'Spelled Marvosym Cleaning PP Symbol Check', 'CleaningPP Check'], runAuditCleaningpp225),
  cmd('insert-wasy-propto-symbol', 'Insert Wasy Propto Symbol',
    'Insert \\wasypropto at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['wasypropto Insert', 'Wasy Propto Symbol Insert', 'wasypropto Insert'], runInsertWasypropto225),
  cmd('cycle-wasy-propto-symbol-at-caret', 'Cycle Wasy Propto Symbol at Caret',
    'Cycle the wasy propto symbol at the caret between \\wasypropto and \\propto (adds \\usepackage{amssymb} when needed)',
    ['wasypropto propto Cycle', 'Wasy Propto Symbol Cycle', 'wasypropto Cycle'], runCycleWasypropto225),
  cmd('audit-wasy-propto-symbol-notation', 'Audit Wasy Propto Symbol Notation',
    'Check math for pasted Unicode ∝, and spelled-out "wasy propto symbol" / "wasy propto", with Jump buttons (read-only)',
    ['Unicode Wasy Propto Symbol Check', 'Spelled Wasy Propto Symbol Check', 'wasypropto Check'], runAuditWasypropto225),
]);

export const methods = {};
