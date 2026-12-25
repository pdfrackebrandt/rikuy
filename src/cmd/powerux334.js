// Power-user UI/UX wave 334 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. halloweenmath under right pitchfork symbol notation ergonomics (src/ui/hwmunderrightpitchfork334.js)
// 2. halloweenmath extensible left witch on broom symbol notation ergonomics (src/ui/hwmxleftwitchonbroom334.js)
// 3. halloweenmath extensible right witch on broom symbol notation ergonomics (src/ui/hwmxrightwitchonbroom334.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserthwmunderrightpitchfork334Edits, cyclehwmunderrightpitchfork334Edits, openhwmunderrightpitchfork334Audit } from '../ui/hwmunderrightpitchfork334.js';
import { inserthwmxleftwitchonbroom334Edits, cyclehwmxleftwitchonbroom334Edits, openhwmxleftwitchonbroom334Audit } from '../ui/hwmxleftwitchonbroom334.js';
import { insertHwmxrightwitchonbroom334Edits, cycleHwmxrightwitchonbroom334Edits, openHwmxrightwitchonbroom334Audit } from '../ui/hwmxrightwitchonbroom334.js';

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
















// ---- 1. Halloweenmath Under Right Pitchfork Symbol --------------------

function runInserthwmunderrightpitchfork334(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmunderrightpitchfork334Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-under-right-pitchfork-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\underrightpitchfork' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmunderrightpitchfork334(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmunderrightpitchfork334Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath under right pitchfork symbol such as \\underrightpitchfork or \\underleftpitchfork.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-under-right-pitchfork-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Under Right Pitchfork Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmunderrightpitchfork334(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmunderrightpitchfork334Audit(app, ctx.f);
}


// ---- 2. Halloweenmath Extensible Left Witch On Broom Symbol --------------------

function runInserthwmxleftwitchonbroom334(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmxleftwitchonbroom334Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-extensible-left-witch-on-broom-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\xleftwitchonbroom' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmxleftwitchonbroom334(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmxleftwitchonbroom334Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath extensible left witch on broom symbol such as \\xleftwitchonbroom or \\xrightwitchonbroom.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-extensible-left-witch-on-broom-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Extensible Left Witch On Broom Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmxleftwitchonbroom334(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmxleftwitchonbroom334Audit(app, ctx.f);
}


// ---- 3. Halloweenmath Extensible Right Witch On Broom Symbol --------------------

function runInsertHwmxrightwitchonbroom334(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertHwmxrightwitchonbroom334Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-extensible-right-witch-on-broom-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\xrightwitchonbroom' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleHwmxrightwitchonbroom334(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleHwmxrightwitchonbroom334Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath extensible right witch on broom symbol such as \\xrightwitchonbroom or \\xleftwitchonbroom.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-extensible-right-witch-on-broom-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Extensible Right Witch On Broom Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditHwmxrightwitchonbroom334(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openHwmxrightwitchonbroom334Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-halloweenmath-under-right-pitchfork-symbol', 'Insert Halloweenmath Under Right Pitchfork Symbol',
    'Insert \\underrightpitchfork at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['underrightpitchfork Insert', 'Halloweenmath Under Right Pitchfork Symbol Insert', 'underrightpitchfork Insert'], runInserthwmunderrightpitchfork334),
  cmd('cycle-halloweenmath-under-right-pitchfork-symbol-at-caret', 'Cycle Halloweenmath Under Right Pitchfork Symbol at Caret',
    'Cycle the halloweenmath under right pitchfork symbol at the caret between \\underrightpitchfork and \\underleftpitchfork (adds \\usepackage{amssymb} when needed)',
    ['underrightpitchfork underleftpitchfork Cycle', 'Halloweenmath Under Right Pitchfork Symbol Cycle', 'underrightpitchfork Cycle'], runCyclehwmunderrightpitchfork334),
  cmd('audit-halloweenmath-under-right-pitchfork-symbol-notation', 'Audit Halloweenmath Under Right Pitchfork Symbol Notation',
    'Check math for pasted Unicode 🔱, and spelled-out "halloweenmath under right pitchfork symbol" / "halloweenmath under right pitchfork", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Under Right Pitchfork Symbol Check', 'Spelled Halloweenmath Under Right Pitchfork Symbol Check', 'underrightpitchfork Check'], runAudithwmunderrightpitchfork334),
  cmd('insert-halloweenmath-extensible-left-witch-on-broom-symbol', 'Insert Halloweenmath Extensible Left Witch On Broom Symbol',
    'Insert \\xleftwitchonbroom at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['xleftwitchonbroom Insert', 'Halloweenmath Extensible Left Witch On Broom Symbol Insert', 'xleftwitchonbroom Insert'], runInserthwmxleftwitchonbroom334),
  cmd('cycle-halloweenmath-extensible-left-witch-on-broom-symbol-at-caret', 'Cycle Halloweenmath Extensible Left Witch On Broom Symbol at Caret',
    'Cycle the halloweenmath extensible left witch on broom symbol at the caret between \\xleftwitchonbroom and \\xrightwitchonbroom (adds \\usepackage{amssymb} when needed)',
    ['xleftwitchonbroom xrightwitchonbroom Cycle', 'Halloweenmath Extensible Left Witch On Broom Symbol Cycle', 'xleftwitchonbroom Cycle'], runCyclehwmxleftwitchonbroom334),
  cmd('audit-halloweenmath-extensible-left-witch-on-broom-symbol-notation', 'Audit Halloweenmath Extensible Left Witch On Broom Symbol Notation',
    'Check math for pasted Unicode 🧙, and spelled-out "halloweenmath extensible left witch on broom symbol" / "halloweenmath extensible left witch on broom", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Extensible Left Witch On Broom Symbol Check', 'Spelled Halloweenmath Extensible Left Witch On Broom Symbol Check', 'xleftwitchonbroom Check'], runAudithwmxleftwitchonbroom334),
  cmd('insert-halloweenmath-extensible-right-witch-on-broom-symbol', 'Insert Halloweenmath Extensible Right Witch On Broom Symbol',
    'Insert \\xrightwitchonbroom at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['xrightwitchonbroom Insert', 'Halloweenmath Extensible Right Witch On Broom Symbol Insert', 'xrightwitchonbroom Insert'], runInsertHwmxrightwitchonbroom334),
  cmd('cycle-halloweenmath-extensible-right-witch-on-broom-symbol-at-caret', 'Cycle Halloweenmath Extensible Right Witch On Broom Symbol at Caret',
    'Cycle the halloweenmath extensible right witch on broom symbol at the caret between \\xrightwitchonbroom and \\xleftwitchonbroom (adds \\usepackage{amssymb} when needed)',
    ['xrightwitchonbroom xleftwitchonbroom Cycle', 'Halloweenmath Extensible Right Witch On Broom Symbol Cycle', 'xrightwitchonbroom Cycle'], runCycleHwmxrightwitchonbroom334),
  cmd('audit-halloweenmath-extensible-right-witch-on-broom-symbol-notation', 'Audit Halloweenmath Extensible Right Witch On Broom Symbol Notation',
    'Check math for pasted Unicode 🧙, and spelled-out "halloweenmath extensible right witch on broom symbol" / "halloweenmath extensible right witch on broom", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Extensible Right Witch On Broom Symbol Check', 'Spelled Halloweenmath Extensible Right Witch On Broom Symbol Check', 'xrightwitchonbroom Check'], runAuditHwmxrightwitchonbroom334),
]);

export const methods = {};
