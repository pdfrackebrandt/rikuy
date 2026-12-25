// Power-user UI/UX wave 346 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. halloweenmath extensible right swishing ghost symbol notation ergonomics (src/ui/hwmxrightswishingghost346.js)
// 2. halloweenmath extensible left fluttering bat symbol notation ergonomics (src/ui/hwmxleftflutteringbat346.js)
// 3. halloweenmath extensible right fluttering bat symbol notation ergonomics (src/ui/hwmxrightflutteringbat346.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserthwmxrightswishingghost346Edits, cyclehwmxrightswishingghost346Edits, openhwmxrightswishingghost346Audit } from '../ui/hwmxrightswishingghost346.js';
import { inserthwmxleftflutteringbat346Edits, cyclehwmxleftflutteringbat346Edits, openhwmxleftflutteringbat346Audit } from '../ui/hwmxleftflutteringbat346.js';
import { insertHwmxrightflutteringbat346Edits, cycleHwmxrightflutteringbat346Edits, openHwmxrightflutteringbat346Audit } from '../ui/hwmxrightflutteringbat346.js';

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
















// ---- 1. Halloweenmath Extensible Right Swishing Ghost Symbol --------------------

function runInserthwmxrightswishingghost346(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmxrightswishingghost346Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-extensible-right-swishing-ghost-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\xrightswishingghost' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmxrightswishingghost346(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmxrightswishingghost346Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath extensible right swishing ghost symbol such as \\xrightswishingghost or \\xleftswishingghost.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-extensible-right-swishing-ghost-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Extensible Right Swishing Ghost Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmxrightswishingghost346(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmxrightswishingghost346Audit(app, ctx.f);
}


// ---- 2. Halloweenmath Extensible Left Fluttering Bat Symbol --------------------

function runInserthwmxleftflutteringbat346(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmxleftflutteringbat346Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-extensible-left-fluttering-bat-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\xleftflutteringbat' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmxleftflutteringbat346(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmxleftflutteringbat346Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath extensible left fluttering bat symbol such as \\xleftflutteringbat or \\xrightflutteringbat.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-extensible-left-fluttering-bat-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Extensible Left Fluttering Bat Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmxleftflutteringbat346(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmxleftflutteringbat346Audit(app, ctx.f);
}


// ---- 3. Halloweenmath Extensible Right Fluttering Bat Symbol --------------------

function runInsertHwmxrightflutteringbat346(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertHwmxrightflutteringbat346Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-extensible-right-fluttering-bat-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\xrightflutteringbat' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleHwmxrightflutteringbat346(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleHwmxrightflutteringbat346Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath extensible right fluttering bat symbol such as \\xrightflutteringbat or \\xleftflutteringbat.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-extensible-right-fluttering-bat-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Extensible Right Fluttering Bat Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditHwmxrightflutteringbat346(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openHwmxrightflutteringbat346Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-halloweenmath-extensible-right-swishing-ghost-symbol', 'Insert Halloweenmath Extensible Right Swishing Ghost Symbol',
    'Insert \\xrightswishingghost at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['xrightswishingghost Insert', 'Halloweenmath Extensible Right Swishing Ghost Symbol Insert', 'xrightswishingghost Insert'], runInserthwmxrightswishingghost346),
  cmd('cycle-halloweenmath-extensible-right-swishing-ghost-symbol-at-caret', 'Cycle Halloweenmath Extensible Right Swishing Ghost Symbol at Caret',
    'Cycle the halloweenmath extensible right swishing ghost symbol at the caret between \\xrightswishingghost and \\xleftswishingghost (adds \\usepackage{amssymb} when needed)',
    ['xrightswishingghost xleftswishingghost Cycle', 'Halloweenmath Extensible Right Swishing Ghost Symbol Cycle', 'xrightswishingghost Cycle'], runCyclehwmxrightswishingghost346),
  cmd('audit-halloweenmath-extensible-right-swishing-ghost-symbol-notation', 'Audit Halloweenmath Extensible Right Swishing Ghost Symbol Notation',
    'Check math for pasted Unicode 👻, and spelled-out "halloweenmath extensible right swishing ghost symbol" / "halloweenmath extensible right swishing ghost", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Extensible Right Swishing Ghost Symbol Check', 'Spelled Halloweenmath Extensible Right Swishing Ghost Symbol Check', 'xrightswishingghost Check'], runAudithwmxrightswishingghost346),
  cmd('insert-halloweenmath-extensible-left-fluttering-bat-symbol', 'Insert Halloweenmath Extensible Left Fluttering Bat Symbol',
    'Insert \\xleftflutteringbat at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['xleftflutteringbat Insert', 'Halloweenmath Extensible Left Fluttering Bat Symbol Insert', 'xleftflutteringbat Insert'], runInserthwmxleftflutteringbat346),
  cmd('cycle-halloweenmath-extensible-left-fluttering-bat-symbol-at-caret', 'Cycle Halloweenmath Extensible Left Fluttering Bat Symbol at Caret',
    'Cycle the halloweenmath extensible left fluttering bat symbol at the caret between \\xleftflutteringbat and \\xrightflutteringbat (adds \\usepackage{amssymb} when needed)',
    ['xleftflutteringbat xrightflutteringbat Cycle', 'Halloweenmath Extensible Left Fluttering Bat Symbol Cycle', 'xleftflutteringbat Cycle'], runCyclehwmxleftflutteringbat346),
  cmd('audit-halloweenmath-extensible-left-fluttering-bat-symbol-notation', 'Audit Halloweenmath Extensible Left Fluttering Bat Symbol Notation',
    'Check math for pasted Unicode 🦇, and spelled-out "halloweenmath extensible left fluttering bat symbol" / "halloweenmath extensible left fluttering bat", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Extensible Left Fluttering Bat Symbol Check', 'Spelled Halloweenmath Extensible Left Fluttering Bat Symbol Check', 'xleftflutteringbat Check'], runAudithwmxleftflutteringbat346),
  cmd('insert-halloweenmath-extensible-right-fluttering-bat-symbol', 'Insert Halloweenmath Extensible Right Fluttering Bat Symbol',
    'Insert \\xrightflutteringbat at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['xrightflutteringbat Insert', 'Halloweenmath Extensible Right Fluttering Bat Symbol Insert', 'xrightflutteringbat Insert'], runInsertHwmxrightflutteringbat346),
  cmd('cycle-halloweenmath-extensible-right-fluttering-bat-symbol-at-caret', 'Cycle Halloweenmath Extensible Right Fluttering Bat Symbol at Caret',
    'Cycle the halloweenmath extensible right fluttering bat symbol at the caret between \\xrightflutteringbat and \\xleftflutteringbat (adds \\usepackage{amssymb} when needed)',
    ['xrightflutteringbat xleftflutteringbat Cycle', 'Halloweenmath Extensible Right Fluttering Bat Symbol Cycle', 'xrightflutteringbat Cycle'], runCycleHwmxrightflutteringbat346),
  cmd('audit-halloweenmath-extensible-right-fluttering-bat-symbol-notation', 'Audit Halloweenmath Extensible Right Fluttering Bat Symbol Notation',
    'Check math for pasted Unicode 🦇, and spelled-out "halloweenmath extensible right fluttering bat symbol" / "halloweenmath extensible right fluttering bat", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Extensible Right Fluttering Bat Symbol Check', 'Spelled Halloweenmath Extensible Right Fluttering Bat Symbol Check', 'xrightflutteringbat Check'], runAuditHwmxrightflutteringbat346),
]);

export const methods = {};
