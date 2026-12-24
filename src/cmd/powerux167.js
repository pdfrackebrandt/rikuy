// Power-user UI/UX wave 167 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. loose bearing symbol notation ergonomics (src/ui/loosebearing167.js)
// 2. writing hand symbol notation ergonomics (src/ui/writinghand167.js)
// 3. celtic cross symbol notation ergonomics (src/ui/celtcross167.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertLoosebearing167Edits, cycleLoosebearing167Edits, openLoosebearing167Audit } from '../ui/loosebearing167.js';
import { insertWritinghand167Edits, cycleWritinghand167Edits, openWritinghand167Audit } from '../ui/writinghand167.js';
import { insertCeltcross167Edits, cycleCeltcross167Edits, openCeltcross167Audit } from '../ui/celtcross167.js';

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
















// ---- 1. Loose Bearing Symbol --------------------

function runInsertLoosebearing167(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLoosebearing167Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-loose-bearing-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\LooseBearing' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLoosebearing167(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLoosebearing167Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a loose bearing symbol such as \\LooseBearing or \\Loosebearing.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-loose-bearing-symbol-at-caret', res.pos)) return false;
  toast(app, 'Loose Bearing Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLoosebearing167(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLoosebearing167Audit(app, ctx.f);
}


// ---- 2. Writing Hand Symbol --------------------

function runInsertWritinghand167(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWritinghand167Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-writing-hand-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\WritingHand' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWritinghand167(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWritinghand167Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a writing hand symbol such as \\WritingHand or \\Writinghand.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-writing-hand-symbol-at-caret', res.pos)) return false;
  toast(app, 'Writing Hand Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWritinghand167(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWritinghand167Audit(app, ctx.f);
}


// ---- 3. Celtic Cross Symbol --------------------

function runInsertCeltcross167(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertCeltcross167Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-celtic-cross-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\CeltCross' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleCeltcross167(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleCeltcross167Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an celtic cross symbol such as \\CeltCross or \\Celtcross.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-celtic-cross-symbol-at-caret', res.pos)) return false;
  toast(app, 'Celtic Cross Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditCeltcross167(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openCeltcross167Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-loose-bearing-symbol', 'Insert Loose Bearing Symbol',
    'Insert \\LooseBearing at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['LooseBearing Insert', 'Loose Bearing Symbol Insert', 'LooseBearing Insert'], runInsertLoosebearing167),
  cmd('cycle-loose-bearing-symbol-at-caret', 'Cycle Loose Bearing Symbol at Caret',
    'Cycle the loose bearing symbol at the caret between \\LooseBearing and \\Loosebearing (adds \\usepackage{amssymb} when needed)',
    ['LooseBearing Loosebearing Cycle', 'Loose Bearing Symbol Cycle', 'LooseBearing Cycle'], runCycleLoosebearing167),
  cmd('audit-loose-bearing-symbol-notation', 'Audit Loose Bearing Symbol Notation',
    'Check math for pasted Unicode ◎, and spelled-out "loose bearing symbol" / "loose bearing", with Jump buttons (read-only)',
    ['Unicode Loose Bearing Symbol Check', 'Spelled Loose Bearing Symbol Check', 'LooseBearing Check'], runAuditLoosebearing167),
  cmd('insert-writing-hand-symbol', 'Insert Writing Hand Symbol',
    'Insert \\WritingHand at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['WritingHand Insert', 'Writing Hand Symbol Insert', 'WritingHand Insert'], runInsertWritinghand167),
  cmd('cycle-writing-hand-symbol-at-caret', 'Cycle Writing Hand Symbol at Caret',
    'Cycle the writing hand symbol at the caret between \\WritingHand and \\Writinghand (adds \\usepackage{amssymb} when needed)',
    ['WritingHand Writinghand Cycle', 'Writing Hand Symbol Cycle', 'WritingHand Cycle'], runCycleWritinghand167),
  cmd('audit-writing-hand-symbol-notation', 'Audit Writing Hand Symbol Notation',
    'Check math for pasted Unicode ✍, and spelled-out "writing hand symbol" / "writing hand", with Jump buttons (read-only)',
    ['Unicode Writing Hand Symbol Check', 'Spelled Writing Hand Symbol Check', 'WritingHand Check'], runAuditWritinghand167),
  cmd('insert-celtic-cross-symbol', 'Insert Celtic Cross Symbol',
    'Insert \\CeltCross at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['CeltCross Insert', 'Celtic Cross Symbol Insert', 'CeltCross Insert'], runInsertCeltcross167),
  cmd('cycle-celtic-cross-symbol-at-caret', 'Cycle Celtic Cross Symbol at Caret',
    'Cycle the celtic cross symbol at the caret between \\CeltCross and \\Celtcross (adds \\usepackage{amssymb} when needed)',
    ['CeltCross Celtcross Cycle', 'Celtic Cross Symbol Cycle', 'CeltCross Cycle'], runCycleCeltcross167),
  cmd('audit-celtic-cross-symbol-notation', 'Audit Celtic Cross Symbol Notation',
    'Check math for pasted Unicode ✟, and spelled-out "celtic cross symbol" / "celtic cross", with Jump buttons (read-only)',
    ['Unicode Celtic Cross Symbol Check', 'Spelled Celtic Cross Symbol Check', 'CeltCross Check'], runAuditCeltcross167),
]);

export const methods = {};
