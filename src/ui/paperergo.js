// Power-user UI/UX wave 27: Citations, Figures & Block Quotes.
//   - Merge Adjacent Citations (Document)
//   - Jump to Next Missing Figure File (with \graphicspath & extension resolution + jump history)
//   - Toggle Block Quote (quote / quotation) Environment

import { preambleEnd, eolOf } from '../preamble.js';
import { maskIgnoredExtended } from './mathclean.js';

const DOC_BEGIN = '\\begin{document}';

function bodyStartOf(src) {
  const pEnd = preambleEnd(src);
  if (pEnd < 0) return 0;
  return Math.min(src.length, pEnd + DOC_BEGIN.length);
}

// ---- 1. Merge Adjacent Citations (Document) ----------------------------------------------------

const CITE_CMD_RE = /\\((?:cite|citep|citet|citealt|citealp|citeauthor|citeyear|autocite|parencite|textcite|footcite|fullcite|nocite)\*?)(?![A-Za-z*])/g;

function findCitationTokens(src, masked, startOffset) {
  const tokens = [];
  CITE_CMD_RE.lastIndex = startOffset;

  for (let m; (m = CITE_CMD_RE.exec(masked));) {
    const cmd = m[1];
    const s = m.index;
    let i = s + m[0].length;
    while (i < masked.length && (masked[i] === ' ' || masked[i] === '\t')) i++;

    if (masked[i] === '[') {
      // Citation with optional argument — record as barrier so neighbors never merge across it
      tokens.push({ cmd, s, e: i + 1, keys: [], hasOpt: true });
      continue;
    }
    if (masked[i] !== '{') continue;
    const openBrace = i;
    const closeBrace = masked.indexOf('}', openBrace + 1);
    if (closeBrace < 0) continue;
    const inner = src.slice(openBrace + 1, closeBrace);
    if (inner.includes('{') || inner.includes('\\')) continue;
    const keys = inner.split(',').map((k) => k.trim()).filter(Boolean);
    if (!keys.length) continue;
    tokens.push({ cmd, s, e: closeBrace + 1, keys, hasOpt: false });
    CITE_CMD_RE.lastIndex = closeBrace + 1;
  }
  return tokens;
}

export function mergeAdjacentCitationsEdits(src) {
  if (!src) return { edits: [], groupCount: 0, mergedCount: 0 };
  const masked = maskIgnoredExtended(src);
  const start = bodyStartOf(src);
  const tokens = findCitationTokens(src, masked, start);

  const edits = [];
  let groupCount = 0;
  let mergedCount = 0;

  let i = 0;
  while (i < tokens.length) {
    if (tokens[i].hasOpt) { i++; continue; }
    let j = i;
    while (j + 1 < tokens.length) {
      const cur = tokens[j];
      const next = tokens[j + 1];
      if (next.hasOpt || next.cmd !== cur.cmd) break;
      const between = src.slice(cur.e, next.s);
      if (!/^[ \t]*(?:[,;~][ \t]*)?$/.test(between)) break;
      j++;
    }
    if (j > i) {
      const seen = new Set();
      const mergedKeys = [];
      for (let k = i; k <= j; k++) {
        for (const key of tokens[k].keys) {
          if (!seen.has(key)) {
            seen.add(key);
            mergedKeys.push(key);
          }
        }
      }
      edits.push({
        s: tokens[i].s,
        e: tokens[j].e,
        t: '\\' + tokens[i].cmd + '{' + mergedKeys.join(', ') + '}',
      });
      groupCount++;
      mergedCount += (j - i + 1);
      i = j + 1;
    } else {
      i++;
    }
  }

  return { edits, groupCount, mergedCount };
}

// ---- 2. Jump to Next Missing Figure File -------------------------------------------------------

const FIGURE_EXTS = ['.pdf', '.png', '.jpg', '.jpeg', '.svg', '.eps', '.pgf'];

function normPath(p) {
  return String(p || '')
    .trim()
    .replace(/\\/g, '/')
    .replace(/^\.?\//, '')
    .replace(/\/+/g, '/');
}

export function collectProjectFileSet(app) {
  const set = new Set();
  const addMap = (m) => {
    if (!m || typeof m.keys !== 'function') return;
    for (const k of m.keys()) {
      const n = normPath(k);
      if (n) set.add(n);
    }
  };
  if (app) {
    addMap(app.files);
    addMap(app.assets);
    addMap(app.assetBlobs);
    addMap(app.extra);
  }
  return set;
}

export function parseGraphicsPaths(src) {
  if (!src) return [];
  const masked = maskIgnoredExtended(src);
  const paths = [];
  const re = /\\graphicspath\s*\{/g;
  for (let m; (m = re.exec(masked));) {
    let i = m.index + m[0].length;
    let depth = 1;
    const start = i;
    while (i < masked.length && depth > 0) {
      if (masked[i] === '\\') { i += 2; continue; }
      if (masked[i] === '{') depth++;
      else if (masked[i] === '}') depth--;
      i++;
    }
    if (depth === 0) {
      const inner = src.slice(start, i - 1);
      const grpRe = /\{([^{}]+)\}/g;
      for (let g; (g = grpRe.exec(inner));) {
        let dir = normPath(g[1]);
        if (dir && !dir.endsWith('/')) dir += '/';
        if (dir && !paths.includes(dir)) paths.push(dir);
      }
    }
  }
  return paths;
}

function resolveFigurePath(rawPath, graphicsPaths, activeDir, projectFiles) {
  const clean = normPath(rawPath);
  if (!clean) return true;
  const prefixes = [''];
  if (activeDir && !prefixes.includes(activeDir)) prefixes.push(activeDir);
  for (const gp of graphicsPaths) {
    if (!prefixes.includes(gp)) prefixes.push(gp);
  }

  const hasExt = /\.[A-Za-z0-9]{1,5}$/.test(clean);
  for (const pref of prefixes) {
    const base = normPath(pref + clean);
    if (projectFiles.has(base)) return true;
    if (!hasExt) {
      for (const ext of FIGURE_EXTS) {
        if (projectFiles.has(base + ext)) return true;
      }
    }
  }
  return false;
}

export function findMissingFigures(src, app, activeFile) {
  if (!src) return [];
  const masked = maskIgnoredExtended(src);
  const projectFiles = collectProjectFileSet(app);
  const graphicsPaths = parseGraphicsPaths(src);
  if (app && app.main && app.main !== activeFile && typeof app.src === 'function') {
    const mainGps = parseGraphicsPaths(app.src(app.main) || '');
    for (const gp of mainGps) {
      if (!graphicsPaths.includes(gp)) graphicsPaths.push(gp);
    }
  }
  let activeDir = '';
  if (activeFile && activeFile.includes('/')) {
    activeDir = normPath(activeFile.slice(0, activeFile.lastIndexOf('/') + 1));
    if (activeDir && !activeDir.endsWith('/')) activeDir += '/';
  }

  const re = /\\includegraphics\*?\s*(?:\[[^\]]*\]\s*)?\{([^{}]+)\}/g;
  const missing = [];
  for (let m; (m = re.exec(masked));) {
    const rawPath = src.slice(m.index + m[0].indexOf('{') + 1, m.index + m[0].lastIndexOf('}')).trim();
    if (!rawPath) continue;
    if (!resolveFigurePath(rawPath, graphicsPaths, activeDir, projectFiles)) {
      const pathStart = m.index + m[0].indexOf('{') + 1;
      const pathEnd = m.index + m[0].lastIndexOf('}');
      missing.push({
        path: rawPath,
        s: pathStart,
        e: pathEnd,
        cmdS: m.index,
        cmdE: m.index + m[0].length,
      });
    }
  }
  return missing;
}

export function pickNextMissingFigure(items, caretPos) {
  if (!items || !items.length) return null;
  const after = items.find((it) => it.s > caretPos);
  const chosen = after || items[0];
  return {
    item: chosen,
    index: items.indexOf(chosen) + 1,
    total: items.length,
  };
}

// ---- 3. Toggle Block Quote (quote / quotation) Environment -------------------------------------

const QUOTE_ENVS = new Set(['quote', 'quotation']);

function findEnclosingQuote(src, caret) {
  const masked = maskIgnoredExtended(src);
  const re = /\\(begin|end)\s*\{([^{}]+)\}/g;
  const stack = [];
  let best = null;

  for (let m; (m = re.exec(masked));) {
    const kind = m[1];
    const env = m[2].trim();
    const s = m.index;
    const e = s + m[0].length;
    if (kind === 'begin') {
      stack.push({ env, openS: s, openE: e });
    } else {
      for (let k = stack.length - 1; k >= 0; k--) {
        if (stack[k].env === env) {
          const open = stack.splice(k, 1)[0];
          if (QUOTE_ENVS.has(env) && open.openS <= caret && caret <= e) {
            const span = e - open.openS;
            if (!best || span < best.span) {
              best = { env, openS: open.openS, openE: open.openE, closeS: s, closeE: e, span };
            }
          }
          break;
        }
      }
    }
  }
  return best;
}

function paragraphBounds(src, pos) {
  const pEnd = preambleEnd(src);
  const docStart = pEnd >= 0 ? pEnd + DOC_BEGIN.length : 0;
  const docEndIdx = src.indexOf('\\end{document}', docStart);
  const docEnd = docEndIdx >= 0 ? docEndIdx : src.length;

  const clamped = Math.max(docStart, Math.min(pos, docEnd));

  // Walk backwards to blank line or docStart
  let s = clamped;
  while (s > docStart) {
    const prevNl = src.lastIndexOf('\n', s - 1);
    if (prevNl < docStart) { s = docStart; break; }
    const lineStart = src.lastIndexOf('\n', prevNl - 1) + 1;
    const prevLine = src.slice(Math.max(docStart, lineStart), prevNl);
    if (/^[ \t\r]*$/.test(prevLine)) {
      s = prevNl + 1;
      break;
    }
    s = prevNl;
  }

  // Walk forwards to blank line or docEnd
  let e = clamped;
  while (e < docEnd) {
    const nextNl = src.indexOf('\n', e);
    if (nextNl < 0 || nextNl >= docEnd) { e = docEnd; break; }
    const afterNl = nextNl + 1;
    const nextNextNl = src.indexOf('\n', afterNl);
    const nextLineEnd = (nextNextNl < 0 || nextNextNl > docEnd) ? docEnd : nextNextNl;
    const nextLine = src.slice(afterNl, nextLineEnd);
    if (/^[ \t\r]*$/.test(nextLine)) {
      e = nextNl;
      break;
    }
    e = afterNl;
  }

  // Trim leading/trailing empty lines within [s, e]
  while (s < e && (src[s] === '\r' || src[s] === '\n')) s++;
  while (e > s && (src[e - 1] === '\r' || src[e - 1] === '\n')) e--;
  return { s, e };
}

export function toggleBlockquoteEdit(src, selA, selB) {
  if (src == null || selA == null) return { error: 'no-cursor' };
  const a = Math.min(selA, selB != null ? selB : selA);
  const b = Math.max(selA, selB != null ? selB : selA);
  const eol = eolOf(src);

  const enc = findEnclosingQuote(src, a);
  if (enc) {
    let inner = src.slice(enc.openE, enc.closeS);
    inner = inner.replace(/^\r?\n/, '').replace(/\r?\n[ \t]*$/, '');
    return {
      action: 'unwrap',
      env: enc.env,
      edit: { s: enc.openS, e: enc.closeE, t: inner },
      caretPos: enc.openS + inner.length,
    };
  }

  if (b > a) {
    const selected = src.slice(a, b);
    const wrapped = '\\begin{quote}' + eol + selected + eol + '\\end{quote}';
    return {
      action: 'wrap',
      env: 'quote',
      edit: { s: a, e: b, t: wrapped },
      caretPos: a + ('\\begin{quote}' + eol).length,
    };
  }

  const para = paragraphBounds(src, a);
  const text = src.slice(para.s, para.e);
  if (!text.trim()) {
    const inserted = '\\begin{quote}' + eol + eol + '\\end{quote}';
    return {
      action: 'wrap',
      env: 'quote',
      edit: { s: a, e: a, t: inserted },
      caretPos: a + ('\\begin{quote}' + eol).length,
    };
  }

  const wrapped = '\\begin{quote}' + eol + text + eol + '\\end{quote}';
  return {
    action: 'wrap',
    env: 'quote',
    edit: { s: para.s, e: para.e, t: wrapped },
    caretPos: para.s + ('\\begin{quote}' + eol).length,
  };
}
