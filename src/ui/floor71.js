// Power-user UI/UX wave 71: Floor & Ceiling Notation Ergonomics (Tell Me only).
//   - Insert Floor (\lfloor x \rfloor, wrapping the selection; in $...$ outside math)
//   - Cycle Floor / Ceiling at Caret (\lfloor x \rfloor -> \lceil x \rceil -> \left\lfloor x \right\rfloor -> \left\lceil x \right\rceil -> ...)
//   - Audit Floor & Ceiling Notation (read-only): unmatched \lfloor/\rfloor or \lceil/\rceil,
//     square brackets [x] used as a floor/ceiling in math, mixed sized and unsized floor delimiters
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, braceGroup, insertCore, row, bodyStartOf } from './notate71.js';

const CLOSE = { lfloor: 'rfloor', lceil: 'rceil' };

// Floor/ceiling pairs: { s, e, kind: 'floor'|'ceil', sized, inner, iS, iE }
export function findFloors(masked) {
  const out = [];
  const re = /(\\left\s*)?\\(lfloor|lceil)(?![A-Za-z])/g;
  for (let m; (m = re.exec(masked));) {
    const sized = !!m[1];
    const close = CLOSE[m[2]];
    const iS = m.index + m[0].length;
    const tok = /\\(?:left\s*\\)?(lfloor|lceil)|\\(rfloor|rceil)/g;
    tok.lastIndex = iS;
    let depth = 0, t, found = null;
    while ((t = tok.exec(masked))) {
      if (t[1]) depth++;
      else if (depth) depth--;
      else { found = t; break; }
    }
    if (!found || found[2] !== close) continue;
    let e = found.index + found[0].length;
    if (sized) {
      const pre = /\\right\s*$/.exec(masked.slice(iS, found.index));
      if (pre) {
        // include \right in the span; end stays after \rfloor
      }
    }
    out.push({ s: m.index, e, kind: m[2] === 'lfloor' ? 'floor' : 'ceil', sized, inner: masked.slice(iS, found.index).replace(/\\right\s*$/, '').trim(), iS, iE: found.index });
  }
  return out;
}

// ---- 1. Insert Floor -----------------------------------------------------------------------------

export function insertFloorEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const inner = b > a ? src.slice(a, b).trim() || 'x' : 'x';
  const core = '\\lfloor ' + inner + ' \\rfloor';
  return { ...insertCore(src, a, b, core, core.indexOf(inner, 7), inner.length, false), inner };
}

// ---- 2. Cycle Floor / Ceiling at Caret -----------------------------------------------------------

const FC_STATES = [['floor', false], ['ceil', false], ['floor', true], ['ceil', true]];
export function fcLabel(kind, sized) {
  const L = kind === 'floor' ? 'lfloor' : 'lceil', R = kind === 'floor' ? 'rfloor' : 'rceil';
  return sized ? '\\left\\' + L + ' … \\right\\' + R : '\\' + L + ' … \\' + R;
}

export function cycleFloorCeilingEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findFloors(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const cur = FC_STATES.findIndex(([k, s]) => k === hit.kind && s === hit.sized);
  const [kind, sized] = FC_STATES[(cur + 1) % FC_STATES.length];
  const L = kind === 'floor' ? 'lfloor' : 'lceil', R = kind === 'floor' ? 'rfloor' : 'rceil';
  const t = sized ? '\\left\\' + L + ' ' + hit.inner + ' \\right\\' + R : '\\' + L + ' ' + hit.inner + ' \\' + R;
  return { ok: true, from: fcLabel(hit.kind, hit.sized), to: fcLabel(kind, sized), edits: [{ s: hit.s, e: hit.e, t }], pos: hit.s + t.length };
}

// ---- 3. Audit Floor & Ceiling Notation (read-only) -----------------------------------------------

export function auditFloorCeiling(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { unmatched: 0, bracket: 0, mixed: 0 };
  const regions = topRegions(masked, bStart);
  for (const r of regions) {
    const seg = masked.slice(r.s, r.e);
    // unmatched delimiters: walk opens/closes in order
    const stack = [];
    const tok = /\\(lfloor|lceil|rfloor|rceil)(?![A-Za-z])/g;
    for (let t; (t = tok.exec(seg));) {
      const n = t[1], p = r.s + t.index;
      if (n === 'lfloor' || n === 'lceil') stack.push({ n, p });
      else {
        const top = stack[stack.length - 1];
        if (top && CLOSE[top.n] === n) stack.pop();
        else {
          counts.unmatched++;
          rows.push(row(src, p, 'Unmatched "\\' + n + '"', 'No matching \\' + (n === 'rfloor' ? 'lfloor' : 'lceil') + ' before it'));
        }
      }
    }
    for (const o of stack) {
      counts.unmatched++;
      rows.push(row(src, o.p, 'Unmatched "\\' + o.n + '"', 'Add the closing \\' + CLOSE[o.n]));
    }
    // square brackets [x] standing alone as a floor: preceded by = , ( or start, followed by , . or end
    const reB = /(^|[=,(+\-]|\\leq?(?![A-Za-z])|\\geq?(?![A-Za-z]))\s*\[\s*([A-Za-z0-9\\{}+\-*/^_ ]+?)\s*\](?=\s*(?:$|[,.;)=+\-]|\\leq?(?![A-Za-z])|\\geq?(?![A-Za-z])))/g;
    for (let m; (m = reB.exec(seg));) {
      const p = r.s + m.index + m[1].length;
      if (/\\sqrt\s*$/.test(seg.slice(0, p))) continue;
      counts.bracket++;
      rows.push(row(src, p, 'Square brackets "[' + m[2].trim() + ']" in math', 'If this is a floor or ceiling, write \\lfloor ' + m[2].trim() + ' \\rfloor or \\lceil ' + m[2].trim() + ' \\rceil'));
    }
  }
  const floors = findFloors(masked).filter((x) => x.s >= bStart && regions.some((r) => r.s <= x.s && x.e <= r.e));
  if (floors.some((x) => x.sized) && floors.some((x) => !x.sized)) {
    for (const x of floors.filter((y) => !y.sized)) {
      counts.mixed++;
      rows.push(row(src, x.s, 'Unsized ' + fcLabel(x.kind, false) + ' beside \\left…\\right floors', 'The document mixes \\left\\lfloor and plain \\lfloor; pick one style'));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openFloorCeilingAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditFloorCeiling(src);
  if (!r.issues) { if (app.toast) app.toast('Floor and ceiling notation look clean in ' + f + '.'); return true; }
  const summary = 'Floor & ceiling notation: ' + r.unmatched + ' unmatched · ' + r.bracket + ' square-bracket form' + (r.bracket === 1 ? '' : 's') + ' · ' + r.mixed + ' mixed sizing';
  return openAuditPop(app, f, 'pop-floor71-audit', 'Audit Floor & Ceiling Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No floor or ceiling notation issues found.');
}

export { braceGroup };
