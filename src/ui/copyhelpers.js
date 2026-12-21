// Power-User Copy Helpers (power-user wave 16):
// 1. Copy Cited BibTeX Entries — extracts only the @type{key, ...} entries cited in the active document
// 2. Copy Minimal LaTeX MWE — builds a self-contained minimal working example from preamble + selection/section

import { preambleEnd } from '../preamble.js';
import { maskCommentsAndVerbatim } from './macroinspector.js';

function writeClipboard(text, onDone) {
  const fallback = () => {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.append(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    } catch { /* ignore */ }
    if (onDone) onDone();
  };
  if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => { if (onDone) onDone(); }, fallback);
  } else {
    fallback();
  }
}

export function extractCitedKeys(src) {
  if (typeof src !== 'string' || !src.length) return [];
  const masked = maskCommentsAndVerbatim(src);
  const re = /\\(?:text|paren|auto|foot|full|super|smart)?(?:no)?cite[a-z*]*?(?![A-Za-z@])(?:\s*\[[^\]]*\]){0,2}\s*\{([^{}]+)\}/g;
  const seen = new Set();
  const keys = [];
  let m;
  while ((m = re.exec(masked)) !== null) {
    const parts = m[1].split(',');
    for (const raw of parts) {
      const k = raw.trim();
      if (k && !seen.has(k)) {
        seen.add(k);
        keys.push(k);
      }
    }
  }
  return keys;
}

export function parseBibEntries(bibSrc) {
  const map = new Map();
  if (typeof bibSrc !== 'string' || !bibSrc.length) return map;
  const re = /@([A-Za-z]+)\s*([{(])\s*([^,\s{}()]+)\s*,/g;
  let m;
  while ((m = re.exec(bibSrc)) !== null) {
    const type = m[1].toLowerCase();
    if (type === 'comment' || type === 'preamble' || type === 'string') continue;
    const openCh = m[2];
    const closeCh = openCh === '{' ? '}' : ')';
    const key = m[3].trim();
    const start = m.index;
    const openIdx = bibSrc.indexOf(openCh, m.index + m[1].length + 1);
    let depth = 0;
    let inQuotes = false;
    let end = -1;
    for (let i = openIdx; i < bibSrc.length; i++) {
      const ch = bibSrc[i];
      if (ch === '"' && bibSrc[i - 1] !== '\\') {
        inQuotes = !inQuotes;
      } else if (!inQuotes) {
        if (ch === openCh) depth++;
        else if (ch === closeCh) {
          depth--;
          if (depth === 0) {
            end = i + 1;
            break;
          }
        }
      }
    }
    if (end > start) {
      if (!map.has(key)) {
        map.set(key, bibSrc.slice(start, end).trim());
      }
      re.lastIndex = end;
    }
  }
  return map;
}

export function copyCitedBibtex(app) {
  if (!app || !app.files || !app.files.size) return false;
  const activeFile = app.cur || app.main;
  const src = app.src(activeFile) || '';
  const keys = extractCitedKeys(src);

  if (!keys.length) {
    app._lastCopiedBibtex = '';
    if (app.toast) app.toast('No citations found in active document.');
    return false;
  }

  const bibFiles = Array.from(app.files.keys()).filter((f) => /\.bib$/i.test(f)).sort();
  if (!bibFiles.length) {
    app._lastCopiedBibtex = '';
    if (app.toast) app.toast('No .bib files in project to extract ' + keys.length + ' cited key(s) from.');
    return false;
  }

  const merged = new Map();
  for (const bf of bibFiles) {
    const entries = parseBibEntries(app.src(bf) || '');
    for (const [k, raw] of entries.entries()) {
      if (!merged.has(k)) merged.set(k, raw);
    }
  }

  const matched = [];
  let missing = 0;
  for (const k of keys) {
    if (merged.has(k)) matched.push(merged.get(k));
    else missing++;
  }

  if (!matched.length) {
    app._lastCopiedBibtex = '';
    if (app.toast) app.toast('No matching BibTeX entries found for ' + keys.length + ' cited key(s).');
    return false;
  }

  const out = matched.join('\n\n') + '\n';
  app._lastCopiedBibtex = out;
  const n = matched.length;
  const missNote = missing > 0 ? ' (' + missing + ' missing)' : '';
  writeClipboard(out, () => {
    if (app.toast) app.toast('Copied ' + n + ' cited BibTeX ' + (n === 1 ? 'entry' : 'entries') + missNote);
  });
  return true;
}

function readBalancedMacroEnd(src, start) {
  let depth = 0;
  for (let i = start; i < src.length; i++) {
    const ch = src[i];
    if (ch === '{' && src[i - 1] !== '\\') depth++;
    else if (ch === '}' && src[i - 1] !== '\\') {
      depth--;
      if (depth === 0) return i + 1;
    }
  }
  return -1;
}

export function extractMinimalPreamble(src) {
  const pe = preambleEnd(src);
  const pre = pe >= 0 ? src.slice(0, pe) : '';
  const masked = maskCommentsAndVerbatim(pre);

  let docClass = '\\documentclass{article}';
  const dcM = /\\documentclass(?:\[[^\]]*\])?\{[^{}]+\}/.exec(masked);
  if (dcM) docClass = pre.slice(dcM.index, dcM.index + dcM[0].length).trim();

  const lines = [docClass];

  // Packages
  const pkgRe = /^[ \t]*\\(?:usepackage|RequirePackage)(?![A-Za-z@])(?:\[[^\]]*\])?\{[^{}]+\}/gm;
  let pm;
  while ((pm = pkgRe.exec(masked)) !== null) {
    lines.push(pre.slice(pm.index, pm.index + pm[0].length).trim());
  }

  // User macros (\newcommand, \renewcommand, \providecommand, \DeclareMathOperator, \def)
  const macRe = /\\(?:newcommand|renewcommand|providecommand|DeclareMathOperator|def)(?![A-Za-z@])/g;
  let mm;
  while ((mm = macRe.exec(masked)) !== null) {
    let p = mm.index + mm[0].length;
    if (masked[p] === '*') p++;
    while (p < pre.length && /[ \t\r\n]/.test(masked[p])) p++;
    // Skip name (either {\foo} or \foo)
    if (masked[p] === '{') {
      const endName = readBalancedMacroEnd(pre, p);
      if (endName < 0) continue;
      p = endName;
    } else if (masked[p] === '\\') {
      const nm = /^\\[A-Za-z@]+/.exec(masked.slice(p));
      if (!nm) continue;
      p += nm[0].length;
    } else {
      continue;
    }
    // Advance to opening brace of body
    const bodyStart = masked.indexOf('{', p);
    if (bodyStart < 0) continue;
    const bodyEnd = readBalancedMacroEnd(pre, bodyStart);
    if (bodyEnd < 0) continue;
    lines.push(pre.slice(mm.index, bodyEnd).trim());
    macRe.lastIndex = bodyEnd;
  }

  return lines.join('\n');
}

function getMweBody(app, activeFile) {
  // 1. CodeMirror selection if source pane has focus and non-empty selection
  if (app.cm && app.cm.hasFocus && app.cm.hasFocus()) {
    const sel = app.cm.getSelection();
    if (sel && sel.trim()) {
      return { body: sel.trim(), label: 'selection' };
    }
  }

  // 2. Visual editor non-collapsed selection
  const c = app.caretNow && app.caretNow();
  if (c && !c.ghost && c.f != null && c.collapsed === false && c.b > c.a) {
    const s = app.src(c.f) || '';
    const slice = s.slice(Math.max(0, c.a), Math.min(s.length, c.b)).trim();
    if (slice) {
      return { body: slice, label: 'selection' };
    }
  }

  // 3. Current containing section (via Wave 12 helpers if present)
  if (app.containingSectionIndex && app.sectionOf) {
    const k = app.containingSectionIndex();
    if (k >= 0) {
      const range = app.sectionOf(k);
      if (range && app.files.get(range.f) != null) {
        const s = app.src(range.f) || '';
        const slice = s.slice(range.s, range.e).trim();
        if (slice) {
          const h = app.model && app.model.headings && app.model.headings[k];
          const title = h && h.text ? h.text.trim() : '';
          return { body: slice, label: title ? 'section: ' + title : 'current section' };
        }
      }
    }
  }

  // 4. Fallback: document body of active file
  const src = app.src(activeFile) || '';
  const pe = preambleEnd(src);
  let start = 0;
  if (pe >= 0) {
    const bm = /\\begin\{document\}/.exec(src.slice(pe));
    start = bm ? pe + bm.index + bm[0].length : pe;
  }
  const endDoc = src.lastIndexOf('\\end{document}');
  const body = (endDoc > start ? src.slice(start, endDoc) : src.slice(start)).trim();
  return { body, label: 'document' };
}

export function copyMinimalMwe(app) {
  if (!app || !app.files || !app.files.size) return false;
  const activeFile = app.cur || app.main;
  const activeSrc = app.src(activeFile) || '';
  const preambleSrc = preambleEnd(activeSrc) >= 0 ? activeSrc : (app.src(app.main) || activeSrc);

  const preamble = extractMinimalPreamble(preambleSrc);
  const { body, label } = getMweBody(app, activeFile);

  const mwe = preamble + '\n\n\\begin{document}\n' + body + '\n\\end{document}\n';
  app._lastCopiedMwe = mwe;

  writeClipboard(mwe, () => {
    if (app.toast) app.toast('Copied minimal LaTeX MWE (' + label + ')');
  });
  return true;
}
