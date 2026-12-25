// Power-user UI/UX wave 330 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. halloweenmath right pitchfork symbol notation ergonomics (src/ui/hwmhmrightpitchfork330.js)
// 2. halloweenmath over bat symbol notation ergonomics (src/ui/hwmoverbat330.js)
// 3. halloweenmath under bat symbol notation ergonomics (src/ui/hwmunderbat330.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserthwmhmrightpitchfork330Edits, cyclehwmhmrightpitchfork330Edits, openhwmhmrightpitchfork330Audit } from '../ui/hwmhmrightpitchfork330.js';
import { inserthwmoverbat330Edits, cyclehwmoverbat330Edits, openhwmoverbat330Audit } from '../ui/hwmoverbat330.js';
import { insertHwmunderbat330Edits, cycleHwmunderbat330Edits, openHwmunderbat330Audit } from '../ui/hwmunderbat330.js';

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
















// ---- 1. Halloweenmath Right Pitchfork Symbol --------------------

function runInserthwmhmrightpitchfork330(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmhmrightpitchfork330Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-right-pitchfork-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\hmrightpitchfork' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmhmrightpitchfork330(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmhmrightpitchfork330Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath right pitchfork symbol such as \\hmrightpitchfork or \\hmleftpitchfork.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-right-pitchfork-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Right Pitchfork Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmhmrightpitchfork330(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmhmrightpitchfork330Audit(app, ctx.f);
}


// ---- 2. Halloweenmath Over Bat Symbol --------------------

function runInserthwmoverbat330(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmoverbat330Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-over-bat-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\overbat' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmoverbat330(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmoverbat330Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath over bat symbol such as \\overbat or \\underbat.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-over-bat-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Over Bat Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmoverbat330(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmoverbat330Audit(app, ctx.f);
}


// ---- 3. Halloweenmath Under Bat Symbol --------------------

function runInsertHwmunderbat330(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertHwmunderbat330Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-under-bat-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\underbat' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleHwmunderbat330(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleHwmunderbat330Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath under bat symbol such as \\underbat or \\overbat.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-under-bat-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Under Bat Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditHwmunderbat330(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openHwmunderbat330Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-halloweenmath-right-pitchfork-symbol', 'Insert Halloweenmath Right Pitchfork Symbol',
    'Insert \\hmrightpitchfork at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['hmrightpitchfork Insert', 'Halloweenmath Right Pitchfork Symbol Insert', 'hmrightpitchfork Insert'], runInserthwmhmrightpitchfork330),
  cmd('cycle-halloweenmath-right-pitchfork-symbol-at-caret', 'Cycle Halloweenmath Right Pitchfork Symbol at Caret',
    'Cycle the halloweenmath right pitchfork symbol at the caret between \\hmrightpitchfork and \\hmleftpitchfork (adds \\usepackage{amssymb} when needed)',
    ['hmrightpitchfork hmleftpitchfork Cycle', 'Halloweenmath Right Pitchfork Symbol Cycle', 'hmrightpitchfork Cycle'], runCyclehwmhmrightpitchfork330),
  cmd('audit-halloweenmath-right-pitchfork-symbol-notation', 'Audit Halloweenmath Right Pitchfork Symbol Notation',
    'Check math for pasted Unicode 🔱, and spelled-out "halloweenmath right pitchfork symbol" / "halloweenmath right pitchfork", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Right Pitchfork Symbol Check', 'Spelled Halloweenmath Right Pitchfork Symbol Check', 'hmrightpitchfork Check'], runAudithwmhmrightpitchfork330),
  cmd('insert-halloweenmath-over-bat-symbol', 'Insert Halloweenmath Over Bat Symbol',
    'Insert \\overbat at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['overbat Insert', 'Halloweenmath Over Bat Symbol Insert', 'overbat Insert'], runInserthwmoverbat330),
  cmd('cycle-halloweenmath-over-bat-symbol-at-caret', 'Cycle Halloweenmath Over Bat Symbol at Caret',
    'Cycle the halloweenmath over bat symbol at the caret between \\overbat and \\underbat (adds \\usepackage{amssymb} when needed)',
    ['overbat underbat Cycle', 'Halloweenmath Over Bat Symbol Cycle', 'overbat Cycle'], runCyclehwmoverbat330),
  cmd('audit-halloweenmath-over-bat-symbol-notation', 'Audit Halloweenmath Over Bat Symbol Notation',
    'Check math for pasted Unicode 🦇, and spelled-out "halloweenmath over bat symbol" / "halloweenmath over bat", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Over Bat Symbol Check', 'Spelled Halloweenmath Over Bat Symbol Check', 'overbat Check'], runAudithwmoverbat330),
  cmd('insert-halloweenmath-under-bat-symbol', 'Insert Halloweenmath Under Bat Symbol',
    'Insert \\underbat at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['underbat Insert', 'Halloweenmath Under Bat Symbol Insert', 'underbat Insert'], runInsertHwmunderbat330),
  cmd('cycle-halloweenmath-under-bat-symbol-at-caret', 'Cycle Halloweenmath Under Bat Symbol at Caret',
    'Cycle the halloweenmath under bat symbol at the caret between \\underbat and \\overbat (adds \\usepackage{amssymb} when needed)',
    ['underbat overbat Cycle', 'Halloweenmath Under Bat Symbol Cycle', 'underbat Cycle'], runCycleHwmunderbat330),
  cmd('audit-halloweenmath-under-bat-symbol-notation', 'Audit Halloweenmath Under Bat Symbol Notation',
    'Check math for pasted Unicode 🦇, and spelled-out "halloweenmath under bat symbol" / "halloweenmath under bat", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Under Bat Symbol Check', 'Spelled Halloweenmath Under Bat Symbol Check', 'underbat Check'], runAuditHwmunderbat330),
]);

export const methods = {};
