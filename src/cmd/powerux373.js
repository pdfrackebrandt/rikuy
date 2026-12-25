// Power-user UI/UX wave 373 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. txfonts left squiggly arrow symbol notation ergonomics (src/ui/txleftsquigarrow373.js)
// 2. txfonts dashed left right arrow symbol notation ergonomics (src/ui/txdashleftrightarrow373.js)
// 3. txfonts medium black dot symbol notation ergonomics (src/ui/txmedbullet373.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserttxleftsquigarrow373Edits, cycletxleftsquigarrow373Edits, opentxleftsquigarrow373Audit } from '../ui/txleftsquigarrow373.js';
import { inserttxdashleftrightarrow373Edits, cycletxdashleftrightarrow373Edits, opentxdashleftrightarrow373Audit } from '../ui/txdashleftrightarrow373.js';
import { insertTxmedbullet373Edits, cycleTxmedbullet373Edits, openTxmedbullet373Audit } from '../ui/txmedbullet373.js';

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
















// ---- 1. Txfonts Left Squiggly Arrow Symbol --------------------

function runInserttxleftsquigarrow373(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxleftsquigarrow373Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-left-squiggly-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\leftsquigarrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxleftsquigarrow373(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxleftsquigarrow373Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts left squiggly arrow symbol such as \\leftsquigarrow or \\rightsquigarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-left-squiggly-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Left Squiggly Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxleftsquigarrow373(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxleftsquigarrow373Audit(app, ctx.f);
}


// ---- 2. Txfonts Dashed Left Right Arrow Symbol --------------------

function runInserttxdashleftrightarrow373(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxdashleftrightarrow373Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-dashed-left-right-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\dashleftrightarrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxdashleftrightarrow373(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxdashleftrightarrow373Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts dashed left right arrow symbol such as \\dashleftrightarrow or \\leftrightarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-dashed-left-right-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Dashed Left Right Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxdashleftrightarrow373(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxdashleftrightarrow373Audit(app, ctx.f);
}


// ---- 3. Txfonts Medium Black Dot Symbol --------------------

function runInsertTxmedbullet373(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTxmedbullet373Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-medium-black-dot-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\medbullet' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTxmedbullet373(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTxmedbullet373Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts medium black dot symbol such as \\medbullet or \\bullet.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-medium-black-dot-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Medium Black Dot Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTxmedbullet373(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTxmedbullet373Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-txfonts-left-squiggly-arrow-symbol', 'Insert Txfonts Left Squiggly Arrow Symbol',
    'Insert \\leftsquigarrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['leftsquigarrow Insert', 'Txfonts Left Squiggly Arrow Symbol Insert', 'leftsquigarrow Insert'], runInserttxleftsquigarrow373),
  cmd('cycle-txfonts-left-squiggly-arrow-symbol-at-caret', 'Cycle Txfonts Left Squiggly Arrow Symbol at Caret',
    'Cycle the txfonts left squiggly arrow symbol at the caret between \\leftsquigarrow and \\rightsquigarrow (adds \\usepackage{amssymb} when needed)',
    ['leftsquigarrow rightsquigarrow Cycle', 'Txfonts Left Squiggly Arrow Symbol Cycle', 'leftsquigarrow Cycle'], runCycletxleftsquigarrow373),
  cmd('audit-txfonts-left-squiggly-arrow-symbol-notation', 'Audit Txfonts Left Squiggly Arrow Symbol Notation',
    'Check math for pasted Unicode ↜, and spelled-out "txfonts left squiggly arrow symbol" / "txfonts left squiggly arrow", with Jump buttons (read-only)',
    ['Unicode Txfonts Left Squiggly Arrow Symbol Check', 'Spelled Txfonts Left Squiggly Arrow Symbol Check', 'leftsquigarrow Check'], runAudittxleftsquigarrow373),
  cmd('insert-txfonts-dashed-left-right-arrow-symbol', 'Insert Txfonts Dashed Left Right Arrow Symbol',
    'Insert \\dashleftrightarrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['dashleftrightarrow Insert', 'Txfonts Dashed Left Right Arrow Symbol Insert', 'dashleftrightarrow Insert'], runInserttxdashleftrightarrow373),
  cmd('cycle-txfonts-dashed-left-right-arrow-symbol-at-caret', 'Cycle Txfonts Dashed Left Right Arrow Symbol at Caret',
    'Cycle the txfonts dashed left right arrow symbol at the caret between \\dashleftrightarrow and \\leftrightarrow (adds \\usepackage{amssymb} when needed)',
    ['dashleftrightarrow leftrightarrow Cycle', 'Txfonts Dashed Left Right Arrow Symbol Cycle', 'dashleftrightarrow Cycle'], runCycletxdashleftrightarrow373),
  cmd('audit-txfonts-dashed-left-right-arrow-symbol-notation', 'Audit Txfonts Dashed Left Right Arrow Symbol Notation',
    'Check math for pasted Unicode ⇠⇢, and spelled-out "txfonts dashed left right arrow symbol" / "txfonts dashed left right arrow", with Jump buttons (read-only)',
    ['Unicode Txfonts Dashed Left Right Arrow Symbol Check', 'Spelled Txfonts Dashed Left Right Arrow Symbol Check', 'dashleftrightarrow Check'], runAudittxdashleftrightarrow373),
  cmd('insert-txfonts-medium-black-dot-symbol', 'Insert Txfonts Medium Black Dot Symbol',
    'Insert the txfonts medium black dot at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['medium black dot Insert', 'Txfonts Medium Black Dot Symbol Insert', 'txfonts medium dot Insert'], runInsertTxmedbullet373),
  cmd('cycle-txfonts-medium-black-dot-symbol-at-caret', 'Cycle Txfonts Medium Black Dot Symbol at Caret',
    'Cycle the txfonts medium black dot symbol at the caret between \\medbullet and \\bullet (adds \\usepackage{amssymb} when needed)',
    ['medium black dot Cycle', 'Txfonts Medium Black Dot Symbol Cycle', 'txfonts medium dot Cycle'], runCycleTxmedbullet373),
  cmd('audit-txfonts-medium-black-dot-symbol-notation', 'Audit Txfonts Medium Black Dot Symbol Notation',
    'Check math for pasted Unicode ⦁, and spelled-out "txfonts medium black dot symbol" / "txfonts medium black dot", with Jump buttons (read-only)',
    ['Unicode Txfonts Medium Black Dot Symbol Check', 'Spelled Txfonts Medium Black Dot Symbol Check', 'medium black dot Check'], runAuditTxmedbullet373),
]);

export const methods = {};
