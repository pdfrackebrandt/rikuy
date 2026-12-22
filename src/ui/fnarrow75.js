// Power-user UI/UX wave 75: Function Arrow & Map Notation Ergonomics (Tell Me only).
//   - Insert Maps-To (\mapsto, in $...$ outside math)
//   - Cycle Function Arrow at Caret (\to -> \mapsto -> \rightarrow -> \longrightarrow -> \hookrightarrow -> \to)
//   - Audit Function Arrow & Map Notation (read-only): ASCII "->" / "|->" / "=>" in math, Unicode → ↦ ⇒,
//     and a plain colon ":" in function signatures such as f : X \to Y (use \colon).
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';

const CYCLE = ['to', 'mapsto', 'rightarrow', 'longrightarrow', 'hookrightarrow'];
const AR_RE = /\\()(longmapsto|longrightarrow|hookrightarrow|rightarrow|mapsto|to)(?![A-Za-z])/g;

export function findFnArrows(masked) {
  const out = [];
  AR_RE.lastIndex = 0;
  for (let m; (m = AR_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, ext: !!m[1], kind: m[2] });
  return out;
}

// ---- 1. Insert Maps-To ---------------------------------------------------------------------------

export function insertMapsToEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\mapsto';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Function Arrow at Caret ------------------------------------------------------------

export function cycleFnArrowEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findFnArrows(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const cur = hit.kind === 'longmapsto' ? 'mapsto' : hit.kind;
  const next = CYCLE[(CYCLE.indexOf(cur) + 1) % CYCLE.length];
  const t = '\\' + (hit.ext ? 'x' : '') + (hit.ext && next === 'mapsto' ? 'longmapsto' : next);
  return { ok: true, from: masked.slice(hit.s, hit.e), to: t, edits: [{ s: hit.s, e: hit.e, t }], pos: hit.s + t.length };
}

// ---- 3. Audit Function Arrow & Map Notation (read-only) ------------------------------------------

export function auditFnArrows(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { ascii: 0, unicode: 0, signature: 0 };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    const reA = /\|?->|=>/g;
    for (let m; (m = reA.exec(seg));) {
      counts.ascii++;
      const fix = m[0] === '|->' ? '\\mapsto' : m[0] === '=>' ? '\\Rightarrow' : '\\to';
      rows.push(row(src, r.s + m.index, 'ASCII "' + m[0] + '" in math', 'Write the arrow as ' + fix));
    }
    const reU = /[→↦⇒]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      const fix = { '→': '\\to', '↦': '\\mapsto', '⇒': '\\Rightarrow' }[m[0]];
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the arrow as ' + fix));
    }
    // Function signatures f : X \to Y conventionally use \colon and, for element maps, \mapsto is not implied;
    // flag a plain colon ":" in a signature f : X \to Y where \colon gives the right spacing.
    const reSig = /([A-Za-z](?:_\{?[A-Za-z0-9]+\}?)?)\s*:\s*([^$]*?)\\(to|rightarrow|longrightarrow|mapsto)(?![A-Za-z])/g;
    for (let m; (m = reSig.exec(seg));) {
      counts.signature++;
      const ci = r.s + m.index + m[0].indexOf(':', m[1].length);
      rows.push(row(src, ci, 'Plain ":" in function signature ' + m[1] + ' : ...', 'Write ' + m[1] + ' \\colon ... for correct spacing in a function signature'));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openFnArrowAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditFnArrows(src);
  if (!r.issues) { if (app.toast) app.toast('Function arrow notation looks clean in ' + f + '.'); return true; }
  const summary = 'Function arrow notation: ' + r.ascii + ' ASCII arrow' + (r.ascii === 1 ? '' : 's') + ' · ' + r.unicode + ' Unicode arrow' + (r.unicode === 1 ? '' : 's') + ' · ' + r.signature + ' plain colon' + (r.signature === 1 ? '' : 's') + ' in signatures';
  return openAuditPop(app, f, 'pop-fnarrow75-audit', 'Audit Function Arrow & Map Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No function arrow notation issues found.');
}
