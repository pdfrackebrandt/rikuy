// Power-user UI/UX wave 363 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. txfonts box dot left arrow symbol notation ergonomics (src/ui/txboxdotleftlc363.js)
// 2. txfonts box dot right arrow symbol notation ergonomics (src/ui/txboxdotrightlc363.js)
// 3. txfonts box left symbol notation ergonomics (src/ui/txboxLeft363.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserttxboxdotleftlc363Edits, cycletxboxdotleftlc363Edits, opentxboxdotleftlc363Audit } from '../ui/txboxdotleftlc363.js';
import { inserttxboxdotrightlc363Edits, cycletxboxdotrightlc363Edits, opentxboxdotrightlc363Audit } from '../ui/txboxdotrightlc363.js';
import { insertTxboxLeft363Edits, cycleTxboxLeft363Edits, openTxboxLeft363Audit } from '../ui/txboxLeft363.js';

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
















// ---- 1. Txfonts Box Dot Left Arrow Symbol --------------------

function runInserttxboxdotleftlc363(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxboxdotleftlc363Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-box-dot-left-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\boxdotleft' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxboxdotleftlc363(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxboxdotleftlc363Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts box dot left arrow symbol such as \\boxdotleft or \\boxdotright.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-box-dot-left-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Box Dot Left Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxboxdotleftlc363(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxboxdotleftlc363Audit(app, ctx.f);
}


// ---- 2. Txfonts Box Dot Right Arrow Symbol --------------------

function runInserttxboxdotrightlc363(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxboxdotrightlc363Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-box-dot-right-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\boxdotright' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxboxdotrightlc363(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxboxdotrightlc363Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts box dot right arrow symbol such as \\boxdotright or \\boxdotleft.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-box-dot-right-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Box Dot Right Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxboxdotrightlc363(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxboxdotrightlc363Audit(app, ctx.f);
}


// ---- 3. Txfonts Box Left Symbol --------------------

function runInsertTxboxLeft363(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTxboxLeft363Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-box-left-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\boxLeft' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTxboxLeft363(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTxboxLeft363Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts box left symbol such as \\boxLeft or \\boxRight.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-box-left-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Box Left Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTxboxLeft363(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTxboxLeft363Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-txfonts-box-dot-left-arrow-symbol', 'Insert Txfonts Box Dot Left Arrow Symbol',
    'Insert \\boxdotleft at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['boxdotleft Insert', 'Txfonts Box Dot Left Arrow Symbol Insert', 'boxdotleft Insert'], runInserttxboxdotleftlc363),
  cmd('cycle-txfonts-box-dot-left-arrow-symbol-at-caret', 'Cycle Txfonts Box Dot Left Arrow Symbol at Caret',
    'Cycle the txfonts box dot left arrow symbol at the caret between \\boxdotleft and \\boxdotright (adds \\usepackage{amssymb} when needed)',
    ['boxdotleft boxdotright Cycle', 'Txfonts Box Dot Left Arrow Symbol Cycle', 'boxdotleft Cycle'], runCycletxboxdotleftlc363),
  cmd('audit-txfonts-box-dot-left-arrow-symbol-notation', 'Audit Txfonts Box Dot Left Arrow Symbol Notation',
    'Check math for pasted Unicode ⇤, and spelled-out "txfonts box dot left arrow symbol" / "txfonts box dot left arrow", with Jump buttons (read-only)',
    ['Unicode Txfonts Box Dot Left Arrow Symbol Check', 'Spelled Txfonts Box Dot Left Arrow Symbol Check', 'boxdotleft Check'], runAudittxboxdotleftlc363),
  cmd('insert-txfonts-box-dot-right-arrow-symbol', 'Insert Txfonts Box Dot Right Arrow Symbol',
    'Insert \\boxdotright at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['boxdotright Insert', 'Txfonts Box Dot Right Arrow Symbol Insert', 'boxdotright Insert'], runInserttxboxdotrightlc363),
  cmd('cycle-txfonts-box-dot-right-arrow-symbol-at-caret', 'Cycle Txfonts Box Dot Right Arrow Symbol at Caret',
    'Cycle the txfonts box dot right arrow symbol at the caret between \\boxdotright and \\boxdotleft (adds \\usepackage{amssymb} when needed)',
    ['boxdotright boxdotleft Cycle', 'Txfonts Box Dot Right Arrow Symbol Cycle', 'boxdotright Cycle'], runCycletxboxdotrightlc363),
  cmd('audit-txfonts-box-dot-right-arrow-symbol-notation', 'Audit Txfonts Box Dot Right Arrow Symbol Notation',
    'Check math for pasted Unicode ⇨, and spelled-out "txfonts box dot right arrow symbol" / "txfonts box dot right arrow", with Jump buttons (read-only)',
    ['Unicode Txfonts Box Dot Right Arrow Symbol Check', 'Spelled Txfonts Box Dot Right Arrow Symbol Check', 'boxdotright Check'], runAudittxboxdotrightlc363),
  cmd('insert-txfonts-box-left-symbol', 'Insert Txfonts Box Left Symbol',
    'Insert \\boxLeft at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['boxLeft Insert', 'Txfonts Box Left Symbol Insert', 'boxLeft Insert'], runInsertTxboxLeft363),
  cmd('cycle-txfonts-box-left-symbol-at-caret', 'Cycle Txfonts Box Left Symbol at Caret',
    'Cycle the txfonts box left symbol at the caret between \\boxLeft and \\boxRight (adds \\usepackage{amssymb} when needed)',
    ['boxLeft boxRight Cycle', 'Txfonts Box Left Symbol Cycle', 'boxLeft Cycle'], runCycleTxboxLeft363),
  cmd('audit-txfonts-box-left-symbol-notation', 'Audit Txfonts Box Left Symbol Notation',
    'Check math for pasted Unicode ⇦, and spelled-out "txfonts box left symbol" / "txfonts box left", with Jump buttons (read-only)',
    ['Unicode Txfonts Box Left Symbol Check', 'Spelled Txfonts Box Left Symbol Check', 'boxLeft Check'], runAuditTxboxLeft363),
]);

export const methods = {};
