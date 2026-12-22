// Power-user UI/UX wave 67: Document Portability, Unicode & Package-Conflict Hygiene (Tell Me only).
//   - Convert Unicode Math Symbols to LaTeX (selection or enclosing paragraph, skipping % comments)
//   - Add Missing microtype / hyperref Preamble Setup (skips packages already loaded)
//   - Audit Unicode Characters & Deprecated Packages (read-only)
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';
import { scopeRange } from './punct61.js';
import { insertMicrotypeHyperrefEdits } from './preamblepower.js';

export const UNICODE_MATH = {
  '\u2264': '\\le', '\u2265': '\\ge', '\u2260': '\\neq', '\u2248': '\\approx', '\u00d7': '\\times', '\u00b1': '\\pm',
  '\u2192': '\\to', '\u21d2': '\\Rightarrow', '\u21d4': '\\Leftrightarrow', '\u221e': '\\infty',
  '\u03b1': '\\alpha', '\u03b2': '\\beta', '\u03b3': '\\gamma', '\u03b4': '\\delta', '\u03b5': '\\epsilon',
  '\u03bb': '\\lambda', '\u03bc': '\\mu', '\u03c3': '\\sigma', '\u03a3': '\\Sigma',
  '\u2211': '\\sum', '\u222b': '\\int', '\u2202': '\\partial',
};

// ---- 1. Convert Unicode Math Symbols to LaTeX ---------------------------------------------------

export function convertUnicodeMathSymbolsEdits(src, a, b) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const sc = scopeRange(src, masked, a, b);
  const edits = [];
  const counts = {};
  for (let i = sc.from; i < sc.to; i++) {
    const ch = src[i];
    const macro = UNICODE_MATH[ch];
    if (!macro) continue;
    if (masked[i] !== ch) continue; // inside a % comment or verbatim
    let t = macro;
    const next = src[i + 1];
    if (next && /[A-Za-z]/.test(next)) t += ' ';
    // avoid gluing to a preceding control word
    edits.push({ s: i, e: i + 1, t });
    counts[ch] = (counts[ch] || 0) + 1;
  }
  return { edits, count: edits.length, counts, scope: sc.scope };
}

// ---- 2. Add Missing microtype / hyperref Preamble Setup -----------------------------------------

export function addMicrotypeHyperrefEdits(src) {
  return insertMicrotypeHyperrefEdits(String(src || ''));
}

// ---- 3. Audit Unicode Characters & Deprecated Packages (read-only) ------------------------------

const DEPRECATED = {
  subfigure: 'subcaption (or subfig is itself deprecated: use subcaption)',
  subfig: 'subcaption',
  epsfig: 'graphicx',
  times: 'mathptmx / newtxtext+newtxmath',
  a4wide: 'geometry',
  ae: 'lmodern (or a T1-encoded font)',
};

function describeChar(ch) {
  const cp = ch.codePointAt(0);
  const names = {
    0x00a0: 'non-breaking space', 0x2018: 'left single curly quote', 0x2019: 'right single curly quote',
    0x201c: 'left double curly quote', 0x201d: 'right double curly quote', 0x2013: 'en dash', 0x2014: 'em dash',
    0x2026: 'ellipsis', 0x2212: 'minus sign', 0x2022: 'bullet',
  };
  return (names[cp] || (UNICODE_MATH[ch] ? 'math symbol ' + ch : 'character ' + ch)) + ' (U+' + cp.toString(16).toUpperCase().padStart(4, '0') + ')';
}

function suggestion(ch) {
  if (UNICODE_MATH[ch]) return 'Write ' + UNICODE_MATH[ch] + ' instead.';
  const cp = ch.codePointAt(0);
  if (cp === 0x00a0) return 'Use a normal space or ~ instead.';
  if (cp === 0x2018) return "Use ` instead.";
  if (cp === 0x2019) return "Use ' instead.";
  if (cp === 0x201c) return 'Use `` instead.';
  if (cp === 0x201d) return "Use '' instead.";
  if (cp === 0x2013) return 'Use -- instead.';
  if (cp === 0x2014) return 'Use --- instead.';
  if (cp === 0x2026) return 'Use \\dots instead.';
  return 'Replace it with a LaTeX command for portable pdfLaTeX builds.';
}

// Typographic / math non-ASCII: anything outside ASCII that is not a plain accented Latin letter? We flag
// curly quotes, dashes, ellipsis, NBSP, math symbols, and other symbols/punctuation; letters are left alone.
function isFlaggedUnicode(ch) {
  const cp = ch.codePointAt(0);
  if (cp < 0x80) return false;
  if (cp === 0x00a0) return true;
  if (/[\p{L}\p{M}]/u.test(ch) && !(cp >= 0x0370 && cp <= 0x03ff)) return false; // accented letters ok; Greek flagged
  return true;
}

function snip(src, p) {
  const ls = src.lastIndexOf('\n', p - 1) + 1;
  let le = src.indexOf('\n', p);
  if (le < 0) le = src.length;
  return src.slice(ls, le).trim().slice(0, 110);
}

export function auditUnicodeDeprecatedPackages(src) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const rows = [];
  const counts = { unicode: 0, packages: 0 };
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (ch.charCodeAt(0) < 0x80) continue;
    if (masked[i] !== ch) continue;
    if (!isFlaggedUnicode(ch)) continue;
    counts.unicode++;
    rows.push({
      title: 'Line ' + lineOf(src, i) + ' \u00b7 Unicode ' + describeChar(ch),
      detail: suggestion(ch) + ' ' + snip(src, i),
      pos: i, line: lineOf(src, i),
    });
  }
  const re = /\\(?:usepackage|RequirePackage)\s*(?:\[[^\]]*\])?\s*\{([^{}]+)\}/g;
  for (let m; (m = re.exec(masked));) {
    for (const raw of m[1].split(',')) {
      const pkg = raw.trim();
      if (!Object.prototype.hasOwnProperty.call(DEPRECATED, pkg)) continue;
      const p = m.index;
      counts.packages++;
      const alt = pkg === 'subfigure' ? 'subcaption' : DEPRECATED[pkg];
      rows.push({
        title: 'Line ' + lineOf(src, p) + ' \u00b7 Deprecated package "' + pkg + '"',
        detail: pkg + ' is deprecated; prefer ' + alt + ': ' + snip(src, p),
        pos: p, line: lineOf(src, p),
      });
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openUnicodePackagesAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditUnicodeDeprecatedPackages(src);
  if (!r.issues) {
    if (app.toast) app.toast('No Unicode symbols or deprecated packages found in ' + f + '.');
    return true;
  }
  const summary = 'Unicode & deprecated packages: ' + r.unicode + ' Unicode character' + (r.unicode === 1 ? '' : 's')
    + ' \u00b7 ' + r.packages + ' deprecated package' + (r.packages === 1 ? '' : 's');
  return openAuditPop(app, f, 'pop-port67-audit', 'Audit Unicode Characters & Deprecated Packages', summary,
    r.rows.map((it) => ({ ...it, f })), 'No Unicode or deprecated-package issues found.');
}
