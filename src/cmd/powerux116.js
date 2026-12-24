// Power-user UI/UX wave 116 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Black triangle symbol notation ergonomics (src/ui/blacktriangle116.js)
// 2. Black down triangle symbol notation ergonomics (src/ui/blacktriangledown116.js)
// 3. Center dot operator notation ergonomics (src/ui/centerdot116.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertBlacktriangle116Edits, cycleBlacktriangle116Edits, openBlacktriangle116Audit } from '../ui/blacktriangle116.js';
import { insertBlacktriangledown116Edits, cycleBlacktriangledown116Edits, openBlacktriangledown116Audit } from '../ui/blacktriangledown116.js';
import { insertCenterdot116Edits, cycleCenterdot116Edits, openCenterdot116Audit } from '../ui/centerdot116.js';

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


// ---- 1. Black Triangle Symbol --------------------

function runInsertBlacktriangle116(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertBlacktriangle116Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-blacktriangle-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\blacktriangle' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleBlacktriangle116(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleBlacktriangle116Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a black triangle symbol such as \\blacktriangle or \\triangle.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-blacktriangle-symbol-at-caret', res.pos)) return false;
  toast(app, 'Black Triangle: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditBlacktriangle116(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openBlacktriangle116Audit(app, ctx.f);
}


// ---- 2. Black Down Triangle Symbol --------------------

function runInsertBlacktriangledown116(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertBlacktriangledown116Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-blacktriangledown-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\blacktriangledown' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleBlacktriangledown116(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleBlacktriangledown116Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a black down triangle symbol such as \\blacktriangledown or \\triangledown.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-blacktriangledown-symbol-at-caret', res.pos)) return false;
  toast(app, 'Black Down Triangle: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditBlacktriangledown116(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openBlacktriangledown116Audit(app, ctx.f);
}


// ---- 3. Center Dot Operator --------------------

function runInsertCenterdot116(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertCenterdot116Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-centerdot-operator', null, res.sel)) return false;
  toast(app, 'Inserted \\centerdot' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleCenterdot116(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleCenterdot116Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a center dot operator such as \\centerdot or \\cdot.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-centerdot-operator-at-caret', res.pos)) return false;
  toast(app, 'Center Dot: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditCenterdot116(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openCenterdot116Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-blacktriangle-symbol', 'Insert Black Triangle Symbol',
    'Insert \\blacktriangle at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Black Triangle Insert', 'Filled Triangle Insert', 'Black Up Triangle Insert'], runInsertBlacktriangle116),
  cmd('cycle-blacktriangle-symbol-at-caret', 'Cycle Black Triangle Symbol at Caret',
    'Cycle the black triangle symbol at the caret between \\blacktriangle and \\triangle (adds \\usepackage{amssymb} when needed)',
    ['Black Triangle Cycle', 'Triangle Blacktriangle Cycle', 'Filled Triangle Cycle'], runCycleBlacktriangle116),
  cmd('audit-blacktriangle-symbol-notation', 'Audit Black Triangle Symbol Notation',
    'Check math for pasted Unicode ▲, and spelled-out "blacktriangle" / "black triangle", with Jump buttons (read-only)',
    ['Unicode Black Triangle Check', 'Spelled Black Triangle Check', 'Filled Triangle Check'], runAuditBlacktriangle116),
  cmd('insert-blacktriangledown-symbol', 'Insert Black Down Triangle Symbol',
    'Insert \\blacktriangledown at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Black Down Triangle Insert', 'Filled Down Triangle Insert', 'Blacktriangledown Insert'], runInsertBlacktriangledown116),
  cmd('cycle-blacktriangledown-symbol-at-caret', 'Cycle Black Down Triangle Symbol at Caret',
    'Cycle the black down triangle symbol at the caret between \\blacktriangledown and \\triangledown (adds \\usepackage{amssymb} when needed)',
    ['Black Down Triangle Cycle', 'Triangledown Blacktriangledown Cycle', 'Filled Down Triangle Cycle'], runCycleBlacktriangledown116),
  cmd('audit-blacktriangledown-symbol-notation', 'Audit Black Down Triangle Symbol Notation',
    'Check math for pasted Unicode ▼, and spelled-out "blacktriangledown" / "black down triangle" / "black down-pointing triangle", with Jump buttons (read-only)',
    ['Unicode Black Down Triangle Check', 'Spelled Black Down Triangle Check', 'Filled Down Triangle Check'], runAuditBlacktriangledown116),
  cmd('insert-centerdot-operator', 'Insert Center Dot Operator',
    'Insert \\centerdot at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Center Dot Insert', 'Centred Dot Insert', 'Centerdot Operator Insert'], runInsertCenterdot116),
  cmd('cycle-centerdot-operator-at-caret', 'Cycle Center Dot Operator at Caret',
    'Cycle the center dot operator at the caret between \\centerdot and \\cdot (adds \\usepackage{amssymb} when needed)',
    ['Center Dot Cdot Cycle', 'Cdot Centerdot Cycle', 'Centred Dot Cycle'], runCycleCenterdot116),
  cmd('audit-centerdot-operator-notation', 'Audit Center Dot Operator Notation',
    'Check math for pasted Unicode ⋅, and spelled-out "centerdot" / "center dot" / "centred dot", with Jump buttons (read-only)',
    ['Unicode Center Dot Check', 'Spelled Center Dot Check', 'Centred Dot Check'], runAuditCenterdot116),
]);

export const methods = {};
