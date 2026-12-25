// Power-user UI/UX wave 177 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. taurus symbol notation ergonomics (src/ui/taurus177.js)
// 2. virgo symbol notation ergonomics (src/ui/virgo177.js)
// 3. scorpio symbol notation ergonomics (src/ui/scorpio177.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTaurus177Edits, cycleTaurus177Edits, openTaurus177Audit } from '../ui/taurus177.js';
import { insertVirgo177Edits, cycleVirgo177Edits, openVirgo177Audit } from '../ui/virgo177.js';
import { insertScorpio177Edits, cycleScorpio177Edits, openScorpio177Audit } from '../ui/scorpio177.js';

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
















// ---- 1. Taurus Symbol --------------------

function runInsertTaurus177(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTaurus177Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-taurus-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\taurus' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTaurus177(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTaurus177Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a taurus symbol such as \\taurus or \\aries.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-taurus-symbol-at-caret', res.pos)) return false;
  toast(app, 'Taurus Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTaurus177(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTaurus177Audit(app, ctx.f);
}


// ---- 2. Virgo Symbol --------------------

function runInsertVirgo177(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertVirgo177Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-virgo-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\virgo' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleVirgo177(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleVirgo177Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a virgo symbol such as \\virgo or \\leo.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-virgo-symbol-at-caret', res.pos)) return false;
  toast(app, 'Virgo Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditVirgo177(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openVirgo177Audit(app, ctx.f);
}


// ---- 3. Scorpio Symbol --------------------

function runInsertScorpio177(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertScorpio177Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-scorpio-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\scorpio' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleScorpio177(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleScorpio177Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an scorpio symbol such as \\scorpio or \\libra.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-scorpio-symbol-at-caret', res.pos)) return false;
  toast(app, 'Scorpio Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditScorpio177(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openScorpio177Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-taurus-symbol', 'Insert Taurus Symbol',
    'Insert \\taurus at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['taurus Insert', 'Taurus Symbol Insert', 'taurus Insert'], runInsertTaurus177),
  cmd('cycle-taurus-symbol-at-caret', 'Cycle Taurus Symbol at Caret',
    'Cycle the taurus symbol at the caret between \\taurus and \\aries (adds \\usepackage{amssymb} when needed)',
    ['taurus aries Cycle', 'Taurus Symbol Cycle', 'taurus Cycle'], runCycleTaurus177),
  cmd('audit-taurus-symbol-notation', 'Audit Taurus Symbol Notation',
    'Check math for pasted Unicode ♉, and spelled-out "taurus symbol" / "taurus", with Jump buttons (read-only)',
    ['Unicode Taurus Symbol Check', 'Spelled Taurus Symbol Check', 'taurus Check'], runAuditTaurus177),
  cmd('insert-virgo-symbol', 'Insert Virgo Symbol',
    'Insert \\virgo at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['virgo Insert', 'Virgo Symbol Insert', 'virgo Insert'], runInsertVirgo177),
  cmd('cycle-virgo-symbol-at-caret', 'Cycle Virgo Symbol at Caret',
    'Cycle the virgo symbol at the caret between \\virgo and \\leo (adds \\usepackage{amssymb} when needed)',
    ['virgo leo Cycle', 'Virgo Symbol Cycle', 'virgo Cycle'], runCycleVirgo177),
  cmd('audit-virgo-symbol-notation', 'Audit Virgo Symbol Notation',
    'Check math for pasted Unicode ♍, and spelled-out "virgo symbol" / "virgo", with Jump buttons (read-only)',
    ['Unicode Virgo Symbol Check', 'Spelled Virgo Symbol Check', 'virgo Check'], runAuditVirgo177),
  cmd('insert-scorpio-symbol', 'Insert Scorpio Symbol',
    'Insert \\scorpio at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['scorpio Insert', 'Scorpio Symbol Insert', 'scorpio Insert'], runInsertScorpio177),
  cmd('cycle-scorpio-symbol-at-caret', 'Cycle Scorpio Symbol at Caret',
    'Cycle the scorpio symbol at the caret between \\scorpio and \\libra (adds \\usepackage{amssymb} when needed)',
    ['scorpio libra Cycle', 'Scorpio Symbol Cycle', 'scorpio Cycle'], runCycleScorpio177),
  cmd('audit-scorpio-symbol-notation', 'Audit Scorpio Symbol Notation',
    'Check math for pasted Unicode ♏, and spelled-out "scorpio symbol" / "scorpio", with Jump buttons (read-only)',
    ['Unicode Scorpio Symbol Check', 'Spelled Scorpio Symbol Check', 'scorpio Check'], runAuditScorpio177),
]);

export const methods = {};
