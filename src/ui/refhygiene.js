// Power-user UI/UX wave 47: Cross-References & Label Hygiene (Tell Me only).
//   - Upgrade \ref / \eqref to \cref / \Cref
//   - Fix Non-Breaking Spaces Before \ref & \cite
//   - Audit Label Naming Conventions (read-only modal)

import { preambleEnd, packages, eolOf, groupEnd } from '../preamble.js';
import { maskIgnoredExtended } from './mathclean.js';
import { bodyRange, maskMath } from './secflow.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';

// ---- 1. Upgrade \ref / \eqref to \cref / \Cref -------------------------------------------------

const REF_PREFIX_RE = /\b(Figures?|Figs?\.|Tables?|Tabs?\.|Sections?|Secs?\.|Equations?|Eqs?\.|Theorems?|Thms?\.|Lemmas?|Propositions?|Props?\.|Corollaries|Corollary|Appendices|Appendix|Apps?\.|Chapters?|Chs?\.|Algorithms?|Algs?\.)(?:~|\\,|\\ |[ \t]+)\\(eq)?ref\s*\{([^{}]+)\}/gi;

const ABBREV_END_RE = /(?:e\.g|i\.e|cf|vs|etc|Dr|Mr|Mrs|Ms|Prof|Fig|Figs|Tab|Tabs|Sec|Secs|Eq|Eqs|Thm|Thms|Prop|Props|App|Apps|Ch|Chs|Alg|Algs|No|Vol|al)\.$/;

function isSentenceStart(src, idx, bodyStart) {
  let i = idx - 1;
  while (i >= bodyStart && (src[i] === ' ' || src[i] === '\t')) i--;
  if (i < bodyStart) return true;
  if (src[i] === '\n') {
    // Check for blank line or start of paragraph/block
    let j = i - 1;
    while (j >= bodyStart && (src[j] === ' ' || src[j] === '\t' || src[j] === '\r')) j--;
    if (j < bodyStart || src[j] === '\n') return true;
    const prevLine = src.slice(Math.max(bodyStart, src.lastIndexOf('\n', j) + 1), j + 1).trim();
    if (!prevLine || /\\(begin|section|subsection|subsubsection|chapter|paragraph|item|frametitle)\b/.test(prevLine)) return true;
    if (/[.?!]['")\]’”]?$/.test(prevLine) && !ABBREV_END_RE.test(prevLine)) return true;
    return false;
  }
  // Skip closing quotes or parens before sentence punctuation
  let k = i;
  while (k >= bodyStart && /['")\]’”]/.test(src[k])) k--;
  if (k >= bodyStart && (src[k] === '.' || src[k] === '?' || src[k] === '!')) {
    const snippet = src.slice(Math.max(bodyStart, k - 12), k + 1);
    if (src[k] === '.' && ABBREV_END_RE.test(snippet)) return false;
    return true;
  }
  return false;
}

function cleverefPreambleEdit(mainSrc) {
  const end = preambleEnd(mainSrc);
  if (end < 0) return null;
  const pkgs = packages(mainSrc, end);
  for (const p of pkgs) {
    if (p.names.some((n) => n.name === 'cleveref')) return null;
  }
  const eol = eolOf(mainSrc);
  const line = '\\usepackage{cleveref}' + eol;
  const hyper = pkgs.filter((p) => p.names.some((n) => n.name === 'hyperref')).pop();
  if (hyper && hyper.line && hyper.line[1] <= end) {
    const at = hyper.line[1];
    const prefix = at > 0 && mainSrc[at - 1] !== '\n' ? eol : '';
    return { s: at, e: at, t: prefix + line, main: true };
  }
  const at = mainSrc.lastIndexOf('\n', end - 1) + 1;
  return { s: at, e: at, t: line, main: true };
}

export function upgradeRefToCleverefEdits(mainSrc, curSrc, sameFile, a, b) {
  const masked = maskIgnoredExtended(curSrc);
  const [bs, be] = bodyRange(curSrc, masked);
  const inSel = b > a;
  const rangeS = inSel ? a : bs;
  const rangeE = inSel ? b : be;

  const edits = [];
  REF_PREFIX_RE.lastIndex = rangeS;
  let m;
  while ((m = REF_PREFIX_RE.exec(masked)) && m.index < rangeE) {
    const s = m.index;
    const e = s + m[0].length;
    if (e > rangeE) break;
    const prefixWord = curSrc.slice(s, s + m[1].length);
    const label = curSrc.slice(s, e).match(/\{([^{}]+)\}$/)[1];
    const cap = /^[A-Z]/.test(prefixWord) && isSentenceStart(curSrc, s, bs);
    const cmd = cap ? '\\Cref{' + label + '}' : '\\cref{' + label + '}';
    edits.push({ s, e, t: cmd });
  }
  if (!edits.length) return { edits: [], count: 0, addedPkg: false };

  const pkgEdit = cleverefPreambleEdit(mainSrc);
  let addedPkg = false;
  if (pkgEdit) {
    if (sameFile) edits.push({ s: pkgEdit.s, e: pkgEdit.e, t: pkgEdit.t });
    else edits.push(pkgEdit);
    addedPkg = true;
  }
  return { edits, count: edits.length - (addedPkg ? 1 : 0), addedPkg };
}

// ---- 2. Fix Non-Breaking Spaces Before \ref & \cite --------------------------------------------

const KNOWN_ABBREV_RE = /^(?:Figs?|Tabs?|Secs?|Eqs?|Thms?|Props?|Apps?|Chs?|Algs?|Nos?|Vols?|pp?|al)$/i;
const REF_CITE_RE = /([ \t]+)(\\(?:(?:eq|page|auto)?ref|cref|Cref|cite(?:p|t|alp|alt|author|year)?|autocite|textcite|parencite|footcite)\*?(?:\s*\[[^\]]*\])*\s*\{)/g;

function precedingWordOk(masked, spaceStart) {
  if (spaceStart <= 0) return false;
  let i = spaceStart - 1;
  if (masked[i] === '.') {
    // Allow only known abbreviations like Fig., Eq., Sec., et al.
    let wEnd = i;
    let wStart = wEnd - 1;
    while (wStart >= 0 && /[A-Za-z]/.test(masked[wStart])) wStart--;
    wStart++;
    const word = masked.slice(wStart, wEnd);
    if (!KNOWN_ABBREV_RE.test(word)) return false;
    if (wStart > 0 && masked[wStart - 1] === '\\') return false;
    return true;
  }
  if (!/[A-Za-z0-9]/.test(masked[i])) return false;
  let wStart = i;
  while (wStart > 0 && /[A-Za-z0-9]/.test(masked[wStart - 1])) wStart--;
  // Do not attach ~ to a LaTeX macro like \item or \noindent
  if (wStart > 0 && masked[wStart - 1] === '\\') return false;
  return true;
}

export function nonbreakingSpaceBeforeRefsEdits(src, a, b) {
  const masked = maskMath(src, maskIgnoredExtended(src));
  const [bs, be] = bodyRange(src, masked);
  const inSel = b > a;
  const rangeS = inSel ? a : bs;
  const rangeE = inSel ? b : be;

  const edits = [];
  REF_CITE_RE.lastIndex = rangeS;
  let m;
  while ((m = REF_CITE_RE.exec(masked)) && m.index < rangeE) {
    const spaceS = m.index;
    const spaceE = spaceS + m[1].length;
    if (spaceS + m[0].length > rangeE) break;
    if (!precedingWordOk(masked, spaceS)) continue;
    edits.push({ s: spaceS, e: spaceE, t: '~' });
  }
  return { edits, count: edits.length };
}

// ---- 3. Audit Label Naming Conventions ----------------------------------------------------------

const ENV_PREFIX_RULES = [
  { kind: 'figure', envs: new Set(['figure', 'figure*', 'subfigure', 'wrapfigure', 'SCfigure']), prefixes: ['fig:'] },
  { kind: 'table', envs: new Set(['table', 'table*', 'subtable', 'longtable', 'sidewaystable', 'wraptable']), prefixes: ['tab:', 'tbl:'] },
  { kind: 'equation', envs: new Set(['equation', 'equation*', 'align', 'align*', 'gather', 'gather*', 'multline', 'multline*', 'flalign', 'flalign*', 'alignat', 'alignat*', 'subequations']), prefixes: ['eq:', 'eqn:'] },
  { kind: 'theorem', envs: new Set(['theorem', 'lemma', 'proposition', 'corollary', 'definition', 'assumption', 'remark', 'claim', 'conjecture', 'example', 'thm', 'lem', 'prop', 'cor', 'def', 'defn', 'assump', 'rem']), prefixes: ['thm:', 'lem:', 'prop:', 'cor:', 'def:', 'defn:', 'assump:', 'rem:', 'ex:', 'claim:', 'conj:'] },
  { kind: 'algorithm', envs: new Set(['algorithm', 'algorithm*', 'algorithm2e', 'procedure']), prefixes: ['alg:'] },
];

const HEADING_PREFIXES = ['sec:', 'ch:', 'chap:', 'subsec:', 'subsubsec:', 'app:', 'par:'];

function scanAllEnvs(masked) {
  const re = /\\(begin|end)\s*\{([A-Za-z0-9*]+)\}/g;
  const stack = [];
  const blocks = [];
  let m;
  while ((m = re.exec(masked))) {
    const name = m[2];
    if (m[1] === 'begin') {
      stack.push({ name, s: m.index });
    } else {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].name === name) {
          const open = stack.splice(i, 1)[0];
          blocks.push({ name, s: open.s, e: m.index + m[0].length });
          break;
        }
      }
    }
  }
  return blocks;
}

function enclosingContext(masked, blocks, pos) {
  // Check innermost matching tracked environment
  let best = null;
  for (const b of blocks) {
    if (b.s <= pos && pos <= b.e) {
      const rule = ENV_PREFIX_RULES.find((r) => r.envs.has(b.name));
      if (rule && (!best || (b.e - b.s) < (best.block.e - best.block.s))) {
        best = { block: b, rule };
      }
    }
  }
  if (best) return { kind: best.rule.kind + ' (' + best.block.name + ')', prefixes: best.rule.prefixes };

  // Otherwise check if immediately following a sectioning heading (allowing whitespace)
  const before = masked.slice(Math.max(0, pos - 300), pos);
  const headRe = /\\(part|chapter|section|subsection|subsubsection|paragraph)\*?(?:\s*\[[^\]]*\])?\s*\{/g;
  let lastHead = null;
  let hm;
  while ((hm = headRe.exec(before))) lastHead = hm;
  if (lastHead) {
    const absBrace = Math.max(0, pos - 300) + lastHead.index + lastHead[0].length - 1;
    const ge = groupEnd(masked, absBrace);
    if (ge > 0 && ge <= pos && !masked.slice(ge, pos).trim()) {
      return { kind: 'heading (\\' + lastHead[1] + ')', prefixes: HEADING_PREFIXES };
    }
  }
  return null;
}

export function auditLabelNaming(src) {
  const masked = maskIgnoredExtended(src);
  const blocks = scanAllEnvs(masked);
  const labels = [];
  const counts = new Map();
  const re = /\\label\s*\{([^{}]+)\}/g;
  let m;
  while ((m = re.exec(masked))) {
    const name = src.slice(m.index, m.index + m[0].length).match(/\{([^{}]+)\}/)[1].trim();
    counts.set(name, (counts.get(name) || 0) + 1);
    const ctx = enclosingContext(masked, blocks, m.index);
    labels.push({ name, pos: m.index, line: lineOf(src, m.index), ctx });
  }

  let unprefixed = 0, mismatched = 0, duplicates = 0;
  const rows = [];
  for (const lb of labels) {
    const flags = [];
    const notes = [];
    const isDup = counts.get(lb.name) > 1;
    if (isDup) { flags.push('DUPLICATE'); notes.push('defined ' + counts.get(lb.name) + ' times'); duplicates++; }
    const colonIdx = lb.name.indexOf(':');
    if (colonIdx <= 0) {
      flags.push('UNPREFIXED');
      notes.push(lb.ctx ? 'expected ' + lb.ctx.prefixes.slice(0, 3).join('/') : 'missing prefix (e.g. sec:, fig:, tab:, eq:)');
      unprefixed++;
    } else if (lb.ctx) {
      const pref = lb.name.slice(0, colonIdx + 1).toLowerCase();
      if (!lb.ctx.prefixes.includes(pref)) {
        flags.push('MISMATCH');
        notes.push('prefix ' + pref + ' inside ' + lb.ctx.kind + ' (expected ' + lb.ctx.prefixes.slice(0, 3).join('/') + ')');
        mismatched++;
      }
    }
    const ctxLabel = lb.ctx ? lb.ctx.kind : 'document';
    rows.push({
      name: lb.name,
      pos: lb.pos,
      line: lb.line,
      flags,
      title: '\\label{' + lb.name + '}' + (flags.length ? ' · ' + flags.join(' · ') : ' · OK'),
      detail: 'line ' + lb.line + ' · ' + ctxLabel + (notes.length ? ' · ' + notes.join('; ') : ''),
    });
  }
  const issueCount = rows.filter((r) => r.flags.length > 0).length;
  return { rows, total: labels.length, issueCount, unprefixed, mismatched, duplicates };
}

export function openLabelNamingAudit(app, f) {
  if (!app || !app.files || !app.files.size) return false;
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditLabelNaming(src);
  if (!r.total) { app.toast('No \\label{...} found in this document.'); return true; }
  const parts = [];
  if (r.unprefixed) parts.push(r.unprefixed + ' unprefixed');
  if (r.mismatched) parts.push(r.mismatched + ' mismatched');
  if (r.duplicates) parts.push(r.duplicates + ' duplicate');
  const summary = 'Label naming audit: ' + r.issueCount + (r.issueCount === 1 ? ' issue' : ' issues') + ' in ' + r.total + (r.total === 1 ? ' label' : ' labels') + (parts.length ? ' (' + parts.join(', ') + ')' : ' — all clean');
  const popRows = r.rows.map((it) => ({ title: it.title, detail: it.detail, pos: it.pos, line: it.line, f }));
  return openAuditPop(app, f, 'pop-label-audit47', 'Label Naming Conventions', summary, popRows, 'No \\label{...} found in this document.');
}
