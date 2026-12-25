// Power-user UI/UX wave 206 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. wasy octagon symbol notation ergonomics (src/ui/wasyoctagon206.js)
// 2. wasy black smiley symbol notation ergonomics (src/ui/wasyblacksmiley206.js)
// 3. wasy quarter note symbol notation ergonomics (src/ui/wasyquarternote206.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertWasyoctagon206Edits, cycleWasyoctagon206Edits, openWasyoctagon206Audit } from '../ui/wasyoctagon206.js';
import { insertWasyblacksmiley206Edits, cycleWasyblacksmiley206Edits, openWasyblacksmiley206Audit } from '../ui/wasyblacksmiley206.js';
import { insertWasyquarternote206Edits, cycleWasyquarternote206Edits, openWasyquarternote206Audit } from '../ui/wasyquarternote206.js';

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
















// ---- 1. Wasy Octagon Symbol --------------------

function runInsertWasyoctagon206(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWasyoctagon206Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wasy-octagon-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\octagon' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWasyoctagon206(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWasyoctagon206Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a wasy octagon symbol such as \\octagon or \\hexagon.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wasy-octagon-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wasy Octagon Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWasyoctagon206(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWasyoctagon206Audit(app, ctx.f);
}


// ---- 2. Wasy Black Smiley Symbol --------------------

function runInsertWasyblacksmiley206(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWasyblacksmiley206Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wasy-black-smiley-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\blacksmiley' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWasyblacksmiley206(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWasyblacksmiley206Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a wasy black smiley symbol such as \\blacksmiley or \\smiley.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wasy-black-smiley-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wasy Black Smiley Symbol: ' + res.from + ' ☻ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWasyblacksmiley206(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWasyblacksmiley206Audit(app, ctx.f);
}


// ---- 3. Wasy Quarter Note Symbol --------------------

function runInsertWasyquarternote206(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWasyquarternote206Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wasy-quarter-note-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\quarternote' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWasyquarternote206(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWasyquarternote206Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a wasy quarter note symbol such as \\quarternote or \\eighthnote.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wasy-quarter-note-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wasy Quarter Note Symbol: ' + res.from + ' ♩ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWasyquarternote206(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWasyquarternote206Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-wasy-octagon-symbol', 'Insert Wasy Octagon Symbol',
    'Insert \\octagon at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['octagon Insert', 'Wasy Octagon Symbol Insert', 'octagon Insert'], runInsertWasyoctagon206),
  cmd('cycle-wasy-octagon-symbol-at-caret', 'Cycle Wasy Octagon Symbol at Caret',
    'Cycle the wasy octagon symbol at the caret between \\octagon and \\hexagon (adds \\usepackage{amssymb} when needed)',
    ['octagon hexagon Cycle', 'Wasy Octagon Symbol Cycle', 'octagon Cycle'], runCycleWasyoctagon206),
  cmd('audit-wasy-octagon-symbol-notation', 'Audit Wasy Octagon Symbol Notation',
    'Check math for pasted Unicode 🛑, and spelled-out "wasy octagon symbol" / "wasy octagon", with Jump buttons (read-only)',
    ['Unicode Wasy Octagon Symbol Check', 'Spelled Wasy Octagon Symbol Check', 'octagon Check'], runAuditWasyoctagon206),
  cmd('insert-wasy-black-smiley-symbol', 'Insert Wasy Black Smiley Symbol',
    'Insert \\blacksmiley at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['blacksmiley Insert', 'Wasy Black Smiley Symbol Insert', 'blacksmiley Insert'], runInsertWasyblacksmiley206),
  cmd('cycle-wasy-black-smiley-symbol-at-caret', 'Cycle Wasy Black Smiley Symbol at Caret',
    'Cycle the wasy black smiley symbol at the caret between \\blacksmiley and \\smiley (adds \\usepackage{amssymb} when needed)',
    ['blacksmiley smiley Cycle', 'Wasy Black Smiley Symbol Cycle', 'blacksmiley Cycle'], runCycleWasyblacksmiley206),
  cmd('audit-wasy-black-smiley-symbol-notation', 'Audit Wasy Black Smiley Symbol Notation',
    'Check math for pasted Unicode ☻, and spelled-out "wasy black smiley symbol" / "wasy black smiley", with Jump buttons (read-only)',
    ['Unicode Wasy Black Smiley Symbol Check', 'Spelled Wasy Black Smiley Symbol Check', 'blacksmiley Check'], runAuditWasyblacksmiley206),
  cmd('insert-wasy-quarter-note-symbol', 'Insert Wasy Quarter Note Symbol',
    'Insert \\quarternote at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['quarternote Insert', 'Wasy Quarter Note Symbol Insert', 'quarternote Insert'], runInsertWasyquarternote206),
  cmd('cycle-wasy-quarter-note-symbol-at-caret', 'Cycle Wasy Quarter Note Symbol at Caret',
    'Cycle the wasy quarter note symbol at the caret between \\quarternote and \\eighthnote (adds \\usepackage{amssymb} when needed)',
    ['quarternote eighthnote Cycle', 'Wasy Quarter Note Symbol Cycle', 'quarternote Cycle'], runCycleWasyquarternote206),
  cmd('audit-wasy-quarter-note-symbol-notation', 'Audit Wasy Quarter Note Symbol Notation',
    'Check math for pasted Unicode ♩, and spelled-out "wasy quarter note symbol" / "wasy quarter note", with Jump buttons (read-only)',
    ['Unicode Wasy Quarter Note Symbol Check', 'Spelled Wasy Quarter Note Symbol Check', 'quarternote Check'], runAuditWasyquarternote206),
]);

export const methods = {};
