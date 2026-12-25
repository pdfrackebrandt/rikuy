// Power-user UI/UX wave 200 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. marvosym fax symbol notation ergonomics (src/ui/mvfax200.js)
// 2. marvosym email ct symbol notation ergonomics (src/ui/emailct200.js)
// 3. marvosym striking through symbol notation ergonomics (src/ui/strikingthrough200.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertMvfax200Edits, cycleMvfax200Edits, openMvfax200Audit } from '../ui/mvfax200.js';
import { insertEmailct200Edits, cycleEmailct200Edits, openEmailct200Audit } from '../ui/emailct200.js';
import { insertStrikingthrough200Edits, cycleStrikingthrough200Edits, openStrikingthrough200Audit } from '../ui/strikingthrough200.js';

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
















// ---- 1. Marvosym FAX Symbol --------------------

function runInsertMvfax200(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMvfax200Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-fax-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\FAX' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMvfax200(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMvfax200Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym fax symbol such as \\FAX or \\Fax.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-fax-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym FAX Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMvfax200(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMvfax200Audit(app, ctx.f);
}


// ---- 2. Marvosym Email CT Symbol --------------------

function runInsertEmailct200(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertEmailct200Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-email-ct-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\EmailCT' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleEmailct200(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleEmailct200Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym email ct symbol such as \\EmailCT or \\Email.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-email-ct-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Email CT Symbol: ' + res.from + ' ✉ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditEmailct200(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openEmailct200Audit(app, ctx.f);
}


// ---- 3. Marvosym Striking Through Symbol --------------------

function runInsertStrikingthrough200(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertStrikingthrough200Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-striking-through-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\StrikingThrough' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleStrikingthrough200(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleStrikingthrough200Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym striking through symbol such as \\StrikingThrough or \\Lightning.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-striking-through-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Striking Through Symbol: ' + res.from + ' 🗲 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditStrikingthrough200(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openStrikingthrough200Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-marvosym-fax-symbol', 'Insert Marvosym FAX Symbol',
    'Insert \\FAX at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['FAX Insert', 'Marvosym FAX Symbol Insert', 'FAX Insert'], runInsertMvfax200),
  cmd('cycle-marvosym-fax-symbol-at-caret', 'Cycle Marvosym FAX Symbol at Caret',
    'Cycle the marvosym fax symbol at the caret between \\FAX and \\Fax (adds \\usepackage{amssymb} when needed)',
    ['FAX Fax Cycle', 'Marvosym FAX Symbol Cycle', 'FAX Cycle'], runCycleMvfax200),
  cmd('audit-marvosym-fax-symbol-notation', 'Audit Marvosym FAX Symbol Notation',
    'Check math for pasted Unicode 📠, and spelled-out "marvosym fax symbol" / "marvosym fax", with Jump buttons (read-only)',
    ['Unicode Marvosym FAX Symbol Check', 'Spelled Marvosym FAX Symbol Check', 'FAX Check'], runAuditMvfax200),
  cmd('insert-marvosym-email-ct-symbol', 'Insert Marvosym Email CT Symbol',
    'Insert \\EmailCT at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['EmailCT Insert', 'Marvosym Email CT Symbol Insert', 'EmailCT Insert'], runInsertEmailct200),
  cmd('cycle-marvosym-email-ct-symbol-at-caret', 'Cycle Marvosym Email CT Symbol at Caret',
    'Cycle the marvosym email ct symbol at the caret between \\EmailCT and \\Email (adds \\usepackage{amssymb} when needed)',
    ['EmailCT Email Cycle', 'Marvosym Email CT Symbol Cycle', 'EmailCT Cycle'], runCycleEmailct200),
  cmd('audit-marvosym-email-ct-symbol-notation', 'Audit Marvosym Email CT Symbol Notation',
    'Check math for pasted Unicode ✉, and spelled-out "marvosym email ct symbol" / "marvosym email ct", with Jump buttons (read-only)',
    ['Unicode Marvosym Email CT Symbol Check', 'Spelled Marvosym Email CT Symbol Check', 'EmailCT Check'], runAuditEmailct200),
  cmd('insert-marvosym-striking-through-symbol', 'Insert Marvosym Striking Through Symbol',
    'Insert \\StrikingThrough at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['StrikingThrough Insert', 'Marvosym Striking Through Symbol Insert', 'StrikingThrough Insert'], runInsertStrikingthrough200),
  cmd('cycle-marvosym-striking-through-symbol-at-caret', 'Cycle Marvosym Striking Through Symbol at Caret',
    'Cycle the marvosym striking through symbol at the caret between \\StrikingThrough and \\Lightning (adds \\usepackage{amssymb} when needed)',
    ['StrikingThrough Lightning Cycle', 'Marvosym Striking Through Symbol Cycle', 'StrikingThrough Cycle'], runCycleStrikingthrough200),
  cmd('audit-marvosym-striking-through-symbol-notation', 'Audit Marvosym Striking Through Symbol Notation',
    'Check math for pasted Unicode 🗲, and spelled-out "marvosym striking through symbol" / "marvosym striking through", with Jump buttons (read-only)',
    ['Unicode Marvosym Striking Through Symbol Check', 'Spelled Marvosym Striking Through Symbol Check', 'StrikingThrough Check'], runAuditStrikingthrough200),
]);

export const methods = {};
