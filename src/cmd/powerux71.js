// Power-user UI/UX wave 71 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Floor & ceiling notation ergonomics (src/ui/floor71.js)
// 2. Modulo & congruence notation ergonomics (src/ui/mod71.js)
// 3. Asymptotic (Landau) notation ergonomics (src/ui/asymp71.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertFloorEdits, cycleFloorCeilingEdits, openFloorCeilingAudit } from '../ui/floor71.js';
import { insertCongruenceEdits, cycleModulusEdits, openModuloAudit } from '../ui/mod71.js';
import { insertBigOEdits, cycleAsymptoticEdits, openAsymptoticAudit } from '../ui/asymp71.js';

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

// ---- 1. Floor & ceiling notation -----------------------------------------------------------------

function runInsertFloor(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertFloorEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-floor', null, res.sel)) return false;
  toast(app, 'Inserted \\lfloor ' + res.inner + ' \\rfloor.');
  return true;
}

function runCycleFloor(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleFloorCeilingEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a floor \\lfloor x \\rfloor or ceiling \\lceil x \\rceil.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-floor-ceiling-at-caret', res.pos)) return false;
  toast(app, 'Floor / ceiling: ' + res.from + ' → ' + res.to + '.');
  return true;
}

function runAuditFloor(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openFloorCeilingAudit(app, ctx.f);
}

// ---- 2. Modulo & congruence notation -------------------------------------------------------------

function runInsertCong(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertCongruenceEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-congruence', null, res.sel)) return false;
  toast(app, 'Inserted congruence ' + res.left + ' \\equiv b \\pmod{n}.' + (res.addedAms ? ' Added \\usepackage{amsmath}.' : ''));
  return true;
}

function runCycleMod(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleModulusEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a modulus such as \\pmod{n}, \\mod n, \\bmod n or (mod n).'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-modulus-notation-at-caret', res.pos)) return false;
  toast(app, 'Modulus notation: ' + res.from + ' → ' + res.to + '.');
  return true;
}

function runAuditMod(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openModuloAudit(app, ctx.f);
}

// ---- 3. Asymptotic notation ----------------------------------------------------------------------

function runInsertBigO(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertBigOEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-big-o-term', null, res.sel)) return false;
  toast(app, 'Inserted O(' + res.inner + ').');
  return true;
}

function runCycleAsymp(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleAsymptoticEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an asymptotic term such as O(n), o(n), \\Theta(n) or \\Omega(n).'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-asymptotic-notation-at-caret', res.pos)) return false;
  toast(app, 'Asymptotic notation: ' + res.from + ' → ' + res.to + '.');
  return true;
}

function runAuditAsymp(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openAsymptoticAudit(app, ctx.f);
}

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  {
    id: 'insert-floor',
    name: 'Insert Floor',
    title: 'Insert \\lfloor x \\rfloor at the caret (wrapping the selection; in $...$ outside math), with the content selected',
    synonyms: ['Floor Function Scaffold', 'Greatest Integer Brackets', 'Round Down Brackets'],
    when: hasFiles,
    run: (app, _args, at) => runInsertFloor(app, at),
  },
  {
    id: 'cycle-floor-ceiling-at-caret',
    name: 'Cycle Floor / Ceiling at Caret',
    title: 'Cycle the floor or ceiling at the caret through \\lfloor x \\rfloor, \\lceil x \\rceil, \\left\\lfloor x \\right\\rfloor and \\left\\lceil x \\right\\rceil',
    synonyms: ['Floor to Ceiling Cycle', 'Ceiling Brackets Cycle', 'Sized Floor Delimiters'],
    when: hasFiles,
    run: (app, _args, at) => runCycleFloor(app, at),
  },
  {
    id: 'audit-floor-and-ceiling-notation',
    name: 'Audit Floor & Ceiling Notation',
    title: 'Check math for unmatched \\lfloor / \\rfloor or \\lceil / \\rceil, square brackets [x] used as a floor, and mixed sized and unsized floor delimiters, with Jump buttons (read-only)',
    synonyms: ['Unmatched Floor Check', 'Square Bracket Floor Check', 'Ceiling Notation Audit'],
    when: hasFiles,
    run: (app, _args, at) => runAuditFloor(app, at),
  },
  {
    id: 'insert-congruence',
    name: 'Insert Congruence',
    title: 'Insert a \\equiv b \\pmod{n} at the caret (in $...$ outside math); a selection becomes the left side; adds \\usepackage{amsmath} when missing',
    synonyms: ['Modular Congruence Scaffold', 'Congruent Modulo Insert', 'Number Theory Congruence'],
    when: hasFiles,
    run: (app, _args, at) => runInsertCong(app, at),
  },
  {
    id: 'cycle-modulus-notation-at-caret',
    name: 'Cycle Modulus Notation at Caret',
    title: 'Cycle the modulus at the caret through \\pmod{n}, \\mod{n}, \\bmod n and (\\mathrm{mod}\\ n)',
    synonyms: ['pmod mod bmod Cycle', 'Modulo Style Cycle', 'Parenthesised Modulus Cycle'],
    when: hasFiles,
    run: (app, _args, at) => runCycleMod(app, at),
  },
  {
    id: 'audit-modulo-and-congruence-notation',
    name: 'Audit Modulo & Congruence Notation',
    title: 'Check math for a bare italic "mod", \\equiv congruences without a modulus, mixed \\pmod / \\bmod / (mod n) styles, and \\pmod used without amsmath, with Jump buttons (read-only)',
    synonyms: ['Bare mod in Math Check', 'Congruence Modulus Check', 'Modulo Style Audit'],
    when: hasFiles,
    run: (app, _args, at) => runAuditMod(app, at),
  },
  {
    id: 'insert-big-o-term',
    name: 'Insert Big-O Term',
    title: 'Insert O(n) at the caret (wrapping the selection as the argument; in $...$ outside math), with the argument selected',
    synonyms: ['Landau Symbol Scaffold', 'Big O Notation Insert', 'Complexity Term Insert'],
    when: hasFiles,
    run: (app, _args, at) => runInsertBigO(app, at),
  },
  {
    id: 'cycle-asymptotic-notation-at-caret',
    name: 'Cycle Asymptotic Notation at Caret',
    title: 'Cycle the asymptotic term at the caret through O(n), o(n), \\Theta(n), \\Omega(n) and \\mathcal{O}(n)',
    synonyms: ['Landau Symbol Cycle', 'Theta Omega Little-o Cycle', 'Big O Style Cycle'],
    when: hasFiles,
    run: (app, _args, at) => runCycleAsymp(app, at),
  },
  {
    id: 'audit-asymptotic-notation',
    name: 'Audit Asymptotic Notation',
    title: 'Check for mixed big-O styles (O, \\mathcal{O}, \\mathrm{O}), lowercase o(n) beside big-O terms, and O(n) typed outside math mode, with Jump buttons (read-only)',
    synonyms: ['Mixed Big O Style Check', 'Landau Notation Audit', 'Complexity Notation Check'],
    when: hasFiles,
    run: (app, _args, at) => runAuditAsymp(app, at),
  },
]);

export const methods = {};
