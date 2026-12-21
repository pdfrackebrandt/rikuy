// Power-user UI/UX wave 34: Citation & Bibliography Workflow (Tell Me only).
//   - Cycle Citation Command at Caret (\cite / \citep / \citet / \citeauthor / \citeyear)
//   - Sort & Deduplicate Citation Keys in \cite{...} at Caret
//   - List All Cited Keys in Document (Modal + Copy)

import { maskIgnored } from './refinspector.js';
import { mk } from './dom.js';
import { writeClipboard } from './writepolish.js';

export const CITE_CYCLE = ['cite', 'citep', 'citet', 'citeauthor', 'citeyear'];

const CITE_CMD_RE = /\\(cite[a-zA-Z]*|Cite[a-zA-Z]*|autocite|textcite|parencite|footcite|fullcite|nocite)\*?/g;

function toast(app, msg) { if (app && app.toast) app.toast(msg); }

function lineOf(src, pos) {
  let n = 1;
  for (let i = 0; i < pos; i++) if (src[i] === '\n') n++;
  return n;
}

function matchBrace(src, open) {
  if (src[open] !== '{') return -1;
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

// Parse all citation commands in src (ignoring comments & verbatim).
export function scanCitations(src, bodyOnly = false) {
  const masked = maskIgnored(src);
  let rangeStart = 0;
  let rangeEnd = src.length;
  if (bodyOnly) {
    const bm = /\\begin\s*\{document\}/.exec(masked);
    if (bm) rangeStart = bm.index + bm[0].length;
    const em = /\\end\s*\{document\}/.exec(masked.slice(rangeStart));
    if (em) rangeEnd = rangeStart + em.index;
  }
  const out = [];
  CITE_CMD_RE.lastIndex = rangeStart;
  for (let m; (m = CITE_CMD_RE.exec(masked));) {
    if (m.index >= rangeEnd) break;
    const cmdStart = m.index;
    const name = m[1];
    const hasStar = m[0].endsWith('*');
    let k = cmdStart + m[0].length;
    // Skip zero or more optional [...] arguments (pre-note / post-note)
    for (;;) {
      const next = skipBracket(masked, k);
      if (next === k) break;
      k = next;
    }
    while (k < rangeEnd && /[ \t]/.test(masked[k])) k++;
    if (masked[k] !== '{') continue;
    const close = matchBrace(masked, k);
    if (close < 0 || close >= rangeEnd) continue;
    out.push({
      cmdStart,
      cmdEnd: close + 1,
      name,
      hasStar,
      nameEnd: cmdStart + 1 + name.length,
      keysOpen: k,
      keysClose: close,
      rawKeys: src.slice(k + 1, close),
    });
    CITE_CMD_RE.lastIndex = close + 1;
  }
  return out;
}

function citationAtCaret(src, a, b) {
  const cites = scanCitations(src, false);
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  for (const c of cites) {
    if (lo >= c.cmdStart && hi <= c.cmdEnd) return c;
  }
  // Fallback: overlapping selection
  if (hi > lo) {
    for (const c of cites) {
      if (c.cmdStart < hi && c.cmdEnd > lo) return c;
    }
  }
  return null;
}

// 1. Cycle Citation Command at Caret
export function cycleCiteCommandEdit(src, a, b) {
  const c = citationAtCaret(src, a, b);
  if (!c) return { error: 'Place the caret inside a \\cite{...} command first.' };
  const idx = CITE_CYCLE.indexOf(c.name);
  const nextName = idx >= 0 ? CITE_CYCLE[(idx + 1) % CITE_CYCLE.length] : CITE_CYCLE[0];
  return {
    edits: [{ s: c.cmdStart + 1, e: c.nameEnd, t: nextName }],
    oldName: c.name,
    nextName,
    caret: c.cmdStart + 1 + nextName.length,
  };
}

// 2. Sort & Deduplicate Citation Keys in \cite{...} at Caret
export function sortCitationKeysEdit(src, a, b) {
  const c = citationAtCaret(src, a, b);
  if (!c) return { error: 'Place the caret inside a \\cite{...} command first.' };
  const parts = c.rawKeys.split(',').map((k) => k.trim()).filter(Boolean);
  if (!parts.length) return { error: 'No citation keys inside \\' + c.name + '{...}.' };
  const seen = new Set();
  const unique = [];
  for (const k of parts) {
    const low = k.toLowerCase();
    if (seen.has(low)) continue;
    seen.add(low);
    unique.push(k);
  }
  unique.sort((x, y) => {
    const cmp = x.toLowerCase().localeCompare(y.toLowerCase());
    if (cmp !== 0) return cmp;
    return x < y ? -1 : x > y ? 1 : 0;
  });
  const normalized = unique.join(',');
  const removed = parts.length - unique.length;
  if (normalized === c.rawKeys) {
    return { alreadySorted: true, count: unique.length, removed: 0 };
  }
  return {
    edits: [{ s: c.keysOpen + 1, e: c.keysClose, t: normalized }],
    count: unique.length,
    removed,
    caret: c.keysOpen + 1,
  };
}

// 3. List All Cited Keys in Document (Modal + Copy)
export function collectCitedKeys(src) {
  const cites = scanCitations(src, true);
  const byKey = new Map();
  const order = [];
  let totalCitations = 0;
  for (const c of cites) {
    const parts = c.rawKeys.split(',').map((k) => k.trim()).filter(Boolean);
    for (const key of parts) {
      totalCitations++;
      const existing = byKey.get(key);
      if (existing) {
        existing.count++;
      } else {
        const entry = {
          key,
          count: 1,
          firstPos: c.cmdStart,
          firstLine: lineOf(src, c.cmdStart),
        };
        byKey.set(key, entry);
        order.push(entry);
      }
    }
  }
  return { keys: order, totalCitations };
}

function keptCaret(app) {
  const c = app.caretNow && app.caretNow();
  if (!c || c.ghost || c.f == null) return null;
  if (c.collapsed) return { f: c.f, p: c.p, bias: 1 };
  return { f: c.f, selA: Math.min(c.a, c.b), selB: Math.max(c.a, c.b) };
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

export function openCitedKeysModal(app) {
  if (!app || !app.files || !app.files.size) return false;
  const f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const { keys, totalCitations } = collectCitedKeys(src);
  const kept = keptCaret(app);
  const p = app.makePop(null, 'pop-checklist pop-cited-keys', 'All Cited Keys in Document');
  if (!p) return false;
  const W = Math.min(540, window.innerWidth - 16);
  app.pop.rect = { left: window.innerWidth / 2 - W / 2, right: window.innerWidth / 2 + W / 2, top: 56, bottom: 56, width: W, height: 0 };
  if (kept) app.pop.returnCaret = kept;

  const summaryRow = mk('div', 'chk-summary');
  summaryRow.style.display = 'flex';
  summaryRow.style.alignItems = 'center';
  summaryRow.style.justifyContent = 'space-between';
  summaryRow.style.gap = '8px';
  summaryRow.setAttribute('aria-live', 'polite');

  const summaryText = mk(
    'span',
    '',
    keys.length
      ? keys.length + ' unique key' + (keys.length === 1 ? '' : 's') + ' \u00b7 ' + totalCitations + ' citation' + (totalCitations === 1 ? '' : 's')
      : 'No cited keys found in this document.'
  );
  summaryRow.append(summaryText);

  if (keys.length) {
    const btnGroup = mk('div', '');
    btnGroup.style.display = 'flex';
    btnGroup.style.gap = '6px';

    const copyAllBtn = mk('button', 'chk-jump chk-copy-all', 'Copy All Keys');
    copyAllBtn.type = 'button';
    copyAllBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const text = keys.map((k) => k.key).join('\n');
      try { window.__rikuyLastCopy = text; } catch { /* ignore */ }
      writeClipboard(text, () => toast(app, 'Copied ' + keys.length + ' cited key' + (keys.length === 1 ? '' : 's') + '.'));
    });

    const copyCsvBtn = mk('button', 'chk-jump chk-copy-csv', 'Copy Comma-Separated');
    copyCsvBtn.type = 'button';
    copyCsvBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const text = keys.map((k) => k.key).join(', ');
      try { window.__rikuyLastCopy = text; } catch { /* ignore */ }
      writeClipboard(text, () => toast(app, 'Copied ' + keys.length + ' cited key' + (keys.length === 1 ? '' : 's') + ' (comma-separated).'));
    });

    btnGroup.append(copyAllBtn, copyCsvBtn);
    summaryRow.append(btnGroup);
  }
  p.append(summaryRow);

  const list = mk('div', 'chk-list');
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Cited keys in document');
  p.append(list);

  const ui = [];
  let selIdx = 0;
  for (const it of keys) {
    const row = mk('div', 'chk-row cited-key-row');
    row.setAttribute('role', 'option');
    row.tabIndex = -1;
    const main = mk('div', 'chk-main');
    main.append(
      mk('div', 'chk-title', it.key),
      mk('div', 'chk-detail', it.count + ' citation' + (it.count === 1 ? '' : 's') + ' \u00b7 first at line ' + it.firstLine)
    );
    row.append(main);
    const go = () => jumpTo(app, kept, f, it.firstPos);
    const btn = mk('button', 'chk-jump', 'Jump');
    btn.type = 'button';
    btn.tabIndex = -1;
    btn.setAttribute('aria-label', 'Jump to first citation of ' + it.key);
    btn.addEventListener('click', (e) => { e.stopPropagation(); go(); });
    row.append(btn);
    row.addEventListener('click', () => go());
    list.append(row);
    ui.push({ el: row, go });
  }
  if (!keys.length) {
    list.append(mk('div', 'chk-detail', 'Add \\cite{key} commands in the document body to list them here.'));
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
