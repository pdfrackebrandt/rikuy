// Power-user UI/UX wave 309 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. stmaryrd big arrow not symbol notation ergonomics (src/ui/stmaryArrownot309.js)
// 2. stmaryrd maps from char symbol notation ergonomics (src/ui/stmaryMapsfromchar309.js)
// 3. stmaryrd maps to char symbol notation ergonomics (src/ui/stmaryMapstochar309.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertstmaryArrownot309Edits, cyclestmaryArrownot309Edits, openstmaryArrownot309Audit } from '../ui/stmaryArrownot309.js';
import { insertstmaryMapsfromchar309Edits, cyclestmaryMapsfromchar309Edits, openstmaryMapsfromchar309Audit } from '../ui/stmaryMapsfromchar309.js';
import { insertStmaryMapstochar309Edits, cycleStmaryMapstochar309Edits, openStmaryMapstochar309Audit } from '../ui/stmaryMapstochar309.js';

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
















// ---- 1. Stmaryrd Big Arrow Not Symbol --------------------

function runInsertstmaryArrownot309(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmaryArrownot309Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-big-arrow-not-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Arrownot' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmaryArrownot309(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmaryArrownot309Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd big arrow not symbol such as \\Arrownot or \\arrownot.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-big-arrow-not-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Big Arrow Not Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmaryArrownot309(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmaryArrownot309Audit(app, ctx.f);
}


// ---- 2. Stmaryrd Maps From Char Symbol --------------------

function runInsertstmaryMapsfromchar309(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmaryMapsfromchar309Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-maps-from-char-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Mapsfromchar' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmaryMapsfromchar309(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmaryMapsfromchar309Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd maps from char symbol such as \\Mapsfromchar or \\Mapstochar.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-maps-from-char-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Maps From Char Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmaryMapsfromchar309(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmaryMapsfromchar309Audit(app, ctx.f);
}


// ---- 3. Stmaryrd Maps To Char Symbol --------------------

function runInsertStmaryMapstochar309(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertStmaryMapstochar309Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-maps-to-char-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Mapstochar' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleStmaryMapstochar309(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleStmaryMapstochar309Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd maps to char symbol such as \\Mapstochar or \\mapsfromchar.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-maps-to-char-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Maps To Char Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditStmaryMapstochar309(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openStmaryMapstochar309Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-stmaryrd-big-arrow-not-symbol', 'Insert Stmaryrd Big Arrow Not Symbol',
    'Insert \\Arrownot at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Arrownot Insert', 'Stmaryrd Big Arrow Not Symbol Insert', 'Arrownot Insert'], runInsertstmaryArrownot309),
  cmd('cycle-stmaryrd-big-arrow-not-symbol-at-caret', 'Cycle Stmaryrd Big Arrow Not Symbol at Caret',
    'Cycle the stmaryrd big arrow not symbol at the caret between \\Arrownot and \\arrownot (adds \\usepackage{amssymb} when needed)',
    ['Arrownot arrownot Cycle', 'Stmaryrd Big Arrow Not Symbol Cycle', 'Arrownot Cycle'], runCyclestmaryArrownot309),
  cmd('audit-stmaryrd-big-arrow-not-symbol-notation', 'Audit Stmaryrd Big Arrow Not Symbol Notation',
    'Check math for pasted Unicode ⇍, and spelled-out "stmaryrd big arrow not symbol" / "stmaryrd big arrow not", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Big Arrow Not Symbol Check', 'Spelled Stmaryrd Big Arrow Not Symbol Check', 'Arrownot Check'], runAuditstmaryArrownot309),
  cmd('insert-stmaryrd-maps-from-char-symbol', 'Insert Stmaryrd Maps From Char Symbol',
    'Insert \\Mapsfromchar at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Mapsfromchar Insert', 'Stmaryrd Maps From Char Symbol Insert', 'Mapsfromchar Insert'], runInsertstmaryMapsfromchar309),
  cmd('cycle-stmaryrd-maps-from-char-symbol-at-caret', 'Cycle Stmaryrd Maps From Char Symbol at Caret',
    'Cycle the stmaryrd maps from char symbol at the caret between \\Mapsfromchar and \\Mapstochar (adds \\usepackage{amssymb} when needed)',
    ['Mapsfromchar Mapstochar Cycle', 'Stmaryrd Maps From Char Symbol Cycle', 'Mapsfromchar Cycle'], runCyclestmaryMapsfromchar309),
  cmd('audit-stmaryrd-maps-from-char-symbol-notation', 'Audit Stmaryrd Maps From Char Symbol Notation',
    'Check math for pasted Unicode ⤆, and spelled-out "stmaryrd maps from char symbol" / "stmaryrd maps from char", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Maps From Char Symbol Check', 'Spelled Stmaryrd Maps From Char Symbol Check', 'Mapsfromchar Check'], runAuditstmaryMapsfromchar309),
  cmd('insert-stmaryrd-maps-to-char-symbol', 'Insert Stmaryrd Maps To Char Symbol',
    'Insert \\Mapstochar at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Mapstochar Insert', 'Stmaryrd Maps To Char Symbol Insert', 'Mapstochar Insert'], runInsertStmaryMapstochar309),
  cmd('cycle-stmaryrd-maps-to-char-symbol-at-caret', 'Cycle Stmaryrd Maps To Char Symbol at Caret',
    'Cycle the stmaryrd maps to char symbol at the caret between \\Mapstochar and \\mapsfromchar (adds \\usepackage{amssymb} when needed)',
    ['Mapstochar mapsfromchar Cycle', 'Stmaryrd Maps To Char Symbol Cycle', 'Mapstochar Cycle'], runCycleStmaryMapstochar309),
  cmd('audit-stmaryrd-maps-to-char-symbol-notation', 'Audit Stmaryrd Maps To Char Symbol Notation',
    'Check math for pasted Unicode ⤇, and spelled-out "stmaryrd maps to char symbol" / "stmaryrd maps to char", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Maps To Char Symbol Check', 'Spelled Stmaryrd Maps To Char Symbol Check', 'Mapstochar Check'], runAuditStmaryMapstochar309),
]);

export const methods = {};
