// Power-user UI/UX wave 31: Submission Diagnostics.
//   - Word Count by Section (Modal)
//   - Jump to Next TODO / FIXME / \todo Note
//   - Copy Plain-Text Abstract (for Submission Portals)

import { maskIgnored } from './refinspector.js';
import { scanEnvironments } from '../mathdelims.js';
import { mk } from './dom.js';
import { writeClipboard } from './writepolish.js';

function toast(app, msg) { if (app && app.toast) app.toast(msg); }

function lineOf(src, pos) {
  let n = 1;
  for (let i = 0; i < pos; i++) if (src[i] === '\n') n++;
  return n;
}

function matchBrace(src, open) {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (c === '\\') { i++; continue; }
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) return i; }
  }
  return -1;
}

function skipBracket(src, p) {
  let i = p;
  while (i < src.length && /[ \t]/.test(src[i])) i++;
  if (src[i] !== '[') return p;
  let depth = 0;
  for (let j = i; j < src.length; j++) {
    if (src[j] === '\\') { j++; continue; }
    if (src[j] === '[') depth++;
    else if (src[j] === ']') { depth--; if (depth === 0) return j + 1; }
  }
  return p;
}

// Commands whose whole argument(s) are not prose.
const DROP_ARG = new Set(['label', 'ref', 'eqref', 'pageref', 'autoref', 'cref', 'Cref', 'cpageref', 'Cpageref', 'nameref', 'vref', 'Vref', 'Vpageref',
  'cite', 'citep', 'citet', 'citealt', 'citealp', 'citeauthor', 'citeyear', 'citeyearpar', 'autocite', 'textcite', 'parencite', 'footcite', 'nocite', 'Cite', 'Citep', 'Citet',
  'includegraphics', 'bibliography', 'bibliographystyle', 'addbibresource', 'input', 'include', 'usepackage', 'documentclass', 'hspace', 'vspace', 'setlength',
  'setcounter', 'addtocounter', 'url', 'href', 'hyperref', 'index', 'glossary', 'color', 'definecolor', 'pagestyle', 'thispagestyle',
  'lstinputlisting', 'usetikzlibrary', 'newtheorem', 'theoremstyle', 'graphicspath', 'DeclareMathOperator']);

// Turn LaTeX source into plain words text (comments and verbatim ignored).
export function latexToWords(text) {
  const src = maskIgnored(text);
  let out = '';
  let i = 0;
  const n = src.length;
  while (i < n) {
    const c = src[i];
    if (c === '\\') {
      const nx = src[i + 1];
      if (nx === undefined) break;
      if (/[A-Za-z]/.test(nx)) {
        let j = i + 1;
        while (j < n && /[A-Za-z]/.test(src[j])) j++;
        const name = src.slice(i + 1, j);
        if (src[j] === '*') j++;
        if (name === 'begin' || name === 'end' || DROP_ARG.has(name)) {
          let k = j;
          for (;;) {
            while (k < n && /[ \t]/.test(src[k])) k++;
            if (src[k] === '[') { const q = skipBracket(src, k); if (q === k) break; k = q; continue; }
            if (src[k] === '{') { const q = matchBrace(src, k); k = q < 0 ? n : q + 1; continue; }
            break;
          }
          out += ' ';
          i = k; continue;
        }
        // keep arguments (drop optional args), drop the command name
        let k = j;
        for (;;) {
          let q = k;
          while (q < n && /[ \t]/.test(src[q])) q++;
          if (src[q] === '[') { const r = skipBracket(src, q); if (r !== q) { k = r; continue; } }
          break;
        }
        out += ' ';
        i = k; continue;
      }
      // escaped symbol: \%, \&, \$, \_, \#, \{, \}
      if ('%&$_#{}'.includes(nx)) { out += nx; i += 2; continue; }
      if (nx === '\\') { out += ' '; i += 2; continue; }
      // accents like \'e, and spacing \, \; \!
      if ("'\"^`~.=".includes(nx)) { i += 2; continue; }
      out += ' '; i += 2; continue;
    }
    if ('{}$&~'.includes(c)) { out += ' '; i++; continue; }
    out += c;
    i++;
  }
  return out;
}

export function countWords(text) {
  const plain = latexToWords(text);
  return plain.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

function bodyRange(src) {
  const masked = maskIgnored(src);
  const b = /\\begin\s*\{document\}/.exec(masked);
  const e = /\\end\s*\{document\}/.exec(masked);
  return { s: b ? b.index + b[0].length : 0, e: e ? e.index : src.length };
}

const LEVEL = { part: 0, chapter: 1, section: 2, subsection: 3 };

export function sectionWordCounts(src) {
  const masked = maskIgnored(src);
  const body = bodyRange(src);
  const heads = [];
  const re = /\\(part|chapter|section|subsection)\*?\s*(?:\[[^\]]*\]\s*)?\{/g;
  re.lastIndex = body.s;
  for (let m; (m = re.exec(masked));) {
    if (m.index >= body.e) break;
    const open = m.index + m[0].length - 1;
    const close = matchBrace(src, open);
    if (close < 0) continue;
    heads.push({ name: m[1], level: LEVEL[m[1]], s: m.index, titleS: open + 1, titleE: close, after: close + 1 });
  }
  let end = body.e;
  const bib = /\\begin\s*\{thebibliography\}|\\printbibliography|\\bibliography\s*\{/.exec(masked.slice(body.s));
  if (bib) end = Math.min(end, body.s + bib.index);
  // the abstract is not part of the body total? keep it in total; reported separately too
  const total = countWords(src.slice(body.s, end));
  let abstract = null;
  const am = /\\begin\s*\{abstract\}/.exec(masked.slice(body.s, body.e));
  if (am) {
    const as = body.s + am.index + am[0].length;
    const ae = masked.indexOf('\\end{abstract}', as);
    abstract = { s: body.s + am.index, words: countWords(src.slice(as, ae < 0 ? body.e : ae)) };
  }
  const rows = heads.map((h, i) => {
    let stop = end;
    for (let j = i + 1; j < heads.length; j++) {
      if (heads[j].level <= h.level) { stop = Math.min(end, heads[j].s); break; }
    }
    const words = countWords(src.slice(h.titleS, h.titleE)) + countWords(src.slice(h.after, Math.max(h.after, stop)));
    const title = latexToWords(src.slice(h.titleS, h.titleE)).replace(/\s+/g, ' ').trim() || '(untitled)';
    return { ...h, title, words, line: lineOf(src, h.s) };
  });
  return { total, abstract, rows };
}

function keptCaret(app) {
  const c = app.caretNow && app.caretNow();
  if (!c || c.ghost || c.f == null) return null;
  return c.collapsed ? { f: c.f, p: c.a } : { f: c.f, p: c.a, selA: c.a, selB: c.b };
}

async function jumpTo(app, kept, f, p) {
  if (app.jumpHistory && app.jumpHistory.record && kept) app.jumpHistory.record({ ...kept });
  if (app.pop) app.pop.returnCaret = null;
  if (app.pop) app.closePop();
  const onPage = app.renderer && app.renderer.blocks && app.renderer.blocks.some((B) => B.f === f && B.e > B.s);
  const srcOn = typeof document !== 'undefined' && document.body.classList.contains('src-on');
  if (f !== app.main && !onPage && app.reveal) { await app.reveal(f, p, srcOn || true); return; }
  if (srcOn && app.reveal && (app.srcFile || app.main) !== f) { await app.reveal(f, p, true); return; }
  if (app.root) app.root.focus({ preventScroll: true });
  if (app.restoreCaret) app.restoreCaret({ f, p, bias: 1 }, true);
  if (app.scrollToCaret) app.scrollToCaret();
}

export function openWordCountBySection(app) {
  if (!app || !app.files || !app.files.size) return false;
  const f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const { total, abstract, rows } = sectionWordCounts(src);
  const kept = keptCaret(app);
  const p = app.makePop(null, 'pop-checklist pop-word-count-sections', 'Word Count by Section');
  if (!p) return false;
  const W = Math.min(540, window.innerWidth - 16);
  app.pop.rect = { left: window.innerWidth / 2 - W / 2, right: window.innerWidth / 2 + W / 2, top: 56, bottom: 56, width: W, height: 0 };
  if (kept) app.pop.returnCaret = kept;
  const summary = mk('div', 'chk-summary', 'Total: ' + total + ' word' + (total === 1 ? '' : 's') + (abstract ? ' \u00b7 Abstract: ' + abstract.words : ''));
  summary.setAttribute('aria-live', 'polite');
  p.append(summary);
  const list = mk('div', 'chk-list');
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Word count by section');
  p.append(list);
  const items = [];
  if (abstract) items.push({ kind: 'abstract', title: 'Abstract', words: abstract.words, s: abstract.s });
  for (const r of rows) items.push({ kind: r.name, title: r.title, words: r.words, s: r.s, line: r.line });
  const ui = [];
  let selIdx = 0;
  const pct = (w) => (total ? Math.round((w / total) * 100) : 0);
  for (const it of items) {
    const row = mk('div', 'chk-row wcs-row wcs-' + it.kind);
    row.setAttribute('role', 'option');
    row.tabIndex = -1;
    const main = mk('div', 'chk-main');
    const indent = it.kind === 'subsection' ? '\u00a0\u00a0\u00a0\u00a0' : '';
    main.append(mk('div', 'chk-title', indent + it.title), mk('div', 'chk-detail', it.words + ' word' + (it.words === 1 ? '' : 's') + ' \u00b7 ' + pct(it.words) + '%' + (it.line ? ' \u00b7 line ' + it.line : '')));
    row.append(main);
    const go = () => jumpTo(app, kept, f, it.s);
    const btn = mk('button', 'chk-jump', 'Jump');
    btn.type = 'button';
    btn.tabIndex = -1;
    btn.setAttribute('aria-label', 'Jump to ' + it.title);
    btn.addEventListener('click', (e) => { e.stopPropagation(); go(); });
    row.append(btn);
    row.addEventListener('click', () => go());
    list.append(row);
    ui.push({ el: row, go });
  }
  if (!items.length) list.append(mk('div', 'chk-detail', 'No sections or abstract in this document.'));
  const syncSel = () => ui.forEach((r, i) => {
    r.el.classList.toggle('on', i === selIdx);
    r.el.setAttribute('aria-selected', i === selIdx ? 'true' : 'false');
    r.el.tabIndex = i === selIdx ? 0 : -1;
  });
  p.append(mk('div', 'chk-foot', 'Up/Down to select \u00b7 Enter to jump \u00b7 Esc to close'));
  p.addEventListener('keydown', (e) => {
    if (!ui.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      selIdx = (selIdx + (e.key === 'ArrowDown' ? 1 : ui.length - 1)) % ui.length;
      syncSel();
      ui[selIdx].el.focus({ preventScroll: true });
      ui[selIdx].el.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      ui[selIdx].go();
    }
  });
  syncSel();
  app.positionPop();
  requestAnimationFrame(() => { if (ui.length) ui[0].el.focus({ preventScroll: true }); });
  return true;
}

// ---- TODO notes --------------------------------------------------------------------------------

export function findTodoNotes(src) {
  const notes = [];
  const masked = maskIgnored(src); // blanks verbatim and comments
  const verb = scanEnvironments(src).filter((e) => /^(verbatim\*?|lstlisting|minted|comment|Verbatim)$/.test(e.name));
  const inVerbatim = (i) => verb.some((e) => e.beginStart <= i && i < e.endEnd);
  for (let i = 0; i < src.length; i++) {
    if (src[i] !== '%') continue;
    let bs = 0; for (let k = i - 1; k >= 0 && src[k] === '\\'; k--) bs++;
    if (bs % 2 === 1) continue;
    if (inVerbatim(i)) continue;
    let le = src.indexOf('\n', i);
    if (le < 0) le = src.length;
    const line = src.slice(i, le);
    const m = /^%+\s*(TODO|FIXME|XXX|HACK)\b[:\s-]*(.*)$/.exec(line);
    if (m) notes.push({ s: i, e: le, kind: m[1], text: m[2].trim() });
    i = le;
  }
  const re = /\\(todo|fxnote)\b/g;
  for (let m; (m = re.exec(masked));) {
    let k = m.index + m[0].length;
    k = skipBracket(masked, k);
    while (k < masked.length && /[ \t]/.test(masked[k])) k++;
    let text = '';
    let end = k;
    if (masked[k] === '{') { const q = matchBrace(src, k); if (q > 0) { text = src.slice(k + 1, q); end = q + 1; } }
    notes.push({ s: m.index, e: end, kind: '\\' + m[1], text: text.trim() });
  }
  notes.sort((x, y) => x.s - y.s);
  return notes;
}

export async function jumpNextTodoNote(app, cur) {
  const f = cur.f;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const notes = findTodoNotes(src);
  if (!notes.length) { toast(app, 'No TODO/FIXME notes found.'); return false; }
  const from = Math.max(cur.a, cur.b);
  let idx = notes.findIndex((n) => n.s > from);
  const wrapped = idx < 0;
  if (wrapped) idx = 0;
  const n = notes[idx];
  const kept = { f, p: cur.a, ...(cur.b > cur.a ? { selA: cur.a, selB: cur.b } : {}) };
  await jumpTo(app, kept, f, n.s);
  const preview = (n.text || '').replace(/\s+/g, ' ').slice(0, 60);
  toast(app, n.kind + ' ' + (idx + 1) + '/' + notes.length + (wrapped ? ' (wrapped)' : '') + (preview ? ': ' + preview : ''));
  return true;
}

// ---- Plain-text abstract -----------------------------------------------------------------------

export function abstractPlainText(src) {
  const masked = maskIgnored(src);
  const m = /\\begin\s*\{abstract\}/.exec(masked);
  if (!m) return null;
  const s = m.index + m[0].length;
  const e = masked.indexOf('\\end{abstract}', s);
  if (e < 0) return null;
  let t = src.slice(s, e);
  t = t.replace(/(^|[^\\])%.*$/gm, '$1').replace(/^%.*$/gm, '');
  t = t.replace(/``|''/g, '"');
  t = t.replace(/\\(label|ref|eqref|pageref|autoref|cref|Cref|cite[a-zA-Z]*|Cite[a-zA-Z]*|autocite|textcite|parencite|nocite)\*?\s*(\[[^\]]*\]\s*)*\{[^{}]*\}/g, '');
  for (let k = 0; k < 10; k++) {
    const before = t;
    t = t.replace(/\\(emph|textbf|textit|underline|textsc|textrm|texttt|textsf|textnormal|mbox|text)\s*\{([^{}]*)\}/g, '$2');
    if (t === before) break;
  }
  t = t.replace(/\\(ldots|dots|cdots)\b/g, '...');
  t = t.replace(/\\\\/g, ' ');
  t = t.replace(/\\%/g, '%').replace(/\\&/g, '&').replace(/\\_/g, '_').replace(/\\\$/g, '$').replace(/\\#/g, '#');
  t = t.replace(/~/g, ' ');
  t = t.replace(/\\[a-zA-Z]+\*?/g, '');
  t = t.replace(/[{}$]/g, '');
  t = t.replace(/\s+/g, ' ').trim();
  t = t.replace(/\s+([,.;:!?])/g, '$1');
  return t;
}

export function copyPlainTextAbstract(app) {
  const src = app.src(app.main);
  if (typeof src !== 'string') return false;
  const t = abstractPlainText(src);
  if (t == null) { toast(app, 'No abstract environment found.'); return false; }
  const words = t.split(/\s+/).filter(Boolean).length;
  try { window.__rikuyLastCopy = t; } catch { /* ignore */ }
  const msg = 'Copied plain-text abstract (' + words + ' word' + (words === 1 ? '' : 's') + ').';
  writeClipboard(t, () => toast(app, msg));
  return true;
}
