// Power-user UI/UX wave 154 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. CE sign symbol notation ergonomics (src/ui/cesign154.js)
// 2. BO logo symbol notation ergonomics (src/ui/bologo154.js)
// 3. X box symbol notation ergonomics (src/ui/xbox154.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertCesign154Edits, cycleCesign154Edits, openCesign154Audit } from '../ui/cesign154.js';
import { insertBologo154Edits, cycleBologo154Edits, openBologo154Audit } from '../ui/bologo154.js';
import { insertXbox154Edits, cycleXbox154Edits, openXbox154Audit } from '../ui/xbox154.js';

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
















// ---- 1. CE Sign Symbol --------------------

function runInsertCesign154(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertCesign154Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-ce-sign-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\CESign' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleCesign154(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleCesign154Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a CE sign symbol such as \\CESign or \\BOLogo.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-ce-sign-symbol-at-caret', res.pos)) return false;
  toast(app, 'CE Sign Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditCesign154(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openCesign154Audit(app, ctx.f);
}


// ---- 2. BO Logo Symbol --------------------

function runInsertBologo154(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertBologo154Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-bo-logo-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\BOLogo' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleBologo154(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleBologo154Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a BO logo symbol such as \\BOLogo or \\BOLogoL.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-bo-logo-symbol-at-caret', res.pos)) return false;
  toast(app, 'BO Logo Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditBologo154(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openBologo154Audit(app, ctx.f);
}


// ---- 3. X Box Symbol --------------------

function runInsertXbox154(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertXbox154Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-x-box-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\XBox' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleXbox154(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleXbox154Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a X box symbol such as \\XBox or \\CheckedBox.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-x-box-symbol-at-caret', res.pos)) return false;
  toast(app, 'X Box Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditXbox154(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openXbox154Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-ce-sign-symbol', 'Insert CE Sign Symbol',
    'Insert \\CESign at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['CESign Insert', 'CE Sign Symbol Insert', 'CE Sign Insert'], runInsertCesign154),
  cmd('cycle-ce-sign-symbol-at-caret', 'Cycle CE Sign Symbol at Caret',
    'Cycle the CE sign symbol at the caret between \\CESign and \\BOLogo (adds \\usepackage{amssymb} when needed)',
    ['CESign BOLogo Cycle', 'CE Sign Symbol Cycle', 'CE Sign Cycle'], runCycleCesign154),
  cmd('audit-ce-sign-symbol-notation', 'Audit CE Sign Symbol Notation',
    'Check math for pasted Unicode Ⓒ, and spelled-out "CE sign symbol" / "CE sign" / "cesign", with Jump buttons (read-only)',
    ['Unicode CE Sign Symbol Check', 'Spelled CE Sign Symbol Check', 'CESign Check'], runAuditCesign154),
  cmd('insert-bo-logo-symbol', 'Insert BO Logo Symbol',
    'Insert \\BOLogo at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['BOLogo Insert', 'BO Logo Symbol Insert', 'BO Logo Insert'], runInsertBologo154),
  cmd('cycle-bo-logo-symbol-at-caret', 'Cycle BO Logo Symbol at Caret',
    'Cycle the BO logo symbol at the caret between \\BOLogo and \\BOLogoL (adds \\usepackage{amssymb} when needed)',
    ['BOLogo BOLogoL Cycle', 'BO Logo Symbol Cycle', 'BO Logo Cycle'], runCycleBologo154),
  cmd('audit-bo-logo-symbol-notation', 'Audit BO Logo Symbol Notation',
    'Check math for pasted Unicode Ⓑ, and spelled-out "BO logo symbol" / "BO logo" / "bologo", with Jump buttons (read-only)',
    ['Unicode BO Logo Symbol Check', 'Spelled BO Logo Symbol Check', 'BOLogo Check'], runAuditBologo154),
  cmd('insert-x-box-symbol', 'Insert X Box Symbol',
    'Insert \\XBox at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['XBox Insert', 'X Box Symbol Insert', 'X Box Insert'], runInsertXbox154),
  cmd('cycle-x-box-symbol-at-caret', 'Cycle X Box Symbol at Caret',
    'Cycle the X box symbol at the caret between \\XBox and \\CheckedBox (adds \\usepackage{amssymb} when needed)',
    ['XBox CheckedBox Cycle', 'X Box Symbol Cycle', 'X Box Cycle'], runCycleXbox154),
  cmd('audit-x-box-symbol-notation', 'Audit X Box Symbol Notation',
    'Check math for pasted Unicode ☒, and spelled-out "X box symbol" / "X box" / "xbox", with Jump buttons (read-only)',
    ['Unicode X Box Symbol Check', 'Spelled X Box Symbol Check', 'XBox Check'], runAuditXbox154),
]);

export const methods = {};
