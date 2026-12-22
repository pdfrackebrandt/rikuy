// Power-user UI/UX wave 72 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Limit notation ergonomics (src/ui/limit72.js)
// 2. Integral notation ergonomics (src/ui/integ72.js)
// 3. Ellipsis & dots in math ergonomics (src/ui/dots72.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertLimitEdits, cycleLimitOpEdits, openLimitAudit } from '../ui/limit72.js';
import { insertIntegralEdits, cycleIntegralEdits, openIntegralAudit } from '../ui/integ72.js';
import { insertCdotsEdits, cycleDotsEdits, openDotsAudit } from '../ui/dots72.js';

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
// ---- 1. Limit notation ---------------------------------------------------------------------------

function runInsertLimit(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLimitEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-limit', null, res.sel)) return false;
  toast(app, 'Inserted \\lim_{' + res.inner + '}.');
  return true;
}

function runCycleLimit(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLimitOpEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a limit operator such as \\lim, \\limsup or \\liminf.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-limit-operator-at-caret', res.pos)) return false;
  toast(app, 'Limit operator: ' + res.from + ' → ' + res.to + '.');
  return true;
}

function runAuditLimit(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLimitAudit(app, ctx.f);
}

// ---- 2. Integral notation ------------------------------------------------------------------------

function runInsertIntegral(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertIntegralEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-definite-integral', null, res.sel)) return false;
  toast(app, 'Inserted \\int_{a}^{b} ' + res.inner + ' \\, \\mathrm{d}x.');
  return true;
}

function runCycleIntegral(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleIntegralEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an integral such as \\int, \\iint, \\iiint or \\oint.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-integral-symbol-at-caret', res.pos)) return false;
  toast(app, 'Integral symbol: ' + res.from + ' → ' + res.to + '.');
  return true;
}

function runAuditIntegral(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openIntegralAudit(app, ctx.f);
}

// ---- 3. Ellipsis & dots in math ------------------------------------------------------------------

function runInsertCdots(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertCdotsEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-centered-dots', null, res.sel)) return false;
  toast(app, 'Inserted \\cdots.');
  return true;
}

function runCycleDots(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleDotsEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on dots in math such as \\ldots, \\cdots or \\dots.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-dots-at-caret', res.pos)) return false;
  toast(app, 'Dots: ' + res.from + ' → ' + res.to + '.');
  return true;
}

function runAuditDots(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openDotsAudit(app, ctx.f);
}

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  {
    id: 'insert-limit',
    name: 'Insert Limit',
    title: 'Insert \\lim_{x \\to a} at the caret (the selection becomes the limit condition; in $...$ outside math), with the condition selected',
    synonyms: ['Limit Scaffold', 'Limit as x Approaches', 'Lim Subscript Insert'],
    when: hasFiles,
    run: (app, _args, at) => runInsertLimit(app, at),
  },
  {
    id: 'cycle-limit-operator-at-caret',
    name: 'Cycle Limit Operator at Caret',
    title: 'Cycle the limit operator at the caret through \\lim, \\limsup, \\liminf, \\varlimsup and \\varliminf, keeping its scripts',
    synonyms: ['Lim Sup Inf Cycle', 'Limit Superior Inferior Cycle', 'Varlimsup Cycle'],
    when: hasFiles,
    run: (app, _args, at) => runCycleLimit(app, at),
  },
  {
    id: 'audit-limit-notation',
    name: 'Audit Limit Notation',
    title: 'Check math for a bare italic "lim", \\lim without a limit condition, "->" arrows in a limit condition, and mixed \\limsup / \\varlimsup styles, with Jump buttons (read-only)',
    synonyms: ['Bare lim in Math Check', 'Limit Condition Check', 'Limit Superior Style Audit'],
    when: hasFiles,
    run: (app, _args, at) => runAuditLimit(app, at),
  },
  {
    id: 'insert-definite-integral',
    name: 'Insert Definite Integral',
    title: 'Insert \\int_{a}^{b} f(x) \\, \\mathrm{d}x at the caret (the selection becomes the integrand; in $...$ outside math), with the integrand selected',
    synonyms: ['Definite Integral Scaffold', 'Integral with Bounds Insert', 'Integrate from a to b'],
    when: hasFiles,
    run: (app, _args, at) => runInsertIntegral(app, at),
  },
  {
    id: 'cycle-integral-symbol-at-caret',
    name: 'Cycle Integral Symbol at Caret',
    title: 'Cycle the integral at the caret through \\int, \\iint, \\iiint and \\oint, keeping its limits',
    synonyms: ['Double Integral Cycle', 'Contour Integral Cycle', 'Multiple Integral Cycle'],
    when: hasFiles,
    run: (app, _args, at) => runCycleIntegral(app, at),
  },
  {
    id: 'audit-integral-notation',
    name: 'Audit Integral Notation',
    title: 'Check integrals for unbraced multi-character limits (\\int_ab), upper limits written before lower limits (\\int^1_0), and mixed \\mathrm{d}x / italic dx differentials, with Jump buttons (read-only)',
    synonyms: ['Unbraced Integral Limits Check', 'Integral Bounds Order Check', 'Differential Style Audit'],
    when: hasFiles,
    run: (app, _args, at) => runAuditIntegral(app, at),
  },
  {
    id: 'insert-centered-dots',
    name: 'Insert Centered Dots',
    title: 'Insert \\cdots at the caret (replacing the selection; in $...$ outside math)',
    synonyms: ['Cdots Insert', 'Centered Ellipsis in Math', 'Middle Dots Insert'],
    when: hasFiles,
    run: (app, _args, at) => runInsertCdots(app, at),
  },
  {
    id: 'cycle-dots-at-caret',
    name: 'Cycle Dots at Caret',
    title: 'Cycle the dots at the caret through \\ldots, \\cdots, \\dots, \\dotsb and \\dotsc',
    synonyms: ['Ldots Cdots Cycle', 'Math Ellipsis Style Cycle', 'Dots Style Cycle'],
    when: hasFiles,
    run: (app, _args, at) => runCycleDots(app, at),
  },
  {
    id: 'audit-ellipsis-and-dots-in-math',
    name: 'Audit Ellipsis & Dots in Math',
    title: 'Check math for literal "..." ellipses, \\ldots between operators (a + \\ldots + z, conventionally \\cdots), and mixed \\ldots / \\dots / \\cdots styles, with Jump buttons (read-only)',
    synonyms: ['Literal Dots in Math Check', 'Ldots Between Plus Signs Check', 'Math Ellipsis Style Audit'],
    when: hasFiles,
    run: (app, _args, at) => runAuditDots(app, at),
  },
]);

export const methods = {};
