// Power-user UI/UX wave 144 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Aries symbol notation ergonomics (src/ui/aries144.js)
// 2. Gemini symbol notation ergonomics (src/ui/gemini144.js)
// 3. Leo symbol notation ergonomics (src/ui/leo144.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertAries144Edits, cycleAries144Edits, openAries144Audit } from '../ui/aries144.js';
import { insertGemini144Edits, cycleGemini144Edits, openGemini144Audit } from '../ui/gemini144.js';
import { insertLeo144Edits, cycleLeo144Edits, openLeo144Audit } from '../ui/leo144.js';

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
















// ---- 1. Aries Symbol --------------------

function runInsertAries144(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertAries144Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-aries-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Aries' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleAries144(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleAries144Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a aries symbol such as \\Aries or \\Taurus.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-aries-symbol-at-caret', res.pos)) return false;
  toast(app, 'Aries Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditAries144(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openAries144Audit(app, ctx.f);
}


// ---- 2. Gemini Symbol --------------------

function runInsertGemini144(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertGemini144Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-gemini-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Gemini' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleGemini144(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleGemini144Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a gemini symbol such as \\Gemini or \\Cancer.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-gemini-symbol-at-caret', res.pos)) return false;
  toast(app, 'Gemini Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditGemini144(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openGemini144Audit(app, ctx.f);
}


// ---- 3. Leo Symbol --------------------

function runInsertLeo144(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLeo144Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-leo-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Leo' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLeo144(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLeo144Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a leo symbol such as \\Leo or \\Virgo.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-leo-symbol-at-caret', res.pos)) return false;
  toast(app, 'Leo Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLeo144(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLeo144Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-aries-symbol', 'Insert Aries Symbol',
    'Insert \\Aries at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Aries Insert', 'Aries Symbol Insert', 'Aries Sign Insert'], runInsertAries144),
  cmd('cycle-aries-symbol-at-caret', 'Cycle Aries Symbol at Caret',
    'Cycle the aries symbol at the caret between \\Aries and \\Taurus (adds \\usepackage{amssymb} when needed)',
    ['Aries Taurus Cycle', 'Aries Symbol Cycle', 'Aries Sign Cycle'], runCycleAries144),
  cmd('audit-aries-symbol-notation', 'Audit Aries Symbol Notation',
    'Check math for pasted Unicode ♈, and spelled-out "aries symbol" / "aries sign" / "aries" / "Aries", with Jump buttons (read-only)',
    ['Unicode Aries Symbol Check', 'Spelled Aries Symbol Check', 'Aries Check'], runAuditAries144),
  cmd('insert-gemini-symbol', 'Insert Gemini Symbol',
    'Insert \\Gemini at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Gemini Insert', 'Gemini Symbol Insert', 'Gemini Sign Insert'], runInsertGemini144),
  cmd('cycle-gemini-symbol-at-caret', 'Cycle Gemini Symbol at Caret',
    'Cycle the gemini symbol at the caret between \\Gemini and \\Cancer (adds \\usepackage{amssymb} when needed)',
    ['Gemini Cancer Cycle', 'Gemini Symbol Cycle', 'Gemini Sign Cycle'], runCycleGemini144),
  cmd('audit-gemini-symbol-notation', 'Audit Gemini Symbol Notation',
    'Check math for pasted Unicode ♊, and spelled-out "gemini symbol" / "gemini sign" / "gemini" / "Gemini", with Jump buttons (read-only)',
    ['Unicode Gemini Symbol Check', 'Spelled Gemini Symbol Check', 'Gemini Check'], runAuditGemini144),
  cmd('insert-leo-symbol', 'Insert Leo Symbol',
    'Insert \\Leo at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Leo Insert', 'Leo Symbol Insert', 'Leo Sign Insert'], runInsertLeo144),
  cmd('cycle-leo-symbol-at-caret', 'Cycle Leo Symbol at Caret',
    'Cycle the leo symbol at the caret between \\Leo and \\Virgo (adds \\usepackage{amssymb} when needed)',
    ['Leo Virgo Cycle', 'Leo Symbol Cycle', 'Leo Sign Cycle'], runCycleLeo144),
  cmd('audit-leo-symbol-notation', 'Audit Leo Symbol Notation',
    'Check math for pasted Unicode ♌, and spelled-out "leo symbol" / "leo sign" / "leo" / "Leo", with Jump buttons (read-only)',
    ['Unicode Leo Symbol Check', 'Spelled Leo Symbol Check', 'Leo Check'], runAuditLeo144),
]);

export const methods = {};
