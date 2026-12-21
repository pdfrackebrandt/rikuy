// Power-user UI/UX wave 45: Quotation, Emphasis & Academic Prose Polish (Tell Me only).
//   - Cycle Text Emphasis (\emph -> \textbf -> \textsc -> \underline -> plain)
//   - Convert Straight & LaTeX Quotes to \enquote{...} (csquotes)
//   - Audit Passive & Weasel Phrases (read-only modal)

import { mk } from './dom.js';
import { maskIgnoredExtended } from './mathclean.js';
import { preambleEnd, packages, groupEnd, usePackages } from '../preamble.js';
import { lineOf } from './tikzergo.js';
import { bodyRange, maskMath } from './secflow.js';

// ---- 1. Cycle emphasis -------------------------------------------------------------------------

export const EMPHASIS_CYCLE = ['emph', 'textbf', 'textsc', 'underline'];
const EMPH_RE = /^\\(emph|textbf|textsc|underline|textit)\s*\{/;

const isWord = (c) => c != null && /[\p{L}\p{N}'’-]/u.test(c);

function wordAt(src, p) {
  let a = p, b = p;
  // a caret just after a word belongs to it
  if (!isWord(src[a]) && a > 0 && isWord(src[a - 1])) { a--; b = a; }
  if (!isWord(src[a])) return null;
  while (a > 0 && isWord(src[a - 1])) a--;
  while (b < src.length && isWord(src[b])) b++;
  // (trailing hyphen / apostrophe is punctuation, not part of the word)
  while (b > a && /['’-]$/.test(src.slice(b - 1, b)) && !/[\p{L}\p{N}]/u.test(src[b - 1])) b--;
  return b > a ? [a, b] : null;
}

// Innermost emphasis wrapper whose content holds [a, b): { cmd, s, open, close, e }
function wrapperAround(masked, a, b) {
  let best = null;
  const re = /\\(emph|textbf|textsc|underline|textit)(?![A-Za-z@])/g;
  let m;
  while ((m = re.exec(masked)) && m.index <= a) {
    let i = m.index + m[0].length;
    while (masked[i] === ' ' || masked[i] === '\t') i++;
    if (masked[i] !== '{') continue;
    const n = groupEnd(masked, i);
    if (n < 0) continue;
    if (i + 1 <= a && b <= n - 1) best = { cmd: m[1], s: m.index, open: i, close: n - 1, e: n };
  }
  return best;
}

export function cycleEmphasisEdit(src, a, b) {
  const masked = maskIgnoredExtended(src);
  let sel = b > a ? [a, b] : wordAt(src, a);
  if (!sel) return { error: 'no-target' };
  let [s, e] = sel;
  // trim whitespace at the selection edges
  while (s < e && /\s/.test(src[s])) s++;
  while (e > s && /\s/.test(src[e - 1])) e--;
  if (s >= e) return { error: 'no-target' };
  // the selection is a whole \cmd{...} itself
  let w = null;
  const own = EMPH_RE.exec(masked.slice(s, e));
  if (own) {
    const open = s + own[0].length - 1;
    const n = groupEnd(masked, open);
    if (n === e) w = { cmd: own[1], s, open, close: n - 1, e: n, whole: true };
  }
  if (!w) w = wrapperAround(masked, s, e);
  if (!w) {
    return { edits: [{ s, e, t: '\\emph{' + src.slice(s, e) + '}' }], from: 'plain', to: 'emph', sel: { a: s + 6, b: e + 6 } };
  }
  const inner = src.slice(w.open + 1, w.close);
  const cur = w.cmd === 'textit' ? 'emph' : w.cmd;
  const idx = EMPHASIS_CYCLE.indexOf(cur);
  const next = idx + 1 < EMPHASIS_CYCLE.length ? EMPHASIS_CYCLE[idx + 1] : null;
  if (!next) {
    const d = w.s - (w.open + 1);
    return { edits: [{ s: w.s, e: w.e, t: inner }], from: cur, to: 'plain', sel: { a: s + d, b: e + d } };
  }
  const d = next.length - (w.open - w.s - 1);
  return { edits: [{ s: w.s + 1, e: w.open, t: next }], from: cur, to: next, sel: { a: s + d, b: e + d } };
}

// ---- 2. Quotes -> \enquote --------------------------------------------------------------------

function loadedNames(src) {
  const end = preambleEnd(src);
  const names = new Set();
  if (end < 0) return { end, names };
  for (const p of packages(src, end)) for (const n of p.names) names.add(n.name);
  return { end, names };
}

function findQuotePairs(src, masked, from, to) {
  const pairs = [];
  let i = from;
  while (i < to) {
    const c = masked[i];
    if (c === '`' && masked[i + 1] === '`' && i + 1 < to) {
      let j = i + 2, close = -1;
      while (j + 1 < to) {
        if (masked[j] === "'" && masked[j + 1] === "'") { close = j; break; }
        if (masked[j] === '\n' && masked[j + 1] === '\n') break;
        if (masked[j] === '`' && masked[j + 1] === '`') break;
        j++;
      }
      if (close > i + 2 && src.slice(i + 2, close).trim()) { pairs.push({ s: i, e: close + 2, inner: [i + 2, close] }); i = close + 2; continue; }
      i += 2;
      continue;
    }
    if (c === '"') {
      let j = i + 1, close = -1;
      while (j < to) {
        if (masked[j] === '"') { close = j; break; }
        if (masked[j] === '\n' && masked[j + 1] === '\n') break;
        j++;
      }
      const innerTxt = close > 0 ? src.slice(i + 1, close) : '';
      // an opening quote follows whitespace or punctuation and is followed by non-space
      const prev = i > 0 ? src[i - 1] : ' ';
      // an opening quote is not preceded by a letter/digit/closing quote char, and hugs its text
      const prevOk = !(/[\p{L}\p{N}]/u.test(prev) || prev === '"' || prev === "'");
      if (close > i + 1 && innerTxt.trim() && !/^\s/.test(innerTxt) && !/\s$/.test(innerTxt) && prevOk) {
        pairs.push({ s: i, e: close + 1, inner: [i + 1, close] });
        i = close + 1;
        continue;
      }
    }
    i++;
  }
  return pairs;
}

export function quoteConversionEdits(src, sel, mainSrc) {
  const masked = maskMath(src, maskIgnoredExtended(src));
  const [bs, be] = bodyRange(src, masked);
  let from = bs, to = be;
  const inSel = !!(sel && sel[1] > sel[0]);
  if (inSel) { from = Math.max(sel[0], bs); to = Math.min(sel[1], be); }
  const pairs = findQuotePairs(src, masked, from, to).filter((p) => p.s >= from && p.e <= to);
  if (!pairs.length) return { edits: [], count: 0, inSel };
  const edits = pairs.map((p) => ({ s: p.s, e: p.e, t: '\\enquote{' + src.slice(p.inner[0], p.inner[1]) + '}' }));
  const notes = [];
  const { end, names } = loadedNames(mainSrc);
  if (end >= 0 && !names.has('csquotes')) {
    const pk = usePackages(mainSrc, ['csquotes']);
    if (pk.length) { edits.push(...pk.map((e) => ({ ...e, main: true }))); notes.push('added \\usepackage{csquotes}'); }
  }
  return { edits, count: pairs.length, inSel, notes };
}

// ---- 3. Weasel / filler audit -----------------------------------------------------------------

export const WEASEL_PHRASES = ['very', 'basically', 'actually', 'clearly', 'obviously', 'it is worth noting', 'in order to', 'due to the fact that', 'arguably', 'simply'];

export function auditWeasel(src) {
  const masked = maskMath(src, maskIgnoredExtended(src));
  const [bs, be] = bodyRange(src, masked);
  const hits = [];
  for (const ph of WEASEL_PHRASES) {
    const re = new RegExp('(?<![\\p{L}\\\\])' + ph.split(' ').join('\\s+') + '(?![\\p{L}])', 'giu');
    re.lastIndex = bs;
    let m;
    while ((m = re.exec(masked)) && m.index < be) {
      if (m.index + m[0].length > be) break;
      hits.push({ phrase: ph, pos: m.index, line: lineOf(src, m.index), text: src.slice(m.index, m.index + m[0].length) });
    }
  }
  hits.sort((x, y) => x.pos - y.pos);
  const counts = WEASEL_PHRASES.map((ph) => [ph, hits.filter((h) => h.phrase === ph).length]).filter(([, n]) => n);
  return { hits, counts, total: hits.length };
}

export function weaselSummary(r) {
  return 'Prose audit: ' + r.total + (r.total === 1 ? ' hedging / filler phrase' : ' hedging / filler phrases')
    + (r.counts.length ? ' · ' + r.counts.map(([ph, n]) => ph + ' ×' + n).join(', ') : '');
}

// ---- modal (read-only) -------------------------------------------------------------------------

function keptCaret(app) {
  const c = app.caretNow && app.caretNow();
  if (!c || c.ghost || c.f == null) return null;
  return c.collapsed ? { f: c.f, p: c.a, bias: 1 } : { f: c.f, selA: c.a, selB: c.b };
}

async function jumpTo(app, kept, f, p) {
  if (app.jumpHistory && app.jumpHistory.record && kept) app.jumpHistory.record({ ...kept });
  if (app.pop) app.pop.returnCaret = null;
  if (app.pop) app.closePop();
  if (app.root) app.root.focus({ preventScroll: true });
  if (app.restoreCaret) app.restoreCaret({ f, p, bias: 1 }, true);
  if (app.scrollToCaret) app.scrollToCaret();
}

// Generic read-only checklist pop: rows [{ title, detail, pos }]
export function openAuditPop(app, f, cls, title, summary, rowsData, emptyMsg) {
  if (!rowsData.length) { app.toast(emptyMsg); return true; }
  app.toast(summary + '.');
  const kept = keptCaret(app);
  const p = app.makePop(null, 'pop-checklist ' + cls, title);
  if (!p) return false;
  const W = Math.min(580, window.innerWidth - 16);
  app.pop.rect = { left: window.innerWidth / 2 - W / 2, right: window.innerWidth / 2 + W / 2, top: 56, bottom: 56, width: W, height: 0 };
  if (kept) app.pop.returnCaret = kept;
  const sum = mk('div', 'chk-summary', summary + ' in ' + f);
  sum.setAttribute('aria-live', 'polite');
  p.append(sum);
  const list = mk('div', 'chk-list');
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', title);
  p.append(list);
  const rows = [];
  let selIdx = 0;
  for (const it of rowsData) {
    const row = mk('div', 'chk-row');
    row.setAttribute('role', 'option');
    row.tabIndex = -1;
    const main = mk('div', 'chk-main');
    main.append(mk('div', 'chk-title', it.title), mk('div', 'chk-detail', it.detail));
    row.append(main);
    if (it.pos != null) {
      const go = () => jumpTo(app, kept, it.f || f, it.pos);
      const btn = mk('button', 'chk-jump', 'Jump');
      btn.type = 'button';
      btn.tabIndex = -1;
      btn.setAttribute('aria-label', 'Jump to line ' + it.line);
      btn.addEventListener('click', (e) => { e.stopPropagation(); go(); });
      row.append(btn);
      row.addEventListener('click', () => go());
      rows.push({ el: row, go });
    } else rows.push({ el: row, go: () => {} });
    list.append(row);
  }
  const syncSel = () => rows.forEach((x, i) => {
    x.el.classList.toggle('on', i === selIdx);
    x.el.setAttribute('aria-selected', i === selIdx ? 'true' : 'false');
    x.el.tabIndex = i === selIdx ? 0 : -1;
  });
  p.addEventListener('keydown', (e) => {
    if (!rows.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      selIdx = (selIdx + (e.key === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length;
      syncSel();
      rows[selIdx].el.focus({ preventScroll: true });
      rows[selIdx].el.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && !(e.target && e.target.tagName === 'BUTTON' && !e.target.classList.contains('chk-jump'))) {
      e.preventDefault();
      rows[selIdx].go();
    }
  });
  syncSel();
  app.positionPop();
  requestAnimationFrame(() => { if (rows.length) rows[0].el.focus({ preventScroll: true }); });
  return true;
}

function contextLine(src, pos) {
  const ls = src.lastIndexOf('\n', pos - 1) + 1;
  let le = src.indexOf('\n', pos);
  if (le < 0) le = src.length;
  return src.slice(ls, le).trim().slice(0, 120);
}

export function openWeaselAudit(app, f) {
  if (!app || !app.files || !app.files.size) return false;
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditWeasel(src);
  const rows = r.hits.map((h) => ({ title: '“' + h.text + '”', detail: 'line ' + h.line + ' · ' + contextLine(src, h.pos), pos: h.pos, line: h.line }));
  return openAuditPop(app, f, 'pop-weasel-audit45', 'Passive & Weasel Phrases', weaselSummary(r), rows, 'No hedging or filler phrases found.');
}
