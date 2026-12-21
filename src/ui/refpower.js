// Power-user UI/UX wave 25: Reference & Citation Tie-Up.
//   - Normalize ~ Before References & Citations (Document)
//   - Normalize Equation References to \eqref (Document) + auto \usepackage{amsmath}
//   - Jump to Next Undefined Reference or Citation (with caret jump history)

import { preambleEnd } from '../preamble.js';
import { maskIgnoredExtended } from './mathclean.js';
import { parseBib } from '../bib.js';

const ACADEMIC_NOUNS = [
  'Tables', 'Table',
  'Figures', 'Figure', 'Fig\\.',
  'Sections', 'Section', 'Sec\\.',
  'Theorem', 'Lemma', 'Proposition', 'Corollary', 'Definition', 'Assumption',
  'Appendix', 'Equation', 'Eq\\.',
  'Chapter', 'Part', 'Algorithm', 'Listing', 'Remark', 'Example',
];

const REF_TIE_RE = new RegExp(
  '(?<![A-Za-z\\\\])(' + ACADEMIC_NOUNS.join('|') + ')([ \\t]+)(?=\\\\(?:ref|eqref|pageref|autoref|cref|Cref)\\{)',
  'gi'
);

const CITE_TIE_RE = /(?<=[A-Za-z0-9.,;:!?)}\]"'])([ \t]+)(?=\\(?:cite|citep|citet|citeauthor|citeyear)\*?(?:\[[^\]]*\]){0,2}\{)/g;

const DOC_BEGIN = '\\begin{document}';

function bodyStartOf(src) {
  const pEnd = preambleEnd(src);
  if (pEnd < 0) return 0;
  return Math.min(src.length, pEnd + DOC_BEGIN.length);
}

// 1a. Normalize ~ before references and citations in the document body
export function normalizeRefTiesEdits(src) {
  if (!src) return { edits: [], count: 0 };
  const masked = maskIgnoredExtended(src);
  const start = bodyStartOf(src);
  const body = masked.slice(start);

  const edits = [];
  const seen = new Set();

  REF_TIE_RE.lastIndex = 0;
  for (let m; (m = REF_TIE_RE.exec(body));) {
    const spStart = start + m.index + m[1].length;
    const spEnd = spStart + m[2].length;
    if (!seen.has(spStart)) {
      seen.add(spStart);
      edits.push({ s: spStart, e: spEnd, t: '~' });
    }
  }

  CITE_TIE_RE.lastIndex = 0;
  for (let m; (m = CITE_TIE_RE.exec(body));) {
    const spStart = start + m.index;
    const spEnd = spStart + m[1].length;
    if (!seen.has(spStart)) {
      seen.add(spStart);
      edits.push({ s: spStart, e: spEnd, t: '~' });
    }
  }

  edits.sort((a, b) => a.s - b.s);
  return { edits, count: edits.length };
}

// 1b. Normalize equation references to \eqref{...} in the document body
export function normalizeEqrefEdits(src) {
  if (!src) return { edits: [], count: 0 };
  const masked = maskIgnoredExtended(src);
  const start = bodyStartOf(src);
  const body = masked.slice(start);

  // Matches:
  //   1. [Eq.~ / Eq. / Equation~ / Equation ](\ref{key})
  //   2. Eq.~\ref{key} / Eq. \ref{key} / Equation~\ref{key} / Equation \ref{key}
  //   3. Bare \ref{eq:...} or \ref{eqn:...}
  const re = /(?:(?<![A-Za-z\\])(?:Equation|Eq\.)(?:~|[ \t]+))?\(\\ref\{([^{}]+)\}\)|(?<![A-Za-z\\])(?:Equation|Eq\.)(?:~|[ \t]+)\\ref\{([^{}]+)\}|\\ref\{((?:eq|eqn):[^{}]+)\}/g;

  const edits = [];
  for (let m; (m = re.exec(body));) {
    const key = (m[1] ?? m[2] ?? m[3] ?? '').trim();
    if (!key) continue;
    const s = start + m.index;
    const e = s + m[0].length;
    edits.push({ s, e, t: '\\eqref{' + key + '}' });
  }
  return { edits, count: edits.length };
}

// 1c. Find all undefined references and citations across the project
const UNDEF_REF_CMDS = new Set(['ref', 'eqref', 'pageref', 'autoref', 'cref', 'Cref']);
const UNDEF_CITE_CMDS = new Set([
  'cite', 'citep', 'citet', 'citeauthor', 'citeyear', 'autocite', 'textcite', 'parencite',
]);

function collectProjectLabelsAndBibKeys(app) {
  const labels = new Set();
  const bibKeys = new Set();

  if (app && app.files) {
    for (const [f, text] of app.files.entries()) {
      if (typeof text !== 'string' || !text) continue;
      if (/\.bib$/i.test(f)) {
        try {
          const parsed = parseBib(text);
          if (Array.isArray(parsed)) {
            for (const entry of parsed) if (entry && entry.key) bibKeys.add(entry.key.trim());
          } else if (parsed && typeof parsed === 'object') {
            for (const k of Object.keys(parsed)) bibKeys.add(k.trim());
          }
        } catch { /* ignore parse errors */ }
        const bibRe = /@[A-Za-z]+\s*\{\s*([^,\s}]+)/g;
        for (let m; (m = bibRe.exec(text));) {
          const k = m[1].trim();
          if (k && !/^(preamble|string|comment)$/i.test(k)) bibKeys.add(k);
        }
      } else if (/\.tex$/i.test(f)) {
        const masked = maskIgnoredExtended(text);
        const lblRe = /\\label\s*\{([^{}]+)\}/g;
        for (let m; (m = lblRe.exec(masked));) {
          const k = m[1].trim();
          if (k) labels.add(k);
        }
        const biRe = /\\bibitem(?:\[[^\]]*\])?\s*\{([^{}]+)\}/g;
        for (let m; (m = biRe.exec(masked));) {
          const k = m[1].trim();
          if (k) bibKeys.add(k);
        }
      }
    }
  }

  const mb = app && app.model && app.model.bib;
  if (mb) {
    if (mb instanceof Map) {
      for (const k of mb.keys()) bibKeys.add(String(k).trim());
    } else if (typeof mb === 'object') {
      for (const k of Object.keys(mb)) bibKeys.add(String(k).trim());
    }
  }

  return { labels, bibKeys };
}

export function findUndefinedRefsAndCites(app, activeFile) {
  const { labels, bibKeys } = collectProjectLabelsAndBibKeys(app);
  const cmdRe = /\\([A-Za-z]+)\*?\s*(?:\[[^\]]*\]\s*)*\{([^{}]*)\}/g;
  const items = [];

  const scanFile = (f, text) => {
    if (typeof text !== 'string' || !text) return;
    const masked = maskIgnoredExtended(text);
    cmdRe.lastIndex = 0;
    for (let m; (m = cmdRe.exec(masked));) {
      const cmd = m[1];
      const arg = m[2];
      const isRef = UNDEF_REF_CMDS.has(cmd);
      const isCite = UNDEF_CITE_CMDS.has(cmd);
      if (!isRef && !isCite) continue;
      for (const rawKey of arg.split(',')) {
        const key = rawKey.trim();
        if (!key) continue;
        if (isRef && !labels.has(key)) {
          items.push({ kind: 'ref', cmd, key, f, s: m.index, e: m.index + m[0].length });
          break;
        }
        if (isCite && !bibKeys.has(key)) {
          items.push({ kind: 'cite', cmd, key, f, s: m.index, e: m.index + m[0].length });
          break;
        }
      }
    }
  };

  if (app && app.files) {
    if (activeFile && app.files.has(activeFile)) {
      scanFile(activeFile, app.files.get(activeFile));
    }
    for (const [f, text] of app.files.entries()) {
      if (f === activeFile || !/\.tex$/i.test(f)) continue;
      scanFile(f, text);
    }
  }
  return items;
}

export function pickNextUndefined(items, activeFile, caretPos) {
  if (!items.length) return null;
  const inActive = items.filter((it) => it.f === activeFile);
  if (inActive.length) {
    const after = inActive.find((it) => it.s > caretPos);
    const chosen = after || inActive[0];
    const idx = items.indexOf(chosen);
    return { item: chosen, index: idx + 1, total: items.length };
  }
  return { item: items[0], index: 1, total: items.length };
}
