// Power-user UI/UX wave 40: Submission QA & Metadata (Tell Me only).
//   - Audit Broken Internal References (modal: undefined \ref/\eqref/\cref/... keys, file:line, Jump)
//   - Toggle Draft Mode in \documentclass
//   - Insert Author ORCID & Affiliations Metadata Block

import { maskIgnoredExtended } from './mathclean.js';
import { mk } from './dom.js';

const REF_CMDS = new Set(['ref', 'eqref', 'cref', 'Cref', 'pageref', 'autoref', 'nameref', 'vref']);

function lineOf(src, pos) {
  let n = 1;
  for (let i = 0; i < pos && i < src.length; i++) if (src[i] === '\n') n++;
  return n;
}

function projectTexFiles(app) {
  const out = [];
  if (!app || !app.files) return out;
  for (const f of app.files.keys()) {
    if (!/\.tex$/i.test(f)) continue;
    const t = typeof app.src === 'function' ? app.src(f) : app.files.get(f);
    if (typeof t === 'string') out.push({ f, text: t });
  }
  out.sort((x, y) => (x.f === app.main ? -1 : y.f === app.main ? 1 : x.f.localeCompare(y.f)));
  return out;
}

// ---- 1. Broken internal refs ----------------------------------------------------------------------

export function scanBrokenInternalRefs(app) {
  const files = projectTexFiles(app);
  const labels = new Set();
  for (const { text } of files) {
    const masked = maskIgnoredExtended(text);
    const re = /\\label\s*\{([^{}]*)\}/g;
    for (let m; (m = re.exec(masked));) { const k = m[1].trim(); if (k) labels.add(k); }
  }
  const broken = [];
  let total = 0;
  for (const { f, text } of files) {
    const masked = maskIgnoredExtended(text);
    const re = /\\([A-Za-z]+)\*?\s*(?:\[[^\]]*\]\s*)?\{([^{}]*)\}/g;
    for (let m; (m = re.exec(masked));) {
      if (!REF_CMDS.has(m[1])) continue;
      for (const raw of m[2].split(',')) {
        const key = raw.trim();
        if (!key) continue;
        total++;
        if (!labels.has(key)) broken.push({ f, key, cmd: m[1], pos: m.index, line: lineOf(text, m.index) });
      }
    }
  }
  return { broken, total, labels: labels.size, files: files.length };
}

function toast(app, msg) { if (app && app.toast) app.toast(msg); }

function keptCaret(app) {
  const c = app.caretNow && app.caretNow();
  if (!c || c.ghost || c.f == null) return null;
  return c.collapsed ? { f: c.f, p: c.p, bias: 1 } : { f: c.f, selA: Math.min(c.a, c.b), selB: Math.max(c.a, c.b) };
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

export function openBrokenRefsModal(app) {
  if (!app || !app.files || !app.files.size) return false;
  const res = scanBrokenInternalRefs(app);
  if (!res.broken.length) {
    toast(app, res.total
      ? 'All ' + res.total + ' internal reference' + (res.total === 1 ? '' : 's') + ' resolve to a \\label.'
      : 'No internal references (\\ref, \\cref, \\eqref, ...) found in the project.');
    return true;
  }
  const kept = keptCaret(app);
  const p = app.makePop(null, 'pop-checklist pop-broken-refs', 'Audit Broken Internal References');
  if (!p) return false;
  const W = Math.min(620, window.innerWidth - 16);
  app.pop.rect = { left: window.innerWidth / 2 - W / 2, right: window.innerWidth / 2 + W / 2, top: 56, bottom: 56, width: W, height: 0 };
  if (kept) app.pop.returnCaret = kept;

  const n = res.broken.length;
  const summary = mk('div', 'chk-summary', n + ' undefined reference' + (n === 1 ? '' : 's') + ' of ' + res.total + ' across ' + res.files + ' .tex file' + (res.files === 1 ? '' : 's'));
  summary.id = 'pux40-refs-summary';
  summary.setAttribute('aria-live', 'polite');
  p.append(summary);

  const list = mk('div', 'chk-list');
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Undefined references');
  p.append(list);

  const ui = [];
  let selIdx = 0;
  for (const it of res.broken) {
    const row = mk('div', 'chk-row broken-ref-row');
    row.dataset.key = it.key;
    row.dataset.file = it.f;
    row.dataset.line = String(it.line);
    row.setAttribute('role', 'option');
    row.tabIndex = -1;
    const main = mk('div', 'chk-main');
    main.append(
      mk('div', 'chk-title', '\\' + it.cmd + '{' + it.key + '}'),
      mk('div', 'chk-detail', it.f + ':' + it.line + ' \u00b7 no \\label{' + it.key + '} in the project')
    );
    row.append(main);
    const go = () => jumpTo(app, kept, it.f, it.pos);
    const btn = mk('button', 'chk-jump', 'Jump');
    btn.type = 'button';
    btn.tabIndex = -1;
    btn.setAttribute('aria-label', 'Jump to \\' + it.cmd + '{' + it.key + '} in ' + it.f + ' line ' + it.line);
    btn.addEventListener('click', (e) => { e.stopPropagation(); go(); });
    row.append(btn);
    row.addEventListener('click', () => go());
    list.append(row);
    ui.push({ el: row, go });
  }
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
    } else if (e.key === 'Enter' && !(e.target && e.target.tagName === 'BUTTON' && e.target.classList.contains('chk-jump') === false)) {
      e.preventDefault();
      ui[selIdx].go();
    }
  });
  syncSel();
  app.positionPop();
  requestAnimationFrame(() => { if (ui.length) ui[0].el.focus({ preventScroll: true }); });
  return true;
}

// ---- 2. Draft mode --------------------------------------------------------------------------------

function groupEndBracket(s, i) {
  let d = 0;
  for (let k = i; k < s.length; k++) {
    if (s[k] === '\\') { k++; continue; }
    if (s[k] === '[') d++;
    else if (s[k] === ']' && --d === 0) return k + 1;
  }
  return -1;
}

export function toggleDraftModeEdit(src) {
  const masked = maskIgnoredExtended(src);
  const m = /\\documentclass(?![A-Za-z@])/.exec(masked);
  if (!m) return { error: 'No \\documentclass found in this file.' };
  let p = m.index + m[0].length;
  while (p < masked.length && /\s/.test(masked[p])) p++;
  if (masked[p] !== '[') {
    const at = m.index + m[0].length;
    return { edits: [{ s: at, e: at, t: '[draft]' }], enabled: true };
  }
  const close = groupEndBracket(masked, p);
  if (close < 0) return { error: 'The \\documentclass option list is not closed.' };
  const inner = src.slice(p + 1, close - 1);
  const parts = inner.split(',');
  const idx = parts.findIndex((t) => t.trim() === 'draft');
  if (idx < 0) {
    const trimmedEnd = inner.replace(/\s+$/, '');
    const tail = inner.slice(trimmedEnd.length);
    const lead = /^\s*/.exec(inner)[0];
    const t = trimmedEnd.trim() ? '[' + trimmedEnd + ', draft' + tail + ']' : '[draft]';
    void lead;
    return { edits: [{ s: p, e: close, t }], enabled: true };
  }
  const rest = parts.filter((_, i) => i !== idx).map((t) => t.trim()).filter((t) => t.length);
  const t = rest.length ? '[' + rest.join(', ') + ']' : '';
  return { edits: [{ s: p, e: close, t }], enabled: false };
}

// ---- 3. Author ORCID & affiliations ---------------------------------------------------------------

export const AUTHOR_BLOCK = '\\author{Author Name\\thanks{Affiliation. ORCID: \\texttt{0000-0000-0000-0000}}}';
export const DATE_LINE = '\\date{\\today}';

export function insertAuthorMetaEdit(src, caret) {
  const masked = maskIgnoredExtended(src);
  const hasAuthor = /\\author(?![A-Za-z@])\s*\{/.test(masked);
  const hasDate = /\\date(?![A-Za-z@])\s*\{/.test(masked);
  const block = AUTHOR_BLOCK + (hasDate ? '' : '\n' + DATE_LINE);
  if (hasAuthor) {
    const at = Math.max(0, Math.min(caret, src.length));
    const lineStart = src.lastIndexOf('\n', at - 1) + 1;
    const atLineStart = /^[ \t]*$/.test(src.slice(lineStart, at));
    const pre = atLineStart ? '' : '\n';
    const post = src[at] === '\n' || at >= src.length ? '\n' : '\n';
    const t = pre + block + post;
    return { edits: [{ s: at, e: at, t }], mode: 'caret', addedDate: !hasDate, caret: at + t.length };
  }
  const bd = /\\begin\s*\{document\}/.exec(masked);
  if (!bd) return { error: 'No \\begin{document} found to place the author metadata before.' };
  const lineStart = src.lastIndexOf('\n', bd.index - 1) + 1;
  const onOwnLine = /^[ \t]*$/.test(src.slice(lineStart, bd.index));
  const at = onOwnLine ? lineStart : bd.index;
  const t = (onOwnLine ? '' : '\n') + block + '\n';
  return { edits: [{ s: at, e: at, t }], mode: 'preamble', addedDate: !hasDate, caret: at + t.length };
}
