// Power-user UI/UX wave 329 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. halloweenmath extensible left broom symbol notation ergonomics (src/ui/hwmxleftbroom329.js)
// 2. halloweenmath extensible right broom symbol notation ergonomics (src/ui/hwmxrightbroom329.js)
// 3. halloweenmath left pitchfork symbol notation ergonomics (src/ui/hwmhmleftpitchfork329.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserthwmxleftbroom329Edits, cyclehwmxleftbroom329Edits, openhwmxleftbroom329Audit } from '../ui/hwmxleftbroom329.js';
import { inserthwmxrightbroom329Edits, cyclehwmxrightbroom329Edits, openhwmxrightbroom329Audit } from '../ui/hwmxrightbroom329.js';
import { insertHwmhmleftpitchfork329Edits, cycleHwmhmleftpitchfork329Edits, openHwmhmleftpitchfork329Audit } from '../ui/hwmhmleftpitchfork329.js';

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
















// ---- 1. Halloweenmath Extensible Left Broom Symbol --------------------

function runInserthwmxleftbroom329(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmxleftbroom329Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-extensible-left-broom-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\xleftbroom' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmxleftbroom329(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmxleftbroom329Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath extensible left broom symbol such as \\xleftbroom or \\leftbroom.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-extensible-left-broom-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Extensible Left Broom Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmxleftbroom329(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmxleftbroom329Audit(app, ctx.f);
}


// ---- 2. Halloweenmath Extensible Right Broom Symbol --------------------

function runInserthwmxrightbroom329(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmxrightbroom329Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-extensible-right-broom-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\xrightbroom' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmxrightbroom329(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmxrightbroom329Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath extensible right broom symbol such as \\xrightbroom or \\rightbroom.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-extensible-right-broom-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Extensible Right Broom Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmxrightbroom329(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmxrightbroom329Audit(app, ctx.f);
}


// ---- 3. Halloweenmath Left Pitchfork Symbol --------------------

function runInsertHwmhmleftpitchfork329(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertHwmhmleftpitchfork329Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-left-pitchfork-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\hmleftpitchfork' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleHwmhmleftpitchfork329(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleHwmhmleftpitchfork329Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath left pitchfork symbol such as \\hmleftpitchfork or \\hmrightpitchfork.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-left-pitchfork-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Left Pitchfork Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditHwmhmleftpitchfork329(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openHwmhmleftpitchfork329Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-halloweenmath-extensible-left-broom-symbol', 'Insert Halloweenmath Extensible Left Broom Symbol',
    'Insert \\xleftbroom at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['xleftbroom Insert', 'Halloweenmath Extensible Left Broom Symbol Insert', 'xleftbroom Insert'], runInserthwmxleftbroom329),
  cmd('cycle-halloweenmath-extensible-left-broom-symbol-at-caret', 'Cycle Halloweenmath Extensible Left Broom Symbol at Caret',
    'Cycle the halloweenmath extensible left broom symbol at the caret between \\xleftbroom and \\leftbroom (adds \\usepackage{amssymb} when needed)',
    ['xleftbroom leftbroom Cycle', 'Halloweenmath Extensible Left Broom Symbol Cycle', 'xleftbroom Cycle'], runCyclehwmxleftbroom329),
  cmd('audit-halloweenmath-extensible-left-broom-symbol-notation', 'Audit Halloweenmath Extensible Left Broom Symbol Notation',
    'Check math for pasted Unicode 🧹, and spelled-out "halloweenmath extensible left broom symbol" / "halloweenmath extensible left broom", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Extensible Left Broom Symbol Check', 'Spelled Halloweenmath Extensible Left Broom Symbol Check', 'xleftbroom Check'], runAudithwmxleftbroom329),
  cmd('insert-halloweenmath-extensible-right-broom-symbol', 'Insert Halloweenmath Extensible Right Broom Symbol',
    'Insert \\xrightbroom at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['xrightbroom Insert', 'Halloweenmath Extensible Right Broom Symbol Insert', 'xrightbroom Insert'], runInserthwmxrightbroom329),
  cmd('cycle-halloweenmath-extensible-right-broom-symbol-at-caret', 'Cycle Halloweenmath Extensible Right Broom Symbol at Caret',
    'Cycle the halloweenmath extensible right broom symbol at the caret between \\xrightbroom and \\rightbroom (adds \\usepackage{amssymb} when needed)',
    ['xrightbroom rightbroom Cycle', 'Halloweenmath Extensible Right Broom Symbol Cycle', 'xrightbroom Cycle'], runCyclehwmxrightbroom329),
  cmd('audit-halloweenmath-extensible-right-broom-symbol-notation', 'Audit Halloweenmath Extensible Right Broom Symbol Notation',
    'Check math for pasted Unicode 🧹, and spelled-out "halloweenmath extensible right broom symbol" / "halloweenmath extensible right broom", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Extensible Right Broom Symbol Check', 'Spelled Halloweenmath Extensible Right Broom Symbol Check', 'xrightbroom Check'], runAudithwmxrightbroom329),
  cmd('insert-halloweenmath-left-pitchfork-symbol', 'Insert Halloweenmath Left Pitchfork Symbol',
    'Insert \\hmleftpitchfork at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['hmleftpitchfork Insert', 'Halloweenmath Left Pitchfork Symbol Insert', 'hmleftpitchfork Insert'], runInsertHwmhmleftpitchfork329),
  cmd('cycle-halloweenmath-left-pitchfork-symbol-at-caret', 'Cycle Halloweenmath Left Pitchfork Symbol at Caret',
    'Cycle the halloweenmath left pitchfork symbol at the caret between \\hmleftpitchfork and \\hmrightpitchfork (adds \\usepackage{amssymb} when needed)',
    ['hmleftpitchfork hmrightpitchfork Cycle', 'Halloweenmath Left Pitchfork Symbol Cycle', 'hmleftpitchfork Cycle'], runCycleHwmhmleftpitchfork329),
  cmd('audit-halloweenmath-left-pitchfork-symbol-notation', 'Audit Halloweenmath Left Pitchfork Symbol Notation',
    'Check math for pasted Unicode 🔱, and spelled-out "halloweenmath left pitchfork symbol" / "halloweenmath left pitchfork", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Left Pitchfork Symbol Check', 'Spelled Halloweenmath Left Pitchfork Symbol Check', 'hmleftpitchfork Check'], runAuditHwmhmleftpitchfork329),
]);

export const methods = {};
