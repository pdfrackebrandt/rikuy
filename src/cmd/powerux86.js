// Power-user UI/UX wave 86 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Complement symbol notation ergonomics (src/ui/compl86.js)
// 2. Surd (radical sign) symbol notation ergonomics (src/ui/surd86.js)
// 3. Dotless i & j symbol notation ergonomics (src/ui/dotless86.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertComplementEdits, cycleComplementEdits, openComplementAudit } from '../ui/compl86.js';
import { insertSurdEdits, cycleSurdEdits, openSurdAudit } from '../ui/surd86.js';
import { insertDotlessIEdits, cycleDotlessEdits, openDotlessAudit } from '../ui/dotless86.js';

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


// ---- 1. Complement symbol ------------------------------------------------------------------------

function runInsertComplement(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertComplementEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-complement-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\complement' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleComplement(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleComplementEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a complement symbol such as \\complement or \\boldsymbol{\\complement}.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-complement-style-at-caret', res.pos)) return false;
  toast(app, 'Complement symbol: ' + res.from + ' \u2192 ' + res.to + (res.addedAms ? ' (added \\usepackage{amsmath})' : '') + '.');
  return true;
}

function runAuditComplement(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openComplementAudit(app, ctx.f);
}

// ---- 2. Surd symbol ------------------------------------------------------------------------------

function runInsertSurd(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertSurdEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-surd-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\surd.');
  return true;
}

function runCycleSurd(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleSurdEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a surd symbol such as \\surd or \\boldsymbol{\\surd}.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-surd-style-at-caret', res.pos)) return false;
  toast(app, 'Surd symbol: ' + res.from + ' \u2192 ' + res.to + (res.addedAms ? ' (added \\usepackage{amsmath})' : '') + '.');
  return true;
}

function runAuditSurd(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openSurdAudit(app, ctx.f);
}

// ---- 3. Dotless i & j symbols --------------------------------------------------------------------

function runInsertDotlessI(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertDotlessIEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-dotless-i', null, res.sel)) return false;
  toast(app, 'Inserted \\imath.');
  return true;
}

function runCycleDotless(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleDotlessEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a dotless letter such as \\imath or \\jmath.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-dotless-letter-at-caret', res.pos)) return false;
  toast(app, 'Dotless letter: ' + res.from + ' \u2192 ' + res.to + '.');
  return true;
}

function runAuditDotless(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openDotlessAudit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-complement-symbol', 'Insert Complement Symbol',
    'Insert \\complement at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Complement Symbol Insert', 'Set Complement Insert', 'Complement Sign Insert'], runInsertComplement),
  cmd('cycle-complement-style-at-caret', 'Cycle Complement Style at Caret',
    'Cycle the complement symbol at the caret between \\complement and \\boldsymbol{\\complement} (adds \\usepackage{amsmath} when needed)',
    ['Complement Bold Cycle', 'Complement Symbol Style Cycle', 'Bold Complement Cycle'], runCycleComplement),
  cmd('audit-complement-notation', 'Audit Complement Notation',
    'Check math for pasted Unicode \u2201, spelled-out "complement", and superscript c after a capital letter (A^c), with Jump buttons (read-only)',
    ['Unicode Complement Check', 'Spelled Complement Check', 'Superscript c Complement Check'], runAuditComplement),
  cmd('insert-surd-symbol', 'Insert Surd Symbol',
    'Insert \\surd at the caret (replacing the selection; in $...$ outside math)',
    ['Surd Symbol Insert', 'Radical Sign Insert', 'Surd Insert'], runInsertSurd),
  cmd('cycle-surd-style-at-caret', 'Cycle Surd Style at Caret',
    'Cycle the surd symbol at the caret between \\surd and \\boldsymbol{\\surd} (adds \\usepackage{amsmath} when needed; leaves \\sqrt alone)',
    ['Surd Bold Cycle', 'Radical Sign Style Cycle', 'Bold Surd Cycle'], runCycleSurd),
  cmd('audit-surd-notation', 'Audit Surd Notation',
    'Check math for a bare pasted Unicode \u221a, spelled-out "surd", and \\textsurd, with Jump buttons (read-only)',
    ['Unicode Surd Check', 'Spelled Surd Check', 'Radical Sign Symbol Check'], runAuditSurd),
  cmd('insert-dotless-i', 'Insert Dotless i',
    'Insert \\imath at the caret (replacing the selection; in $...$ outside math)',
    ['Dotless i Insert', 'Imath Insert', 'Dotless Letter Insert'], runInsertDotlessI),
  cmd('cycle-dotless-letter-at-caret', 'Cycle Dotless Letter at Caret',
    'Cycle the dotless letter at the caret between \\imath and \\jmath',
    ['Dotless i j Cycle', 'Imath Jmath Cycle', 'Dotless Letter Cycle'], runCycleDotless),
  cmd('audit-dotless-letter-notation', 'Audit Dotless Letter Notation',
    'Check math for pasted Unicode \u0131 \u0237, and spelled-out "imath" / "jmath" / "dotless i" / "dotless j", with Jump buttons (read-only)',
    ['Unicode Dotless i Check', 'Unicode Dotless j Check', 'Spelled Dotless Letter Check'], runAuditDotless),
]);

export const methods = {};
