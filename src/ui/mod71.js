// Power-user UI/UX wave 71: Modulo & Congruence Notation Ergonomics (Tell Me only).
//   - Insert Congruence (a \equiv b \pmod{n}; a selection becomes the left side; adds amsmath when missing)
//   - Cycle Modulus Notation at Caret (\pmod{n} -> \mod{n} -> \bmod n -> (mod n) -> \pmod{n})
//   - Audit Modulo Notation (read-only): bare "mod" in math, \equiv congruences without a modulus,
//     mixed \pmod / \bmod / (mod n) styles, \pmod used without amsmath
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, braceGroup, insertCore, row, bodyStartOf, amsEdit } from './notate71.js';

// Modulus phrases: { s, e, kind: 'pmod'|'mod'|'bmod'|'paren', arg }
export function findModuli(masked) {
  const out = [];
  const re = /\\(pmod|bmod|mod)(?![A-Za-z])/g;
  for (let m; (m = re.exec(masked));) {
    let k = m.index + m[0].length;
    const g = braceGroup(masked, k);
    let arg, e;
    if (g) { arg = g.inner.trim(); e = g.e; }
    else {
      while (masked[k] === ' ') k++;
      const t = /^(?:\\[A-Za-z]+|[A-Za-z0-9])(?:[_^](?:\{[^{}]*\}|[A-Za-z0-9]))*/.exec(masked.slice(k));
      if (!t) { if (m[1] !== 'bmod') continue; arg = ''; e = m.index + m[0].length; }
      else { arg = t[0]; e = k + t[0].length; }
    }
    out.push({ s: m.index, e, kind: m[1], arg });
  }
  const reP = /\(\s*(?:\\mathrm\s*\{\s*mod\s*\}|(?<![A-Za-z\\])mod(?![A-Za-z]))(?:\s|\\[,;: ])*([^()]*?)\s*\)/g;
  for (let m; (m = reP.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: 'paren', arg: m[1].trim() });
  return out.sort((x, y) => x.s - y.s);
}

// ---- 1. Insert Congruence ------------------------------------------------------------------------

export function insertCongruenceEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const left = b > a ? src.slice(a, b).trim() || 'a' : 'a';
  const core = left + ' \\equiv b \\pmod{n}';
  return { ...insertCore(src, a, b, core, 0, left.length, true), left };
}

// ---- 2. Cycle Modulus Notation at Caret ----------------------------------------------------------

const MOD_CYCLE = ['pmod', 'mod', 'bmod', 'paren'];
export const MOD_LABELS = { pmod: '\\pmod{n}', mod: '\\mod{n}', bmod: '\\bmod n', paren: '(mod n)' };

function renderMod(kind, arg) {
  if (kind === 'paren') return '(\\mathrm{mod}\\ ' + arg + ')';
  if (kind === 'bmod') return '\\bmod' + (arg ? ' ' + arg : '');
  return '\\' + kind + '{' + arg + '}';
}

export function cycleModulusEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findModuli(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const next = MOD_CYCLE[(MOD_CYCLE.indexOf(hit.kind) + 1) % MOD_CYCLE.length];
  let t = renderMod(next, hit.arg);
  let s = hit.s;
  // keep a separating space before a parenthesised modulus
  if (next === 'paren' && s > 0 && !/[\s({]$/.test(src[s - 1])) t = ' ' + t;
  const after = src[hit.e];
  if (after && /[A-Za-z]/.test(after) && next !== 'paren') t += ' ';
  return { ok: true, from: MOD_LABELS[hit.kind], to: MOD_LABELS[next], edits: [{ s, e: hit.e, t }], pos: s + t.length };
}

// ---- 3. Audit Modulo Notation (read-only) --------------------------------------------------------

export function auditModuloNotation(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { bare: 0, nomod: 0, mixed: 0, ams: 0 };
  const regions = topRegions(masked, bStart);
  const mods = findModuli(masked).filter((x) => x.s >= bStart);
  for (const r of regions) {
    const seg = masked.slice(r.s, r.e);
    const reB = /(?<![A-Za-z\\{(])\s*mod(?![A-Za-z}])/g;
    for (let m; (m = reB.exec(seg));) {
      const p = r.s + m.index + m[0].indexOf('mod');
      counts.bare++;
      rows.push(row(src, p, 'Bare "mod" in math', 'Write \\bmod, \\pmod{n} or \\mod n instead of the italic word "mod"'));
    }
    const reE = /\\equiv(?![A-Za-z])/g;
    for (let m; (m = reE.exec(seg));) {
      const p = r.s + m.index;
      // modulus on the same congruence: after it, before a relation/comma/end
      const tail = seg.slice(m.index + m[0].length).split(/\\equiv|[,;]|\\\\|=|\\q?quad/)[0];
      if (/\\(?:pmod|bmod|mod)(?![A-Za-z])|\(\s*(?:\\mathrm\s*\{\s*)?mod/.test(tail)) continue;
      counts.nomod++;
      rows.push(row(src, p, 'Congruence \\equiv without a modulus', 'Add the modulus, e.g. \\pmod{n}, after the congruence'));
    }
  }
  const kinds = new Set(mods.map((x) => x.kind));
  if (kinds.size > 1) {
    const main = [...kinds].sort((x, y) => mods.filter((m) => m.kind === y).length - mods.filter((m) => m.kind === x).length)[0];
    for (const x of mods.filter((m) => m.kind !== main)) {
      counts.mixed++;
      rows.push(row(src, x.s, 'Modulus style "' + MOD_LABELS[x.kind] + '" differs from "' + MOD_LABELS[main] + '"', 'The document mixes modulus notations; pick one style'));
    }
  }
  if (mods.some((x) => x.kind === 'pmod' || x.kind === 'mod') && amsEdit(src)) {
    const x = mods.find((m) => m.kind === 'pmod' || m.kind === 'mod');
    counts.ams++;
    rows.push(row(src, x.s, '\\' + x.kind + ' used without amsmath', 'Add \\usepackage{amsmath} to the preamble'));
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openModuloAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditModuloNotation(src);
  if (!r.issues) { if (app.toast) app.toast('Modulo and congruence notation look clean in ' + f + '.'); return true; }
  const summary = 'Modulo notation: ' + r.bare + ' bare "mod" · ' + r.nomod + ' \\equiv without modulus · ' + r.mixed + ' mixed style · ' + r.ams + ' missing amsmath';
  return openAuditPop(app, f, 'pop-mod71-audit', 'Audit Modulo & Congruence Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No modulo notation issues found.');
}
