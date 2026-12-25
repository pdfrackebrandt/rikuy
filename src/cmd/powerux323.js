// Power-user UI/UX wave 323 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. keystroke spacebar symbol notation ergonomics (src/ui/keyspacebar323.js)
// 2. keystroke bspace symbol notation ergonomics (src/ui/keybspace323.js)
// 3. keystroke altgr symbol notation ergonomics (src/ui/keyaltgr323.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertkeyspacebar323Edits, cyclekeyspacebar323Edits, openkeyspacebar323Audit } from '../ui/keyspacebar323.js';
import { insertkeybspace323Edits, cyclekeybspace323Edits, openkeybspace323Audit } from '../ui/keybspace323.js';
import { insertKeyaltgr323Edits, cycleKeyaltgr323Edits, openKeyaltgr323Audit } from '../ui/keyaltgr323.js';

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
















// ---- 1. Keystroke Spacebar Symbol --------------------

function runInsertkeyspacebar323(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertkeyspacebar323Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-keystroke-spacebar-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Spacebar' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclekeyspacebar323(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclekeyspacebar323Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a keystroke spacebar symbol such as \\Spacebar or \\BSpace.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-keystroke-spacebar-symbol-at-caret', res.pos)) return false;
  toast(app, 'Keystroke Spacebar Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditkeyspacebar323(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openkeyspacebar323Audit(app, ctx.f);
}


// ---- 2. Keystroke BSpace Symbol --------------------

function runInsertkeybspace323(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertkeybspace323Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-keystroke-bspace-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\BSpace' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclekeybspace323(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclekeybspace323Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a keystroke bspace symbol such as \\BSpace or \\Spacebar.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-keystroke-bspace-symbol-at-caret', res.pos)) return false;
  toast(app, 'Keystroke BSpace Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditkeybspace323(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openkeybspace323Audit(app, ctx.f);
}


// ---- 3. Keystroke AltGr Symbol --------------------

function runInsertKeyaltgr323(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertKeyaltgr323Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-keystroke-altgr-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\AltGr' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleKeyaltgr323(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleKeyaltgr323Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a keystroke altgr symbol such as \\AltGr or \\Alt.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-keystroke-altgr-symbol-at-caret', res.pos)) return false;
  toast(app, 'Keystroke AltGr Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditKeyaltgr323(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openKeyaltgr323Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-keystroke-spacebar-symbol', 'Insert Keystroke Spacebar Symbol',
    'Insert \\Spacebar at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Spacebar Insert', 'Keystroke Spacebar Symbol Insert', 'Spacebar Insert'], runInsertkeyspacebar323),
  cmd('cycle-keystroke-spacebar-symbol-at-caret', 'Cycle Keystroke Spacebar Symbol at Caret',
    'Cycle the keystroke spacebar symbol at the caret between \\Spacebar and \\BSpace (adds \\usepackage{amssymb} when needed)',
    ['Spacebar BSpace Cycle', 'Keystroke Spacebar Symbol Cycle', 'Spacebar Cycle'], runCyclekeyspacebar323),
  cmd('audit-keystroke-spacebar-symbol-notation', 'Audit Keystroke Spacebar Symbol Notation',
    'Check math for pasted Unicode ␣, and spelled-out "keystroke spacebar symbol" / "keystroke spacebar", with Jump buttons (read-only)',
    ['Unicode Keystroke Spacebar Symbol Check', 'Spelled Keystroke Spacebar Symbol Check', 'Spacebar Check'], runAuditkeyspacebar323),
  cmd('insert-keystroke-bspace-symbol', 'Insert Keystroke BSpace Symbol',
    'Insert \\BSpace at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['BSpace Insert', 'Keystroke BSpace Symbol Insert', 'BSpace Insert'], runInsertkeybspace323),
  cmd('cycle-keystroke-bspace-symbol-at-caret', 'Cycle Keystroke BSpace Symbol at Caret',
    'Cycle the keystroke bspace symbol at the caret between \\BSpace and \\Spacebar (adds \\usepackage{amssymb} when needed)',
    ['BSpace Spacebar Cycle', 'Keystroke BSpace Symbol Cycle', 'BSpace Cycle'], runCyclekeybspace323),
  cmd('audit-keystroke-bspace-symbol-notation', 'Audit Keystroke BSpace Symbol Notation',
    'Check math for pasted Unicode ⌫, and spelled-out "keystroke bspace symbol" / "keystroke bspace", with Jump buttons (read-only)',
    ['Unicode Keystroke BSpace Symbol Check', 'Spelled Keystroke BSpace Symbol Check', 'BSpace Check'], runAuditkeybspace323),
  cmd('insert-keystroke-altgr-symbol', 'Insert Keystroke AltGr Symbol',
    'Insert \\AltGr at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['AltGr Insert', 'Keystroke AltGr Symbol Insert', 'AltGr Insert'], runInsertKeyaltgr323),
  cmd('cycle-keystroke-altgr-symbol-at-caret', 'Cycle Keystroke AltGr Symbol at Caret',
    'Cycle the keystroke altgr symbol at the caret between \\AltGr and \\Alt (adds \\usepackage{amssymb} when needed)',
    ['AltGr Alt Cycle', 'Keystroke AltGr Symbol Cycle', 'AltGr Cycle'], runCycleKeyaltgr323),
  cmd('audit-keystroke-altgr-symbol-notation', 'Audit Keystroke AltGr Symbol Notation',
    'Check math for pasted Unicode ⌥, and spelled-out "keystroke altgr symbol" / "keystroke altgr", with Jump buttons (read-only)',
    ['Unicode Keystroke AltGr Symbol Check', 'Spelled Keystroke AltGr Symbol Check', 'AltGr Check'], runAuditKeyaltgr323),
]);

export const methods = {};
