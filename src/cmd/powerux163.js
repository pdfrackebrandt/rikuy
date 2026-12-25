// Power-user UI/UX wave 163 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. hexagon steel symbol notation ergonomics (src/ui/hexasteel163.js)
// 2. rectangle steel symbol notation ergonomics (src/ui/rectsteel163.js)
// 3. L steel symbol notation ergonomics (src/ui/lsteel163.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertHexasteel163Edits, cycleHexasteel163Edits, openHexasteel163Audit } from '../ui/hexasteel163.js';
import { insertRectsteel163Edits, cycleRectsteel163Edits, openRectsteel163Audit } from '../ui/rectsteel163.js';
import { insertLsteel163Edits, cycleLsteel163Edits, openLsteel163Audit } from '../ui/lsteel163.js';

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
















// ---- 1. Hexagon Steel Symbol --------------------

function runInsertHexasteel163(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertHexasteel163Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-hexagon-steel-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\HexaSteel' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleHexasteel163(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleHexasteel163Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a hexagon steel symbol such as \\HexaSteel or \\Hexasteel.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-hexagon-steel-symbol-at-caret', res.pos)) return false;
  toast(app, 'Hexagon Steel Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditHexasteel163(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openHexasteel163Audit(app, ctx.f);
}


// ---- 2. Rectangle Steel Symbol --------------------

function runInsertRectsteel163(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertRectsteel163Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-rectangle-steel-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\RectSteel' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleRectsteel163(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleRectsteel163Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a rectangle steel symbol such as \\RectSteel or \\Rectsteel.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-rectangle-steel-symbol-at-caret', res.pos)) return false;
  toast(app, 'Rectangle Steel Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditRectsteel163(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openRectsteel163Audit(app, ctx.f);
}


// ---- 3. L Steel Symbol --------------------

function runInsertLsteel163(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLsteel163Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-l-steel-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\LSteel' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLsteel163(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLsteel163Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an L steel symbol such as \\LSteel or \\Lsteel.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-l-steel-symbol-at-caret', res.pos)) return false;
  toast(app, 'L Steel Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLsteel163(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLsteel163Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-hexagon-steel-symbol', 'Insert Hexagon Steel Symbol',
    'Insert \\HexaSteel at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['HexaSteel Insert', 'Hexagon Steel Symbol Insert', 'HexaSteel Insert'], runInsertHexasteel163),
  cmd('cycle-hexagon-steel-symbol-at-caret', 'Cycle Hexagon Steel Symbol at Caret',
    'Cycle the hexagon steel symbol at the caret between \\HexaSteel and \\Hexasteel (adds \\usepackage{amssymb} when needed)',
    ['HexaSteel Hexasteel Cycle', 'Hexagon Steel Symbol Cycle', 'HexaSteel Cycle'], runCycleHexasteel163),
  cmd('audit-hexagon-steel-symbol-notation', 'Audit Hexagon Steel Symbol Notation',
    'Check math for pasted Unicode ⬡, and spelled-out "hexagon steel symbol" / "hexagon steel", with Jump buttons (read-only)',
    ['Unicode Hexagon Steel Symbol Check', 'Spelled Hexagon Steel Symbol Check', 'HexaSteel Check'], runAuditHexasteel163),
  cmd('insert-rectangle-steel-symbol', 'Insert Rectangle Steel Symbol',
    'Insert \\RectSteel at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['RectSteel Insert', 'Rectangle Steel Symbol Insert', 'RectSteel Insert'], runInsertRectsteel163),
  cmd('cycle-rectangle-steel-symbol-at-caret', 'Cycle Rectangle Steel Symbol at Caret',
    'Cycle the rectangle steel symbol at the caret between \\RectSteel and \\Rectsteel (adds \\usepackage{amssymb} when needed)',
    ['RectSteel Rectsteel Cycle', 'Rectangle Steel Symbol Cycle', 'RectSteel Cycle'], runCycleRectsteel163),
  cmd('audit-rectangle-steel-symbol-notation', 'Audit Rectangle Steel Symbol Notation',
    'Check math for pasted Unicode ▭, and spelled-out "rectangle steel symbol" / "rectangle steel", with Jump buttons (read-only)',
    ['Unicode Rectangle Steel Symbol Check', 'Spelled Rectangle Steel Symbol Check', 'RectSteel Check'], runAuditRectsteel163),
  cmd('insert-l-steel-symbol', 'Insert L Steel Symbol',
    'Insert \\LSteel at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['LSteel Insert', 'L Steel Symbol Insert', 'LSteel Insert'], runInsertLsteel163),
  cmd('cycle-l-steel-symbol-at-caret', 'Cycle L Steel Symbol at Caret',
    'Cycle the l steel symbol at the caret between \\LSteel and \\Lsteel (adds \\usepackage{amssymb} when needed)',
    ['LSteel Lsteel Cycle', 'L Steel Symbol Cycle', 'LSteel Cycle'], runCycleLsteel163),
  cmd('audit-l-steel-symbol-notation', 'Audit L Steel Symbol Notation',
    'Check math for pasted Unicode ∟, and spelled-out "L steel symbol" / "L steel", with Jump buttons (read-only)',
    ['Unicode L Steel Symbol Check', 'Spelled L Steel Symbol Check', 'LSteel Check'], runAuditLsteel163),
]);

export const methods = {};
