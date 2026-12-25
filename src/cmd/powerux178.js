// Power-user UI/UX wave 178 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. cancer symbol notation ergonomics (src/ui/cancer178.js)
// 2. capricornus symbol notation ergonomics (src/ui/capricornus178.js)
// 3. pisces symbol notation ergonomics (src/ui/pisces178.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertCancer178Edits, cycleCancer178Edits, openCancer178Audit } from '../ui/cancer178.js';
import { insertCapricornus178Edits, cycleCapricornus178Edits, openCapricornus178Audit } from '../ui/capricornus178.js';
import { insertPisces178Edits, cyclePisces178Edits, openPisces178Audit } from '../ui/pisces178.js';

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
















// ---- 1. Cancer Symbol --------------------

function runInsertCancer178(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertCancer178Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-cancer-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\cancer' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleCancer178(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleCancer178Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a cancer symbol such as \\cancer or \\gemini.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-cancer-symbol-at-caret', res.pos)) return false;
  toast(app, 'Cancer Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditCancer178(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openCancer178Audit(app, ctx.f);
}


// ---- 2. Capricornus Symbol --------------------

function runInsertCapricornus178(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertCapricornus178Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-capricornus-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\capricornus' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleCapricornus178(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleCapricornus178Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a capricornus symbol such as \\capricornus or \\sagittarius.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-capricornus-symbol-at-caret', res.pos)) return false;
  toast(app, 'Capricornus Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditCapricornus178(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openCapricornus178Audit(app, ctx.f);
}


// ---- 3. Pisces Symbol --------------------

function runInsertPisces178(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertPisces178Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-pisces-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\pisces' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclePisces178(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclePisces178Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an pisces symbol such as \\pisces or \\aquarius.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-pisces-symbol-at-caret', res.pos)) return false;
  toast(app, 'Pisces Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditPisces178(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openPisces178Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-cancer-symbol', 'Insert Cancer Symbol',
    'Insert \\cancer at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['cancer Insert', 'Cancer Symbol Insert', 'cancer Insert'], runInsertCancer178),
  cmd('cycle-cancer-symbol-at-caret', 'Cycle Cancer Symbol at Caret',
    'Cycle the cancer symbol at the caret between \\cancer and \\gemini (adds \\usepackage{amssymb} when needed)',
    ['cancer gemini Cycle', 'Cancer Symbol Cycle', 'cancer Cycle'], runCycleCancer178),
  cmd('audit-cancer-symbol-notation', 'Audit Cancer Symbol Notation',
    'Check math for pasted Unicode ♋, and spelled-out "cancer symbol" / "cancer", with Jump buttons (read-only)',
    ['Unicode Cancer Symbol Check', 'Spelled Cancer Symbol Check', 'cancer Check'], runAuditCancer178),
  cmd('insert-capricornus-symbol', 'Insert Capricornus Symbol',
    'Insert \\capricornus at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['capricornus Insert', 'Capricornus Symbol Insert', 'capricornus Insert'], runInsertCapricornus178),
  cmd('cycle-capricornus-symbol-at-caret', 'Cycle Capricornus Symbol at Caret',
    'Cycle the capricornus symbol at the caret between \\capricornus and \\sagittarius (adds \\usepackage{amssymb} when needed)',
    ['capricornus sagittarius Cycle', 'Capricornus Symbol Cycle', 'capricornus Cycle'], runCycleCapricornus178),
  cmd('audit-capricornus-symbol-notation', 'Audit Capricornus Symbol Notation',
    'Check math for pasted Unicode ♑, and spelled-out "capricornus symbol" / "capricornus", with Jump buttons (read-only)',
    ['Unicode Capricornus Symbol Check', 'Spelled Capricornus Symbol Check', 'capricornus Check'], runAuditCapricornus178),
  cmd('insert-pisces-symbol', 'Insert Pisces Symbol',
    'Insert \\pisces at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['pisces Insert', 'Pisces Symbol Insert', 'pisces Insert'], runInsertPisces178),
  cmd('cycle-pisces-symbol-at-caret', 'Cycle Pisces Symbol at Caret',
    'Cycle the pisces symbol at the caret between \\pisces and \\aquarius (adds \\usepackage{amssymb} when needed)',
    ['pisces aquarius Cycle', 'Pisces Symbol Cycle', 'pisces Cycle'], runCyclePisces178),
  cmd('audit-pisces-symbol-notation', 'Audit Pisces Symbol Notation',
    'Check math for pasted Unicode ♓, and spelled-out "pisces symbol" / "pisces", with Jump buttons (read-only)',
    ['Unicode Pisces Symbol Check', 'Spelled Pisces Symbol Check', 'pisces Check'], runAuditPisces178),
]);

export const methods = {};
