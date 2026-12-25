// Power-user UI/UX wave 331 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. halloweenmath extensible left pitchfork symbol notation ergonomics (src/ui/hwmxleftpitchfork331.js)
// 2. halloweenmath extensible right pitchfork symbol notation ergonomics (src/ui/hwmxrightpitchfork331.js)
// 3. halloweenmath over left broom symbol notation ergonomics (src/ui/hwmoverleftbroom331.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserthwmxleftpitchfork331Edits, cyclehwmxleftpitchfork331Edits, openhwmxleftpitchfork331Audit } from '../ui/hwmxleftpitchfork331.js';
import { inserthwmxrightpitchfork331Edits, cyclehwmxrightpitchfork331Edits, openhwmxrightpitchfork331Audit } from '../ui/hwmxrightpitchfork331.js';
import { insertHwmoverleftbroom331Edits, cycleHwmoverleftbroom331Edits, openHwmoverleftbroom331Audit } from '../ui/hwmoverleftbroom331.js';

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
















// ---- 1. Halloweenmath Extensible Left Pitchfork Symbol --------------------

function runInserthwmxleftpitchfork331(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmxleftpitchfork331Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-extensible-left-pitchfork-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\xleftpitchfork' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmxleftpitchfork331(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmxleftpitchfork331Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath extensible left pitchfork symbol such as \\xleftpitchfork or \\xrightpitchfork.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-extensible-left-pitchfork-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Extensible Left Pitchfork Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmxleftpitchfork331(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmxleftpitchfork331Audit(app, ctx.f);
}


// ---- 2. Halloweenmath Extensible Right Pitchfork Symbol --------------------

function runInserthwmxrightpitchfork331(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmxrightpitchfork331Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-extensible-right-pitchfork-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\xrightpitchfork' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmxrightpitchfork331(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmxrightpitchfork331Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath extensible right pitchfork symbol such as \\xrightpitchfork or \\xleftpitchfork.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-extensible-right-pitchfork-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Extensible Right Pitchfork Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmxrightpitchfork331(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmxrightpitchfork331Audit(app, ctx.f);
}


// ---- 3. Halloweenmath Over Left Broom Symbol --------------------

function runInsertHwmoverleftbroom331(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertHwmoverleftbroom331Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-over-left-broom-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\overleftbroom' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleHwmoverleftbroom331(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleHwmoverleftbroom331Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath over left broom symbol such as \\overleftbroom or \\overrightbroom.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-over-left-broom-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Over Left Broom Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditHwmoverleftbroom331(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openHwmoverleftbroom331Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-halloweenmath-extensible-left-pitchfork-symbol', 'Insert Halloweenmath Extensible Left Pitchfork Symbol',
    'Insert \\xleftpitchfork at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['xleftpitchfork Insert', 'Halloweenmath Extensible Left Pitchfork Symbol Insert', 'xleftpitchfork Insert'], runInserthwmxleftpitchfork331),
  cmd('cycle-halloweenmath-extensible-left-pitchfork-symbol-at-caret', 'Cycle Halloweenmath Extensible Left Pitchfork Symbol at Caret',
    'Cycle the halloweenmath extensible left pitchfork symbol at the caret between \\xleftpitchfork and \\xrightpitchfork (adds \\usepackage{amssymb} when needed)',
    ['xleftpitchfork xrightpitchfork Cycle', 'Halloweenmath Extensible Left Pitchfork Symbol Cycle', 'xleftpitchfork Cycle'], runCyclehwmxleftpitchfork331),
  cmd('audit-halloweenmath-extensible-left-pitchfork-symbol-notation', 'Audit Halloweenmath Extensible Left Pitchfork Symbol Notation',
    'Check math for pasted Unicode 🔱, and spelled-out "halloweenmath extensible left pitchfork symbol" / "halloweenmath extensible left pitchfork", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Extensible Left Pitchfork Symbol Check', 'Spelled Halloweenmath Extensible Left Pitchfork Symbol Check', 'xleftpitchfork Check'], runAudithwmxleftpitchfork331),
  cmd('insert-halloweenmath-extensible-right-pitchfork-symbol', 'Insert Halloweenmath Extensible Right Pitchfork Symbol',
    'Insert \\xrightpitchfork at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['xrightpitchfork Insert', 'Halloweenmath Extensible Right Pitchfork Symbol Insert', 'xrightpitchfork Insert'], runInserthwmxrightpitchfork331),
  cmd('cycle-halloweenmath-extensible-right-pitchfork-symbol-at-caret', 'Cycle Halloweenmath Extensible Right Pitchfork Symbol at Caret',
    'Cycle the halloweenmath extensible right pitchfork symbol at the caret between \\xrightpitchfork and \\xleftpitchfork (adds \\usepackage{amssymb} when needed)',
    ['xrightpitchfork xleftpitchfork Cycle', 'Halloweenmath Extensible Right Pitchfork Symbol Cycle', 'xrightpitchfork Cycle'], runCyclehwmxrightpitchfork331),
  cmd('audit-halloweenmath-extensible-right-pitchfork-symbol-notation', 'Audit Halloweenmath Extensible Right Pitchfork Symbol Notation',
    'Check math for pasted Unicode 🔱, and spelled-out "halloweenmath extensible right pitchfork symbol" / "halloweenmath extensible right pitchfork", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Extensible Right Pitchfork Symbol Check', 'Spelled Halloweenmath Extensible Right Pitchfork Symbol Check', 'xrightpitchfork Check'], runAudithwmxrightpitchfork331),
  cmd('insert-halloweenmath-over-left-broom-symbol', 'Insert Halloweenmath Over Left Broom Symbol',
    'Insert \\overleftbroom at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['overleftbroom Insert', 'Halloweenmath Over Left Broom Symbol Insert', 'overleftbroom Insert'], runInsertHwmoverleftbroom331),
  cmd('cycle-halloweenmath-over-left-broom-symbol-at-caret', 'Cycle Halloweenmath Over Left Broom Symbol at Caret',
    'Cycle the halloweenmath over left broom symbol at the caret between \\overleftbroom and \\overrightbroom (adds \\usepackage{amssymb} when needed)',
    ['overleftbroom overrightbroom Cycle', 'Halloweenmath Over Left Broom Symbol Cycle', 'overleftbroom Cycle'], runCycleHwmoverleftbroom331),
  cmd('audit-halloweenmath-over-left-broom-symbol-notation', 'Audit Halloweenmath Over Left Broom Symbol Notation',
    'Check math for pasted Unicode 🧹, and spelled-out "halloweenmath over left broom symbol" / "halloweenmath over left broom", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Over Left Broom Symbol Check', 'Spelled Halloweenmath Over Left Broom Symbol Check', 'overleftbroom Check'], runAuditHwmoverleftbroom331),
]);

export const methods = {};
