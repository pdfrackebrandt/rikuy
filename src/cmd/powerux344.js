// Power-user UI/UX wave 344 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. halloweenmath under right swishing ghost symbol notation ergonomics (src/ui/hwmunderrightswishingghost344.js)
// 2. halloweenmath over left fluttering bat symbol notation ergonomics (src/ui/hwmoverleftflutteringbat344.js)
// 3. halloweenmath over right fluttering bat symbol notation ergonomics (src/ui/hwmoverrightflutteringbat344.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserthwmunderrightswishingghost344Edits, cyclehwmunderrightswishingghost344Edits, openhwmunderrightswishingghost344Audit } from '../ui/hwmunderrightswishingghost344.js';
import { inserthwmoverleftflutteringbat344Edits, cyclehwmoverleftflutteringbat344Edits, openhwmoverleftflutteringbat344Audit } from '../ui/hwmoverleftflutteringbat344.js';
import { insertHwmoverrightflutteringbat344Edits, cycleHwmoverrightflutteringbat344Edits, openHwmoverrightflutteringbat344Audit } from '../ui/hwmoverrightflutteringbat344.js';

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
















// ---- 1. Halloweenmath Under Right Swishing Ghost Symbol --------------------

function runInserthwmunderrightswishingghost344(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmunderrightswishingghost344Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-under-right-swishing-ghost-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\underrightswishingghost' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmunderrightswishingghost344(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmunderrightswishingghost344Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath under right swishing ghost symbol such as \\underrightswishingghost or \\underleftswishingghost.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-under-right-swishing-ghost-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Under Right Swishing Ghost Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmunderrightswishingghost344(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmunderrightswishingghost344Audit(app, ctx.f);
}


// ---- 2. Halloweenmath Over Left Fluttering Bat Symbol --------------------

function runInserthwmoverleftflutteringbat344(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmoverleftflutteringbat344Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-over-left-fluttering-bat-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\overleftflutteringbat' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmoverleftflutteringbat344(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmoverleftflutteringbat344Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath over left fluttering bat symbol such as \\overleftflutteringbat or \\overrightflutteringbat.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-over-left-fluttering-bat-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Over Left Fluttering Bat Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmoverleftflutteringbat344(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmoverleftflutteringbat344Audit(app, ctx.f);
}


// ---- 3. Halloweenmath Over Right Fluttering Bat Symbol --------------------

function runInsertHwmoverrightflutteringbat344(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertHwmoverrightflutteringbat344Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-over-right-fluttering-bat-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\overrightflutteringbat' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleHwmoverrightflutteringbat344(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleHwmoverrightflutteringbat344Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath over right fluttering bat symbol such as \\overrightflutteringbat or \\overleftflutteringbat.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-over-right-fluttering-bat-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Over Right Fluttering Bat Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditHwmoverrightflutteringbat344(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openHwmoverrightflutteringbat344Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-halloweenmath-under-right-swishing-ghost-symbol', 'Insert Halloweenmath Under Right Swishing Ghost Symbol',
    'Insert \\underrightswishingghost at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['underrightswishingghost Insert', 'Halloweenmath Under Right Swishing Ghost Symbol Insert', 'underrightswishingghost Insert'], runInserthwmunderrightswishingghost344),
  cmd('cycle-halloweenmath-under-right-swishing-ghost-symbol-at-caret', 'Cycle Halloweenmath Under Right Swishing Ghost Symbol at Caret',
    'Cycle the halloweenmath under right swishing ghost symbol at the caret between \\underrightswishingghost and \\underleftswishingghost (adds \\usepackage{amssymb} when needed)',
    ['underrightswishingghost underleftswishingghost Cycle', 'Halloweenmath Under Right Swishing Ghost Symbol Cycle', 'underrightswishingghost Cycle'], runCyclehwmunderrightswishingghost344),
  cmd('audit-halloweenmath-under-right-swishing-ghost-symbol-notation', 'Audit Halloweenmath Under Right Swishing Ghost Symbol Notation',
    'Check math for pasted Unicode 👻, and spelled-out "halloweenmath under right swishing ghost symbol" / "halloweenmath under right swishing ghost", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Under Right Swishing Ghost Symbol Check', 'Spelled Halloweenmath Under Right Swishing Ghost Symbol Check', 'underrightswishingghost Check'], runAudithwmunderrightswishingghost344),
  cmd('insert-halloweenmath-over-left-fluttering-bat-symbol', 'Insert Halloweenmath Over Left Fluttering Bat Symbol',
    'Insert \\overleftflutteringbat at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['overleftflutteringbat Insert', 'Halloweenmath Over Left Fluttering Bat Symbol Insert', 'overleftflutteringbat Insert'], runInserthwmoverleftflutteringbat344),
  cmd('cycle-halloweenmath-over-left-fluttering-bat-symbol-at-caret', 'Cycle Halloweenmath Over Left Fluttering Bat Symbol at Caret',
    'Cycle the halloweenmath over left fluttering bat symbol at the caret between \\overleftflutteringbat and \\overrightflutteringbat (adds \\usepackage{amssymb} when needed)',
    ['overleftflutteringbat overrightflutteringbat Cycle', 'Halloweenmath Over Left Fluttering Bat Symbol Cycle', 'overleftflutteringbat Cycle'], runCyclehwmoverleftflutteringbat344),
  cmd('audit-halloweenmath-over-left-fluttering-bat-symbol-notation', 'Audit Halloweenmath Over Left Fluttering Bat Symbol Notation',
    'Check math for pasted Unicode 🦇, and spelled-out "halloweenmath over left fluttering bat symbol" / "halloweenmath over left fluttering bat", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Over Left Fluttering Bat Symbol Check', 'Spelled Halloweenmath Over Left Fluttering Bat Symbol Check', 'overleftflutteringbat Check'], runAudithwmoverleftflutteringbat344),
  cmd('insert-halloweenmath-over-right-fluttering-bat-symbol', 'Insert Halloweenmath Over Right Fluttering Bat Symbol',
    'Insert \\overrightflutteringbat at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['overrightflutteringbat Insert', 'Halloweenmath Over Right Fluttering Bat Symbol Insert', 'overrightflutteringbat Insert'], runInsertHwmoverrightflutteringbat344),
  cmd('cycle-halloweenmath-over-right-fluttering-bat-symbol-at-caret', 'Cycle Halloweenmath Over Right Fluttering Bat Symbol at Caret',
    'Cycle the halloweenmath over right fluttering bat symbol at the caret between \\overrightflutteringbat and \\overleftflutteringbat (adds \\usepackage{amssymb} when needed)',
    ['overrightflutteringbat overleftflutteringbat Cycle', 'Halloweenmath Over Right Fluttering Bat Symbol Cycle', 'overrightflutteringbat Cycle'], runCycleHwmoverrightflutteringbat344),
  cmd('audit-halloweenmath-over-right-fluttering-bat-symbol-notation', 'Audit Halloweenmath Over Right Fluttering Bat Symbol Notation',
    'Check math for pasted Unicode 🦇, and spelled-out "halloweenmath over right fluttering bat symbol" / "halloweenmath over right fluttering bat", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Over Right Fluttering Bat Symbol Check', 'Spelled Halloweenmath Over Right Fluttering Bat Symbol Check', 'overrightflutteringbat Check'], runAuditHwmoverrightflutteringbat344),
]);

export const methods = {};
