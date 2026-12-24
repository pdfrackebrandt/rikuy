// Power-user UI/UX wave 145 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Libra symbol notation ergonomics (src/ui/libra145.js)
// 2. Sagittarius symbol notation ergonomics (src/ui/sagittarius145.js)
// 3. Aquarius symbol notation ergonomics (src/ui/aquarius145.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertLibra145Edits, cycleLibra145Edits, openLibra145Audit } from '../ui/libra145.js';
import { insertSagittarius145Edits, cycleSagittarius145Edits, openSagittarius145Audit } from '../ui/sagittarius145.js';
import { insertAquarius145Edits, cycleAquarius145Edits, openAquarius145Audit } from '../ui/aquarius145.js';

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
















// ---- 1. Libra Symbol --------------------

function runInsertLibra145(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLibra145Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-libra-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Libra' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLibra145(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLibra145Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a libra symbol such as \\Libra or \\Scorpio.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-libra-symbol-at-caret', res.pos)) return false;
  toast(app, 'Libra Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLibra145(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLibra145Audit(app, ctx.f);
}


// ---- 2. Sagittarius Symbol --------------------

function runInsertSagittarius145(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertSagittarius145Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-sagittarius-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Sagittarius' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleSagittarius145(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleSagittarius145Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a sagittarius symbol such as \\Sagittarius or \\Capricorn.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-sagittarius-symbol-at-caret', res.pos)) return false;
  toast(app, 'Sagittarius Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditSagittarius145(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openSagittarius145Audit(app, ctx.f);
}


// ---- 3. Aquarius Symbol --------------------

function runInsertAquarius145(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertAquarius145Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-aquarius-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Aquarius' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleAquarius145(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleAquarius145Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a aquarius symbol such as \\Aquarius or \\Pisces.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-aquarius-symbol-at-caret', res.pos)) return false;
  toast(app, 'Aquarius Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditAquarius145(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openAquarius145Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-libra-symbol', 'Insert Libra Symbol',
    'Insert \\Libra at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Libra Insert', 'Libra Symbol Insert', 'Libra Sign Insert'], runInsertLibra145),
  cmd('cycle-libra-symbol-at-caret', 'Cycle Libra Symbol at Caret',
    'Cycle the libra symbol at the caret between \\Libra and \\Scorpio (adds \\usepackage{amssymb} when needed)',
    ['Libra Scorpio Cycle', 'Libra Symbol Cycle', 'Libra Sign Cycle'], runCycleLibra145),
  cmd('audit-libra-symbol-notation', 'Audit Libra Symbol Notation',
    'Check math for pasted Unicode ♎, and spelled-out "libra symbol" / "libra sign" / "libra" / "Libra", with Jump buttons (read-only)',
    ['Unicode Libra Symbol Check', 'Spelled Libra Symbol Check', 'Libra Check'], runAuditLibra145),
  cmd('insert-sagittarius-symbol', 'Insert Sagittarius Symbol',
    'Insert \\Sagittarius at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Sagittarius Insert', 'Sagittarius Symbol Insert', 'Sagittarius Sign Insert'], runInsertSagittarius145),
  cmd('cycle-sagittarius-symbol-at-caret', 'Cycle Sagittarius Symbol at Caret',
    'Cycle the sagittarius symbol at the caret between \\Sagittarius and \\Capricorn (adds \\usepackage{amssymb} when needed)',
    ['Sagittarius Capricorn Cycle', 'Sagittarius Symbol Cycle', 'Sagittarius Sign Cycle'], runCycleSagittarius145),
  cmd('audit-sagittarius-symbol-notation', 'Audit Sagittarius Symbol Notation',
    'Check math for pasted Unicode ♐, and spelled-out "sagittarius symbol" / "sagittarius sign" / "sagittarius" / "Sagittarius", with Jump buttons (read-only)',
    ['Unicode Sagittarius Symbol Check', 'Spelled Sagittarius Symbol Check', 'Sagittarius Check'], runAuditSagittarius145),
  cmd('insert-aquarius-symbol', 'Insert Aquarius Symbol',
    'Insert \\Aquarius at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Aquarius Insert', 'Aquarius Symbol Insert', 'Aquarius Sign Insert'], runInsertAquarius145),
  cmd('cycle-aquarius-symbol-at-caret', 'Cycle Aquarius Symbol at Caret',
    'Cycle the aquarius symbol at the caret between \\Aquarius and \\Pisces (adds \\usepackage{amssymb} when needed)',
    ['Aquarius Pisces Cycle', 'Aquarius Symbol Cycle', 'Aquarius Sign Cycle'], runCycleAquarius145),
  cmd('audit-aquarius-symbol-notation', 'Audit Aquarius Symbol Notation',
    'Check math for pasted Unicode ♒, and spelled-out "aquarius symbol" / "aquarius sign" / "aquarius" / "Aquarius", with Jump buttons (read-only)',
    ['Unicode Aquarius Symbol Check', 'Spelled Aquarius Symbol Check', 'Aquarius Check'], runAuditAquarius145),
]);

export const methods = {};
