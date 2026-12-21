// Unified Element Navigator (Power-user wave 14):
// - Scans the active document for all Figures, Tables, Display Equations, and Footnotes
//   with their sequential number, \label{...} if any, and caption/preview text.
// - Fast searchable keyboard popover (Ctrl+Alt+Shift+O) with type filter chips (All, Figures,
//   Tables, Equations, Footnotes) and prefix search (fig:, tab:, eq:, fn:).
// - Pressing Enter jumps straight to the element, scrolls it smoothly into view, focuses it,
//   and records a caret jump-history entry so Ctrl+Alt+Left (Go Back) returns immediately.
// - Also provides Next/Previous Display Equation and Next/Previous Figure or Table commands.

import { mk } from './dom.js';

// Mask % comments (preserving \%) and verbatim/comment environments while keeping exact string length
function maskIgnored(src) {
  const chars = src.split('');
  const maskRange = (a, b) => {
    for (let i = a; i < b && i < chars.length; i++) {
      if (chars[i] !== '\n') chars[i] = ' ';
    }
  };
  // Mask verbatim / lstlisting / comment / minted environments
  const envRe = /\\begin\s*\{(verbatim|lstlisting|comment|minted)\*?\}[\s\S]*?\\end\s*\{\1\*?\}/g;
  for (let m; (m = envRe.exec(src));) {
    maskRange(m.index, m.index + m[0].length);
  }
  // Mask % comments (not escaped \%)
  let i = 0;
  while (i < chars.length) {
    if (chars[i] === '\\') { i += 2; continue; }
    if (chars[i] === '%') {
      while (i < chars.length && chars[i] !== '\n') { chars[i] = ' '; i++; }
    } else {
      i++;
    }
  }
  return chars.join('');
}

// Extract balanced {...} starting at openIdx (pointing at '{')
function readBraced(src, openIdx) {
  if (openIdx < 0 || src[openIdx] !== '{') return null;
  let depth = 0;
  for (let i = openIdx; i < src.length; i++) {
    const ch = src[i];
    if (ch === '\\') { i++; continue; }
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) {
        return { start: openIdx + 1, end: i, text: src.slice(openIdx + 1, i) };
      }
    }
  }
  return null;
}

// Skip optional whitespace and [...] arguments after a command
function findBraceArg(src, pos) {
  let i = pos;
  const n = src.length;
  while (i < n && /\s/.test(src[i])) i++;
  if (i < n && src[i] === '[') {
    let depth = 0;
    while (i < n) {
      if (src[i] === '\\') { i += 2; continue; }
      if (src[i] === '[') depth++;
      else if (src[i] === ']') { depth--; if (depth === 0) { i++; break; } }
      i++;
    }
    while (i < n && /\s/.test(src[i])) i++;
  }
  return src[i] === '{' ? readBraced(src, i) : null;
}

function cleanPreview(raw, maxLen = 96) {
  return String(raw || '')
    .replace(/%[^\n]*/g, ' ')
    .replace(/\\label\s*\{[^{}]*\}/g, ' ')
    .replace(/\\(?:begin|end)\s*\{[^{}]*\}/g, ' ')
    .replace(/\\(?:textbf|textit|emph|text|mathrm|textrm|underline)\s*\{([^{}]*)\}/g, '$1')
    .replace(/\\[A-Za-z]+\*?/g, ' ')
    .replace(/[{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function cleanMathPreview(raw, maxLen = 96) {
  return String(raw || '')
    .replace(/%[^\n]*/g, ' ')
    .replace(/\\label\s*\{[^{}]*\}/g, '')
    .replace(/\\(?:notag|nonumber)\b/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function lineNumberAt(src, offset) {
  let line = 1;
  for (let i = 0; i < offset && i < src.length; i++) {
    if (src[i] === '\n') line++;
  }
  return line;
}

function extractLabel(body) {
  const m = /\\label\s*\{([^{}]+)\}/.exec(body);
  return m ? m[1].trim() : '';
}

function extractCaption(body) {
  const m = /\\caption\*?\b/.exec(body);
  if (!m) return { text: '', relOffset: -1 };
  const arg = findBraceArg(body, m.index + m[0].length);
  if (!arg) return { text: '', relOffset: -1 };
  return { text: cleanPreview(arg.text), relOffset: arg.start };
}

function orderedTexFiles(app) {
  const files = [];
  if (!app || !app.files) return files;
  if (app.main && app.files.has(app.main)) files.push(app.main);
  for (const f of app.files.keys()) {
    if (f !== app.main && /\.tex$/i.test(f)) files.push(f);
  }
  return files;
}

export function scanDocumentElements(app) {
  const items = [];
  const counts = { figure: 0, table: 0, equation: 0, footnote: 0 };

  for (const f of orderedTexFiles(app)) {
    const src = app.src ? (app.src(f) || '') : (app.files.get(f) || '');
    if (!src) continue;
    const masked = maskIgnored(src);
    const fileItems = [];
    const occupied = []; // [start, end] for environments already matched

    const overlaps = (a, b) => occupied.some(([s, e]) => a < e && b > s);

    // 1. Figures: figure, figure*, wrapfigure
    const figRe = /\\begin\s*\{(figure\*?|wrapfigure)\}([\s\S]*?)\\end\s*\{\1\}/g;
    for (let m; (m = figRe.exec(masked));) {
      const start = m.index;
      const end = start + m[0].length;
      const rawBody = src.slice(start + m[0].indexOf('}') + 1, end - ('\\end{' + m[1] + '}').length);
      const label = extractLabel(rawBody);
      const cap = extractCaption(rawBody);
      const bodyStart = start + m[0].indexOf('}') + 1;
      const jumpOffset = cap.relOffset >= 0 ? bodyStart + cap.relOffset : start;
      occupied.push([start, end]);
      fileItems.push({
        type: 'figure',
        f,
        offset: start,
        endOffset: end,
        jumpOffset,
        label,
        preview: cap.text || '(Untitled figure)',
        line: lineNumberAt(src, start),
      });
    }

    // 2. Tables: table, table*, longtable, wraptable
    const tabRe = /\\begin\s*\{(table\*?|longtable|wraptable)\}([\s\S]*?)\\end\s*\{\1\}/g;
    for (let m; (m = tabRe.exec(masked));) {
      const start = m.index;
      const end = start + m[0].length;
      const rawBody = src.slice(start + m[0].indexOf('}') + 1, end - ('\\end{' + m[1] + '}').length);
      const label = extractLabel(rawBody);
      const cap = extractCaption(rawBody);
      const bodyStart = start + m[0].indexOf('}') + 1;
      const jumpOffset = cap.relOffset >= 0 ? bodyStart + cap.relOffset : start;
      occupied.push([start, end]);
      fileItems.push({
        type: 'table',
        f,
        offset: start,
        endOffset: end,
        jumpOffset,
        label,
        preview: cap.text || '(Untitled table)',
        line: lineNumberAt(src, start),
      });
    }

    // 3. Display Equations: equation(*), align(*), gather(*), multline(*), flalign(*), eqnarray(*)
    const eqEnvRe = /\\begin\s*\{((?:equation|align|gather|multline|flalign|eqnarray)\*?)\}([\s\S]*?)\\end\s*\{\1\}/g;
    for (let m; (m = eqEnvRe.exec(masked));) {
      const start = m.index;
      const end = start + m[0].length;
      const openEnd = m[0].indexOf('}') + 1;
      const rawBody = src.slice(start + openEnd, end - ('\\end{' + m[1] + '}').length);
      const label = extractLabel(rawBody);
      occupied.push([start, end]);
      fileItems.push({
        type: 'equation',
        f,
        offset: start,
        endOffset: end,
        jumpOffset: start + openEnd,
        label,
        preview: cleanMathPreview(rawBody) || '(Display equation)',
        line: lineNumberAt(src, start),
      });
    }

    // Display math \[ ... \]
    const brackRe = /\\\[([\s\S]*?)\\\]/g;
    for (let m; (m = brackRe.exec(masked));) {
      const start = m.index;
      const end = start + m[0].length;
      if (overlaps(start, end)) continue;
      const rawBody = src.slice(start + 2, end - 2);
      const label = extractLabel(rawBody);
      occupied.push([start, end]);
      fileItems.push({
        type: 'equation',
        f,
        offset: start,
        endOffset: end,
        jumpOffset: start + 2,
        label,
        preview: cleanMathPreview(rawBody) || '(Display equation)',
        line: lineNumberAt(src, start),
      });
    }

    // Display math $$ ... $$
    const dollarRe = /\$\$([\s\S]*?)\$\$/g;
    for (let m; (m = dollarRe.exec(masked));) {
      const start = m.index;
      const end = start + m[0].length;
      if (overlaps(start, end)) continue;
      const rawBody = src.slice(start + 2, end - 2);
      const label = extractLabel(rawBody);
      occupied.push([start, end]);
      fileItems.push({
        type: 'equation',
        f,
        offset: start,
        endOffset: end,
        jumpOffset: start + 2,
        label,
        preview: cleanMathPreview(rawBody) || '(Display equation)',
        line: lineNumberAt(src, start),
      });
    }

    // 4. Footnotes: \footnote[...]{...}
    const fnRe = /\\footnote\b/g;
    for (let m; (m = fnRe.exec(masked));) {
      const start = m.index;
      const arg = findBraceArg(src, start + m[0].length);
      if (!arg) continue;
      const label = extractLabel(arg.text);
      fileItems.push({
        type: 'footnote',
        f,
        offset: start,
        endOffset: arg.end + 1,
        jumpOffset: start,
        label,
        preview: cleanPreview(arg.text) || '(Footnote)',
        line: lineNumberAt(src, start),
      });
    }

    // Sort this file's items by offset
    fileItems.sort((a, b) => a.offset - b.offset);
    for (const it of fileItems) {
      counts[it.type]++;
      it.number = counts[it.type];
      it.badge = it.type === 'figure' ? 'Figure ' + it.number
        : it.type === 'table' ? 'Table ' + it.number
        : it.type === 'equation' ? 'Eq. ' + it.number
        : 'Footnote ' + it.number;
      it.id = it.type + '-' + it.number + '-' + it.f + '-' + it.offset;
      items.push(it);
    }
  }

  return { items, counts };
}

function flashElementAt(app, f, offset) {
  const blocks = (app && app.renderer && app.renderer.blocks) || [];
  let best = null;
  for (const B of blocks) {
    if (B.f !== f) continue;
    if (offset >= B.s && offset <= B.e) { best = B; break; }
    if (!best || Math.abs(B.s - offset) < Math.abs(best.s - offset)) best = B;
  }
  const el = best && best.items && best.items[0] ? best.items[0].el : null;
  if (!el) return;
  try {
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  } catch {
    el.scrollIntoView({ block: 'center' });
  }
  el.classList.remove('sync-flash');
  void el.offsetWidth;
  el.classList.add('sync-flash');
  setTimeout(() => el.classList.remove('sync-flash'), 900);
}

function clampToRenderedBlock(app, f, offset, endOffset) {
  const blocks = (app && app.renderer && app.renderer.blocks) || [];
  const same = blocks.filter((B) => B.f === f && B.e >= B.s);
  if (!same.length) return offset;
  // Exact containing block
  const inside = same.find((B) => offset >= B.s && offset <= B.e);
  if (inside) return offset;
  // Overlapping block
  if (endOffset != null) {
    const ov = same.find((B) => B.s <= endOffset && B.e >= offset);
    if (ov) return Math.max(ov.s, Math.min(offset, ov.e));
  }
  // Nearest block
  let best = same[0];
  let bestD = Math.abs(best.s - offset);
  for (const B of same) {
    const d = Math.abs(B.s - offset);
    if (d < bestD) { best = B; bestD = d; }
  }
  return best.s;
}

export function jumpToElement(app, item, beforeSpot = null) {
  if (!app || !item || app.files.get(item.f) == null) return false;
  // Explicitly record pre-jump caret in jumpHistory so Ctrl+Alt+Left returns cleanly
  const c = app.caretNow && app.caretNow();
  const prev = beforeSpot || (c && !c.ghost && c.f != null
    ? { f: c.f, p: c.a, selA: c.collapsed ? undefined : c.a, selB: c.collapsed ? undefined : c.b }
    : (app.jumpHistory && app.jumpHistory.last));
  if (app.jumpHistory && prev) {
    app.jumpHistory.record(prev);
  }
  const targetPos = clampToRenderedBlock(app, item.f, item.jumpOffset != null ? item.jumpOffset : item.offset, item.endOffset);
  app.root.focus({ preventScroll: true });
  app.restoreCaret({ f: item.f, p: targetPos, bias: 1 }, true);
  if (app.goTo) app.goTo(item.f, targetPos);
  if (app.scrollToCaret) app.scrollToCaret();
  flashElementAt(app, item.f, item.offset);
  if (app.toast) {
    const lbl = item.label ? ' (' + item.label + ')' : '';
    app.toast('Jumped to ' + item.badge + lbl);
  }
  return true;
}

export function jumpRelativeElement(app, types, dir = 1) {
  const { items } = scanDocumentElements(app);
  const want = new Set(types);
  const pool = items.filter((it) => want.has(it.type));
  const kindName = types.length === 1 && types[0] === 'equation' ? 'display equations' : 'figures or tables';
  if (!pool.length) {
    if (app.toast) app.toast('No ' + kindName + ' in this document.');
    return false;
  }
  const c = app.caretNow && app.caretNow();
  const curFile = (c && !c.ghost && c.f) || app.main;
  const curPos = (c && !c.ghost && c.a != null) ? c.a : 0;

  const containsCaret = (it) => it.f === curFile && curPos >= it.offset - 2 && curPos <= (it.endOffset != null ? it.endOffset + 2 : it.offset + 2);
  let pick = null;
  if (dir > 0) {
    pick = pool.find((it) => it.f === curFile && !containsCaret(it) && it.offset > curPos + 2)
      || pool.find((it) => it.f !== curFile)
      || pool[0];
  } else {
    for (let i = pool.length - 1; i >= 0; i--) {
      if (pool[i].f === curFile && !containsCaret(pool[i]) && pool[i].offset < curPos - 2) { pick = pool[i]; break; }
    }
    if (!pick) pick = pool[pool.length - 1];
  }
  return jumpToElement(app, pick);
}

const PREFIX_MAP = {
  'fig:': 'figure',
  'tab:': 'table',
  'eq:': 'equation',
  'fn:': 'footnote',
};

function parseQuery(raw) {
  const s = String(raw || '').trim();
  const lower = s.toLowerCase();
  for (const [pref, type] of Object.entries(PREFIX_MAP)) {
    if (lower.startsWith(pref)) {
      return { prefixType: type, text: s.slice(pref.length).trim().toLowerCase() };
    }
  }
  return { prefixType: null, text: lower };
}

export function openElementNavigator(app) {
  const c = app.caretNow && app.caretNow();
  const kept = c && !c.ghost && c.f != null
    ? (c.collapsed ? { f: c.f, p: c.a, bias: 1 } : { f: c.f, selA: c.a, selB: c.b })
    : null;
  const beforeSpot = c && !c.ghost && c.f != null
    ? { f: c.f, p: c.a, selA: c.collapsed ? undefined : c.a, selB: c.collapsed ? undefined : c.b }
    : (app.jumpHistory && app.jumpHistory.last) || null;

  const { items: allItems, counts } = scanDocumentElements(app);

  const p = app.makePop(null, 'pop-elnav', 'Element Navigator');
  if (!p) return false;
  if (app.pop) {
    const w = Math.min(540, (typeof innerWidth !== 'undefined' ? innerWidth : 1024) - 24);
    const l = Math.max(12, Math.round(((typeof innerWidth !== 'undefined' ? innerWidth : 1024) - w) / 2));
    app.pop.rect = { left: l, top: 88, right: l + w, bottom: 108 };
    app.pop.returnCaret = kept;
  }
  if (!p) return false;

  const restoreFocus = () => {
    if (kept && app.files.get(kept.f) != null) {
      app.root.focus({ preventScroll: true });
      app.restoreCaret(kept, true);
      if (app.scrollToCaret) app.scrollToCaret();
    } else {
      app.root.focus({ preventScroll: true });
    }
  };

  const inp = mk('input', 'elnav-q');
  inp.type = 'search';
  inp.placeholder = 'Filter by caption, label, or prefix (fig:, tab:, eq:, fn:)…';
  inp.setAttribute('aria-label', 'Filter document elements');

  const tabs = mk('div', 'elnav-tabs');
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', 'Element type filter');
  let activeType = 'all';

  const tabDefs = [
    ['all', 'All', allItems.length],
    ['figure', 'Figures', counts.figure],
    ['table', 'Tables', counts.table],
    ['equation', 'Equations', counts.equation],
    ['footnote', 'Footnotes', counts.footnote],
  ];

  const tabEls = new Map();
  for (const [id, label, count] of tabDefs) {
    const b = mk('button', 'elnav-pill' + (id === activeType ? ' on' : ''), label + ' (' + count + ')');
    b.type = 'button';
    b.dataset.type = id;
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', id === activeType ? 'true' : 'false');
    b.addEventListener('click', () => {
      activeType = id;
      for (const [k, el] of tabEls.entries()) {
        const on = k === activeType;
        el.classList.toggle('on', on);
        el.setAttribute('aria-selected', on ? 'true' : 'false');
      }
      idx = 0;
      draw();
      inp.focus();
    });
    tabEls.set(id, b);
    tabs.append(b);
  }

  const listEl = mk('div', 'elnav-list');
  listEl.setAttribute('role', 'listbox');
  listEl.setAttribute('aria-label', 'Document elements');

  const foot = mk('div', 'elnav-foot', 'Enter jumps (Ctrl+Alt+\u2190 goes back) \u00b7 Prefixes: fig: tab: eq: fn: \u00b7 Esc closes');

  p.append(inp, tabs, listEl, foot);

  let visible = [];
  let idx = 0;

  const paintSelection = () => {
    const rows = listEl.querySelectorAll('.elnav-item');
    rows.forEach((row, i) => {
      const on = i === idx;
      row.classList.toggle('on', on);
      row.setAttribute('aria-selected', on ? 'true' : 'false');
      if (on) row.scrollIntoView({ block: 'nearest' });
    });
  };

  const choose = (item) => {
    if (!item) return;
    if (app.pop) app.pop.returnCaret = null;
    app.closePop(true);
    jumpToElement(app, item, beforeSpot);
  };

  const draw = () => {
    const { prefixType, text } = parseQuery(inp.value);
    const effectiveType = prefixType || activeType;
    const tokens = text ? text.split(/\s+/).filter(Boolean) : [];

    visible = allItems.filter((it) => {
      if (effectiveType !== 'all' && it.type !== effectiveType) return false;
      if (!tokens.length) return true;
      const hay = (it.badge + ' ' + it.label + ' ' + it.preview + ' ' + it.f).toLowerCase();
      return tokens.every((t) => hay.includes(t));
    });

    if (idx >= visible.length) idx = Math.max(0, visible.length - 1);
    listEl.replaceChildren();
    if (!visible.length) {
      const msg = allItems.length === 0
        ? 'No figures, tables, display equations, or footnotes found in this document.'
        : 'No elements match "' + inp.value.trim() + '".';
      listEl.append(mk('div', 'elnav-empty', msg));
      return;
    }

    visible.forEach((it, i) => {
      const btn = mk('button', 'elnav-item' + (i === idx ? ' on' : ''));
      btn.type = 'button';
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', i === idx ? 'true' : 'false');
      btn.dataset.type = it.type;

      const head = mk('div', 'elnav-item-h');
      head.append(mk('span', 'elnav-badge elnav-b-' + it.type, it.badge));
      if (it.label) head.append(mk('code', 'elnav-lbl', '\\label{' + it.label + '}'));
      head.append(mk('span', 'elnav-loc', it.f + ':' + it.line));

      const prev = mk('div', 'elnav-prev', it.preview);
      btn.append(head, prev);
      btn.addEventListener('click', () => choose(it));
      btn.addEventListener('mouseenter', () => { idx = i; paintSelection(); });
      listEl.append(btn);
    });
  };

  inp.addEventListener('input', () => { idx = 0; draw(); });

  p.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      app.closePop(true);
      restoreFocus();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (visible.length) { idx = (idx + 1) % visible.length; paintSelection(); }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (visible.length) { idx = (idx - 1 + visible.length) % visible.length; paintSelection(); }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (visible[idx]) choose(visible[idx]);
    }
  });

  draw();
  app.positionPop();
  inp.focus();
  return true;
}
