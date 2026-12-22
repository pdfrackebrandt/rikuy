// Power-user UI/UX wave 60: Hyperlinks, DOIs & URLs ergonomics (Tell Me only).
//   - Wrap Selection in \href Link
//   - Insert DOI or arXiv Reference
//   - Audit URLs, DOIs & hyperref (read-only modal with Jump buttons)
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';
import { packages, preambleEnd } from '../preamble.js';

// Balanced-brace argument starting at src[i] === '{': { open, close } (close = index after '}'), or null.
export function braceArg(src, i) {
  if (src[i] !== '{') return null;
  let d = 0;
  for (let k = i; k < src.length; k++) {
    const c = src[k];
    if (c === '\\') { k++; continue; }
    if (c === '{') d++;
    else if (c === '}' && --d === 0) return { open: i, close: k + 1 };
  }
  return null;
}

function skipSpaces(src, i) {
  while (i < src.length && (src[i] === ' ' || src[i] === '\t')) i++;
  return i;
}

// Every \url / \href (and \hyperref[...] {...}) call: [{ cmd, start, end, args: [{ s, e }] }]
export function scanLinkCommands(src, masked) {
  const out = [];
  const re = /\\(url|href|hyperref)(?![A-Za-z@])/g;
  for (let m; (m = re.exec(masked));) {
    let i = skipSpaces(src, m.index + m[0].length);
    const args = [];
    if (src[i] === '[') { const e = src.indexOf(']', i); if (e < 0) continue; i = skipSpaces(src, e + 1); }
    if (m[1] === 'url' && src[i] !== '{' && src[i] && !/\s/.test(src[i])) {
      // \url|...| verbatim form
      const e = src.indexOf(src[i], i + 1);
      if (e < 0) continue;
      out.push({ cmd: 'url', start: m.index, end: e + 1, args: [{ s: i + 1, e }] });
      re.lastIndex = e + 1;
      continue;
    }
    const want = m[1] === 'href' ? 2 : 1;
    let ok = true;
    for (let k = 0; k < want; k++) {
      i = skipSpaces(src, i);
      const g = braceArg(src, i);
      if (!g) { ok = false; break; }
      args.push({ s: g.open + 1, e: g.close - 1 });
      i = g.close;
    }
    if (!ok && !args.length) continue;
    out.push({ cmd: m[1], start: m.index, end: i, args });
    re.lastIndex = Math.max(re.lastIndex, i);
  }
  return out;
}

const URL_RE = /https?:\/\/[^\s{}<>"'\\]+/g;

function trimUrlTail(u) {
  return u.replace(/[.,;:!?)\]]+$/, '');
}

// ---- 1. Wrap Selection in \href Link ------------------------------------------------------------

export function wrapSelectionInHrefEdits(src, selA, selB) {
  src = String(src || '');
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const sel = src.slice(a, b);
  const trimmed = sel.trim();
  if (!trimmed) {
    const t = '\\href{https://example.com}{link text}';
    const s = a + t.indexOf('link text');
    return { edits: [{ s: a, e: b, t }], sel: { a: s, b: s + 'link text'.length }, mode: 'scaffold' };
  }
  if (/^https?:\/\/\S+$/.test(trimmed)) {
    const lead = sel.slice(0, sel.indexOf(trimmed));
    const tail = sel.slice(lead.length + trimmed.length);
    const t = lead + '\\url{' + trimmed + '}' + tail;
    return { edits: [{ s: a, e: b, t }], pos: a + t.length, mode: 'url' };
  }
  const t = '\\href{https://example.com}{' + sel + '}';
  const s = a + '\\href{'.length;
  return { edits: [{ s: a, e: b, t }], sel: { a: s, b: s + 'https://example.com'.length }, mode: 'href' };
}

// ---- 2. Insert DOI or arXiv Reference -----------------------------------------------------------

const DOI_RE = /^(?:doi:\s*|https?:\/\/(?:dx\.)?doi\.org\/)?(10\.\d{4,9}\/\S+)$/i;
const ARXIV_RE = /^(?:arxiv:\s*|https?:\/\/arxiv\.org\/(?:abs|pdf)\/)?(\d{4}\.\d{4,5}(?:v\d+)?|[a-z-]+(?:\.[A-Z]{2})?\/\d{7}(?:v\d+)?)(?:\.pdf)?$/i;

export function insertDoiOrArxivEdits(src, selA, selB) {
  src = String(src || '');
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const sel = src.slice(a, b);
  const trimmed = sel.trim().replace(/[.,;]+$/, '');
  if (trimmed) {
    const d = DOI_RE.exec(trimmed);
    if (d) {
      const doi = d[1];
      const t = '\\href{https://doi.org/' + doi + '}{doi:' + doi + '}';
      return { edits: [{ s: a, e: b, t }], pos: a + t.length, mode: 'doi', id: doi };
    }
    const x = ARXIV_RE.exec(trimmed);
    if (x && (/arxiv/i.test(trimmed) || /^\d{4}\.\d{4,5}/.test(trimmed))) {
      const id = x[1];
      const t = '\\href{https://arxiv.org/abs/' + id + '}{arXiv:' + id + '}';
      return { edits: [{ s: a, e: b, t }], pos: a + t.length, mode: 'arxiv', id };
    }
  }
  const ph = '10.0000/example';
  const t = '\\href{https://doi.org/' + ph + '}{doi:' + ph + '}';
  const s = a + '\\href{https://doi.org/'.length;
  return { edits: [{ s: a, e: b, t }], sel: { a: s, b: s + ph.length }, mode: 'scaffold' };
}

// ---- 3. Audit URLs, DOIs & hyperref (read-only) --------------------------------------------------

function unescaped(s, base, ch) {
  const hits = [];
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '\\') { i++; continue; }
    if (s[i] === ch) hits.push(base + i);
  }
  return hits;
}

export function auditUrlsDoisHyperref(mainSrc, src) {
  mainSrc = String(mainSrc || '');
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const links = scanLinkCommands(src, masked);
  const covered = (pos) => links.some((l) => pos >= l.start && pos < l.end);
  const rows = [];

  // bare URLs
  const bareUrls = [];
  for (let m; (m = URL_RE.exec(masked));) {
    const u = trimUrlTail(m[0]);
    if (covered(m.index)) continue;
    bareUrls.push({ start: m.index, url: u });
    rows.push({ kind: 'bare-url', title: 'Bare URL: ' + u, detail: 'Line ' + lineOf(src, m.index) + ': wrap it in \\url{...} or \\href{...}{...} (needs hyperref).', pos: m.index, line: lineOf(src, m.index) });
  }

  // bare DOIs
  const doiRe = /(?<![\w/.])(?:doi:\s*)?(10\.\d{4,9}\/[^\s{}<>"'\\]+)/gi;
  for (let m; (m = doiRe.exec(masked));) {
    if (covered(m.index)) continue;
    if (bareUrls.some((u) => m.index >= u.start && m.index < u.start + u.url.length + 8)) {
      // inside a bare URL such as https://doi.org/10.x/y: already reported
      if (/doi\.org\//i.test(src.slice(Math.max(0, m.index - 20), m.index))) continue;
    }
    const doi = trimUrlTail(m[1]);
    rows.push({ kind: 'bare-doi', title: 'Unlinked DOI: ' + src.slice(m.index, m.index + m[0].length).trim().replace(/[.,;]+$/, ''), detail: 'Line ' + lineOf(src, m.index) + ': link it as \\href{https://doi.org/' + doi + '}{doi:' + doi + '}.', pos: m.index, line: lineOf(src, m.index) });
  }

  // bare arXiv IDs (prefixed form, or new-style id right after "arXiv")
  const arxRe = /(?:arxiv:\s*|(?<![\w])arxiv\.org\/(?:abs|pdf)\/)(\d{4}\.\d{4,5}(?:v\d+)?|[a-z-]+(?:\.[A-Z]{2})?\/\d{7}(?:v\d+)?)/gi;
  for (let m; (m = arxRe.exec(masked));) {
    if (covered(m.index)) continue;
    if (/arxiv\.org/i.test(m[0]) && bareUrls.some((u) => m.index >= u.start && m.index < u.start + u.url.length)) continue;
    rows.push({ kind: 'bare-arxiv', title: 'Unlinked arXiv ID: ' + m[0].trim(), detail: 'Line ' + lineOf(src, m.index) + ': link it as \\href{https://arxiv.org/abs/' + m[1] + '}{arXiv:' + m[1] + '}.', pos: m.index, line: lineOf(src, m.index) });
  }

  // unescaped # / % inside link arguments
  for (const l of links) {
    for (const arg of l.args) {
      const text = src.slice(arg.s, arg.e);
      for (const ch of ['#', '%']) {
        for (const p of unescaped(text, arg.s, ch)) {
          rows.push({ kind: 'unescaped', title: 'Unescaped ' + ch + ' inside \\' + l.cmd + '{...}', detail: 'Line ' + lineOf(src, p) + ': write \\' + ch + ' inside \\' + l.cmd + ' arguments.', pos: p, line: lineOf(src, p) });
        }
      }
    }
  }

  // hyperref presence & order (preamble of the main file; classes like beamer/acmart load it)
  const end = preambleEnd(mainSrc);
  const pkgs = packages(mainSrc, end);
  const find = (name) => pkgs.find((p) => p.names.some((n) => n.name === name)) || null;
  const hyp = find('hyperref');
  const cre = find('cleveref');
  const cls = /\\documentclass\s*(?:\[[^\]]*\])?\s*\{([^}]+)\}/.exec(maskIgnoredExtended(mainSrc));
  const clsLoads = cls && /^(beamer|acmart|elsarticle|llncs|revtex4-2)$/i.test(cls[1].trim());
  const usesLinks = links.length > 0 || bareUrls.length > 0 || /\\(url|href|hyperref)(?![A-Za-z@])/.test(masked);
  let checked = links.length + bareUrls.length;
  if (!hyp && !clsLoads && usesLinks) {
    const at = end >= 0 ? end : 0;
    rows.push({ kind: 'no-hyperref', title: 'Missing \\usepackage{hyperref}', detail: 'Links (\\url, \\href) need the hyperref package in the preamble.', pos: at, line: lineOf(mainSrc, at) });
  }
  if (hyp && cre && cre.s < hyp.s) {
    rows.push({ kind: 'order', title: 'cleveref loaded before hyperref', detail: 'Line ' + lineOf(mainSrc, cre.s) + ': load hyperref before cleveref so cleveref picks up hyperlink support.', pos: cre.s, line: lineOf(mainSrc, cre.s) });
  }

  rows.sort((x, y) => (x.kind === 'no-hyperref' ? -1 : y.kind === 'no-hyperref' ? 1 : x.pos - y.pos));
  return { checked, rows };
}

export function openUrlsDoisAudit(app, f, mainSrc, src) {
  const res = auditUrlsDoisHyperref(mainSrc, src);
  const n = res.rows.length;
  const summary = n + ' URL / DOI / hyperref ' + (n === 1 ? 'issue' : 'issues');
  return openAuditPop(app, f, 'pop-urls60', 'URLs, DOIs & hyperref Audit', summary, res.rows, 'URLs, DOIs and hyperref look clean in ' + f + '.');
}
