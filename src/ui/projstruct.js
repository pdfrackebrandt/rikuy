// Power-user UI/UX wave 38: Project Structure & Section Balance (Tell Me only).
//   - Extract Enclosing Section to \input File (sections/<slug>.tex, unique)
//   - Inline \input / \include File at Caret
//   - Audit Section Word Balance (modal: heading, words, share, inline bar, Jump + jump history)
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { fileRefAt, resolveProjectFile, includedBody, slugify } from '../powerux20.js';
import { mk } from './dom.js';

function lineOf(src, pos) {
  let n = 1;
  for (let i = 0; i < pos && i < src.length; i++) if (src[i] === '\n') n++;
  return n;
}

function braceEnd(masked, open) {
  let depth = 0;
  for (let i = open; i < masked.length; i++) {
    const c = masked[i];
    if (c === '\\') { i++; continue; }
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) return i; }
  }
  return -1;
}

function bodyStart(masked) {
  const bd = /\\begin\s*\{document\}/.exec(masked);
  return bd ? bd.index + bd[0].length : 0;
}

// ---- 1. extract section ---------------------------------------------------------------------------

export function sectionHeadings(src, maskedIn) {
  const masked = maskedIn || maskIgnoredExtended(src);
  const re = /\\(part|chapter|section|subsection|subsubsection|paragraph|subparagraph)(\*?)\s*(?:\[[^\]]*\])?\s*\{|\\(appendix|begin\s*\{document\}|end\s*\{document\})(?![A-Za-z])/g;
  const out = [];
  for (let m; (m = re.exec(masked));) {
    if (m[3]) {
      const k = m[3].replace(/\s+/g, '');
      out.push({ kind: k === 'appendix' ? 'appendix' : k === 'end{document}' ? 'enddoc' : 'begindoc', s: m.index });
      continue;
    }
    const open = m.index + m[0].length - 1;
    const close = braceEnd(masked, open);
    if (close < 0) continue;
    out.push({ kind: m[1], star: !!m[2], s: m.index, titleS: open + 1, titleE: close, e: close + 1, title: src.slice(open + 1, close) });
  }
  return out;
}

export function extractSectionEdit(app, f, src, caret) {
  const masked = maskIgnoredExtended(src);
  const heads = sectionHeadings(src, masked);
  const bs = bodyStart(masked);
  let sec = null;
  for (const h of heads) {
    if (h.kind !== 'section' || h.s < bs) continue;
    if (h.s <= caret) sec = h;
    else if (!sec) break;
  }
  if (sec) {
    // caret before the section only if... it is <= caret by construction; check it is not after the section end
  }
  if (!sec) return { error: 'Place the caret inside a \\section{...} to extract it.' };
  // section extent: from the start of its line to the next \section / \appendix / \end{document} (or a \chapter/\part)
  const ls = src.lastIndexOf('\n', sec.s - 1) + 1;
  const start = /^[ \t]*$/.test(src.slice(ls, sec.s)) ? ls : sec.s;
  let end = src.length;
  let endKind = 'eof';
  for (const h of heads) {
    if (h.s <= sec.s) continue;
    if (h.kind === 'section' || h.kind === 'appendix' || h.kind === 'enddoc' || h.kind === 'chapter' || h.kind === 'part') {
      const hl = src.lastIndexOf('\n', h.s - 1) + 1;
      end = /^[ \t]*$/.test(src.slice(hl, h.s)) ? hl : h.s;
      endKind = h.kind;
      break;
    }
  }
  if (caret > end && !(endKind === 'eof' && caret === end)) return { error: 'Place the caret inside a \\section{...} to extract it.' };
  let chunk = src.slice(start, end);
  // keep the blank lines that separated the section from the next one in the main file
  const trail = /(\r?\n[ \t]*)*\r?\n$/.exec(chunk);
  let keep = '';
  if (trail && endKind !== 'eof') {
    keep = trail[0];
    chunk = chunk.slice(0, chunk.length - keep.length);
  }
  const body = chunk.replace(/[ \t]+$/, '');
  if (!body.trim()) return { error: 'The enclosing section is empty.' };
  const base = slugify(sec.title) || 'section';
  const taken = (p) => app.files.has(p) || app.files.has(p.replace(/\.tex$/, '')) || (app.assets && app.assets.has && app.assets.has(p));
  let path = 'sections/' + base + '.tex';
  for (let k = 2; taken(path); k++) path = 'sections/' + base + '-' + k + '.tex';
  const link = '\\input{' + path.replace(/\.tex$/i, '') + '}';
  const ind = start === ls ? (/^[ \t]*/.exec(src.slice(ls, sec.s)) || [''])[0] : '';
  const eol = src.includes('\r\n') ? '\r\n' : '\n';
  return {
    edits: [
      { f, s: start, e: end, t: ind + link + (keep || (endKind === 'eof' && /\n$/.test(chunk) ? eol : '')) },
      { f: path, s: 0, e: 0, t: body.replace(/^[ \t]+/, '') + eol },
    ],
    caret: start + ind.length + link.length,
    path,
    link,
    title: sec.title,
  };
}

// ---- 2. inline input ------------------------------------------------------------------------------

export function inlineInputAtCaretEdit(app, f, src, a, b = a) {
  const masked = maskIgnoredExtended(src);
  let ref = fileRefAt(src, a, b);
  if (ref && !/^(input|include)$/.test(ref.cmd)) ref = null;
  if (!ref) {
    // caret elsewhere on a line holding exactly one \input / \include
    const ls = src.lastIndexOf('\n', a - 1) + 1;
    let le = src.indexOf('\n', a);
    if (le < 0) le = src.length;
    const onLine = [];
    const re = /\\(input|include)(?![A-Za-z@])/g;
    for (let m; (m = re.exec(masked));) {
      if (m.index >= ls && m.index <= le) {
        const r = fileRefAt(src, m.index, m.index);
        if (r && /^(input|include)$/.test(r.cmd)) onLine.push(r);
      }
    }
    const uniq = onLine.filter((r, i) => onLine.findIndex((q) => q.s === r.s) === i);
    if (uniq.length === 1 && b === a) ref = uniq[0];
  }
  if (!ref || !ref.pick) return { error: 'Place the caret on an \\input{...} or \\include{...} line to inline it.' };
  const name = ref.pick.name;
  let target = null;
  if (app.files.has(name) && typeof app.files.get(name) === 'string') target = name;
  else if (app.files.has(name + '.tex') && typeof app.files.get(name + '.tex') === 'string') target = name + '.tex';
  else target = resolveProjectFile(app.files, f, name, 'tex');
  if (!target) return { error: '"' + name + '" is not a file in this project.' };
  if (target === f) return { error: 'A file cannot be inlined into itself.' };
  const body = includedBody(app.src(target));
  let text = body.text.replace(/\s+$/, '');
  let s = ref.s, e = ref.e;
  const ls = src.lastIndexOf('\n', s - 1) + 1;
  let le = src.indexOf('\n', e);
  if (le < 0) le = src.length;
  const alone = !src.slice(ls, s).trim() && !src.slice(e, le).trim();
  if (alone) {
    const ind = (/^[ \t]*/.exec(src.slice(ls, s)) || [''])[0];
    text = text.replace(/^[ \t]*\r?\n/, '');
    if (ind) text = text.split('\n').map((l, i) => (i === 0 || !l.trim() ? l : ind + l)).join('\n');
  }
  return { edits: [{ f, s, e, t: text }], caret: s, target, subfile: body.subfile };
}

// ---- 3. section word balance ---------------------------------------------------------------------

function stripForWords(text) {
  let s = maskIgnoredExtended(text);
  s = s.replace(/\\(?:label|ref|eqref|autoref|cref|Cref|cite\w*|Cite\w*|input|include|includegraphics|bibliography|addbibresource|url|hypersetup|vspace|hspace|setlength|pagestyle|thispagestyle)\*?\s*(?:\[[^\]]*\])?\s*\{[^{}]*\}/g, ' ');
  s = s.replace(/\\begin\s*\{[^{}]*\}(?:\s*\[[^\]]*\])?(?:\s*\{[^{}]*\})?/g, ' ');
  s = s.replace(/\\end\s*\{[^{}]*\}/g, ' ');
  s = s.replace(/\\\\(?:\[[^\]]*\])?/g, ' ');
  s = s.replace(/\\[A-Za-z@]+\*?/g, ' ');
  s = s.replace(/\\./g, ' ');
  s = s.replace(/[{}$&#~^_]/g, ' ');
  const words = s.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w));
  return words.length;
}

export function sectionWordBalance(src) {
  const masked = maskIgnoredExtended(src);
  const bs = bodyStart(masked);
  const be = (() => { const e = masked.indexOf('\\end{document}', bs); return e < 0 ? src.length : e; })();
  const heads = sectionHeadings(src, masked).filter((h) => h.s >= bs && h.s < be);
  const items = heads.filter((h) => h.kind === 'section' || h.kind === 'subsection');
  const total = stripForWords(src.slice(bs, be));
  const rows = [];
  for (let i = 0; i < items.length; i++) {
    const h = items[i];
    let end = be;
    for (let j = i + 1; j < items.length; j++) { end = items[j].s; break; }
    // a \section also stops at \appendix; boundaries like \chapter end too
    for (const b of heads) {
      if (b.s > h.s && b.s < end && (b.kind === 'appendix' || b.kind === 'chapter' || b.kind === 'part')) { end = b.s; break; }
    }
    const words = stripForWords(src.slice(h.e, end));
    rows.push({
      level: h.kind,
      title: h.title.replace(/\s+/g, ' ').trim() || '(untitled)',
      pos: h.s,
      line: lineOf(src, h.s),
      words,
      share: total ? (words / total) * 100 : 0,
    });
  }
  return { rows, total };
}

// ---- audit modal ---------------------------------------------------------------------------------

function toast(app, msg) { if (app && app.toast) app.toast(msg); }

function keptCaret(app) {
  const c = app.caretNow && app.caretNow();
  if (!c || c.ghost || c.f == null) return null;
  return c.collapsed ? { f: c.f, p: c.a, bias: 1 } : { f: c.f, selA: Math.min(c.a, c.b), selB: Math.max(c.a, c.b) };
}

async function jumpTo(app, kept, f, p) {
  if (app.jumpHistory && app.jumpHistory.record && kept) app.jumpHistory.record({ ...kept });
  if (app.pop) app.pop.returnCaret = null;
  if (app.pop) app.closePop();
  const onPage = app.renderer && app.renderer.blocks && app.renderer.blocks.some((B) => B.f === f && B.e > B.s);
  const srcOn = typeof document !== 'undefined' && document.body.classList.contains('src-on');
  if (f !== app.main && !onPage && app.reveal) { await app.reveal(f, p, true); return; }
  if (srcOn && app.reveal && (app.srcFile || app.main) !== f) { await app.reveal(f, p, true); return; }
  if (app.root) app.root.focus({ preventScroll: true });
  if (app.restoreCaret) app.restoreCaret({ f, p, bias: 1 }, true);
  if (app.scrollToCaret) app.scrollToCaret();
}

export function openSectionBalanceModal(app) {
  if (!app || !app.files || !app.files.size) return false;
  const f = app.cur || app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const { rows, total } = sectionWordBalance(src);
  if (!rows.length) {
    toast(app, 'No \\section or \\subsection headings found in ' + f + '.');
    return true;
  }
  const kept = keptCaret(app);
  const p = app.makePop(null, 'pop-checklist pop-section-balance', 'Audit Section Word Balance');
  if (!p) return false;
  const W = Math.min(640, window.innerWidth - 16);
  app.pop.rect = { left: window.innerWidth / 2 - W / 2, right: window.innerWidth / 2 + W / 2, top: 56, bottom: 56, width: W, height: 0 };
  if (kept) app.pop.returnCaret = kept;

  const nSec = rows.filter((r) => r.level === 'section').length;
  const nSub = rows.length - nSec;
  const summary = mk('div', 'chk-summary', nSec + ' section' + (nSec === 1 ? '' : 's') + (nSub ? ', ' + nSub + ' subsection' + (nSub === 1 ? '' : 's') : '')
    + ' in ' + f + ' \u00b7 ' + total + ' body word' + (total === 1 ? '' : 's') + ' \u00b7 shares are of all body words');
  summary.id = 'pux38-balance-summary';
  summary.setAttribute('aria-live', 'polite');
  p.append(summary);

  const list = mk('div', 'chk-list');
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Section word balance');
  list.style.maxHeight = '60vh';
  list.style.overflowY = 'auto';
  p.append(list);

  const maxShare = Math.max(1, ...rows.map((r) => r.share));
  const ui = [];
  for (const it of rows) {
    const row = mk('div', 'chk-row sec-balance-row');
    row.dataset.level = it.level;
    row.dataset.words = String(it.words);
    row.dataset.share = it.share.toFixed(1);
    row.dataset.line = String(it.line);
    row.setAttribute('role', 'option');
    row.tabIndex = -1;
    const main = mk('div', 'chk-main');
    main.style.flex = '1 1 auto';
    main.style.minWidth = '0';
    const title = mk('div', 'chk-title', (it.level === 'subsection' ? '\u21b3 ' : '') + it.title);
    if (it.level === 'subsection') title.style.paddingLeft = '14px';
    const detail = mk('div', 'chk-detail', it.words + ' word' + (it.words === 1 ? '' : 's') + ' \u00b7 ' + it.share.toFixed(1) + '% \u00b7 line ' + it.line);
    const barWrap = mk('div', 'sec-balance-bar');
    barWrap.style.height = '6px';
    barWrap.style.borderRadius = '3px';
    barWrap.style.background = 'rgba(127,127,127,0.18)';
    barWrap.style.marginTop = '4px';
    barWrap.style.overflow = 'hidden';
    if (it.level === 'subsection') barWrap.style.marginLeft = '14px';
    const bar = mk('div', 'sec-balance-fill');
    bar.style.height = '100%';
    bar.style.width = Math.max(it.share > 0 ? 2 : 0, (it.share / maxShare) * 100).toFixed(1) + '%';
    bar.style.background = it.level === 'subsection' ? 'rgba(80,140,220,0.55)' : 'rgba(40,100,200,0.85)';
    barWrap.append(bar);
    main.append(title, detail, barWrap);
    row.append(main);
    const go = () => jumpTo(app, kept, f, it.pos);
    const btn = mk('button', 'chk-jump', 'Jump');
    btn.type = 'button';
    btn.tabIndex = -1;
    btn.setAttribute('aria-label', 'Jump to ' + it.level + ' ' + it.title);
    btn.addEventListener('click', (e) => { e.stopPropagation(); go(); });
    row.append(btn);
    row.addEventListener('click', () => go());
    list.append(row);
    ui.push({ el: row, go });
  }
  let selIdx = 0;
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
