// Power-user UI/UX wave 52: URLs, Mailto Links & hyperref Ergonomics (Tell Me only).
//   - Wrap Bare URLs in \url{...} (selection or document body; loads hyperref when neither hyperref nor url is loaded)
//   - Wrap Email in \href{mailto:...} (selection, or the address at/containing the caret; loads hyperref)
//   - Audit URLs, \href & hyperref Links (read-only modal with Jump buttons)
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { preambleEnd, packages, stripComments, groupEnd, usePackages, provides } from '../preamble.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';

// ---- shared ------------------------------------------------------------------------------------

// Like maskIgnoredExtended, but an unescaped % inside an \\href argument stays readable (it is itself a finding).
function maskVerbatimOnly(src) {
  const m = maskIgnoredExtended(src);
  const chars = m.split('');
  for (let i = 0; i < chars.length; i++) {
    if (src[i] !== '%' || chars[i] !== ' ') continue;
    const before = src.slice(Math.max(0, i - 300), i);
    const h = before.lastIndexOf('\\href');
    if (h < 0 || before.slice(h).includes(String.fromCharCode(10))) continue;
    // only when the % sits inside the href's braces (braces before it on the line are still open)
    let depth = 0;
    for (let k = i - before.length + h; k < i; k++) {
      if (src[k] === '\\') { k++; continue; }
      if (src[k] === '{') depth++;
      else if (src[k] === '}') depth--;
    }
    if (depth <= 0) continue;
    let k = i;
    while (k < chars.length && src[k] !== String.fromCharCode(10)) { if (chars[k] === ' ' && src[k] !== ' ') chars[k] = src[k]; k++; }
  }
  return chars.join('');
}

function loadedPackages(src) {
  const end = preambleEnd(src);
  const names = new Set();
  if (end < 0) return { end, names };
  for (const p of packages(src, end)) for (const n of p.names) names.add(n.name);
  return { end, names };
}

// Classes that load hyperref themselves
const HYPER_CLASSES = /\\documentclass\s*(\[[^\]]*\])?\s*\{(beamer|acmart|elsarticle|llncs|IEEEtran|revtex4-?[12]?|achemso|aomart|moderncv|tufte-handout|tufte-book)\}/;

function hyperAvailable(mSrc, needHref) {
  const { end, names } = loadedPackages(mSrc);
  if (end < 0) return true;
  if (names.has('hyperref')) return true;
  if (!needHref && names.has('url')) return true;
  const pre = stripComments(mSrc.slice(0, end));
  if (HYPER_CLASSES.test(pre)) return true;
  try { if (provides(mSrc, 'hyperref', undefined, end)) return true; } catch { /* ignore */ }
  return false;
}

function hyperrefEdits(mSrc, needHref) {
  if (hyperAvailable(mSrc, needHref)) return [];
  return usePackages(mSrc, ['hyperref']).map((e) => ({ ...e, main: true }));
}

function bodyRange(src, masked) {
  const end = preambleEnd(src);
  let s = 0;
  if (end >= 0) {
    const m = /\\begin\{document\}/.exec(masked.slice(end));
    s = m ? end + m.index + m[0].length : end;
  }
  const e = masked.indexOf('\\end{document}', s);
  return [s, e >= 0 ? e : src.length];
}

function skipWs(t, i, to) {
  while (i < to && (t[i] === ' ' || t[i] === '\t')) i++;
  return i;
}

// Every \url{...}, \href[..]{url}{text}, \nolinkurl, \path, \hyperref[..]{label} in [from, to)
function linkCommands(masked, from, to) {
  const out = [];
  const re = /\\(url|href|nolinkurl|path|hyperref|email|mailto)(?![A-Za-z@])/g;
  re.lastIndex = from;
  let m;
  while ((m = re.exec(masked)) && m.index < to) {
    let i = m.index + m[0].length;
    i = skipWs(masked, i, to);
    if (masked[i] === '[') { const n = groupEnd(masked, i); if (n > 0) i = skipWs(masked, n, to); }
    if (masked[i] !== '{') continue;
    const n = groupEnd(masked, i);
    if (n < 0) continue;
    let e = n, textS = -1, textE = -1;
    if (m[1] === 'href') {
      const j = skipWs(masked, n, to);
      if (masked[j] === '{') {
        const n2 = groupEnd(masked, j);
        if (n2 > 0) { e = n2; textS = j + 1; textE = n2 - 1; }
      }
    }
    out.push({ cmd: m[1], s: m.index, e, urlS: i + 1, urlE: n - 1, textS, textE });
    re.lastIndex = n;
  }
  return out;
}

function trimUrlTrailing(raw) {
  let t = raw;
  for (;;) {
    const before = t;
    t = t.replace(/[.,;:!?]+$/, '');
    if (t.endsWith(')') && (t.match(/\(/g) || []).length < (t.match(/\)/g) || []).length) t = t.slice(0, -1);
    if (t === before) break;
  }
  return t;
}

// Bare http(s) URLs in [from, to) outside link commands: [{ s, e, url }]
function bareUrls(masked, from, to, links) {
  const chars = masked.slice(0, to).split('');
  for (const l of links) for (let i = l.s; i < l.e; i++) if (chars[i] !== '\n') chars[i] = ' ';
  const scan = chars.join('');
  const out = [];
  const re = /https?:\/\/[^\s<>"{}|\\^`]+/g;
  re.lastIndex = from;
  let m;
  while ((m = re.exec(scan)) && m.index < to) {
    const t = trimUrlTrailing(m[0]);
    if (!/^https?:\/\/\S/.test(t) || t.length > to - m.index) continue;
    // a URL that is the argument of some other command (\includegraphics{https://...}) is left alone
    if (m.index > 0 && scan[m.index - 1] === '{' && /\\[A-Za-z@]+\*?(\[[^\]]*\])?$/.test(scan.slice(Math.max(0, m.index - 60), m.index - 1))) continue;
    out.push({ s: m.index, e: m.index + t.length, url: t });
  }
  return out;
}

function scanRange(src, masked, selA, selB) {
  const [bs, be] = bodyRange(src, masked);
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  if (b > a) return [Math.max(0, a), Math.min(src.length, b), true];
  return [bs, be, false];
}

// ---- 1. Wrap Bare URLs in \url{...} -------------------------------------------------------------

export function wrapBareUrlsEdits(src, selA, selB, mainSrc) {
  src = String(src || '');
  const mSrc = typeof mainSrc === 'string' ? mainSrc : src;
  const masked = maskIgnoredExtended(src);
  const [from, to, inSel] = scanRange(src, masked, selA, selB);
  const links = linkCommands(masked, 0, src.length);
  const found = bareUrls(masked, from, to, links).filter((u) => u.s >= from && u.e <= to);
  if (!found.length) return { edits: [], count: 0, inSel, addedPkg: false };
  const edits = found.map((u) => ({ s: u.s, e: u.e, t: '\\url{' + u.url + '}' }));
  const pk = hyperrefEdits(mSrc, false);
  edits.push(...pk);
  return { edits, count: found.length, inSel, addedPkg: pk.length > 0 };
}

// ---- 2. Wrap Email in \href{mailto:...} --------------------------------------------------------

const EMAIL_SRC = '[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\\.[A-Za-z0-9-]+)*\\.[A-Za-z]{2,}';

function cleanEmail(t) {
  return t.replace(/^[._%+-]+/, '').replace(/\.+$/, '');
}

export function emailMailtoEdits(src, selA, selB, mainSrc) {
  src = String(src || '');
  const mSrc = typeof mainSrc === 'string' ? mainSrc : src;
  const masked = maskIgnoredExtended(src);
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const links = linkCommands(masked, 0, src.length);
  const inside = (s, e) => links.some((l) => (s >= l.s && s < l.e) || (e > l.s && e <= l.e) || (s <= l.s && e >= l.e));
  let hit = null;
  if (b > a) {
    const sel = src.slice(a, b);
    const trimmed = sel.trim();
    const lead = sel.length - sel.replace(/^\s+/, '').length;
    const core = trimmed.replace(/^mailto:/i, '');
    const ok = new RegExp('^(?:' + EMAIL_SRC + ')$').test(core);
    if (!ok) return { edits: [], error: 'notemail' };
    const s = a + lead + (trimmed.length - core.length);
    hit = { s, e: s + core.length, addr: core };
    if (inside(hit.s, hit.e)) return { edits: [], error: 'already' };
  } else {
    const [bs, be] = bodyRange(src, masked);
    const re = new RegExp(EMAIL_SRC, 'g');
    let m;
    while ((m = re.exec(masked))) {
      const addr = cleanEmail(m[0]);
      const s = m.index + (m[0].length - m[0].replace(/^[._%+-]+/, '').length);
      const e = s + addr.length;
      if (s < bs || e > be) continue;
      if (a >= s && a <= e) { hit = { s, e, addr }; break; }
    }
    if (!hit) return { edits: [], error: 'none' };
    if (inside(hit.s, hit.e)) return { edits: [], error: 'already' };
    if (src.slice(Math.max(0, hit.s - 7), hit.s).toLowerCase() === 'mailto:') return { edits: [], error: 'already' };
  }
  const text = '\\href{mailto:' + hit.addr + '}{\\texttt{' + hit.addr + '}}';
  const edits = [{ s: hit.s, e: hit.e, t: text }];
  const pk = hyperrefEdits(mSrc, true);
  edits.push(...pk);
  return { edits, addr: hit.addr, caret: hit.s + text.length, addedPkg: pk.length > 0 };
}

// ---- 3. Audit URLs, \href & hyperref Links (read-only) -----------------------------------------

function unescaped(t) {
  const bad = new Set();
  for (let i = 0; i < t.length; i++) {
    if ((t[i] === '#' || t[i] === '%') && (i === 0 || t[i - 1] !== '\\')) bad.add(t[i]);
  }
  return [...bad];
}

export function auditLinksHyperref(src, mainSrc) {
  src = String(src || '');
  const mSrc = typeof mainSrc === 'string' ? mainSrc : src;
  const masked = maskIgnoredExtended(src);
  const [bs, be] = bodyRange(src, masked);
  // raw text with only verbatim blanked, so an unescaped % inside \href (which starts a comment) is still seen
    const all = linkCommands(maskVerbatimOnly(src), 0, src.length);
  const links = all.filter((l) => (l.cmd === 'url' || l.cmd === 'href' || l.cmd === 'nolinkurl') && l.s >= bs && l.s < be);
  const bare = bareUrls(masked, bs, be, all);
  const rows = [];
  let issues = 0;
  const items = [
    ...links.map((l) => ({ kind: l.cmd, pos: l.s, url: src.slice(l.urlS, l.urlE).trim(), l })),
    ...bare.map((b) => ({ kind: 'bare', pos: b.s, url: b.url })),
  ].sort((x, y) => x.pos - y.pos);

  const hasHyper = hyperAvailable(mSrc, true);
  if (items.length && !hasHyper) {
    issues++;
    rows.push({ pos: 0, line: 1, kind: 'missing-pkg', title: 'Missing \\usepackage{hyperref}', detail: 'preamble · \\href needs hyperref (\\url also works with the url package)' });
  }

  for (const it of items) {
    const flags = [];
    const line = lineOf(src, it.pos);
    if (it.kind === 'bare') flags.push('bare URL not wrapped in \\url{...} or \\href{...}');
    if (/^http:\/\//i.test(it.url)) flags.push('http:// (not HTTPS)');
    if (it.kind === 'href' && it.l) {
      const badUrl = unescaped(src.slice(it.l.urlS, it.l.urlE));
      const badText = it.l.textS >= 0 ? unescaped(src.slice(it.l.textS, it.l.textE)) : [];
      if (badUrl.length) flags.push('unescaped ' + badUrl.join(' and ') + ' in \\href target');
      if (badText.length) flags.push('unescaped ' + badText.join(' and ') + ' in \\href text');
    }
    if (flags.length) issues++;
    const label = it.kind === 'bare' ? 'Bare URL' : '\\' + it.kind;
    rows.push({
      pos: it.pos,
      line,
      kind: it.kind,
      title: label + ': ' + it.url.slice(0, 90),
      detail: 'line ' + line + ' · ' + (flags.length ? 'WARN · ' + flags.join(' · ') : 'OK · looks clean'),
    });
  }
  return { rows, total: items.length, bare: bare.length, links: links.length, issues, hasHyper };
}

export function openLinksHyperrefAudit(app, f) {
  if (!app || !app.files || !app.files.size) return false;
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const mainSrc = app.src(app.main);
  const r = auditLinksHyperref(src, typeof mainSrc === 'string' ? mainSrc : src);
  if (!r.total) {
    if (app.toast) app.toast('No URLs, \\url or \\href links found in this document.');
    return true;
  }
  const summary = 'Links: ' + r.links + ' \\url/\\href, ' + r.bare + ' bare'
    + (r.issues ? ' · ' + r.issues + (r.issues === 1 ? ' issue' : ' issues') : ' · all checks passed');
  const rows = r.rows.map((it) => ({ ...it, f }));
  return openAuditPop(app, f, 'pop-link-audit52', 'Audit URLs, \\href & hyperref Links', summary, rows, 'No URLs or links found.');
}
