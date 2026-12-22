// Power-user UI/UX wave 57: Algorithms, Pseudocode & Code-Listing Ergonomics (Tell Me only).
//   - Insert Algorithmic Pseudocode Scaffold (algorithm + algorithmic, uniquified alg:method label)
//   - Insert Code Listing (lstlisting) Block (wraps selection if any, uniquified lst:snippet label)
//   - Audit Code Listings & Algorithm Blocks (read-only modal with Jump buttons)
// Every document mutation is one atomic Undo step.

import { eolOf } from '../preamble.js';
import { maskIgnoredExtended } from './mathclean.js';
import { bodyRange } from './secflow.js';
import { loadedPackages } from './econpower.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';
import { collectLabels, uniqueLabel, inPreamble, padBlock } from './regspec53.js';

// Mask comments & verbatim environments WITHOUT masking lstlisting / minted environments themselves
// (and without treating % inside lstlisting/minted code bodies as LaTeX comments).
export function maskOutsideCodeBlocks(src) {
  if (!src) return '';
  const chars = [...src];
  const blank = (from, to) => {
    for (let i = from; i < to && i < chars.length; i++) {
      if (chars[i] !== '\n' && chars[i] !== '\r') chars[i] = ' ';
    }
  };

  for (const env of ['verbatim', 'verbatim*', 'Verbatim', 'Verbatim*', 'comment', 'alltt']) {
    const esc = env.replace('*', '\\*');
    const re = new RegExp('\\\\begin\\{' + esc + '\\}[\\s\\S]*?(?:\\\\end\\{' + esc + '\\}|$)', 'g');
    for (let m; (m = re.exec(src));) blank(m.index, m.index + m[0].length);
  }

  const verbRe = /\\verb\*?([^A-Za-z\s\n])/g;
  for (let m; (m = verbRe.exec(src));) {
    const end = src.indexOf(m[1], m.index + m[0].length);
    if (end > m.index) { blank(m.index, end + 1); verbRe.lastIndex = end + 1; }
  }

  // Record lstlisting and minted ranges so % inside code is preserved.
  const codeSpans = [];
  const curStr = chars.join('');
  for (const env of ['lstlisting', 'minted']) {
    const re = new RegExp('\\\\begin\\{' + env + '\\}[\\s\\S]*?(?:\\\\end\\{' + env + '\\}|$)', 'g');
    for (let m; (m = re.exec(curStr));) codeSpans.push([m.index, m.index + m[0].length]);
  }
  codeSpans.sort((a, b) => a[0] - b[0]);

  let i = 0, sp = 0;
  while (i < chars.length) {
    while (sp < codeSpans.length && codeSpans[sp][1] <= i) sp++;
    if (sp < codeSpans.length && i >= codeSpans[sp][0] && i < codeSpans[sp][1]) {
      i = codeSpans[sp][1];
      continue;
    }
    if (chars[i] === '\\') { i += 2; continue; }
    if (chars[i] === '%') {
      const start = i;
      while (i < chars.length && chars[i] !== '\n') i++;
      blank(start, i);
      continue;
    }
    i++;
  }
  return chars.join('');
}

// Collect \label{...} plus label={...} / label=... inside \begin{lstlisting}[...].
export function collectAllLabelsWithListings(src) {
  const out = collectLabels(src);
  if (!src) return out;
  const masked = maskOutsideCodeBlocks(src);
  const re = /\\begin\{lstlisting\}\s*\[([^\]]*)\]/g;
  for (let m; (m = re.exec(masked));) {
    const opt = src.slice(m.index, m.index + m[0].length);
    const lm = /\blabel\s*=\s*(?:\{([^{}]+)\}|([^,\]\s]+))/.exec(opt);
    if (lm) {
      const name = (lm[1] || lm[2] || '').trim();
      if (name) out.add(name);
    }
  }
  return out;
}

function usedLabelsWithListings(mainSrc, curSrc) {
  const used = collectAllLabelsWithListings(curSrc);
  if (mainSrc && mainSrc !== curSrc) {
    for (const lb of collectAllLabelsWithListings(mainSrc)) used.add(lb);
  }
  return used;
}

// ---- 1. Insert Algorithmic Pseudocode Scaffold ---------------------------------------------------

export function insertAlgorithmicScaffoldEdits(mainSrc, curSrc, _sameFile, selA, selB) {
  curSrc = String(curSrc || '');
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  if (inPreamble(curSrc, a)) return { error: 'in-preamble' };
  const eol = eolOf(curSrc);
  const used = usedLabelsWithListings(mainSrc, curSrc);
  const label = uniqueLabel('alg:method', used);
  const title = 'Algorithm title';
  const lines = [
    '\\begin{algorithm}[htbp]',
    '  \\caption{' + title + '}',
    '  \\label{' + label + '}',
    '  \\begin{algorithmic}[1]',
    '    \\Require Input data $X$',
    '    \\Ensure Output estimate $\\hat{\\theta}$',
    '    \\For{$t = 1$ to $T$}',
    '      \\State Update $\\theta_t$',
    '    \\EndFor',
    '  \\end{algorithmic}',
    '\\end{algorithm}',
  ];
  const { text } = padBlock(curSrc, a, b, lines.join(eol), eol);
  const selStart = a + text.indexOf(title);
  return {
    edits: [{ s: a, e: b, t: text }],
    label,
    sel: { a: selStart, b: selStart + title.length },
  };
}

// ---- 2. Insert Code Listing (lstlisting) Block ---------------------------------------------------

export function insertCodeListingEdits(mainSrc, curSrc, _sameFile, selA, selB) {
  curSrc = String(curSrc || '');
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  if (inPreamble(curSrc, a)) return { error: 'in-preamble' };
  const eol = eolOf(curSrc);
  const used = usedLabelsWithListings(mainSrc, curSrc);
  const label = uniqueLabel('lst:snippet', used);
  const selected = a < b ? curSrc.slice(a, b).replace(/\r?\n$/, '') : '';
  const body = selected || '# code here';
  const lines = [
    '\\begin{lstlisting}[language=Python, caption={Code snippet}, label={' + label + '}]',
    body,
    '\\end{lstlisting}',
  ];
  const { text } = padBlock(curSrc, a, b, lines.join(eol), eol);
  if (selected) {
    const pos = a + text.indexOf('\\end{lstlisting}') + '\\end{lstlisting}'.length;
    return { edits: [{ s: a, e: b, t: text }], label, wrapped: true, pos };
  }
  const selStart = a + text.indexOf('# code here');
  return {
    edits: [{ s: a, e: b, t: text }],
    label,
    wrapped: false,
    sel: { a: selStart, b: selStart + '# code here'.length },
  };
}

// ---- 3. Audit Code Listings & Algorithm Blocks (read-only) ---------------------------------------

function findEnvs(masked, raw, envName, bs, be) {
  const out = [];
  const openRe = new RegExp('\\\\begin\\{' + envName + '\\}', 'g');
  const closeTok = '\\end{' + envName + '}';
  openRe.lastIndex = bs;
  for (let m; (m = openRe.exec(masked)) && m.index < be;) {
    const endIdx = masked.indexOf(closeTok, m.index + m[0].length);
    const end = endIdx >= 0 && endIdx < be ? endIdx + closeTok.length : be;
    out.push({
      env: envName,
      start: m.index,
      end,
      headerEnd: m.index + m[0].length,
      maskedBody: masked.slice(m.index, end),
      rawBody: raw.slice(m.index, end),
      line: lineOf(raw, m.index),
    });
    openRe.lastIndex = end;
  }
  return out;
}

function parseBracketOpts(s, idx) {
  let p = idx;
  while (p < s.length && /[ \t\r\n]/.test(s[p])) p++;
  if (s[p] !== '[') return null;
  let depth = 0;
  for (let i = p; i < s.length; i++) {
    if (s[i] === '\\') { i++; continue; }
    if (s[i] === '{') depth++;
    else if (s[i] === '}') depth = Math.max(0, depth - 1);
    else if (s[i] === ']' && depth === 0) return s.slice(p + 1, i);
  }
  return null;
}

export function auditListingsAndAlgorithms(mainSrc, curSrc) {
  curSrc = String(curSrc || '');
  const maskedCode = maskOutsideCodeBlocks(curSrc);
  const maskedAll = maskIgnoredExtended(curSrc);
  const [bs, be] = bodyRange(curSrc, maskedAll);
  const pkgs = loadedPackages(typeof mainSrc === 'string' && mainSrc ? mainSrc : curSrc);

  const algBlocks = findEnvs(maskedCode, curSrc, 'algorithm', bs, be);
  const alg2eBlocks = findEnvs(maskedCode, curSrc, 'algorithm2e', bs, be);
  const lstBlocks = findEnvs(maskedCode, curSrc, 'lstlisting', bs, be);
  const mintedBlocks = findEnvs(maskedCode, curSrc, 'minted', bs, be);
  const listingFloats = findEnvs(maskedCode, curSrc, 'listing', bs, be);

  const rows = [];
  const definedLabels = []; // { name, pos, line }

  // 1. Audit algorithm / algorithm2e blocks
  for (const b of [...algBlocks, ...alg2eBlocks]) {
    const hasCaption = /\\caption(?:\*|\s*\[|\s*\{)/.test(b.maskedBody);
    const labelMatch = /\\label\s*\{([^{}]+)\}/.exec(b.maskedBody);
    if (!hasCaption) {
      rows.push({
        kind: 'missing-caption',
        title: b.env + ' block missing \\caption',
        detail: 'Line ' + b.line + ': add \\caption{...} to this ' + b.env + ' environment.',
        pos: b.start,
        line: b.line,
      });
    }
    if (!labelMatch) {
      rows.push({
        kind: 'missing-label',
        title: b.env + ' block missing \\label',
        detail: 'Line ' + b.line + ': add \\label{alg:...} so this ' + b.env + ' can be cross-referenced.',
        pos: b.start,
        line: b.line,
      });
    } else {
      const name = labelMatch[1].trim();
      if (/^(?:alg|lst):/.test(name)) {
        definedLabels.push({ name, pos: b.start + labelMatch.index, line: lineOf(curSrc, b.start + labelMatch.index) });
      }
    }
  }

  // 2. Audit lstlisting blocks
  for (const b of lstBlocks) {
    const opts = parseBracketOpts(curSrc, b.headerEnd) || '';
    const encFloat = listingFloats.find((fl) => fl.start <= b.start && b.end <= fl.end);
    const hasCaption = /\bcaption\s*=/.test(opts) || (encFloat && /\\caption(?:\*|\s*\[|\s*\{)/.test(encFloat.maskedBody));
    const optLabel = /\blabel\s*=\s*(?:\{([^{}]+)\}|([^,\]\s]+))/.exec(opts);
    const floatLabel = encFloat ? /\\label\s*\{([^{}]+)\}/.exec(encFloat.maskedBody) : null;
    if (!hasCaption) {
      rows.push({
        kind: 'missing-caption',
        title: 'lstlisting block missing caption',
        detail: 'Line ' + b.line + ': add caption={...} in \\begin{lstlisting}[...] options.',
        pos: b.start,
        line: b.line,
      });
    }
    if (!optLabel && !floatLabel) {
      rows.push({
        kind: 'missing-label',
        title: 'lstlisting block missing label',
        detail: 'Line ' + b.line + ': add label={lst:...} in \\begin{lstlisting}[...] options.',
        pos: b.start,
        line: b.line,
      });
    } else {
      const name = (optLabel ? (optLabel[1] || optLabel[2]) : floatLabel[1]).trim();
      if (/^(?:alg|lst):/.test(name)) {
        definedLabels.push({ name, pos: b.start, line: b.line });
      }
    }
  }

  // 3. Audit minted blocks
  for (const b of mintedBlocks) {
    const encFloat = listingFloats.find((fl) => fl.start <= b.start && b.end <= fl.end);
    const hasCaption = !!(encFloat && /\\caption(?:\*|\s*\[|\s*\{)/.test(encFloat.maskedBody));
    const floatLabel = encFloat ? /\\label\s*\{([^{}]+)\}/.exec(encFloat.maskedBody) : null;
    if (!hasCaption) {
      rows.push({
        kind: 'missing-caption',
        title: 'minted block missing \\caption',
        detail: 'Line ' + b.line + ': wrap this minted block in \\begin{listing}...\\end{listing} with a \\caption{...}.',
        pos: b.start,
        line: b.line,
      });
    }
    if (!floatLabel) {
      rows.push({
        kind: 'missing-label',
        title: 'minted block missing \\label',
        detail: 'Line ' + b.line + ': add \\label{lst:...} in an enclosing listing float.',
        pos: b.start,
        line: b.line,
      });
    } else {
      const name = floatLabel[1].trim();
      if (/^(?:alg|lst):/.test(name)) {
        definedLabels.push({ name, pos: encFloat.start + floatLabel.index, line: lineOf(curSrc, encFloat.start + floatLabel.index) });
      }
    }
  }

  // 4. Missing required preamble packages
  const algorithmicRe = /\\begin\{algorithmic\}/;
  const algicMatch = algorithmicRe.exec(maskedAll.slice(bs, be));
  const algicPos = algicMatch ? bs + algicMatch.index : -1;

  if (algBlocks.length > 0 && !pkgs.has('algorithm') && !pkgs.has('algorithm2e')) {
    rows.push({
      kind: 'missing-pkg',
      title: 'Missing package: algorithm',
      detail: 'Line ' + algBlocks[0].line + ': add \\usepackage{algorithm} to the preamble.',
      pos: algBlocks[0].start,
      line: algBlocks[0].line,
    });
  }
  if (alg2eBlocks.length > 0 && !pkgs.has('algorithm2e')) {
    rows.push({
      kind: 'missing-pkg',
      title: 'Missing package: algorithm2e',
      detail: 'Line ' + alg2eBlocks[0].line + ': add \\usepackage{algorithm2e} to the preamble.',
      pos: alg2eBlocks[0].start,
      line: alg2eBlocks[0].line,
    });
  }
  if (algicPos >= 0 && !pkgs.has('algpseudocode') && !pkgs.has('algorithmic') && !pkgs.has('algorithmicx')) {
    rows.push({
      kind: 'missing-pkg',
      title: 'Missing package: algpseudocode / algorithmic',
      detail: 'Line ' + lineOf(curSrc, algicPos) + ': add \\usepackage{algpseudocode} (or algorithmic) to the preamble.',
      pos: algicPos,
      line: lineOf(curSrc, algicPos),
    });
  }
  if (lstBlocks.length > 0 && !pkgs.has('listings')) {
    rows.push({
      kind: 'missing-pkg',
      title: 'Missing package: listings',
      detail: 'Line ' + lstBlocks[0].line + ': add \\usepackage{listings} to the preamble.',
      pos: lstBlocks[0].start,
      line: lstBlocks[0].line,
    });
  }
  if (mintedBlocks.length > 0 && !pkgs.has('minted')) {
    rows.push({
      kind: 'missing-pkg',
      title: 'Missing package: minted',
      detail: 'Line ' + mintedBlocks[0].line + ': add \\usepackage{minted} to the preamble.',
      pos: mintedBlocks[0].start,
      line: mintedBlocks[0].line,
    });
  }

  // 5. Also pick up any other alg:/lst: \label{...} definitions in the body
  const seenDef = new Set(definedLabels.map((d) => d.name));
  const lbRe = /\\label\s*\{((?:alg|lst):[^{}]+)\}/g;
  lbRe.lastIndex = bs;
  for (let m; (m = lbRe.exec(maskedAll)) && m.index < be;) {
    const name = m[1].trim();
    if (!seenDef.has(name)) {
      seenDef.add(name);
      definedLabels.push({ name, pos: m.index, line: lineOf(curSrc, m.index) });
    }
  }

  // Collect all referenced keys in the body (supporting comma-separated \cref{a,b})
  const referenced = new Set();
  const refRe = /\\(?:eq|page|c|C|cpage|Cpage|auto|name|v|V|full)?ref\*?\s*\{([^{}]+)\}/g;
  refRe.lastIndex = bs;
  for (let m; (m = refRe.exec(maskedAll)) && m.index < be;) {
    for (const k of m[1].split(',')) {
      const t = k.trim();
      if (t) referenced.add(t);
    }
  }

  for (const d of definedLabels) {
    if (!referenced.has(d.name)) {
      rows.push({
        kind: 'unreferenced-label',
        title: 'Unreferenced label: ' + d.name,
        detail: 'Line ' + d.line + ': label ' + d.name + ' is never referenced in the document body.',
        pos: d.pos,
        line: d.line,
      });
    }
  }

  const totalBlocks = algBlocks.length + alg2eBlocks.length + lstBlocks.length + mintedBlocks.length;
  return { totalBlocks, rows };
}

export function openListingsAlgorithmsAudit(app, f, mainSrc, curSrc) {
  const res = auditListingsAndAlgorithms(mainSrc, curSrc);
  const n = res.rows.length;
  const summary = n + ' algorithm/listing ' + (n === 1 ? 'issue' : 'issues') + ' across ' + res.totalBlocks + ' ' + (res.totalBlocks === 1 ? 'block' : 'blocks');
  const empty = res.totalBlocks === 0
    ? 'No algorithm, algorithm2e, lstlisting, or minted blocks found in ' + f + '.'
    : 'All ' + res.totalBlocks + ' algorithm/listing ' + (res.totalBlocks === 1 ? 'block looks' : 'blocks look') + ' clean.';
  return openAuditPop(app, f, 'pop-algocode57', 'Algorithms & Code Listings Audit', summary, res.rows, empty);
}
