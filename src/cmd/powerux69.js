// Power-user UI/UX wave 69 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Derivative notation ergonomics (src/ui/deriv69.js)
// 2. Interval & set-range notation ergonomics (src/ui/interv69.js)
// 3. Greek letters in math ergonomics (src/ui/greek69.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertDerivativeFractionEdits, cycleDerivativeNotationEdits, openDerivativeNotationAudit } from '../ui/deriv69.js';
import { insertIntervalNotationEdits, cycleIntervalEndpointBracketsEdits, openIntervalRangeAudit } from '../ui/interv69.js';
import { convertGreekLetterNamesEdits, cycleGreekVariantEdits, openGreekOutsideMathAudit } from '../ui/greek69.js';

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

// ---- 1. Derivative notation ----------------------------------------------------------------------

function runInsertDeriv(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertDerivativeFractionEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-derivative-fraction', null, res.sel)) return false;
  toast(app, res.partial ? 'Inserted partial derivative \\frac{\\partial ' + res.num + '}{\\partial x}.' : 'Inserted \\frac{d y}{d x}.');
  return true;
}

function runCycleDeriv(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleDerivativeNotationEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error === 'nomath') { toast(app, 'Place the caret on a derivative inside math mode.'); return false; }
  if (res.error === 'partial') { toast(app, 'Partial derivatives have no prime or dot form.'); return false; }
  if (res.error === 'complex') { toast(app, 'Only a single symbol (with scripts) can take a prime or dot.'); return false; }
  if (res.error) { toast(app, 'No derivative at the caret (\\frac{d y}{d x}, y\' or \\dot{y}).'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-derivative-notation', res.pos)) return false;
  toast(app, 'Derivative notation: ' + res.from + ' → ' + res.to + '.');
  return true;
}

function runAuditDeriv(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openDerivativeNotationAudit(app, ctx.f);
}

// ---- 2. Interval & set-range notation ------------------------------------------------------------

function runInsertInterval(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertIntervalNotationEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-interval-notation', null, res.sel)) return false;
  toast(app, 'Inserted interval \\left[ ' + res.inner + ' \\right].');
  return true;
}

function runCycleInterval(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleIntervalEndpointBracketsEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret inside an interval such as [a, b] or \\left( a, b \\right).'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-interval-endpoint-brackets', null)) return false;
  toast(app, 'Interval endpoints: ' + res.from + ' → ' + res.to + '.');
  return true;
}

function runAuditInterval(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openIntervalRangeAudit(app, ctx.f);
}

// ---- 3. Greek letters in math --------------------------------------------------------------------

function runConvertGreek(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = convertGreekLetterNamesEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!res.count) { toast(app, 'No spelled-out Greek letter names in math in the ' + res.scope + '.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'convert-greek-letter-names-to-commands', null)) return false;
  toast(app, 'Converted ' + res.count + ' Greek letter name' + (res.count === 1 ? '' : 's') + ' to commands in the ' + res.scope + '.');
  return true;
}

function runCycleGreek(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleGreekVariantEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error === 'multi') { toast(app, 'Select a single Greek letter command.'); return false; }
  if (res.error) { toast(app, 'Place the caret on \\epsilon, \\phi, \\theta, \\sigma, \\rho, \\pi or \\kappa (or a variant).'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-greek-variant-at-caret', res.pos)) return false;
  toast(app, 'Greek variant: \\' + res.from + ' → \\' + res.to + '.');
  return true;
}

function runAuditGreek(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openGreekOutsideMathAudit(app, ctx.f);
}

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  {
    id: 'insert-derivative-fraction',
    name: 'Insert Derivative Fraction',
    title: 'Insert \\frac{d y}{d x} at the caret (in $...$ outside math); with a selection, insert the partial-derivative form \\frac{\\partial SEL}{\\partial x} around it',
    synonyms: ['dy/dx Scaffold', 'Leibniz Derivative', 'Partial Derivative Fraction'],
    when: hasFiles,
    run: (app, _args, at) => runInsertDeriv(app, at),
  },
  {
    id: 'cycle-derivative-notation',
    name: 'Cycle Derivative Notation at Caret',
    title: 'Cycle the derivative at the caret through the fraction \\frac{d y}{d x}, the prime y\' and the dot \\dot{y} forms (second order: \'\' and \\ddot)',
    synonyms: ['Prime Dot Fraction Derivative Cycle', 'Lagrange Prime Notation Cycle', 'Newton Dot Notation Cycle'],
    when: hasFiles,
    run: (app, _args, at) => runCycleDeriv(app, at),
  },
  {
    id: 'audit-derivative-notation',
    name: 'Audit Derivative Notation',
    title: 'Check math for italic d used as a differential in derivative fractions such as \\frac{dy}{dx} (where \\mathrm{d} is conventional) and for documents mixing prime and fraction derivative styles, with Jump buttons (read-only)',
    synonyms: ['Italic Differential Check', 'Upright d in Fractions', 'Prime versus Fraction Style Check'],
    when: hasFiles,
    run: (app, _args, at) => runAuditDeriv(app, at),
  },
  {
    id: 'insert-interval-notation',
    name: 'Insert Interval Notation',
    title: 'Insert the closed interval \\left[ a, b \\right] at the caret (wrapping the selection; in $...$ outside math), with the endpoints selected',
    synonyms: ['Closed Interval Scaffold', 'left bracket a comma b', 'Wrap Selection in Interval'],
    when: hasFiles,
    run: (app, _args, at) => runInsertInterval(app, at),
  },
  {
    id: 'cycle-interval-endpoint-brackets',
    name: 'Cycle Interval Endpoint Brackets',
    title: 'Cycle the enclosing interval\'s endpoints through closed [a, b], open (a, b), half-open [a, b) and half-open (a, b], keeping any \\left / \\right prefixes',
    synonyms: ['Open Closed Interval Cycle', 'Half-Open Interval Toggle', 'Interval Endpoint Cycle'],
    when: hasFiles,
    run: (app, _args, at) => runCycleInterval(app, at),
  },
  {
    id: 'audit-interval-and-range-notation',
    name: 'Audit Interval & Range Notation',
    title: 'Check math for \\left[ or \\left( interval delimiters without a matching \\right (or stray \\right), mismatched interval delimiters, and hyphens used instead of a comma inside bracketed intervals such as [0-1], with Jump buttons (read-only)',
    synonyms: ['Unclosed Interval Delimiter Check', 'Hyphen Range in Interval Check', 'Interval Endpoint Audit'],
    when: hasFiles,
    run: (app, _args, at) => runAuditInterval(app, at),
  },
  {
    id: 'convert-greek-letter-names-to-commands',
    name: 'Convert Greek Letter Names to Commands',
    title: 'Turn spelled-out Greek letter names typed in math, such as alpha or beta, into \\alpha, \\beta in the selection or the enclosing paragraph (text arguments, comments and verbatim skipped)',
    synonyms: ['Spelled-out Greek Names to Macros', 'alpha beta to Commands', 'Greek Words to Symbols'],
    when: hasFiles,
    run: (app, _args, at) => runConvertGreek(app, at),
  },
  {
    id: 'cycle-greek-variant-at-caret',
    name: 'Cycle Greek Variant at Caret',
    title: 'Swap the Greek letter command at the caret (or in the selection) with its variant form: \\epsilon/\\varepsilon, \\phi/\\varphi, \\theta/\\vartheta, \\sigma/\\varsigma, \\rho/\\varrho, \\pi/\\varpi, \\kappa/\\varkappa',
    synonyms: ['varepsilon phi varphi Swap', 'Variant Greek Letter Form', 'Toggle Greek Letter Variant'],
    when: hasFiles,
    run: (app, _args, at) => runCycleGreek(app, at),
  },
  {
    id: 'audit-greek-letters-outside-math',
    name: 'Audit Greek Letters Outside Math',
    title: 'Check the document body for Greek-letter commands such as \\alpha or \\Delta used outside math mode, with Jump buttons (read-only)',
    synonyms: ['Greek Command in Text Check', 'Missing Math Mode around Greek', 'Greek Letter Mode Audit'],
    when: hasFiles,
    run: (app, _args, at) => runAuditGreek(app, at),
  },
]);

export const methods = {};
