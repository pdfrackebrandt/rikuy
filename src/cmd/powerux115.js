// Power-user UI/UX wave 115 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Intercal (transpose) operator notation ergonomics (src/ui/intercal115.js)
// 2. Digamma symbol notation ergonomics (src/ui/digamma115.js)
// 3. Black lozenge symbol notation ergonomics (src/ui/blacklozenge115.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertIntercal115Edits, cycleIntercal115Edits, openIntercal115Audit } from '../ui/intercal115.js';
import { insertDigamma115Edits, cycleDigamma115Edits, openDigamma115Audit } from '../ui/digamma115.js';
import { insertBlacklozenge115Edits, cycleBlacklozenge115Edits, openBlacklozenge115Audit } from '../ui/blacklozenge115.js';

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


// ---- 1. Intercal (Transpose) Operator symbols --------------------

function runInsertIntercal115(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertIntercal115Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-intercal-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\intercal' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleIntercal115(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleIntercal115Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an intercal symbol such as \\intercal or \\top.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-intercal-symbol-at-caret', res.pos)) return false;
  toast(app, 'Intercal (Transpose) Operator: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditIntercal115(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openIntercal115Audit(app, ctx.f);
}

// ---- 2. Digamma symbols --------------------

function runInsertDigamma115(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertDigamma115Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-digamma-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\digamma' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleDigamma115(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleDigamma115Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a digamma symbol such as \\digamma or \\gamma.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-digamma-symbol-at-caret', res.pos)) return false;
  toast(app, 'Digamma: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditDigamma115(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openDigamma115Audit(app, ctx.f);
}

// ---- 3. Black Lozenge symbols --------------------

function runInsertBlacklozenge115(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertBlacklozenge115Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-blacklozenge-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\blacklozenge' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleBlacklozenge115(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleBlacklozenge115Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a black lozenge symbol such as \\blacklozenge or \\lozenge.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-blacklozenge-symbol-at-caret', res.pos)) return false;
  toast(app, 'Black Lozenge: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditBlacklozenge115(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openBlacklozenge115Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-intercal-symbol', 'Insert Intercal (Transpose) Operator',
    'Insert \\intercal at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Intercal Insert', 'Transpose Operator Insert', 'Intercal Symbol Insert'], runInsertIntercal115),
  cmd('cycle-intercal-symbol-at-caret', 'Cycle Intercal (Transpose) Operator at Caret',
    'Cycle the intercal symbol at the caret between \\intercal and \\top (adds \\usepackage{amssymb} when needed)',
    ['Intercal Top Cycle', 'Transpose Operator Cycle', 'Intercal Symbol Cycle'], runCycleIntercal115),
  cmd('audit-intercal-symbol-notation', 'Audit Intercal (Transpose) Operator Notation',
    'Check math for pasted Unicode ⊺, and spelled-out "intercal" / "intercalate" / "transpose operator", with Jump buttons (read-only)',
    ['Unicode Intercal Check', 'Spelled Intercal Check', 'Transpose Operator Check'], runAuditIntercal115),
  cmd('insert-digamma-symbol', 'Insert Digamma Symbol',
    'Insert \\digamma at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Digamma Insert', 'Greek Digamma Insert', 'Digamma Letter Insert'], runInsertDigamma115),
  cmd('cycle-digamma-symbol-at-caret', 'Cycle Digamma Symbol at Caret',
    'Cycle the digamma symbol at the caret between \\digamma and \\gamma (adds \\usepackage{amssymb} when needed)',
    ['Digamma Gamma Cycle', 'Gamma Digamma Cycle', 'Greek Digamma Cycle'], runCycleDigamma115),
  cmd('audit-digamma-symbol-notation', 'Audit Digamma Symbol Notation',
    'Check math for pasted Unicode ϝ, and spelled-out "digamma", with Jump buttons (read-only)',
    ['Unicode Digamma Check', 'Spelled Digamma Check', 'Greek Digamma Check'], runAuditDigamma115),
  cmd('insert-blacklozenge-symbol', 'Insert Black Lozenge Symbol',
    'Insert \\blacklozenge at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Black Lozenge Insert', 'Black Diamond Insert', 'Filled Lozenge Insert'], runInsertBlacklozenge115),
  cmd('cycle-blacklozenge-symbol-at-caret', 'Cycle Black Lozenge Symbol at Caret',
    'Cycle the black lozenge symbol at the caret between \\blacklozenge and \\lozenge (adds \\usepackage{amssymb} when needed)',
    ['Black Lozenge Cycle', 'Lozenge Blacklozenge Cycle', 'Filled Lozenge Cycle'], runCycleBlacklozenge115),
  cmd('audit-blacklozenge-symbol-notation', 'Audit Black Lozenge Symbol Notation',
    'Check math for pasted Unicode ⧫, and spelled-out "blacklozenge" / "black lozenge", with Jump buttons (read-only)',
    ['Unicode Black Lozenge Check', 'Spelled Black Lozenge Check', 'Filled Lozenge Check'], runAuditBlacklozenge115),
]);

export const methods = {};
