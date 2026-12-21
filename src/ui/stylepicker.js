// Quick Style / Paragraph Type Picker (Power-user wave 10, Ctrl+Alt+Q):
// Fast, searchable floating popover to switch the current paragraph(s) between all Rikuy
// paragraph styles, list types, and academic theorem-like environments. Reuses the exact
// existing style and list commands via run(app, id) so Undo/Redo and LaTeX round-trip stay
// 100% faithful.

import { command, enabled, pressed, run } from '../commands.js';
import { mk } from './dom.js';

const MRU_KEY = 'rikuy.styleMru.v1';
const MRU_MAX = 20;

export const STYLE_PICKER_ITEMS = [
  // Standard paragraph & document styles
  { id: 'style-normal', name: 'Normal', cat: 'Paragraph', latex: 'Body text', kw: 'paragraph body plain text default' },
  { id: 'style-heading1', name: 'Heading 1', cat: 'Heading', latex: '\\section', kw: 'h1 section chapter heading' },
  { id: 'style-heading2', name: 'Heading 2', cat: 'Heading', latex: '\\subsection', kw: 'h2 subsection heading' },
  { id: 'style-heading3', name: 'Heading 3', cat: 'Heading', latex: '\\subsubsection', kw: 'h3 subsubsection heading' },
  { id: 'style-heading4', name: 'Heading 4', cat: 'Heading', latex: '\\paragraph', kw: 'h4 paragraph heading run-in' },
  { id: 'style-title', name: 'Title', cat: 'Document', latex: '\\title', kw: 'document title header' },
  { id: 'style-subtitle', name: 'Subtitle', cat: 'Document', latex: '\\subtitle', kw: 'document subtitle' },
  { id: 'style-abstract', name: 'Abstract', cat: 'Document', latex: 'abstract', kw: 'summary overview abstract' },

  // Quotes, lists & code
  { id: 'style-quote', name: 'Quote', cat: 'Block', latex: 'quote', kw: 'quotation block quote indented' },
  { id: 'style-quotation', name: 'Block Quote', cat: 'Block', latex: 'quotation', kw: 'intense quote quotation multi-paragraph' },
  { id: 'bullets', name: 'Bulleted List', cat: 'List', latex: 'itemize', kw: 'bullet bullets unordered list ul' },
  { id: 'numbering', name: 'Numbered List', cat: 'List', latex: 'enumerate', kw: 'number numbered ordered list ol' },
  { id: 'style-verbatim', name: 'Code Block', cat: 'Block', latex: 'verbatim', kw: 'code monospace preformatted verbatim' },

  // Academic theorem-like environments
  { id: 'style-thm-theorem', name: 'Theorem', cat: 'Academic', latex: 'theorem', kw: 'thm math statement environment' },
  { id: 'style-thm-lemma', name: 'Lemma', cat: 'Academic', latex: 'lemma', kw: 'lem helper math environment' },
  { id: 'style-thm-proposition', name: 'Proposition', cat: 'Academic', latex: 'proposition', kw: 'prop math environment' },
  { id: 'style-thm-corollary', name: 'Corollary', cat: 'Academic', latex: 'corollary', kw: 'cor math environment' },
  { id: 'style-thm-definition', name: 'Definition', cat: 'Academic', latex: 'definition', kw: 'def define math environment' },
  { id: 'style-thm-remark', name: 'Remark', cat: 'Academic', latex: 'remark', kw: 'rem note comment math environment' },
  { id: 'style-thm-example', name: 'Example', cat: 'Academic', latex: 'example', kw: 'ex illustration math environment' },
  { id: 'style-thm-proof', name: 'Proof', cat: 'Academic', latex: 'proof', kw: 'qed amsthm demonstration environment' },
];

export function loadStyleMru() {
  try {
    const raw = localStorage.getItem(MRU_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : [];
  } catch (e) {
    return [];
  }
}

export function noteStyleUsed(id) {
  if (!id) return;
  const cur = loadStyleMru().filter((x) => x !== id);
  cur.unshift(id);
  if (cur.length > MRU_MAX) cur.length = MRU_MAX;
  try { localStorage.setItem(MRU_KEY, JSON.stringify(cur)); } catch (e) { /* storage unavailable */ }
}

export function scoreStyleItem(query, item) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return 1;
  const nameL = item.name.toLowerCase();
  const latexL = item.latex.toLowerCase();
  const catL = item.cat.toLowerCase();
  const hay = nameL + ' ' + latexL + ' ' + catL + ' ' + item.kw.toLowerCase();

  if (nameL === q || latexL === q || latexL === '\\' + q) return 100;
  if (nameL.startsWith(q)) return 85;
  if (latexL.startsWith(q) || latexL.startsWith('\\' + q)) return 80;
  if (nameL.includes(q)) return 65;
  if (latexL.includes(q)) return 55;
  const tokens = q.split(/\s+/).filter(Boolean);
  if (tokens.length && tokens.every((tok) => hay.includes(tok))) return 40;
  // Subsequence fuzzy match on name
  let qi = 0;
  for (let i = 0; i < nameL.length && qi < q.length; i++) {
    if (nameL[i] === q[qi]) qi++;
  }
  if (qi === q.length) return 25;
  return 0;
}

export function openStylePicker(app) {
  const existing = document.querySelector('.pop-stp');
  if (existing) {
    const q = existing.querySelector('#stp-q');
    if (q) { q.focus(); q.select(); }
    return;
  }

  const at = app.ribbonAt ? app.ribbonAt() : null;
  const back = app.caretNow ? app.caretNow() : null;
  const kept = back && !back.ghost && back.f != null
    ? (back.collapsed ? { f: back.f, p: back.a, bias: 1 } : { f: back.f, p: back.a, selA: back.a, selB: back.b })
    : null;

  const W = Math.min(440, window.innerWidth - 16);
  const p = app.makePop(null, 'pop-stp', 'Quick Style Picker');
  app.pop.rect = { left: window.innerWidth / 2 - W / 2, right: window.innerWidth / 2 + W / 2, top: 70, bottom: 70, width: W, height: 0 };
  app.pop.returnCaret = kept;

  const inp = mk('input');
  inp.type = 'text';
  inp.id = 'stp-q';
  inp.placeholder = 'Filter styles & environments (Heading, Theorem, Proof, List…)';
  inp.autocomplete = 'off';
  inp.spellcheck = false;
  inp.setAttribute('aria-label', 'Filter paragraph styles and academic environments');

  const list = mk('div', 'stp-list');
  list.id = 'stp-list';
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Paragraph styles and environments');
  inp.setAttribute('role', 'combobox');
  inp.setAttribute('aria-controls', list.id);
  inp.setAttribute('aria-expanded', 'true');
  inp.setAttribute('aria-autocomplete', 'list');

  const hint = mk('div', 'stp-hint', '↑↓ move · Enter applies style · Esc returns to page');

  const live = mk('div', 'sr');
  live.setAttribute('role', 'status');
  live.setAttribute('aria-live', 'polite');

  p.append(inp, list, hint, live);

  // Snapshot active / enabled states against the current caret before focus leaves page
  const stateMap = new Map();
  for (const item of STYLE_PICKER_ITEMS) {
    const cmd = command(item.id);
    const active = !!(cmd && at && pressed(app, cmd, at));
    const can = !!(cmd && (!at || enabled(app, cmd, at)));
    stateMap.set(item.id, { active, can });
  }

  let rows = [];
  let hi = 0;

  const applyChoice = (entry) => {
    if (!entry) return;
    const { item, st } = entry;
    if (!st.can && !st.active) {
      app.toast('Cannot apply ' + item.name + ' here.');
      return;
    }
    noteStyleUsed(item.id);
    app.closePop(false);
    // Restore caret/selection onto the page before running the command
    if (kept && app.restoreCaret) {
      app.root.focus({ preventScroll: true });
      app.restoreCaret(kept, true);
    }
    if (!st.active) {
      run(app, item.id);
    }
    if (app.ribbonSync) app.ribbonSync();
    app.root.focus({ preventScroll: true });
  };

  const draw = () => {
    const q = inp.value.trim();
    const mru = loadStyleMru();
    const rank = (id) => { const i = mru.indexOf(id); return i < 0 ? MRU_MAX + 1 : i; };

    rows = [];
    for (let idx = 0; idx < STYLE_PICKER_ITEMS.length; idx++) {
      const item = STYLE_PICKER_ITEMS[idx];
      const sc = scoreStyleItem(q, item);
      if (sc <= 0) continue;
      const st = stateMap.get(item.id) || { active: false, can: true };
      rows.push({ item, score: sc, st, mruRank: rank(item.id), order: idx });
    }

    rows.sort((a, b) => {
      if (q) {
        if (b.score !== a.score) return b.score - a.score;
        if (a.mruRank !== b.mruRank) return a.mruRank - b.mruRank;
        return a.order - b.order;
      }
      // Without a query: MRU items first (except active stays visible clearly), then catalog order
      const aRec = a.mruRank <= MRU_MAX;
      const bRec = b.mruRank <= MRU_MAX;
      if (aRec !== bRec) return aRec ? -1 : 1;
      if (aRec && bRec) return a.mruRank - b.mruRank;
      return a.order - b.order;
    });

    if (hi >= rows.length) hi = Math.max(0, rows.length - 1);
    list.replaceChildren();

    rows.forEach((entry, i) => {
      const { item, st } = entry;
      const row = mk('div', 'stp-item' + (i === hi ? ' on' : '') + (st.active ? ' is-active' : '') + (!st.can && !st.active ? ' is-dis' : ''));
      row.id = 'stp-' + i;
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', i === hi ? 'true' : 'false');
      row.dataset.styleId = item.id;

      const tick = mk('span', 'stp-tick', st.active ? '✓' : '');
      tick.setAttribute('aria-hidden', 'true');

      const name = mk('span', 'stp-name', item.name);
      const tex = mk('code', 'stp-tex', item.latex);
      const badge = mk('span', 'stp-cat', st.active ? 'Active' : item.cat);

      row.append(tick, name, tex, badge);
      row.addEventListener('mousedown', (e) => e.preventDefault());
      row.addEventListener('click', () => applyChoice(entry));
      list.append(row);
    });

    if (!rows.length) {
      list.append(mk('div', 'stp-none', 'No matching style or environment.'));
    }

    if (rows[hi]) {
      inp.setAttribute('aria-activedescendant', 'stp-' + hi);
      const el = list.children[hi];
      if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
    } else {
      inp.removeAttribute('aria-activedescendant');
    }

    live.textContent = rows.length + ' style' + (rows.length === 1 ? '' : 's');
  };

  inp.addEventListener('input', () => { hi = 0; draw(); });
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (rows.length) { hi = (hi + 1) % rows.length; draw(); }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (rows.length) { hi = (hi - 1 + rows.length) % rows.length; draw(); }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (rows[hi]) applyChoice(rows[hi]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      app.closePop(false);
    }
  });

  app.positionPop();
  draw();
  inp.focus();
}
