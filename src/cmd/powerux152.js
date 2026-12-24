// Power-user UI/UX wave 152 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Industry symbol notation ergonomics (src/ui/industry152.js)
// 2. Neutral symbol notation ergonomics (src/ui/neutral152.js)
// 3. Mine sign symbol notation ergonomics (src/ui/minesign152.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertIndustry152Edits, cycleIndustry152Edits, openIndustry152Audit } from '../ui/industry152.js';
import { insertNeutral152Edits, cycleNeutral152Edits, openNeutral152Audit } from '../ui/neutral152.js';
import { insertMinesign152Edits, cycleMinesign152Edits, openMinesign152Audit } from '../ui/minesign152.js';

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
















// ---- 1. Industry Symbol --------------------

function runInsertIndustry152(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertIndustry152Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-industry-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Industry' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleIndustry152(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleIndustry152Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a industry symbol such as \\Industry or \\Beam.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-industry-symbol-at-caret', res.pos)) return false;
  toast(app, 'Industry Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditIndustry152(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openIndustry152Audit(app, ctx.f);
}


// ---- 2. Neutral Symbol --------------------

function runInsertNeutral152(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertNeutral152Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-neutral-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Neutral' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleNeutral152(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleNeutral152Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a neutral symbol such as \\Neutral or \\Hermaphrodite.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-neutral-symbol-at-caret', res.pos)) return false;
  toast(app, 'Neutral Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditNeutral152(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openNeutral152Audit(app, ctx.f);
}


// ---- 3. Mine Sign Symbol --------------------

function runInsertMinesign152(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMinesign152Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-mine-sign-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\MineSign' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMinesign152(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMinesign152Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a mine sign symbol such as \\MineSign or \\Industry.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-mine-sign-symbol-at-caret', res.pos)) return false;
  toast(app, 'Mine Sign Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMinesign152(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMinesign152Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-industry-symbol', 'Insert Industry Symbol',
    'Insert \\Industry at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Industry Insert', 'Industry Symbol Insert', 'Marvosym Industry Insert'], runInsertIndustry152),
  cmd('cycle-industry-symbol-at-caret', 'Cycle Industry Symbol at Caret',
    'Cycle the industry symbol at the caret between \\Industry and \\Beam (adds \\usepackage{amssymb} when needed)',
    ['Industry Beam Cycle', 'Industry Symbol Cycle', 'Marvosym Industry Cycle'], runCycleIndustry152),
  cmd('audit-industry-symbol-notation', 'Audit Industry Symbol Notation',
    'Check math for pasted Unicode 🏭, and spelled-out "industry symbol" / "industry" / "Industry", with Jump buttons (read-only)',
    ['Unicode Industry Symbol Check', 'Spelled Industry Symbol Check', 'Industry Check'], runAuditIndustry152),
  cmd('insert-neutral-symbol', 'Insert Neutral Symbol',
    'Insert \\Neutral at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Neutral Insert', 'Neutral Symbol Insert', 'Marvosym Neutral Insert'], runInsertNeutral152),
  cmd('cycle-neutral-symbol-at-caret', 'Cycle Neutral Symbol at Caret',
    'Cycle the neutral symbol at the caret between \\Neutral and \\Hermaphrodite (adds \\usepackage{amssymb} when needed)',
    ['Neutral Hermaphrodite Cycle', 'Neutral Symbol Cycle', 'Marvosym Neutral Cycle'], runCycleNeutral152),
  cmd('audit-neutral-symbol-notation', 'Audit Neutral Symbol Notation',
    'Check math for pasted Unicode ⚲, and spelled-out "neutral symbol" / "neutral" / "Neutral", with Jump buttons (read-only)',
    ['Unicode Neutral Symbol Check', 'Spelled Neutral Symbol Check', 'Neutral Check'], runAuditNeutral152),
  cmd('insert-mine-sign-symbol', 'Insert Mine Sign Symbol',
    'Insert \\MineSign at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['MineSign Insert', 'Mine Sign Symbol Insert', 'Mine Sign Insert'], runInsertMinesign152),
  cmd('cycle-mine-sign-symbol-at-caret', 'Cycle Mine Sign Symbol at Caret',
    'Cycle the mine sign symbol at the caret between \\MineSign and \\Industry (adds \\usepackage{amssymb} when needed)',
    ['MineSign Industry Cycle', 'Mine Sign Symbol Cycle', 'Mine Sign Cycle'], runCycleMinesign152),
  cmd('audit-mine-sign-symbol-notation', 'Audit Mine Sign Symbol Notation',
    'Check math for pasted Unicode ⛏, and spelled-out "mine sign symbol" / "mine sign" / "minesign", with Jump buttons (read-only)',
    ['Unicode Mine Sign Symbol Check', 'Spelled Mine Sign Symbol Check', 'MineSign Check'], runAuditMinesign152),
]);

export const methods = {};
