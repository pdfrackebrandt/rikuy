// Power-user UI/UX wave 50: Algorithms, Pseudocode & Code Listings (Tell Me only).
//   - Insert Algorithm Pseudocode Scaffold (unique alg: label, ensuring algorithm + algpseudocode)
//   - Insert Code Listing Scaffold (lstlisting, wrapping selection if present, unique lst: label, ensuring listings)
//   - Audit Algorithms & Code Listings (read-only modal with Jump buttons)
// Every document mutation is one atomic Undo step.

import { preambleEnd, stripComments, eolOf, usePackages, hasPackage } from '../preamble.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';

function padBlock(src, a, b, block, eol) {
  const before = src.slice(0, a);
  const after = src.slice(b);
  const needLead = a > 0 && !before.endsWith('\n');
  const needTrail = after.length > 0 && !after.startsWith('\n') && !after.startsWith('\r\n');
  return (needLead ? eol : '') + block + (needTrail ? eol : '');
}

function collectLabels(src) {
  const masked = stripComments(src);
  const labels = new Set();
  const re1 = /\\label\s*\{([^}]+)\}/g;
  let m;
  while ((m = re1.exec(masked))) labels.add(m[1].trim());
  const re2 = /\blabel\s*=\s*(?:\{([^}]+)\}|([^,\]\s]+))/g;
  while ((m = re2.exec(masked))) labels.add((m[1] || m[2] || '').trim());
  return labels;
}

function uniqueLabel(src, prefix, base) {
  const used = collectLabels(src);
  const first = prefix + ':' + base;
  if (!used.has(first)) return first;
  let n = 2;
  while (used.has(prefix + ':' + base + '-' + n)) n++;
  return prefix + ':' + base + '-' + n;
}

// ---- 1. Insert Algorithm Pseudocode Scaffold --------------------------------------------------

export function insertAlgorithmPseudocodeScaffoldEdit(src, selA, selB, mainSrc) {
  const mSrc = typeof mainSrc === 'string' ? mainSrc : src;
  const eol = eolOf(src);
  const a = Math.min(selA, selB);
  const b = Math.max(selA, selB);
  const label = uniqueLabel(src, 'alg', 'procedure');

  const block = [
    '\\begin{algorithm}[t]',
    '\\caption{Algorithm title}',
    '\\label{' + label + '}',
    '\\begin{algorithmic}[1]',
    '  \\Require Input $x$',
    '  \\Ensure Output $y$',
    '  \\State $y \\gets x$',
    '  \\Return $y$',
    '\\end{algorithmic}',
    '\\end{algorithm}',
  ].join(eol);

  const bodyText = padBlock(src, a, b, block, eol);
  const edits = [{ s: a, e: b, t: bodyText }];

  const end = preambleEnd(mSrc);
  const missing = [];
  if (end >= 0) {
    if (!hasPackage(mSrc, 'algorithm', end)) missing.push('algorithm');
    if (!hasPackage(mSrc, 'algpseudocode', end)) missing.push('algpseudocode');
  }
  const pkgEdits = missing.length ? usePackages(mSrc, missing) : [];
  for (const pe of pkgEdits) edits.push({ ...pe, main: true });

  return {
    edits,
    label,
    addedPkgs: pkgEdits.length ? missing : [],
  };
}

// ---- 2. Insert Code Listing Scaffold (lstlisting) ---------------------------------------------

export function insertCodeListingScaffoldEdit(src, selA, selB, mainSrc) {
  const mSrc = typeof mainSrc === 'string' ? mainSrc : src;
  const eol = eolOf(src);
  const a = Math.min(selA, selB);
  const b = Math.max(selA, selB);
  const selected = b > a ? src.slice(a, b) : '';
  const hasSelection = selected.trim().length > 0;
  const codeBody = hasSelection
    ? selected.replace(/^\r?\n|\r?\n$/g, '')
    : 'def solve(x):' + eol + '    return x';
  const label = uniqueLabel(src, 'lst', 'code');

  const block = [
    '\\begin{lstlisting}[language=Python, caption={Code listing}, label={' + label + '}]',
    codeBody,
    '\\end{lstlisting}',
  ].join(eol);

  const bodyText = padBlock(src, a, b, block, eol);
  const edits = [{ s: a, e: b, t: bodyText }];

  const end = preambleEnd(mSrc);
  const needPkg = end >= 0 && !hasPackage(mSrc, 'listings', end);
  const pkgEdits = needPkg ? usePackages(mSrc, ['listings']) : [];
  for (const pe of pkgEdits) edits.push({ ...pe, main: true });

  return {
    edits,
    label,
    wrapped: hasSelection,
    addedPkg: pkgEdits.length > 0,
  };
}

// ---- 3. Audit Algorithms & Code Listings (read-only) ------------------------------------------

function collectReferencedLabels(src) {
  const masked = stripComments(src);
  const refs = new Set();
  const re = /\\(?:[Cc]?ref|eqref|autoref|pageref|nameref|vref|Vref|fref|Fref|Algref|algref|lstref)\*?\s*\{([^}]+)\}/g;
  let m;
  while ((m = re.exec(masked))) {
    for (const part of m[1].split(',')) {
      const key = part.trim();
      if (key) refs.add(key);
    }
  }
  return refs;
}

function extractOptArg(text, afterIdx) {
  let i = afterIdx;
  while (i < text.length && /\s/.test(text[i])) i++;
  if (text[i] !== '[') return '';
  let depth = 0;
  for (let j = i; j < text.length; j++) {
    if (text[j] === '[') depth++;
    else if (text[j] === ']') {
      depth--;
      if (depth === 0) return text.slice(i + 1, j);
    }
  }
  return '';
}

export function auditAlgorithmsAndCodeListings(src) {
  const masked = stripComments(src);
  const refs = collectReferencedLabels(src);
  const envs = ['algorithm', 'algorithm*', 'algorithm2e', 'algorithm2e*', 'lstlisting', 'minted'];
  const items = [];

  for (const env of envs) {
    const esc = env.replace('*', '\\*');
    const openRe = new RegExp('\\\\begin\\{' + esc + '\\}', 'g');
    const closeStr = '\\end{' + env + '}';
    let m;
    while ((m = openRe.exec(masked))) {
      const start = m.index;
      const afterOpen = start + m[0].length;
      const endIdx = masked.indexOf(closeStr, afterOpen);
      const end = endIdx >= 0 ? endIdx + closeStr.length : Math.min(src.length, start + 3000);
      const block = masked.slice(start, end);
      const optArg = extractOptArg(masked, afterOpen);

      // For minted, also inspect an immediately enclosing \begin{listing}...\end{listing} float if present
      let searchRegion = block;
      if (env === 'minted') {
        const prevListing = masked.lastIndexOf('\\begin{listing}', start);
        const prevListingEnd = masked.lastIndexOf('\\end{listing}', start);
        if (prevListing >= 0 && prevListing > prevListingEnd) {
          const nextListingEnd = masked.indexOf('\\end{listing}', end);
          if (nextListingEnd >= 0) searchRegion = masked.slice(prevListing, nextListingEnd + 13);
        }
      }

      const hasCaptionCmd = /\\caption(?:\*?|\s*\[[^\]]*\])?\s*\{/.test(searchRegion);
      const hasCaptionOpt = /\bcaption\s*=/.test(optArg);
      const hasCaption = hasCaptionCmd || hasCaptionOpt;

      let label = null;
      const lblCmd = /\\label\s*\{([^}]+)\}/.exec(searchRegion);
      if (lblCmd) label = lblCmd[1].trim();
      else {
        const lblOpt = /\blabel\s*=\s*(?:\{([^}]+)\}|([^,\]\s]+))/.exec(optArg);
        if (lblOpt) label = (lblOpt[1] || lblOpt[2] || '').trim();
      }

      const referenced = label ? refs.has(label) : false;
      const flags = [];
      if (!hasCaption) flags.push('missing caption');
      if (!label) flags.push('missing label');
      else if (!referenced) flags.push('unreferenced label (' + label + ')');

      const line = lineOf(src, start);
      items.push({
        pos: start,
        line,
        env,
        hasCaption,
        label,
        referenced,
        flags,
        title: '\\begin{' + env + '} (line ' + line + ')' + (label ? ' · ' + label : ''),
        detail: flags.length ? 'WARN · ' + flags.join(' · ') : 'OK · caption, label & reference present',
      });
    }
  }

  items.sort((a, b) => a.pos - b.pos);
  const issueCount = items.filter((it) => it.flags.length > 0).length;
  return { items, issueCount };
}

export function openAlgorithmsListingsAudit(app, f) {
  if (!app || !app.files || !app.files.size) return false;
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditAlgorithmsAndCodeListings(src);
  if (!r.items.length) {
    if (app.toast) app.toast('No algorithm, algorithm2e, lstlisting, or minted environments found in this document.');
    return true;
  }
  const n = r.items.length;
  const summary = 'Algorithms & listings: ' + n + (n === 1 ? ' block' : ' blocks')
    + (r.issueCount ? ' · ' + r.issueCount + (r.issueCount === 1 ? ' needs attention' : ' need attention') : ' · all checks passed');
  const rows = r.items.map((it) => ({ ...it, f }));
  return openAuditPop(app, f, 'pop-algo-audit50', 'Audit Algorithms & Code Listings', summary, rows, 'No algorithm or code listing environments found.');
}
