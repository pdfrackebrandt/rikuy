// Power-user UI/UX wave 184 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. full note symbol notation ergonomics (src/ui/fullnote184.js)
// 2. broken vertical bar symbol notation ergonomics (src/ui/brokenvert184.js)
// 3. wasy paragraph symbol notation ergonomics (src/ui/wasyparagraph184.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertFullnote184Edits, cycleFullnote184Edits, openFullnote184Audit } from '../ui/fullnote184.js';
import { insertBrokenvert184Edits, cycleBrokenvert184Edits, openBrokenvert184Audit } from '../ui/brokenvert184.js';
import { insertWasyparagraph184Edits, cycleWasyparagraph184Edits, openWasyparagraph184Audit } from '../ui/wasyparagraph184.js';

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
















// ---- 1. Full Note Symbol --------------------

function runInsertFullnote184(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertFullnote184Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-full-note-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\fullnote' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleFullnote184(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleFullnote184Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a full note symbol such as \\fullnote or \\halfnote.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-full-note-symbol-at-caret', res.pos)) return false;
  toast(app, 'Full Note Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditFullnote184(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openFullnote184Audit(app, ctx.f);
}


// ---- 2. Broken Vertical Bar Symbol --------------------

function runInsertBrokenvert184(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertBrokenvert184Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-broken-vertical-bar-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\brokenvert' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleBrokenvert184(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleBrokenvert184Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a broken vertical bar symbol such as \\brokenvert or \\APLvert.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-broken-vertical-bar-symbol-at-caret', res.pos)) return false;
  toast(app, 'Broken Vertical Bar Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditBrokenvert184(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openBrokenvert184Audit(app, ctx.f);
}


// ---- 3. Wasy Paragraph Symbol --------------------

function runInsertWasyparagraph184(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWasyparagraph184Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wasy-paragraph-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\wasyparagraph' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWasyparagraph184(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWasyparagraph184Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an wasy paragraph symbol such as \\wasyparagraph or \\Paragraph.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wasy-paragraph-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wasy Paragraph Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWasyparagraph184(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWasyparagraph184Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-full-note-symbol', 'Insert Full Note Symbol',
    'Insert \\fullnote at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['fullnote Insert', 'Full Note Symbol Insert', 'fullnote Insert'], runInsertFullnote184),
  cmd('cycle-full-note-symbol-at-caret', 'Cycle Full Note Symbol at Caret',
    'Cycle the full note symbol at the caret between \\fullnote and \\halfnote (adds \\usepackage{amssymb} when needed)',
    ['fullnote halfnote Cycle', 'Full Note Symbol Cycle', 'fullnote Cycle'], runCycleFullnote184),
  cmd('audit-full-note-symbol-notation', 'Audit Full Note Symbol Notation',
    'Check math for pasted Unicode 𝅝, and spelled-out "full note symbol" / "full note", with Jump buttons (read-only)',
    ['Unicode Full Note Symbol Check', 'Spelled Full Note Symbol Check', 'fullnote Check'], runAuditFullnote184),
  cmd('insert-broken-vertical-bar-symbol', 'Insert Broken Vertical Bar Symbol',
    'Insert \\brokenvert at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['brokenvert Insert', 'Broken Vertical Bar Symbol Insert', 'brokenvert Insert'], runInsertBrokenvert184),
  cmd('cycle-broken-vertical-bar-symbol-at-caret', 'Cycle Broken Vertical Bar Symbol at Caret',
    'Cycle the broken vertical bar symbol at the caret between \\brokenvert and \\APLvert (adds \\usepackage{amssymb} when needed)',
    ['brokenvert APLvert Cycle', 'Broken Vertical Bar Symbol Cycle', 'brokenvert Cycle'], runCycleBrokenvert184),
  cmd('audit-broken-vertical-bar-symbol-notation', 'Audit Broken Vertical Bar Symbol Notation',
    'Check math for pasted Unicode ¦, and spelled-out "broken vertical bar symbol" / "broken vertical bar", with Jump buttons (read-only)',
    ['Unicode Broken Vertical Bar Symbol Check', 'Spelled Broken Vertical Bar Symbol Check', 'brokenvert Check'], runAuditBrokenvert184),
  cmd('insert-wasy-paragraph-symbol', 'Insert Wasy Paragraph Symbol',
    'Insert \\wasyparagraph at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['wasyparagraph Insert', 'Wasy Paragraph Symbol Insert', 'wasyparagraph Insert'], runInsertWasyparagraph184),
  cmd('cycle-wasy-paragraph-symbol-at-caret', 'Cycle Wasy Paragraph Symbol at Caret',
    'Cycle the wasy paragraph symbol at the caret between \\wasyparagraph and \\Paragraph (adds \\usepackage{amssymb} when needed)',
    ['wasyparagraph Paragraph Cycle', 'Wasy Paragraph Symbol Cycle', 'wasyparagraph Cycle'], runCycleWasyparagraph184),
  cmd('audit-wasy-paragraph-symbol-notation', 'Audit Wasy Paragraph Symbol Notation',
    'Check math for pasted Unicode ¶, and spelled-out "wasy paragraph symbol" / "wasy paragraph", with Jump buttons (read-only)',
    ['Unicode Wasy Paragraph Symbol Check', 'Spelled Wasy Paragraph Symbol Check', 'wasyparagraph Check'], runAuditWasyparagraph184),
]);

export const methods = {};
