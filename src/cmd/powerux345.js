// Power-user UI/UX wave 345 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. halloweenmath under left fluttering bat symbol notation ergonomics (src/ui/hwmunderleftflutteringbat345.js)
// 2. halloweenmath under right fluttering bat symbol notation ergonomics (src/ui/hwmunderrightflutteringbat345.js)
// 3. halloweenmath extensible left swishing ghost symbol notation ergonomics (src/ui/hwmxleftswishingghost345.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserthwmunderleftflutteringbat345Edits, cyclehwmunderleftflutteringbat345Edits, openhwmunderleftflutteringbat345Audit } from '../ui/hwmunderleftflutteringbat345.js';
import { inserthwmunderrightflutteringbat345Edits, cyclehwmunderrightflutteringbat345Edits, openhwmunderrightflutteringbat345Audit } from '../ui/hwmunderrightflutteringbat345.js';
import { insertHwmxleftswishingghost345Edits, cycleHwmxleftswishingghost345Edits, openHwmxleftswishingghost345Audit } from '../ui/hwmxleftswishingghost345.js';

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
















// ---- 1. Halloweenmath Under Left Fluttering Bat Symbol --------------------

function runInserthwmunderleftflutteringbat345(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmunderleftflutteringbat345Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-under-left-fluttering-bat-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\underleftflutteringbat' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmunderleftflutteringbat345(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmunderleftflutteringbat345Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath under left fluttering bat symbol such as \\underleftflutteringbat or \\underrightflutteringbat.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-under-left-fluttering-bat-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Under Left Fluttering Bat Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmunderleftflutteringbat345(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmunderleftflutteringbat345Audit(app, ctx.f);
}


// ---- 2. Halloweenmath Under Right Fluttering Bat Symbol --------------------

function runInserthwmunderrightflutteringbat345(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmunderrightflutteringbat345Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-under-right-fluttering-bat-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\underrightflutteringbat' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmunderrightflutteringbat345(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmunderrightflutteringbat345Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath under right fluttering bat symbol such as \\underrightflutteringbat or \\underleftflutteringbat.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-under-right-fluttering-bat-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Under Right Fluttering Bat Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmunderrightflutteringbat345(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmunderrightflutteringbat345Audit(app, ctx.f);
}


// ---- 3. Halloweenmath Extensible Left Swishing Ghost Symbol --------------------

function runInsertHwmxleftswishingghost345(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertHwmxleftswishingghost345Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-extensible-left-swishing-ghost-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\xleftswishingghost' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleHwmxleftswishingghost345(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleHwmxleftswishingghost345Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath extensible left swishing ghost symbol such as \\xleftswishingghost or \\xrightswishingghost.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-extensible-left-swishing-ghost-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Extensible Left Swishing Ghost Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditHwmxleftswishingghost345(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openHwmxleftswishingghost345Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-halloweenmath-under-left-fluttering-bat-symbol', 'Insert Halloweenmath Under Left Fluttering Bat Symbol',
    'Insert \\underleftflutteringbat at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['underleftflutteringbat Insert', 'Halloweenmath Under Left Fluttering Bat Symbol Insert', 'underleftflutteringbat Insert'], runInserthwmunderleftflutteringbat345),
  cmd('cycle-halloweenmath-under-left-fluttering-bat-symbol-at-caret', 'Cycle Halloweenmath Under Left Fluttering Bat Symbol at Caret',
    'Cycle the halloweenmath under left fluttering bat symbol at the caret between \\underleftflutteringbat and \\underrightflutteringbat (adds \\usepackage{amssymb} when needed)',
    ['underleftflutteringbat underrightflutteringbat Cycle', 'Halloweenmath Under Left Fluttering Bat Symbol Cycle', 'underleftflutteringbat Cycle'], runCyclehwmunderleftflutteringbat345),
  cmd('audit-halloweenmath-under-left-fluttering-bat-symbol-notation', 'Audit Halloweenmath Under Left Fluttering Bat Symbol Notation',
    'Check math for pasted Unicode 🦇, and spelled-out "halloweenmath under left fluttering bat symbol" / "halloweenmath under left fluttering bat", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Under Left Fluttering Bat Symbol Check', 'Spelled Halloweenmath Under Left Fluttering Bat Symbol Check', 'underleftflutteringbat Check'], runAudithwmunderleftflutteringbat345),
  cmd('insert-halloweenmath-under-right-fluttering-bat-symbol', 'Insert Halloweenmath Under Right Fluttering Bat Symbol',
    'Insert \\underrightflutteringbat at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['underrightflutteringbat Insert', 'Halloweenmath Under Right Fluttering Bat Symbol Insert', 'underrightflutteringbat Insert'], runInserthwmunderrightflutteringbat345),
  cmd('cycle-halloweenmath-under-right-fluttering-bat-symbol-at-caret', 'Cycle Halloweenmath Under Right Fluttering Bat Symbol at Caret',
    'Cycle the halloweenmath under right fluttering bat symbol at the caret between \\underrightflutteringbat and \\underleftflutteringbat (adds \\usepackage{amssymb} when needed)',
    ['underrightflutteringbat underleftflutteringbat Cycle', 'Halloweenmath Under Right Fluttering Bat Symbol Cycle', 'underrightflutteringbat Cycle'], runCyclehwmunderrightflutteringbat345),
  cmd('audit-halloweenmath-under-right-fluttering-bat-symbol-notation', 'Audit Halloweenmath Under Right Fluttering Bat Symbol Notation',
    'Check math for pasted Unicode 🦇, and spelled-out "halloweenmath under right fluttering bat symbol" / "halloweenmath under right fluttering bat", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Under Right Fluttering Bat Symbol Check', 'Spelled Halloweenmath Under Right Fluttering Bat Symbol Check', 'underrightflutteringbat Check'], runAudithwmunderrightflutteringbat345),
  cmd('insert-halloweenmath-extensible-left-swishing-ghost-symbol', 'Insert Halloweenmath Extensible Left Swishing Ghost Symbol',
    'Insert \\xleftswishingghost at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['xleftswishingghost Insert', 'Halloweenmath Extensible Left Swishing Ghost Symbol Insert', 'xleftswishingghost Insert'], runInsertHwmxleftswishingghost345),
  cmd('cycle-halloweenmath-extensible-left-swishing-ghost-symbol-at-caret', 'Cycle Halloweenmath Extensible Left Swishing Ghost Symbol at Caret',
    'Cycle the halloweenmath extensible left swishing ghost symbol at the caret between \\xleftswishingghost and \\xrightswishingghost (adds \\usepackage{amssymb} when needed)',
    ['xleftswishingghost xrightswishingghost Cycle', 'Halloweenmath Extensible Left Swishing Ghost Symbol Cycle', 'xleftswishingghost Cycle'], runCycleHwmxleftswishingghost345),
  cmd('audit-halloweenmath-extensible-left-swishing-ghost-symbol-notation', 'Audit Halloweenmath Extensible Left Swishing Ghost Symbol Notation',
    'Check math for pasted Unicode 👻, and spelled-out "halloweenmath extensible left swishing ghost symbol" / "halloweenmath extensible left swishing ghost", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Extensible Left Swishing Ghost Symbol Check', 'Spelled Halloweenmath Extensible Left Swishing Ghost Symbol Check', 'xleftswishingghost Check'], runAuditHwmxleftswishingghost345),
]);

export const methods = {};
