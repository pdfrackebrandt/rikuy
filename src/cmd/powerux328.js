// Power-user UI/UX wave 328 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. halloweenmath big skull symbol notation ergonomics (src/ui/hwmbigskull328.js)
// 2. halloweenmath left broom symbol notation ergonomics (src/ui/hwmleftbroom328.js)
// 3. halloweenmath right broom symbol notation ergonomics (src/ui/hwmrightbroom328.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserthwmbigskull328Edits, cyclehwmbigskull328Edits, openhwmbigskull328Audit } from '../ui/hwmbigskull328.js';
import { inserthwmleftbroom328Edits, cyclehwmleftbroom328Edits, openhwmleftbroom328Audit } from '../ui/hwmleftbroom328.js';
import { insertHwmrightbroom328Edits, cycleHwmrightbroom328Edits, openHwmrightbroom328Audit } from '../ui/hwmrightbroom328.js';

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
















// ---- 1. Halloweenmath Big Skull Symbol --------------------

function runInserthwmbigskull328(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmbigskull328Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-big-skull-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\bigskull' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmbigskull328(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmbigskull328Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath big skull symbol such as \\bigskull or \\skull.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-big-skull-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Big Skull Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmbigskull328(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmbigskull328Audit(app, ctx.f);
}


// ---- 2. Halloweenmath Left Broom Symbol --------------------

function runInserthwmleftbroom328(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmleftbroom328Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-left-broom-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\leftbroom' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmleftbroom328(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmleftbroom328Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath left broom symbol such as \\leftbroom or \\rightbroom.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-left-broom-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Left Broom Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmleftbroom328(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmleftbroom328Audit(app, ctx.f);
}


// ---- 3. Halloweenmath Right Broom Symbol --------------------

function runInsertHwmrightbroom328(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertHwmrightbroom328Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-right-broom-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\rightbroom' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleHwmrightbroom328(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleHwmrightbroom328Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath right broom symbol such as \\rightbroom or \\leftbroom.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-right-broom-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Right Broom Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditHwmrightbroom328(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openHwmrightbroom328Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-halloweenmath-big-skull-symbol', 'Insert Halloweenmath Big Skull Symbol',
    'Insert \\bigskull at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['bigskull Insert', 'Halloweenmath Big Skull Symbol Insert', 'bigskull Insert'], runInserthwmbigskull328),
  cmd('cycle-halloweenmath-big-skull-symbol-at-caret', 'Cycle Halloweenmath Big Skull Symbol at Caret',
    'Cycle the halloweenmath big skull symbol at the caret between \\bigskull and \\skull (adds \\usepackage{amssymb} when needed)',
    ['bigskull skull Cycle', 'Halloweenmath Big Skull Symbol Cycle', 'bigskull Cycle'], runCyclehwmbigskull328),
  cmd('audit-halloweenmath-big-skull-symbol-notation', 'Audit Halloweenmath Big Skull Symbol Notation',
    'Check math for pasted Unicode 💀, and spelled-out "halloweenmath big skull symbol" / "halloweenmath big skull", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Big Skull Symbol Check', 'Spelled Halloweenmath Big Skull Symbol Check', 'bigskull Check'], runAudithwmbigskull328),
  cmd('insert-halloweenmath-left-broom-symbol', 'Insert Halloweenmath Left Broom Symbol',
    'Insert \\leftbroom at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['leftbroom Insert', 'Halloweenmath Left Broom Symbol Insert', 'leftbroom Insert'], runInserthwmleftbroom328),
  cmd('cycle-halloweenmath-left-broom-symbol-at-caret', 'Cycle Halloweenmath Left Broom Symbol at Caret',
    'Cycle the halloweenmath left broom symbol at the caret between \\leftbroom and \\rightbroom (adds \\usepackage{amssymb} when needed)',
    ['leftbroom rightbroom Cycle', 'Halloweenmath Left Broom Symbol Cycle', 'leftbroom Cycle'], runCyclehwmleftbroom328),
  cmd('audit-halloweenmath-left-broom-symbol-notation', 'Audit Halloweenmath Left Broom Symbol Notation',
    'Check math for pasted Unicode 🧹, and spelled-out "halloweenmath left broom symbol" / "halloweenmath left broom", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Left Broom Symbol Check', 'Spelled Halloweenmath Left Broom Symbol Check', 'leftbroom Check'], runAudithwmleftbroom328),
  cmd('insert-halloweenmath-right-broom-symbol', 'Insert Halloweenmath Right Broom Symbol',
    'Insert \\rightbroom at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['rightbroom Insert', 'Halloweenmath Right Broom Symbol Insert', 'rightbroom Insert'], runInsertHwmrightbroom328),
  cmd('cycle-halloweenmath-right-broom-symbol-at-caret', 'Cycle Halloweenmath Right Broom Symbol at Caret',
    'Cycle the halloweenmath right broom symbol at the caret between \\rightbroom and \\leftbroom (adds \\usepackage{amssymb} when needed)',
    ['rightbroom leftbroom Cycle', 'Halloweenmath Right Broom Symbol Cycle', 'rightbroom Cycle'], runCycleHwmrightbroom328),
  cmd('audit-halloweenmath-right-broom-symbol-notation', 'Audit Halloweenmath Right Broom Symbol Notation',
    'Check math for pasted Unicode 🧹, and spelled-out "halloweenmath right broom symbol" / "halloweenmath right broom", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Right Broom Symbol Check', 'Spelled Halloweenmath Right Broom Symbol Check', 'rightbroom Check'], runAuditHwmrightbroom328),
]);

export const methods = {};
