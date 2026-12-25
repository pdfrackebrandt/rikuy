// Power-user UI/UX wave 278 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. long left right arrow symbol notation ergonomics (src/ui/longleftrightarrow278.js)
// 2. long left double arrow symbol notation ergonomics (src/ui/Longleftarrow278.js)
// 3. long maps to symbol notation ergonomics (src/ui/longmapsto278.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertLongleftrightarrow278Edits, cycleLongleftrightarrow278Edits, openLongleftrightarrow278Audit } from '../ui/longleftrightarrow278.js';
import { insertLongleftarrow278Edits, cycleLongleftarrow278Edits, openLongleftarrow278Audit } from '../ui/Longleftarrow278.js';
import { insertLongmapsto278Edits, cycleLongmapsto278Edits, openLongmapsto278Audit } from '../ui/longmapsto278.js';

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
















// ---- 1. Long Left Right Arrow Symbol --------------------

function runInsertLongleftrightarrow278(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLongleftrightarrow278Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-long-left-right-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\longleftrightarrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLongleftrightarrow278(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLongleftrightarrow278Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a long left right arrow symbol such as \\longleftrightarrow or \\longleftarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-long-left-right-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Long Left Right Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLongleftrightarrow278(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLongleftrightarrow278Audit(app, ctx.f);
}


// ---- 2. Long Left Double Arrow Symbol --------------------

function runInsertLongleftarrow278(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLongleftarrow278Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-long-left-double-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Longleftarrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLongleftarrow278(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLongleftarrow278Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a long left double arrow symbol such as \\Longleftarrow or \\Longrightarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-long-left-double-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Long Left Double Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLongleftarrow278(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLongleftarrow278Audit(app, ctx.f);
}


// ---- 3. Long Maps To Symbol --------------------

function runInsertLongmapsto278(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLongmapsto278Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-long-maps-to-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\longmapsto' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLongmapsto278(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLongmapsto278Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a long maps to symbol such as \\longmapsto or \\mapsto.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-long-maps-to-symbol-at-caret', res.pos)) return false;
  toast(app, 'Long Maps To Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLongmapsto278(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLongmapsto278Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-long-left-right-arrow-symbol', 'Insert Long Left Right Arrow Symbol',
    'Insert \\longleftrightarrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['longleftrightarrow Insert', 'Long Left Right Arrow Symbol Insert', 'longleftrightarrow Insert'], runInsertLongleftrightarrow278),
  cmd('cycle-long-left-right-arrow-symbol-at-caret', 'Cycle Long Left Right Arrow Symbol at Caret',
    'Cycle the long left right arrow symbol at the caret between \\longleftrightarrow and \\longleftarrow (adds \\usepackage{amssymb} when needed)',
    ['longleftrightarrow longleftarrow Cycle', 'Long Left Right Arrow Symbol Cycle', 'longleftrightarrow Cycle'], runCycleLongleftrightarrow278),
  cmd('audit-long-left-right-arrow-symbol-notation', 'Audit Long Left Right Arrow Symbol Notation',
    'Check math for pasted Unicode ⟷, and spelled-out "long left right arrow symbol" / "long left right arrow", with Jump buttons (read-only)',
    ['Unicode Long Left Right Arrow Symbol Check', 'Spelled Long Left Right Arrow Symbol Check', 'longleftrightarrow Check'], runAuditLongleftrightarrow278),
  cmd('insert-long-left-double-arrow-symbol', 'Insert Long Left Double Arrow Symbol',
    'Insert \\Longleftarrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Longleftarrow Insert', 'Long Left Double Arrow Symbol Insert', 'Longleftarrow Insert'], runInsertLongleftarrow278),
  cmd('cycle-long-left-double-arrow-symbol-at-caret', 'Cycle Long Left Double Arrow Symbol at Caret',
    'Cycle the long left double arrow symbol at the caret between \\Longleftarrow and \\Longrightarrow (adds \\usepackage{amssymb} when needed)',
    ['Longleftarrow Longrightarrow Cycle', 'Long Left Double Arrow Symbol Cycle', 'Longleftarrow Cycle'], runCycleLongleftarrow278),
  cmd('audit-long-left-double-arrow-symbol-notation', 'Audit Long Left Double Arrow Symbol Notation',
    'Check math for pasted Unicode ⟸, and spelled-out "long left double arrow symbol" / "long left double arrow", with Jump buttons (read-only)',
    ['Unicode Long Left Double Arrow Symbol Check', 'Spelled Long Left Double Arrow Symbol Check', 'Longleftarrow Check'], runAuditLongleftarrow278),
  cmd('insert-long-maps-to-symbol', 'Insert Long Maps To Symbol',
    'Insert \\longmapsto at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['longmapsto Insert', 'Long Maps To Symbol Insert', 'longmapsto Insert'], runInsertLongmapsto278),
  cmd('cycle-long-maps-to-symbol-at-caret', 'Cycle Long Maps To Symbol at Caret',
    'Cycle the long maps to symbol at the caret between \\longmapsto and \\mapsto (adds \\usepackage{amssymb} when needed)',
    ['longmapsto mapsto Cycle', 'Long Maps To Symbol Cycle', 'longmapsto Cycle'], runCycleLongmapsto278),
  cmd('audit-long-maps-to-symbol-notation', 'Audit Long Maps To Symbol Notation',
    'Check math for pasted Unicode ⟼, and spelled-out "long maps to symbol" / "long maps to", with Jump buttons (read-only)',
    ['Unicode Long Maps To Symbol Check', 'Spelled Long Maps To Symbol Check', 'longmapsto Check'], runAuditLongmapsto278),
]);

export const methods = {};
