// Keyboard Shortcuts Cheat Sheet (power-user wave 5): every key the command registry binds, read
// from the registry each time it opens (so it never drifts from the keys that work), grouped by
// what the command is for, with the keys as this computer writes them (Ctrl or Cmd, Alt or
// Option), a live filter over names and keys, and the prefix modes of the Search box (Alt+Q).
// Ctrl+Alt+/ opens it; Esc closes it and puts the caret back on the page (the popover's own
// return, pop.returnCaret).

import { commands, command } from '../commands.js';
import { chordsOf, keyLabel, macUA } from '../keys.js';
import { mk } from './dom.js';

export const GROUPS = ['Navigation', 'Editing', 'Math & Equations', 'Citations & References', 'View & Panes', 'File & Project'];

const NAV = /^(go-|find|replace|navigation|outline|next-|previous-|jump-|quick-switch|shortcuts-sheet|search$|bookmark|select|extend-|shrink-sel|copy-label)/;
const MATH = /(equation|formula|math|symbol|accent|frac|sqrt)/;
const REFS = /(cite|citation|ref|label|bib|toc|footnote|endnote|index|caption|cross)/;
const VIEW = /(view|zoom|pane|ribbon|source|latex-mode|focus|read-|dark|ruler|marks|theme|draft|preview|layout-mode|split|nav)/;
const FILE = /^(file|new|open|save|print|download|export|share|recent|close|git|project|pdf|word|import|qat|help|options|settings)/;

export function groupOf(c) {
  const id = c.id || '', tab = c.tab || '', name = (c.name || '').toLowerCase(), all = id + ' ' + name;
  if (tab === 'references' || REFS.test(all)) return 'Citations & References';
  if (NAV.test(id) && !MATH.test(id)) return 'Navigation';
  if (MATH.test(all) || (tab === 'insert' && /equation/.test(c.group || ''))) return 'Math & Equations';
  if (id === 'print-layout') return 'View & Panes';
  if (tab === 'file' || FILE.test(id)) return 'File & Project';
  if (tab === 'view' || VIEW.test(id)) return 'View & Panes';
  return 'Editing';
}

// [{ group, rows: [{ id, name, keys: [labels] }] }], in GROUPS order, commands without keys left out
export function shortcutRows(mac = macUA()) {
  const by = new Map(GROUPS.map((g) => [g, []]));
  const seen = new Set();
  for (const c of commands()) {
    if (c.searchable === false && !c.keys && !c.keysElsewhere) continue;
    const keys = chordsOf(c, mac);
    if (!keys.length || seen.has(c.id)) continue;
    seen.add(c.id);
    by.get(groupOf(c)).push({ id: c.id, name: c.name, keys: keys.map((k) => keyLabel(k, mac)) });
  }
  return GROUPS.map((g) => ({ group: g, rows: by.get(g).sort((a, b) => a.name.localeCompare(b.name)) })).filter((g) => g.rows.length);
}

export const PREFIX_MODES = [
  ['#', 'Headings: jump to a heading by its words'],
  ['@', 'Citations: Enter inserts the citation, Shift+Enter jumps to its .bib or \\bibitem'],
  [':', 'Page: :12 jumps to page 12'],
  [':L', 'Source line: :L120 jumps to line 120'],
  ['>', 'Commands: search every command by name'],
];

export function openShortcutsSheet(app) {
  const mac = macUA();
  const back = app.caretNow();
  const p = app.makePop(null, 'pop-ks', 'Keyboard Shortcuts Cheat Sheet');
  const W = Math.min(620, window.innerWidth - 16);
  app.pop.rect = { left: (window.innerWidth - W) / 2, right: (window.innerWidth + W) / 2, top: 60, bottom: 60, width: W, height: 0 };
  const kept = back && !back.ghost && back.f != null ? (back.collapsed ? { f: back.f, p: back.a, bias: 1 } : { f: back.f, p: back.a, selA: back.a, selB: back.b }) : null;
  app.pop.returnCaret = kept;
  const inp = mk('input');
  inp.type = 'search'; inp.id = 'ks-q'; inp.placeholder = 'Filter by command or key'; inp.autocomplete = 'off'; inp.spellcheck = false;
  inp.setAttribute('aria-label', 'Filter keyboard shortcuts');
  const body = mk('div', 'ks-body');
  body.id = 'ks-body';
  // Help's own Keyboard shortcuts list (Alt+Shift+K, by tab) stays as it is: a button here opens it
  const helpRow = mk('div', 'ks-help');
  const helpBtn = mk('button', 'btn sm', 'Keyboard shortcuts by tab');
  helpBtn.type = 'button'; helpBtn.id = 'ks-help-keys';
  const hk = command('help-keys');
  const hkKey = hk ? chordsOf(hk, mac).map((k) => keyLabel(k, mac))[0] : '';
  helpBtn.title = 'The list Help shows, by tab' + (hkKey ? ' (' + hkKey + ')' : '');
  helpBtn.addEventListener('click', () => { app.closePop(true); app.runCommand('help-keys'); });
  helpRow.append(helpBtn);
  const live = mk('div', 'sr');
  live.setAttribute('role', 'status'); live.setAttribute('aria-live', 'polite');
  p.append(inp, body, helpRow, live);
  const all = shortcutRows(mac);
  const searchKey = keyLabel(mac ? 'Control+Alt+Q' : 'Alt+Q', mac);
  const draw = () => {
    const q = inp.value.trim().toLowerCase();
    const hit = (s) => !q || s.toLowerCase().includes(q);
    body.replaceChildren();
    let n = 0;
    for (const g of all) {
      const rows = g.rows.filter((r) => hit(r.name) || r.keys.some(hit) || hit(g.group));
      if (!rows.length) continue;
      const sec = mk('section', 'ks-sec');
      sec.append(mk('h3', 'ks-h', g.group));
      const dl = mk('dl', 'ks-list');
      for (const r of rows) {
        const dt = mk('dt', 'ks-n', r.name);
        const dd = mk('dd', 'ks-k');
        r.keys.forEach((k, i) => { if (i) dd.append(mk('span', 'ks-or', 'or')); dd.append(mk('kbd', 'ks-key', k)); });
        dt.dataset.id = r.id;
        dl.append(dt, dd);
        n++;
      }
      sec.append(dl);
      body.append(sec);
    }
    const modes = PREFIX_MODES.filter(([k, t]) => hit(k + ' ' + t) || hit('search prefix'));
    if (modes.length) {
      const sec = mk('section', 'ks-sec ks-modes');
      sec.append(mk('h3', 'ks-h', 'Search box prefix modes (' + searchKey + ')'));
      const dl = mk('dl', 'ks-list');
      for (const [k, t] of modes) { dl.append(mk('dt', 'ks-n', t), mk('dd', 'ks-k', '')); dl.lastChild.append(mk('kbd', 'ks-key', k)); }
      sec.append(dl);
      body.append(sec);
    }
    if (!n && !modes.length) body.append(mk('div', 'ks-none', 'No shortcut matches "' + inp.value.trim() + '".'));
    live.textContent = n === 1 ? '1 shortcut' : n + ' shortcuts';
  };
  inp.addEventListener('input', draw);
  p.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      app.closePop(true);
      if (kept && app.files.get(kept.f) != null) { app.restoreCaret(kept, true); app.scrollToCaret(); }
      else app.root.focus({ preventScroll: true });
    }
  });
  draw();
  app.positionPop();
  inp.focus();
  return true;
}
