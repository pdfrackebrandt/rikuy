// The ribbon, as Word's: a row of tabs (the tablist "Ribbon": File, Home, Insert, Design,
// Layout, References, Review, View, Help, then the contextual tabs while their object has the
// caret), and under it the open tab's panel, one toolbar named after the tab, its groups in
// order. Every control is drawn from the command registry (src/commands.js) and the order of
// src/ribbon/order.js: a group shows once a command is in it, a tab once a group of it shows.
// The Download group stays at the row's right end in every tab (one element, moved into the
// open panel's toolbar). Only the open tab's panel is in the accessibility tree, so a command
// that has a copy on another tab (Picture on Home and Insert) has its name once there.
//
// As the window narrows the open tab's row gives way as Home's always has: the Styles gallery
// shows fewer tiles, the Download label goes, the buttons' names go, the style list takes the
// gallery's place; then, generalised, groups fold into one button each, named after the group,
// that opens a menu of the same commands by the same names (the lowest rank first; ribbonFit has
// the rule). Below 861 px the tabs are a list, "Ribbon tab", at the start of the row, which on a
// phone scrolls sideways.
//
// The toolbar has one tab stop, the control the arrows last reached; the tabs have one more (the
// open tab), and the arrows move between them. Ctrl+F1 folds the ribbon to its tabs and back.

import { TABS, tabById, CONTEXTS, KEYTIPS } from './order.js';
import { planSync, planRove, planPack, planTwoLines, planFit, planFoldSets } from './paint.js';
import { keyTitle, firstKey, macUA, setKeyOverrides } from '../keys.js';

// the shortcut in the tooltip, as this computer has it (src/keys.js keyTitle)
const tipTitle = (c, p) => keyTitle(c, p.name, macUA());

import { LAUNCH, CHECKS, TIPS, groupLayout } from './layout.js';
import { commands, command, inGroup, places, enabled, pressed, installers } from '../commands.js';
import { $, mk, store, PREFS, setAttr, setProp } from '../ui/dom.js';
import { openMenu, splitButton, CARET } from '../ui/kit.js';
import { measureTiles, installGallery } from '../ui/gallery.js';
import { gridIcons } from '../ui/icongrid.js';
import { styOfEl } from '../editor.js';
import { enclosing } from '../wrap.js';

const SVG = (paths) => '<svg viewBox="0 0 20 20" aria-hidden="true">' + paths + '</svg>';
// A name as the ribbon shows it, in Word's title case (C11: one capitalisation for every button's
// and group's name): each word's first letter capital but the small words after the first; a
// word written with a capital already, LaTeX or AI, as it is. The accessible name stays the
// command's own (the same words: WCAG's label in name reads them without their case).
const SMALL = new Set(['a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'from', 'in', 'into', 'of', 'on', 'or', 'per', 'the', 'to', 'vs', 'with']);
export const titleCase = (s) => String(s).split(' ').map((w, i) => (i > 0 && SMALL.has(w.toLowerCase())) || !/^[a-z]/.test(w) ? w : w[0].toUpperCase() + w.slice(1)).join(' ');

// What kind of control each one of the ribbon, the title bar and the status bar is (data-kind):
// one height, type, spacing and corner per kind, which test/consistency.py measures in one pass.
// The kind is what the layout asks for (a large button stays "large" in a group drawn small).
function kindOf(e, scope) {
  if (e.matches('.sep')) return 'separator';
  if (e.matches('.rb-glab, .rb-cap')) return 'group-label';
  if (e.matches('.rb-tab')) return 'tab';
  if (e.matches('input, select') || e.closest('.fbx, .pf, .pf-field, .nf')) return 'field';
  if (e.closest('.rb-gal') || e.matches('.rb-tile, .rb-sb')) return 'gallery';
  if (scope === 'bar') return e.matches('.undo-x') ? 'split-arrow' : e.matches('.icon') ? 'title-icon' : 'title-button';
  if (scope === 'status') return 'status';
  if (e.matches('.rb-gbtn')) return 'group';
  if (e.matches('.rb-launch')) return 'launcher';
  if (e.matches('.rb-x')) return 'split-arrow';
  const s = (e.closest('.rb-split') || e).dataset.size;
  if (s === 'L' || e.dataset.cmd === 'paste') return 'large';
  if (s === 'T') return 'tile';
  if (s === 'I') return 'icon';
  if (s === 'S') return 'small';
  return e.querySelector(':scope > span:not(.sr), :scope > .rb-bl') ? 'small' : 'icon';
}
export function tagKinds(root, scope) {
  if (!root) return;
  for (const e of root.querySelectorAll('button, input, select, .sep, .rb-glab, .rb-cap')) if (!e.dataset.kind) e.dataset.kind = kindOf(e, scope);
}

// A group's commands in Word's order where src/ribbon/layout.js lays the group out (those it does
// not list after them, small), each with its line l; else in the registry's order
function laidOut(tab, group) {
  const items = inGroup(tab, group), lines = groupLayout(tab, group);
  if (!lines) return items;
  const out = [];
  let brk = false;
  for (const l of lines) {
    if (l.brk) { brk = true; continue; }
    const x = items.find((y) => y.c.id === l.id);
    if (x) { out.push({ ...x, l: brk ? { ...l, brk } : l }); brk = false; }
  }
  for (const x of items) if (!out.some((y) => y.c.id === x.c.id)) out.push({ ...x, l: { id: x.c.id, size: 'S', tip: null, shown: null } });
  return out;
}
// The columns a laid out group's controls take: a large one (or a tile) a column of its own, small
// ones three to a column, '|' a new column. Small (sm and nm, the large ones small too), a run of
// Word's small ones stays together, Previous over Next: where it would not fit in what is left of
// a column it starts the next (smallBreak marks it, for the style sheet).
const isBig = (l) => l.size === 'L' || l.size === 'T';
function packed(items, small) {
  const p = planPack(items.map(({ l }) => ({ big: isBig(l), brk: !!l.brk })), small);
  return { n: p.n, brk: new Set(p.brk) };
}
const columns = (items, small) => packed(items, small).n;
// A large button's name over two lines, as Word breaks them: at the space that leaves the longer
// line shortest ("Table of" over "Contents")
function twoLines(t) {
  const i = planTwoLines(t);
  return i < 0 ? [t] : [t.slice(0, i), t.slice(i + 1)];
}
// a control the toolbar's arrows skip: disabled, or a tile that cannot apply here
const isOff = (x) => x.disabled || x.getAttribute('aria-disabled') === 'true';
const wideScreen = () => !window.matchMedia || window.matchMedia('(min-width: 861px)').matches;
// where a laid out group has Word's layout (src/app.css): a wide window with a mouse (a touch
// screen keeps its row of 44 px targets)
const wideLay = () => !window.matchMedia || window.matchMedia('(min-width: 900px) and (pointer: fine)').matches;
// where groups fold to fit the row (on a phone's width the row scrolls instead)
// (a touch screen from 900 px: the groups that fold are chosen by what they leave, ribbonFit; a mouse's row, and a phone's, fold by rank)
// a touch screen shows the open tab's panel scrolling beside Download (app.css)
// Download's toolbar: its own parent, or, beside the panel on a touch screen,
// the open panel's toolbar (placeDownload)
const dlToolbar = (dl) => dl.parentElement && dl.parentElement.classList.contains('rb-tb') ? dl.parentElement : dl.parentElement && dl.parentElement.querySelector(':scope > .rb-tb');
// On a touch screen Download stands beside the open panel, a child of the panel
// after its toolbar, so the toolbar's clip (clipRibbonEdge) does not clip it; File keeps it in its toolbar.
function placeDownload() {
  const dl = document.querySelector('#ribbon .rb-dl');
  if (!dl) return;
  const open = [...document.querySelectorAll('#ribbon .rb-panel')].find((p) => !p.hidden);
  if (!open) return;
  const tb = open.querySelector(':scope > .rb-tb');
  if (!tb) return;
  if (besideDownload() && open.id !== 'rp-file') { if (dl.parentElement !== open) open.append(dl); }
  else if (dl.parentElement !== tb) tb.append(dl);
}
const besideDownload = () => !!window.matchMedia && window.matchMedia('(pointer: coarse)').matches && !document.body.classList.contains('file-open');
const smartFolds = () => !!window.matchMedia && window.matchMedia('(min-width: 900px) and (pointer: coarse)').matches;
const foldsGroups = () => !window.matchMedia || window.matchMedia('(min-width: 521px)').matches;

export const tabs = {
  // The tabs, panels, groups and controls, from the registry. The controls written in the
  // template (the gallery, the style list, the downloads) are moved in, never made again.
  ribbonBuild() {
    const rb = $('#ribbon'), list = $('#rb-tabs'), sel = $('#rb-tabsel'), dl = $('.rb-dl');
    if (!rb || !list) return;
    const hold = document.createDocumentFragment(), made = new Map();
    hold.append(dl);
    for (const c of commands()) if (c.kind === 'custom' && c.render) { const e = c.render(this); if (e) { made.set(c.id, e); hold.append(e); } }
    for (const p of rb.querySelectorAll('.rb-panel')) p.remove();
    list.replaceChildren();
    sel.replaceChildren();
    this.rbTabs = [];
    for (const T of TABS) {
      const groups = [];
      for (const g of T.groups) {
        const items = laidOut(T.id, g.id).filter(({ c }) => !c.static || c.kind === 'custom');
        if (items.length) groups.push({ g, items });
      }
      if (!groups.length) continue;
      const tab = mk('button', 'rb-tab' + (T.ctx ? ' ctx' : ''), T.name);
      tab.type = 'button'; tab.id = 'rt-' + T.id; tab.dataset.tab = T.id;
      tab.setAttribute('role', 'tab'); tab.setAttribute('aria-selected', 'false'); tab.setAttribute('aria-controls', 'rp-' + T.id); tab.tabIndex = -1;
      // the name stays the tab's own. The KeyTip letter is not text in the button: tests and the
      // accessible name read that text, and on a phone the hidden tab row would rename the panel.
      tab.setAttribute('aria-label', T.name);
      if (KEYTIPS[T.id]) { const tip = mk('span', 'rb-ktip'); tip.dataset.k = KEYTIPS[T.id]; tip.setAttribute('aria-hidden', 'true'); tab.append(tip); }
      list.append(tab);
      const opt = new Option(T.name, T.id);
      sel.add(opt);
      // (a contextual tab, and its place in a narrow window's list, wait for their object)
      if (T.ctx) tab.hidden = opt.hidden = opt.disabled = true;
      const panel = mk('div', 'rb-panel');
      panel.id = 'rp-' + T.id; panel.dataset.tab = T.id; panel.hidden = true;
      panel.setAttribute('role', 'tabpanel'); panel.setAttribute('aria-labelledby', tab.id);
      const tb = mk('div', 'rb-tb');
      tb.setAttribute('role', 'toolbar'); tb.setAttribute('aria-label', T.name);
      groups.forEach(({ g, items }, k) => {
        if (k) tb.append(mk('span', 'sep'));
        const box = mk('div', 'rb-grp');
        box.dataset.group = g.id; box.dataset.rank = g.rank;
        if (g.spare) box.dataset.spare = '1';
        // a group by its name, as Word's are; not where a control in it has that name already (the
        // Styles gallery is the group "Styles")
        if (!items.some(({ c }) => c.role === 'group' && c.name === g.name)) { box.setAttribute('role', 'group'); box.setAttribute('aria-label', g.name); }
        // the button the group folds into: its name, and a menu of its commands
        const gb = mk('button', 'btn ghost rb-gbtn');
        gb.type = 'button'; gb.id = 'rg-' + T.id + '-' + g.id;
        gb.setAttribute('aria-label', g.name); gb.title = g.name + ': show the group\'s commands in a menu'; gb.setAttribute('aria-haspopup', 'menu'); gb.setAttribute('aria-expanded', 'false');
        // (its first command's icon, which it shows folded: see ribbonFit)
        const first = items.find(({ c }) => c.icon);
        if (first) gb.insertAdjacentHTML('beforeend', SVG(first.c.icon).replace('<svg ', '<svg class="rb-gico" '));
        gb.append(mk('span', '', titleCase(g.name)));
        gb.insertAdjacentHTML('beforeend', SVG(CARET));
        gb.addEventListener('click', () => this.openGroupMenu(T.id, g, gb));
        box.append(gb);
        // the corner arrow. On the Styles gallery it follows the tiles, so ArrowLeft from the
        // first tile still leaves the group. On the others it leads, so ArrowLeft into the
        // group still lands on the group's last command.
        const launch = LAUNCH[T.id + '/' + g.id];
        const launchBtn = () => {
          if (!launch) return null;
          const cmd = command(launch[0]);
          if (!cmd || !cmd.run) return null;
          const b = mk('button', 'rb-launch');
          b.type = 'button'; b.id = 'rl-' + T.id + '-' + g.id; b.dataset.cmd = cmd.id;
          b.setAttribute('aria-label', launch[1]); b.title = cmd.title || launch[1];
          b.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M2.2 7.8 7.8 2.2M4.2 2.2h3.6V5.8"/></svg>');
          b.addEventListener('click', () => this.runCommand(cmd.id));
          return b;
        };
        const gallery = T.id === 'home' && g.id === 'styles';
        // (a laid out group, Word's: each control's size, and the columns it takes with its names
        // and without them, so the group's name below spans them all; see src/ribbon/layout.js)
        const lay = items.some((x) => x.l);
        // Where the corner arrow's command is a button of the group too (Page setup, Footnote and
        // Endnote, Size and Position), that button is the arrow, with a mouse from 900 px: one
        // control, not an arrow and an icon beside it that do the same. Elsewhere it is the button.
        // (it keeps its place among them, for the narrower row)
        const own = launch ? items.find((x) => x.c.id === launch[0] && x.p.main) : null;
        if (!own && !gallery) { const b = launchBtn(); if (b) box.append(b); }
        const flow = own ? items.filter((x) => x !== own) : items;
        if (lay) {
          box.classList.add('lay');
          if (CHECKS.has(T.id + '/' + g.id)) box.classList.add('lay-check');
          box.style.setProperty('--c', columns(flow, false));
          box.style.setProperty('--cf', columns(flow, true));
        }
        const smallBreak = lay ? packed(flow, true).brk : new Set();
        for (const x of items) {
          const { c, p, l } = x;
          if (x === own) {
            const e = this.makeControl(c, p, null);
            e.classList.add('rb-launch-c');
            e.insertAdjacentHTML('beforeend', '<svg class="rb-larrow" viewBox="0 0 10 10" aria-hidden="true"><path d="M2.2 7.8 7.8 2.2M4.2 2.2h3.6V5.8"/></svg>');
            box.append(e);
            continue;
          }
          const e = c.kind === 'custom' ? made.get(c.id) : this.makeControl(c, p, l);
          if (!e) continue;
          if (l) { e.dataset.size = l.size; if (l.brk) e.dataset.brk = '1'; if (smallBreak.has(flow.indexOf(x))) e.dataset.sbrk = '1'; }
          box.append(e);
        }
        if (gallery) { const b = launchBtn(); if (b) box.append(b); }
        // the group's name under its controls, as Word's ribbon labels them (the Styles gallery has
        // its own caption: this one names the group where the style list stands in its place).
        // Hidden from the accessibility tree: the group has the name.
        { const lab = mk('span', 'rb-glab', titleCase(g.name)); lab.setAttribute('aria-hidden', 'true'); box.append(lab); }
        tb.append(box);
      });
      tb.append(mk('span', 'grow'));
      panel.append(tb);
      rb.insertBefore(panel, $('#picinput'));
      this.rbTabs.push(T.id);
    }
    // the downloads wait in the first panel until a tab is chosen
    rb.querySelector('.rb-tb').append(dl);
    tagKinds(rb, 'ribbon'); tagKinds($('#rb-top'), 'ribbon'); tagKinds($('#bar'), 'bar'); tagKinds($('#status'), 'status');
    // (every icon of the bar, the tab row and the status bar on the grid of its pixels; the
    // ribbon's as each tab is shown and fitted, ribbonFit)
    gridIcons($('#bar')); gridIcons($('#rb-top')); gridIcons($('#status'));
    this.rbBuilt = true;
    const want = this.rbTabs.includes(this.rbTab) ? this.rbTab : 'home';
    this.rbTab = null;
    this.selectTab(want);
  },

  // a command's control: a button (with its icon, glyph and label), a toggle, a split button. l:
  // its line of a laid out group (src/ribbon/layout.js), which may show a shorter name, give a
  // name to a button that had its icon alone (shown from 900 px only, so a narrower row is as it
  // was), and break a large button's name over two lines with a menu's arrow after it.
  makeControl(c, p, l) {
    const label = c.label ? (p.main ? c.label : p.name) : null;
    const b = mk('button', 'btn ghost' + (label ? '' : ' icon'));
    b.type = 'button'; b.id = p.el; b.dataset.cmd = c.id;
    b.setAttribute('aria-label', p.name);
    b.title = tipTitle(c, p);
    if (c.kind === 'toggle') b.setAttribute('aria-pressed', 'false');
    if (c.icon) b.insertAdjacentHTML('beforeend', SVG(c.icon));
    else if (c.glyph) b.insertAdjacentHTML('beforeend', c.glyph);
    const shown0 = l && l.size !== 'I' && l.size !== 'T' ? l.shown || label || p.name : label;
    const shown = shown0 && titleCase(shown0);
    if (!shown) b.append(mk('span', 'sr', p.name));
    else if (!l) b.append(mk('span', '', shown));
    else {
      // (a name the command had none of stays out of a narrow row: rb-xl)
      if (!label) b.append(mk('span', 'sr', p.name));
      const bl = mk('span', 'rb-bl' + (label ? '' : ' rb-xl'));
      const lines = l.size === 'L' ? twoLines(shown) : [shown];
      lines.forEach((t, k) => { if (k) bl.append(' '); bl.append(mk('span', 'rb-ln', t)); });
      // a menu's arrow: after the name, or under it where the name is one line (a large button)
      if (c.kind === 'menu') (lines.length > 1 ? bl.lastChild : bl).insertAdjacentHTML('beforeend', SVG(CARET).replace('<svg ', '<svg class="rb-car" '));
      b.append(bl);
    }
    if (c.kind === 'menu') { b.setAttribute('aria-haspopup', 'menu'); b.setAttribute('aria-expanded', 'false'); }
    // (a button that opens a dialog of its own says so, and whether it is open)
    if (c.popup) { b.setAttribute('aria-haspopup', c.popup); b.setAttribute('aria-expanded', 'false'); }
    if (c.kind === 'split') {
      const box = splitButton(this, b, p.name, () => this.commandMenu(c));
      // A large split button as Word's: its icon above runs it, its name and arrow below open the
      // menu. The name below is drawn in the arrow's part, which is named "<name> options", so
      // what it shows is in its name; the button keeps its own (hidden there) for a smaller row.
      if (l && l.size === 'L' && shown) {
        const x = box.lastChild, bl = mk('span', 'rb-bl rb-xname'), lines = twoLines(shown);
        lines.forEach((t, k) => { if (k) bl.append(' '); bl.append(mk('span', 'rb-ln', t)); });
        (lines.length > 1 ? bl.lastChild : bl).insertAdjacentHTML('beforeend', SVG(CARET).replace('<svg ', '<svg class="rb-car" '));
        bl.setAttribute('aria-hidden', 'true');
        x.append(bl);
      }
      return box;
    }
    return b;
  },

  // the items of a command's own menu (a split button's arrow, a menu button)
  commandMenu(c) {
    const at = this.ribbonAt();
    return (c.menuItems ? c.menuItems(this, at) : []).map((it) => it && { ...it, run: it.run || (it.command ? () => this.runCommand(it.command, it.args) : null) });
  },

  // A folded group's menu: its commands by their names, each as its button would act
  openGroupMenu(tab, g, gb) {
    const at = this.ribbonAt();
    if (at) at.memo = {};
    const items = [];
    for (const { c, p } of laidOut(tab, g.id).filter(({ c }) => c.run && c.searchable !== false)) {
      const on = pressed(this, c, at);
      items.push({ name: p.name, title: c.title, keys: firstKey(c, macUA()), checked: on === null ? undefined : on, radio: !!c.static, disabled: !enabled(this, c, at), run: () => { this.ribbonBack(); this.runCommand(c.id); } });
      // (a split button's other choices too, as Word's folded group lists them: Find's Advanced
      // Find and Go To)
      if (c.kind === 'split') for (const it of this.commandMenu(c)) if (it && it.name !== p.name && it.command !== c.id) items.push({ ...it, run: () => { this.ribbonBack(); if (it.run) it.run(); } });
    }
    openMenu(this, gb, items, { label: g.name });
  },

  // One command run where the caret is, from a button, a key, the search box or a menu: nothing
  // when it cannot run there. The ribbon then shows the new state.
  runCommand(id, args, at, from) {
    // (the font box gives the page's selection back as it loses the focus; a key pressed before
    // that is done must find it on the page, see fbxFlush)
    if (this.fbxFlush && this.fbxFlush() && at !== undefined) at = this.ribbonAt();
    // (a word an input method is composing goes in first, where the command finds it: compFinish)
    if (this.compFinish && this.compFinish() && at) at = this.ribbonAt();
    const c = command(id);
    if (!c || !c.run) return false;
    if (at === undefined) at = this.ribbonAt();
    if (at) at.memo = {};
    if (!enabled(this, c, at)) return false;
    if (at && at.c && at.c.rest) {
      // (no caret on the page and no words kept selected: a character format at a place between
      // words has nothing to take, where Word would set the format of typing that does not come)
      if (at.c.collapsed && c.group === 'font' && !c.static) {
        const t = this.src(at.c.f), w = /[\p{L}\p{N}]/u;
        if (!(w.test(t[at.c.a - 1] || '') && w.test(t[at.c.a] || ''))) return false;
      }
      // (with no caret on the page a command acts at the document's last selection, as Word's: the
      // selection goes there now, and stays)
      this.atRestDo(at, () => {});
    }
    const r = c.run(this, args, at);
    if (r !== false && this.noteRecent) this.noteRecent(id);
    if (c.resync !== false) { if (r && typeof r.then === 'function') r.then(() => this.ribbonSync(), () => this.ribbonSync()); else this.ribbonSync(); }
    return r === undefined ? true : r;
  },

  // whether the caret's words lie in a wrapper of these commands, as the page drew them
  insideStyle(at, names) {
    for (let n = at && at.el; n && n !== this.root; n = n.parentElement) if (n.dataset && n.dataset.y) { const y = styOfEl(n); if (y && names.includes(y.cmd)) return true; }
    // ({\bfseries ...} and {\bf ...} are drawn without a range of their own: the source says)
    return !!(at && at.c && !at.c.ghost && enclosing(this.src(at.c.f), at.c.a, at.c.b, names));
  },

  selectTab(id, focus) {
    if (!this.rbBuilt || !this.rbTabs.includes(id)) return;
    const was = this.rbTab;
    this.rbTab = id;
    const T = tabById(id);
    if (!T.ctx) this.rbTabBefore = id;
    for (const t of $('#rb-tabs').children) { const on = t.dataset.tab === id; t.setAttribute('aria-selected', on ? 'true' : 'false'); t.tabIndex = on ? 0 : -1; t.classList.toggle('on', on); }
    let panel = null;
    for (const p of $('#ribbon').querySelectorAll('.rb-panel')) { p.hidden = p.dataset.tab !== id; if (!p.hidden) panel = p; }
    // the downloads at the end of the open toolbar
    if (panel) panel.querySelector('.rb-tb').append($('.rb-dl'));
    placeDownload();
    $('#rb-tabsel').value = id;
    if (was !== id) { $('#ribbon').scrollLeft = 0; if (panel) { panel.scrollLeft = 0; const tb0 = panel.querySelector(':scope > .rb-tb'); if (tb0) tb0.scrollLeft = 0; } }
    if (focus) $('#rt-' + id).focus();
    document.body.classList.toggle('file-open', id === 'file');
    // (File as a view: where it came from, the caret it leaves, its Back button: src/ui/fileview.js)
    if ((id === 'file') !== (was === 'file') && this.fileViewChanged) this.fileViewChanged(id === 'file', was);
    if (was !== id) { this.ribbonSync(); this.ribbonFit(); }
  },

  // the contextual tabs: shown while their object has the caret; the open one, when its object
  // goes, gives way to the tab that was open before it
  ribbonContexts(at) {
    const nodes = [], ctxTabs = [];
    let activeCtxIdx = -1;
    for (const T of TABS) {
      if (!T.ctx || !this.rbTabs.includes(T.id)) continue;
      let on = false;
      try { on = !!CONTEXTS[T.ctx](this, at); } catch (e) { on = false; }
      const t = $('#rt-' + T.id), o = $('#rb-tabsel').querySelector('option[value="' + T.id + '"]');
      if (this.rbTab === T.id) activeCtxIdx = nodes.length;
      nodes.push({ t, o });
      ctxTabs.push({ currentlyHidden: !!t.hidden, active: on });
    }
    const plan = planSync({ activeCtxIdx, ctxTabs, buttons: [], rove: [] });
    for (let i = 0; i < nodes.length; i++) {
      const { t, o } = nodes[i], p = plan.ctx[i];
      setProp(o, 'hidden', p.optHidden); setProp(o, 'disabled', p.optDisabled);
      if (p.tabChanged) t.hidden = p.tabHidden;
    }
    if (plan.gone) this.selectTab(this.rbTabBefore || 'home');
  },

  // What the ribbon shows for where the caret is now: the contextual tabs, the pressed buttons,
  // those that can do nothing here disabled, the gallery's style
  // soon: called a moment after the caret moved (ribbonSoon); while keys are typed the closed tabs'
  // buttons wait for the typing to pause (the open tab's are brought up to date at once, and a tab
  // that opens brings its own, selectTab): all 336 of every tab took 9 ms after each keystroke on
  // dev/bench/long, the open one's 51 a sixth of it. Every other call brings all of them.
  ribbonSync(soon) {
    const rb = $('#ribbon');
    if (!rb || !this.rbBuilt) return;
    const lite = soon === true && this.keyEditAt && performance.now() - this.keyEditAt < 1000;
    clearTimeout(this.rbFullT);
    if (lite) this.rbFullT = setTimeout(() => { this.rbFullT = 0; this.ribbonSync(); }, 1000);
    this.dropEmpty();
    const at = this.ribbonAt();
    if (at) at.memo = {};
    this.ribbonContexts(at);
    const bNodes = [], buttons = [];
    for (const b of rb.querySelectorAll(lite ? '.rb-panel:not([hidden]) button[data-cmd]' : '.rb-panel button[data-cmd]')) {
      const c = command(b.dataset.cmd);
      if (!c || c.static) continue;
      const x = b.nextElementSibling && b.nextElementSibling.classList.contains('rb-x') ? b.nextElementSibling : null;
      bNodes.push({ b, x });
      buttons.push({
        enabled: !!enabled(this, c, at),
        hasSplit: !!x,
        menuWhenOff: !!c.menuWhenOff,
        pressed: pressed(this, c, at),
      });
    }
    const plan = planSync({ activeCtxIdx: -1, ctxTabs: [], buttons, rove: [] });
    for (let i = 0; i < bNodes.length; i++) {
      const { b, x } = bNodes[i], p = plan.buttons[i];
      setProp(b, 'disabled', p.disabled);
      if (x) setProp(x, 'disabled', p.splitDisabled);
      if (p.ariaPressed !== null) setAttr(b, 'aria-pressed', p.ariaPressed);
    }
    for (const c of commands()) if (c.sync) { try { c.sync(this, at); } catch (e) { console.error(e); } }
    // (the title reads every file for a live graph: once for each build of the page, not for each move of the caret)
    if (this.rbModel !== this.model) { this.rbModel = this.model; this.saveTitle(); }
    this.ribbonRove();
  },

  // The open tab's room (see the top of this file), one rule for every tab and width: everything
  // open first, then while the row is longer than the window one step at a time, the cheapest loss
  // first, counted in controls: what takes none (the Download caption; a laid out group's large
  // buttons made small, then its names, see below), then a tile of the Styles gallery at a time,
  // down to three; the three downloads as one Download button; the buttons' names, which stay
  // their accessible names; the style list in the gallery's place; then the
  // groups, the least needed (rank 1, Editing on Home) and then the lowest rank first, of equal
  // ranks the rightmost. A folded group is one button, its first command's icon (or its name where
  // none has one), named after the group, that opens a menu of its commands. Below 861 px the
  // style sheet has the list and takes the names; below 521 px no group folds (a phone's row
  // scrolls). Then the steps are tried back, the last first, each kept undone where the row still
  // fits, so no room is left empty while something is folded. What takes no control goes before
  // any group folds, so a narrower window never shows more controls than a wider one for the names
  // or the tiles having gone (a group folded before them opened again once they had). Only where a
  // later group that takes fewer controls folds and an earlier one opens again for it does it
  // show more: the rank, not the count, says which goes first. Each step is one write and one
  // read. Each tile is as wide as its name, measured once its fonts are drawn.
  ribbonFit() {
    const rb = $('#ribbon');
    if (!rb || !this.rbBuilt) return;
    this.rbFitting = true;
    // (controls the app adds later, an update's button in the bar, take their kind here)
    tagKinds($('#bar'), 'bar'); tagKinds($('#status'), 'status');
    const panel = $('#rp-' + this.rbTab), gw = $('#rb-gw'), gal = !!panel && panel.contains(gw);
    const groups = panel ? [...panel.querySelectorAll('.rb-grp')] : [];
    // (a touch screen: the panel scrolls beside Download, which stands at the
    // ribbon's right edge, so the ribbon itself never scrolls and its scrollWidth says nothing;
    // the row's length is the last group's right edge and Download's width, as foldSets measures it)
    placeDownload();
    const beside = besideDownload();
    const dlNow = rb.querySelector('.rb-dl');
    const rowLength = () => {
      const tb = dlNow && dlToolbar(dlNow);
      const kids = tb ? [...tb.children].filter((x) => x !== dlNow && x.offsetParent) : [];
      let e = 0;
      for (const x of kids) e = Math.max(e, x.getBoundingClientRect().right);
      const sc = panel && (panel.querySelector(':scope > .rb-tb') || panel).scrollLeft || 0;
      return e + sc - rb.getBoundingClientRect().left + (dlNow && dlNow.offsetParent ? dlNow.offsetWidth : 0);
    };
    const rowWidth = () => beside ? Math.max(rb.scrollWidth, rowLength()) : rb.scrollWidth;
    const fits = () => rowWidth() <= rb.clientWidth + 1;
    const tiles = (n) => { if (gal && n !== this.rbTiles) { this.rbTiles = n; this.rbFollow = true; this.paintGallery(); } };
    const flag = (c) => ({ do: () => rb.classList.add(c), undo: () => rb.classList.remove(c) });
    for (const g of groups) g.classList.remove('folded', 'ico', 'sm', 'nm');
    rb.classList.remove('rb-narrow', 'rb-fold', 'rb-nolab', 'rb-dl1');
    // (a phone's width has the list whatever the room: the style sheet hides the gallery there)
    const wide = gal ? getComputedStyle(gw).display !== 'none' : wideScreen();
    rb.classList.toggle('rb-narrow', !wide);
    // (once: again only where the fonts came since, or the ribbon was folded to its tabs and had no width)
    if (gal && wide && !(this.rbW && this.rbW.p > 0)) measureTiles(this);
    if (gal) { tiles(6); this.paintGallery(); }
    // (a spare group first, as one step each: its commands have a tab of their own)
    const fold = (g) => ({ do: () => g.classList.add('folded', ...(g.querySelector('.rb-gico') ? ['ico'] : [])), undo: () => g.classList.remove('folded', 'ico') });
    // (Home's spare Insert comes back only with the Styles gallery: opened beside the style list, it
    // showed more controls than a row a little wider, with the gallery and Insert folded)
    const spareFold = (g) => ({ ...fold(g), spare: true });
    const small = (g) => ({ chain: 'names', do: () => { const w = g.offsetWidth; g.classList.add('sm'); if (g.offsetWidth >= w) g.classList.remove('sm'); }, undo: () => g.classList.remove('sm') });
    const bare = (g) => ({ chain: 'names', do: () => g.classList.add('nm'), undo: () => g.classList.remove('nm') });
    const fitSpec = groups.map((g) => ({
      rank: +g.dataset.rank || 0,
      spare: !!g.dataset.spare,
      lay: g.classList.contains('lay'),
      itemCount: g.querySelectorAll(':scope > [data-size]').length,
    }));
    const fp = planFit(fitSpec, { gal, wide, wideLay: wideLay(), foldsGroups: foldsGroups() });
    const steps = fp.steps.map((st) => {
      if (st.kind === 'spareFold') return spareFold(groups[st.arg]);
      if (st.kind === 'small') return small(groups[st.arg]);
      if (st.kind === 'bare') return bare(groups[st.arg]);
      if (st.kind === 'tiles') return { do: () => tiles(st.arg), undo: () => tiles(st.arg + 1), chain: st.chain };
      const fl = flag(st.kind);
      return st.chain ? { ...fl, chain: st.chain } : fl;
    });
    const order = fp.order.map((i) => groups[i]);
    let k = 0;
    while (k < steps.length && !fits()) steps[k++].do();
    const held = new Set();
    // (the steps given back, the last first, each kept where the row still fits)
    const giveBack = () => {
      held.clear();
      for (let i = k - 1; i >= 0; i--) {
        const st = steps[i];
        if (st.chain && held.has(st.chain)) continue;
        if (st.spare && gal && rb.classList.contains('rb-narrow')) continue;
        st.undo();
        if (!fits()) { st.do(); if (st.chain) held.add(st.chain); }
      }
    };
    // (the names and the tiles gone and the row still too long: the groups fold. Those that leave
    // the most controls and names, counting what is given back after them, in the end; the rank
    // only breaks a tie. The fold of the lowest rank first showed fewer controls in a wider
    // window where that group was the wider one: Font open and Paragraph folded at 1676 px,
    // Paragraph open and Font folded at 1664, on a touch screen)
    // (a set folded, then the rank's for any room still missing after the widths were measured one
    // group at a time, then each fold taken back that the row has room to spare for)
    const foldAll = (set, plain) => {
      const applied = [];
      for (const g of set) { fold(g).do(); applied.push(g); }
      for (const g of order) {
        if (fits()) break;
        if (g.classList.contains('folded')) continue;
        const w = rowWidth();
        fold(g).do();
        if (!plain && rowWidth() >= w) fold(g).undo(); else applied.push(g);
      }
      for (let i = applied.length - 1; i >= 0; i--) { fold(applied[i]).undo(); if (!fits()) fold(applied[i]).do(); }
      giveBack();
    };
    if (!fits() && order.length && !smartFolds()) foldAll([], true);
    else if (!fits() && order.length) {
      const sets = this.foldSets(order, rb, gal ? $('#rb-gallery') : null, fold);
      const mark = () => ({ rb: rb.className, gs: groups.map((g) => g.className), tiles: this.rbTiles });
      const back = (m) => { rb.className = m.rb; groups.forEach((g, i) => { g.className = m.gs[i]; }); tiles(m.tiles); };
      const count = () => {
        let c = 0, n = 0;
        const gl = gal ? $('#rb-gallery') : null;
        for (const x of rb.querySelectorAll('.rb-panel:not([hidden]) :is(button, select, input), .rb-dl :is(button, select, input)')) if (x.offsetParent && (!gl || !gl.contains(x) || x.dataset.style)) c++;
        for (const x of rb.querySelectorAll('.rb-grp .btn:not(.rb-gbtn) > span:not(.sr), .rb-grp .btn > .rb-bl')) if (x.offsetParent && x.getClientRects().length) n++;
        return { c, n };
      };
      const m0 = mark();
      let best = null;
      if (sets.length > 1) for (const set of sets) {
        foldAll(set);
        if (fits()) {
          const sc = count(), kf = groups.filter((g) => g.classList.contains('folded')).length, at = groups.reduce((a, g) => a + (g.classList.contains('folded') ? order.indexOf(g) : 0), 0);
          if (!best || sc.c > best.c || (sc.c === best.c && (sc.n > best.n || (sc.n === best.n && (kf < best.kf || (kf === best.kf && at < best.at)))))) best = { ...sc, kf, at, set };
        }
        back(m0);
      }
      foldAll(best ? best.set : sets[0] || []);
    } else giveBack();
    // (from 900 px, where a laid out group can lose its names (nm) and the row its names (rb-fold):
    // giving back stops at the first step of the names that does not fit and keeps the earlier ones,
    // so a group's labels stayed hidden with room left for them. Where the fit hid names, every way
    // of sharing them among the laid out groups (and the row) is tried, and the one that fits with
    // the most names on buttons is kept. The fit's own choice stays where none shows more, so the
    // ranks still decide between states with as many names. Folded groups stay as they are)
    if (panel && innerWidth >= 900) {
      const lay = groups.filter((g) => g.classList.contains('lay') && !g.classList.contains('folded'));
      const folded = rb.classList.contains('rb-fold');
      if (lay.some((g) => g.classList.contains('nm')) || folded) {
        const names = () => {
          let n = 0;
          for (const x of panel.querySelectorAll('.rb-grp .btn:not(.rb-gbtn) > span:not(.sr), .rb-grp .btn > .rb-bl')) if (x.offsetParent && x.getClientRects().length) n++;
          return n;
        };
        if (lay.length + 1 <= 12) {
          // (each group is measured twice, with and without its names, so the combinations are
          // compared as numbers: laying the whole row out for every combination took too long)
          const count = (g) => {
            let n = 0;
            for (const x of g.querySelectorAll('.btn:not(.rb-gbtn) > span:not(.sr), .btn > .rb-bl')) if (x.offsetParent && x.getClientRects().length) n++;
            return n;
          };
          // (the row's own length: scrollWidth stops at the window's width)
          const length = () => {
            const tb = dlNow && dlToolbar(dlNow);
            if (!tb) return rb.scrollWidth;
            let e = 0;
            for (const x of tb.children) if (x !== dlNow && x.offsetParent && !x.classList.contains('grow')) e = Math.max(e, x.getBoundingClientRect().right);
            return e + (tb.scrollLeft || 0) - rb.getBoundingClientRect().left + (dlNow && dlNow.offsetParent ? dlNow.offsetWidth : 0);
          };
          const cur = lay.reduce((m, g, i) => m | (g.classList.contains('nm') ? 1 << i : 0), 0);
          const origN = names(), origW = length();
          // (the change in width and in names of each group from named to unnamed)
          const states = lay.map((g) => g.classList.contains('nm'));
          const gain = lay.map((g, i) => {
            const w0 = g.getBoundingClientRect().width, n0 = count(g);
            g.classList.toggle('nm');
            const w1 = g.getBoundingClientRect().width, n1 = count(g);
            g.classList.toggle('nm', states[i]);
            return states[i] ? { w: w0 - w1, n: n0 - n1 } : { w: w1 - w0, n: n1 - n0 };
          });
          let rowGain = { w: 0, n: 0 };
          if (folded) {
            rb.classList.remove('rb-fold');
            rowGain = { w: length() - origW, n: names() - origN };
            rb.classList.add('rb-fold');
          }
          const cand = [];
          for (const row of folded ? [1, 0] : [0]) {
            for (let m = 0; m < (1 << lay.length); m++) {
              let w = origW, n = origN;
              for (let i = 0; i < lay.length; i++) {
                const was = states[i], now = !!(m & (1 << i));
                if (was !== now) { w += now ? gain[i].w : -gain[i].w; n += now ? gain[i].n : -gain[i].n; }
              }
              if (folded && !row) { w += rowGain.w; n += rowGain.n; }
              if (n > origN && w <= rb.clientWidth + 8) {
                const cost = lay.reduce((a, g, i) => a + ((m & (1 << i)) ? (+g.dataset.rank || 0) + 1 : 0), 0);
                cand.push({ m, row, w, n, cost });
              }
            }
          }
          // (the most names first; of as many, the one whose hidden names are of the lowest ranks)
          cand.sort((x, y) => y.n - x.n || x.cost - y.cost || x.w - y.w);
          const show = (m, row) => {
            lay.forEach((g, i) => g.classList.toggle('nm', !!(m & (1 << i))));
            rb.classList.toggle('rb-fold', !!row);
          };
          let done = false;
          for (const c of cand) {
            show(c.m, c.row);
            if (fits() && names() > origN) { done = true; break; }
          }
          if (!done) show(cur, folded ? 1 : 0);
          // (what the estimates missed: any lost names given back where they still fit)
          if (rb.classList.contains('rb-fold')) { rb.classList.remove('rb-fold'); if (!fits()) rb.classList.add('rb-fold'); }
          for (const g of lay) if (g.classList.contains('nm')) {
            g.classList.remove('nm');
            if (!fits()) g.classList.add('nm');
          }
        } else {
          // (a tab with many groups: the lost names given back one group at a time, where they fit)
          if (folded) { rb.classList.remove('rb-fold'); if (!fits()) rb.classList.add('rb-fold'); }
          for (const g of lay) if (g.classList.contains('nm')) {
            g.classList.remove('nm');
            if (!fits()) g.classList.add('nm');
          }
        }
      }
    }
    this.rbFitting = false;
    clipRibbonEdge();
    // (the icons on the grid of the size each is now drawn at: a group made small draws its large
    // icons at 16 px, src/ui/icongrid.js)
    gridIcons(panel); gridIcons(rb.querySelector('.rb-dl')); gridIcons($('#bar'));
    this.ribbonRove();
  },

  // The sets of groups whose folding makes the row fit (ribbonFit), the best few first: the fewest
  // controls lost (the gallery's tiles count, its arrows do not), then the fewest names, then the
  // fewest groups, then the lowest ranks. Each group is measured open and folded, once, the widths
  // adding up in the row; ribbonFit tries the few, with what is given back after each.
  foldSets(order, rb, gal, fold) {
    const stat = (g) => {
      let c = 0, n = 0;
      for (const x of g.querySelectorAll('button, select, input')) if (x.offsetParent && (!gal || !gal.contains(x) || x.dataset.style)) c++;
      for (const x of g.querySelectorAll('.btn:not(.rb-gbtn) > span:not(.sr), .btn > .rb-bl')) if (x.offsetParent && x.getClientRects().length) n++;
      return { c, n };
    };
    // (the row's length, where scrollWidth stops at the window's width: the last group's right edge
    // and the downloads' width, which are sticky at the right, so their own edge says nothing)
    const dl = rb.querySelector('.rb-dl'), tb = dl && dlToolbar(dl);
    const last = tb ? [...tb.children].filter((x) => x !== dl && x.offsetParent) : [];
    const extent = () => { let e = 0; for (const x of last) e = Math.max(e, x.getBoundingClientRect().right); return e + rb.scrollLeft - rb.getBoundingClientRect().left + (dl && dl.offsetParent ? dl.offsetWidth : 0); };
    const E0 = extent(), need = Math.max(rb.scrollWidth, E0) - rb.clientWidth - 1;
    const gs = [];
    for (const g of order) {
      if (!g.offsetParent) continue;
      const open = stat(g), f = fold(g);
      f.do();
      const shut = stat(g), gain = E0 - extent();
      f.undo();
      // (a group that folds to a wider button is not worth a fold)
      if (gain > 0) gs.push({ g, gain, c: open.c - shut.c, n: open.n - shut.n, at: order.indexOf(g) });
    }
    const masks = planFoldSets(gs, need);
    return masks.map((m) => gs.filter((_, i) => m & (1 << i)).map((y) => y.g));
  },

  // one tab stop for the whole toolbar: the control the arrows last reached, or the first that works
  ribbonRove(to) {
    // (of the controls this width shows: a phone has one Download button, a wider screen the three)
    // (and the boxes a toolbar may hold, the font's and the size's)
    // (a closed tab's controls are out of the toolbar's Tab order, as before, found by one query;
    // every control of every tab read and written after each keystroke took 2 to 3 ms)
    const rb = $('#ribbon');
    for (const x of rb.querySelectorAll('.rb-panel[hidden] :is(select, button, input):not([tabindex="-1"])')) x.tabIndex = -1;
    const every = [...rb.querySelectorAll('select, button, input')].filter((x) => { const p = x.closest('.rb-panel'); return !p || !p.hidden; });
    const all = [];
    if (to) this.rbStop = to;
    const spec = every.map((x) => {
      const visible = x.offsetParent !== null;
      if (visible) all.push(x);
      return { visible, off: isOff(x), isStop: x === this.rbStop };
    });
    const curIdx = planRove(spec);
    // (written where it changes only: a written attribute is a style to work out again)
    for (let i = 0; i < every.length; i++) { const x = every[i], v = i === curIdx ? '0' : '-1'; if (x.getAttribute('tabindex') !== v) x.tabIndex = +v; }
    return all;
  },

  // Ctrl+F1: the ribbon folded to its tabs, or shown again (kept for the next visit)
  toggleRibbon(force) {
    // (a narrow window has no tabs to fold to: a setting made there would fold a wide one later)
    if (force === undefined && !wideScreen()) return;
    const on = force ?? !document.body.classList.contains('rb-collapsed');
    document.body.classList.toggle('rb-collapsed', on);
    document.body.classList.remove('rb-peek');
    const b = $('#rb-collapse');
    if (b) { b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.title = (on ? 'Show the ribbon' : 'Collapse the ribbon to its tabs') + ' (Ctrl+F1)'; }
    if (this.prefs && !!this.prefs.ribbon !== on) { this.prefs.ribbon = on; store(PREFS, this.prefs); }
    if (!on) requestAnimationFrame(() => this.ribbonFit());
  },
  // A tab pressed while the ribbon is folded shows it for a moment, as Word does: it folds again
  // when the page is pressed or has the focus back, or after a button of it ran, and the setting
  // stays folded (only Ctrl+F1 and the button change it)
  peekRibbon(on) {
    const b = document.body;
    if (on && !b.classList.contains('rb-collapsed')) return;
    if (b.classList.contains('rb-peek') === on) return;
    b.classList.toggle('rb-peek', on);
    if (on) requestAnimationFrame(() => this.ribbonFit());
  }
};

export function installRibbon(app) {
  const rb = $('#ribbon');
  if (!rb) return;
  // (not while the search box has the focus: the ribbon keeps showing the place on the page)
  // (nor while a box of the ribbon has it, the font's or the size's: typing there is no move on the page)
  app.ribbonSoon = (() => { let t = 0; return () => { clearTimeout(t); t = setTimeout(() => { const a = document.activeElement; if (!(a && (a.id === 'rk-search' || (a.matches && a.matches('#ribbon input'))))) app.ribbonSync(true); }, 60); }; })();
  app.ribbonBuild();
  installGallery(app);
  // A press must not take the caret or the selection off the page: not on a button, and not on
  // a disabled one (which lets the press through to the row, see .rb .btn:disabled), the
  // Download label or the empty part of the row either. Only the lists take the focus.
  rb.addEventListener('mousedown', (e) => { if (!e.target.closest('select, input')) e.preventDefault(); });
  rb.addEventListener('contextmenu', (e) => {
    const b = e.target.closest('button[data-cmd]');
    if (!b || !rb.contains(b) || b.classList.contains('qat-own')) return;
    e.preventDefault();
    const id = b.dataset.cmd, on = app.qatList && app.qatList().includes(id);
    // (Word's menu on a ribbon command: the toolbar, and here the command's own shortcut too)
    openMenu(app, b, [{ name: on ? 'Remove from Quick Access Toolbar' : 'Add to Quick Access Toolbar', title: on ? 'Take it off the Quick Access Toolbar' : 'Put it on the Quick Access Toolbar. Alt and its number run it', run: () => { app.ribbonBack(); if (on) app.qatRemove(id); else app.qatAdd(id); } },
      null,
      { name: 'Customize Quick Access Toolbar…', title: 'The toolbar\'s commands in the order Alt+1 to Alt+9 run them; any command found by its name', run: () => { app.ribbonBack(); app.runCommand('help-qat'); } },
      { name: 'Customize Keyboard…', title: 'Give this command a shortcut of its own, or take one off', run: () => { app.ribbonBack(); app.runCommand('help-custom-keys', { id }); } }], { label: command(id) ? command(id).name : 'Command' });
  });
  rb.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-cmd]');
    // (Enter on a button the arrows reached from the font box, before the box gave the page's
    // selection back: given back now, and the buttons' states read again from it)
    if (b && app.fbxFlush && app.fbxFlush()) app.ribbonSync();
    if (b && !b.disabled && rb.contains(b)) {
      app.runCommand(b.dataset.cmd, null, undefined, b);
      if (!b.hasAttribute('aria-haspopup')) app.peekRibbon(false);
    }
  });
  // a toolbar: arrows move between its controls (in the style list, up and down pick a style)
  rb.addEventListener('keydown', (e) => {
    // Escape on a button of the row goes back to the caret on the page (the lists have their own)
    if (e.key === 'Escape' && e.target.closest('button')) { e.preventDefault(); app.ribbonBack(); return; }
    // a menu button opens its menu with the down arrow too
    if (e.key === 'ArrowDown' && e.target.matches('.rb-gbtn, [data-cmd][aria-haspopup]')) { e.preventDefault(); e.target.click(); return; }
    // (a split button's arrow opened its menu on the down arrow already)
    if (!/^(ArrowLeft|ArrowRight|ArrowUp|ArrowDown|Home|End)$/.test(e.key) || e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented) return;
    // in a box the keys move in its text; past its first or last character they go on to the controls beside it
    const t = e.target;
    if (t.matches && t.matches('input') && (/^(Home|End|ArrowUp|ArrowDown)$/.test(e.key) || t.selectionStart !== t.selectionEnd || (e.key === 'ArrowLeft' ? t.selectionStart > 0 : t.selectionEnd < t.value.length))) return;
    const all = app.ribbonRove().filter((x) => !isOff(x)), i = all.indexOf(document.activeElement);
    if (i < 0) return;
    // In Word's grid (a laid out group, a mouse, 900 px and wider) the arrows move as the eye does:
    // up and down a column, left and right to the control beside it in its row; past the group's
    // edge, to the next group's first control or the last group's last
    const grp = t.closest && t.closest('.rb-grp.lay:not(.folded)');
    const grid = grp && wideLay() && /^Arrow/.test(e.key);
    if (/^(ArrowUp|ArrowDown)$/.test(e.key) && !grid) return;
    e.preventDefault();
    let to = null;
    if (grid) {
      const mine = all.filter((x) => grp.contains(x)), r = t.getBoundingClientRect(), cy = (r.top + r.bottom) / 2;
      const over = (a, b, lo, hi) => Math.min(a[hi], b[hi]) - Math.max(a[lo], b[lo]) > 2;
      if (/^(ArrowUp|ArrowDown)$/.test(e.key)) {
        const down = e.key === 'ArrowDown';
        let best = Infinity;
        for (const x of mine) {
          const q = x.getBoundingClientRect(), gap = down ? q.top - r.bottom : r.top - q.bottom;
          if (x !== t && gap > -3 && over(q, r, 'left', 'right') && gap < best) { best = gap; to = x; }
        }
        if (!to) return;
      } else {
        const right = e.key === 'ArrowRight';
        // (one beside it in its row first, the nearest; then the nearest at all. Columns line up on
        // their left edges: a column's buttons are as wide as their names)
        const near = (xs) => {
          let best = null, pick = null;
          for (const x of xs) {
            const q = x.getBoundingClientRect(), gap = right ? q.left - r.left : r.left - q.left;
            if (x === t || gap < 3) continue;
            const row = over(q, r, 'top', 'bottom');
            const score = [row ? 0 : 1, gap + (row ? 0 : Math.abs((q.top + q.bottom) / 2 - cy)), q.top];
            if (!best || score[0] < best[0] || (score[0] === best[0] && (score[1] < best[1] - 0.5 || (Math.abs(score[1] - best[1]) <= 0.5 && score[2] < best[2])))) { best = score; pick = x; }
          }
          return pick;
        };
        to = near(mine);
        if (!to) {
          // the next group's control beside it (its first or last where that group is no grid)
          const first = all.indexOf(mine[0]), last = all.indexOf(mine[mine.length - 1]);
          to = right ? all[(last + 1) % all.length] : all[(first - 1 + all.length) % all.length];
          const g2 = to.closest('.rb-grp.lay:not(.folded)');
          if (g2 && g2 !== grp) to = near(all.filter((x) => g2.contains(x))) || to;
        }
      }
    }
    if (!to) to = all[e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + all.length) % all.length];
    app.ribbonRove(to);
    to.focus();
  });
  // the tabs: a press opens one (and shows a folded ribbon again); the arrows move between them,
  // the down arrow into the open tab's toolbar
  const list = $('#rb-tabs');
  list.addEventListener('mousedown', (e) => e.preventDefault());
  list.addEventListener('click', (e) => {
    const t = e.target.closest('[role=tab]');
    if (!t) return;
    app.peekRibbon(true);
    // (a press with the mouse gives the tab no focus: its ring would stay drawn round it, the
    // keyboard's sign, after a click; the keys reach the tabs by Tab, F10 or Alt)
    app.selectTab(t.dataset.tab, document.activeElement === t);
  });
  list.addEventListener('keydown', (e) => {
    const shown = [...list.children].filter((t) => !t.hidden), i = shown.indexOf(document.activeElement);
    if (i < 0) return;
    if (/^(ArrowLeft|ArrowRight|Home|End)$/.test(e.key)) {
      e.preventDefault();
      const to = shown[e.key === 'Home' ? 0 : e.key === 'End' ? shown.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + shown.length) % shown.length];
      app.selectTab(to.dataset.tab, true);
    } else if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      app.peekRibbon(true);
      if (e.key !== 'ArrowDown') app.selectTab(shown[i].dataset.tab);
      const stop = app.ribbonRove().find((x) => x.tabIndex === 0);
      if (stop) stop.focus();
    } else if (e.key === 'Escape') { e.preventDefault(); app.ribbonBack(); }
  });
  // a phone's list of the tabs (it takes the focus while open; the place on the page is kept)
  const sel = $('#rb-tabsel');
  const keep = () => { const s = getSelection(); if (s.rangeCount && app.root.contains(s.anchorNode)) app.rbRange = s.getRangeAt(0).cloneRange(); };
  // (a tab chosen by a finger or the mouse: the focus back on the page at its place, as Word's
  // ribbon leaves the caret in the document; the list kept it, and on a phone the on-screen
  // keyboard went down. Chosen by the keys, the list keeps it for the next arrow.)
  let pressed = false;
  sel.addEventListener('pointerdown', () => { pressed = true; keep(); });
  sel.addEventListener('focus', keep);
  sel.addEventListener('change', () => {
    app.selectTab(sel.value);
    const r = app.rbRange;
    if (pressed && r && app.root.contains(r.startContainer)) { pressed = false; app.ribbonBack(); } else sel.focus();
  });
  sel.addEventListener('keydown', (e) => { pressed = false; if (e.key === 'Escape') { e.preventDefault(); app.ribbonBack(); } });
  $('#rb-collapse').addEventListener('mousedown', (e) => e.preventDefault());
  $('#rb-collapse').addEventListener('click', () => app.toggleRibbon());
  if (app.prefs && app.prefs.ribbon) app.toggleRibbon(true);
  // (the folded ribbon shown for a moment folds again on a press elsewhere or the page's focus)
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest('#ribbon, #rb-top, .pop, [role=menu], [role=listbox]')) app.peekRibbon(false); }, true);
  app.root.addEventListener('focusin', () => app.peekRibbon(false));
  for (const f of installers) f(app);
  if (app.prefs && app.prefs.keyMap) setKeyOverrides(app.prefs.keyMap);
  if (app.qatDraw) app.qatDraw();
  document.addEventListener('selectionchange', app.ribbonSoon);
  // The status bar from 700 px: what has no room goes whole, the least needed first (its words are
  // never cut short, UI-PRINCIPLES L3; a phone's line scrolls instead). Again as the window or the
  // line's words change.
  const status = $('#status');
  if (status) {
    const ORDER = ['b-sample', 'b-new', 'st-lang', 'st-track', 'st-save', 'st-words'];
    let soon = 0;
    const statusFit = () => {
      soon = 0;
      for (const id of ORDER) { const e = document.getElementById(id); if (e) e.classList.remove('st-gone'); }
      if (innerWidth < 700) return;
      for (const id of ORDER) {
        if (status.scrollWidth <= status.clientWidth + 1) break;
        const e = document.getElementById(id);
        if (e && e.offsetParent) e.classList.add('st-gone');
      }
    };
    const later = () => { if (!soon) soon = requestAnimationFrame(statusFit); };
    addEventListener('resize', later);
    // (its words and what shows: not the classes this fit sets)
    new MutationObserver(later).observe(status, { subtree: true, childList: true, characterData: true, attributeFilter: ['hidden'] });
    later();
    app.statusFit = statusFit;
  }
  // (the last input, the mouse's or a finger's or the keyboard's: the focus ring shows for the
  // keyboard alone, though a popover gives the focus back to its button after a press, src/app.css)
  const input = (k) => () => { if (document.documentElement.dataset.input !== k) document.documentElement.dataset.input = k; };
  document.addEventListener('pointerdown', input('pointer'), true);
  document.addEventListener('keydown', input('key'), true);
  document.addEventListener('focusin', app.ribbonSoon);
  // the gallery's room is measured again when the window's width changes and once the fonts the
  // tiles and the buttons' names are drawn in have come
  let fit = 0, w = innerWidth;
  addEventListener('resize', () => { if (innerWidth === w) return; w = innerWidth; cancelAnimationFrame(fit); fit = requestAnimationFrame(() => app.ribbonFit()); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { app.rbW = null; app.ribbonFit(); });
  // (and whenever a face comes later: the page's serif in bold and italic, drawn on B, I and the
  // tiles, loads when first used, after fonts.ready on a slow line or machine, and the fold
  // measured before it was wrong: the tiles' names fell off at 1920 px, Save hid behind the fold)
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { cancelAnimationFrame(fit); fit = requestAnimationFrame(() => { app.rbW = null; app.ribbonFit(); }); });
  app.ribbonSync();
  app.ribbonFit();
  installKeyTips(app);
}

// Alt alone, or F10, shows Word's KeyTips on the tabs. A letter opens that tab (Help is Y then 2,
// a contextual tab J then its letter while it shows) and shows the letters of its controls, as
// Word's do (src/ribbon/layout.js): typing one runs that control, a group folded into a button has
// Z and a letter, Escape goes back to the tabs' letters and then away. The letters are drawn over
// the ribbon, not in the buttons: their names stay theirs. A key the letters take goes nowhere
// else (Escape would also let go of a selected picture). On a Mac, F10 alone: Option is how a Mac
// types é and ©, and Word for Mac has no KeyTips.
// split buttons whose KeyTip opens the menu, as Word's buttons of that name are menus
const MENU_FIRST = new Set(['insert-table', 'table']);
function installKeyTips(app) {
  const list = $('#rb-tabs');
  if (!list) return;
  const mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  let altDown = false, altUsed = false, level = 0, typed = '', tips = [];
  const layer = mk('div', 'rb-kt-layer');
  layer.setAttribute('aria-hidden', 'true');
  document.body.append(layer);
  const field = (e) => e.target && e.target.closest && e.target.closest('input, textarea, select, math-field, [contenteditable="true"]:not(#pages), .CodeMirror');
  const shown = (el) => el && el.offsetParent !== null && el.getClientRects().length > 0;
  // the tabs' letters there are now (a contextual tab's while it shows)
  const tabTips = () => Object.entries(KEYTIPS).filter(([id]) => { const t = $('#rt-' + id); return t && !t.hidden; });
  const tabBadges = () => { for (const b of list.querySelectorAll('.rb-ktip')) b.hidden = !b.dataset.k.startsWith(typed); };
  // the open tab's controls that have letters, where they are now
  const collect = () => {
    const tab = app.rbTab, panel = $('#rp-' + tab), map = TIPS[tab] || {}, out = [], used = new Set();
    if (!panel) return out;
    for (const c of commands()) for (const p of places(c)) {
      if (p.tab !== tab || !map[c.id]) continue;
      const el = document.getElementById(p.el);
      if (shown(el) && panel.contains(el)) { out.push({ k: map[c.id], el, id: c.id }); used.add(map[c.id]); }
    }
    for (const b of panel.querySelectorAll('.rb-launch, .rb-launch-c')) {
      const L = LAUNCH[tab + '/' + b.closest('.rb-grp').dataset.group];
      if (L && L[2] && shown(b)) { out.push({ k: L[2], el: b }); used.add(L[2]); }
    }
    // a folded group: Z and its name's first letter (another of its letters, or a digit, where taken)
    for (const b of panel.querySelectorAll('.rb-grp.folded > .rb-gbtn')) {
      if (!shown(b)) continue;
      const name = (b.getAttribute('aria-label') || '').toUpperCase().replace(/[^A-Z]/g, '');
      const k = [...name, ...'123456789'].map((x) => 'Z' + x).find((x) => !used.has(x));
      if (k) { out.push({ k, el: b }); used.add(k); }
    }
    return out;
  };
  const draw = () => {
    layer.replaceChildren();
    for (const t of tips) {
      if (!t.k.startsWith(typed)) continue;
      const r = t.el.getBoundingClientRect(), big = r.height > 40;
      const b = mk('span', 'rb-kt', t.k);
      // (under a large button's middle, as Word draws them; at a small one's icon)
      b.style.left = Math.round(big ? r.left + r.width / 2 : r.left + Math.min(12, r.width / 2)) + 'px';
      b.style.top = Math.round(big ? r.bottom - 7 : r.bottom - 3) + 'px';
      layer.append(b);
    }
  };
  // F10 and the letters that follow can leave the page (a compile laying the pages out again,
  // the focus moving). The selection the tips were opened on is what Bold and the rest act on.
  const remember = () => {
    const s = getSelection();
    if (s && s.rangeCount && app.root && app.root.contains(s.anchorNode)) app.ktRange = s.getRangeAt(0).cloneRange();
  };
  const recall = () => {
    const r = app.ktRange;
    if (!r || !app.root || !app.root.contains(r.startContainer)) return;
    const s = getSelection();
    if (s.rangeCount && !s.isCollapsed && app.root.contains(s.anchorNode)) return;
    s.removeAllRanges();
    try { s.addRange(r); } catch (e) { /* the text it pointed at is gone */ }
  };
  const show = (on) => {
    if (on) remember();
    typed = '';
    level = on ? 1 : 0;
    document.body.classList.toggle('keytips', on);
    tabBadges();
    tips = []; layer.replaceChildren();
  };
  const commandsOf = () => {
    tips = collect();
    if (!tips.length) return show(false);
    level = 2; typed = '';
    document.body.classList.remove('keytips');
    draw();
  };
  const open = (id) => {
    if (!(app.rbTabs && app.rbTabs.includes(id))) return show(false);
    app.selectTab(id); app.peekRibbon(true);
    // (File opens its own sheet: its commands are buttons on the page, reached by Tab)
    if (id === 'file') return show(false);
    commandsOf();
  };
  const press = (t) => {
    recall();
    show(false);
    let el = t.el;
    // (Word's Table is a menu: Alt, N, T opens its grid, where Rikuy's button inserts two by two)
    const x = MENU_FIRST.has(t.id) && document.getElementById(el.id + '-x');
    if (x && shown(x)) el = x;
    if (el.matches('input, select')) { el.focus(); if (el.select) el.select(); return; }
    if (el.disabled) return;
    el.click();
  };
  // (a key the letters take: the page, the picture's and the app's own keys never see it)
  const take = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Alt' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.shiftKey) { altDown = true; altUsed = false; return; }
    if (altDown && e.key !== 'Alt') altUsed = true;
    if (e.key === 'F10' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey && !field(e)) {
      take(e);
      show(!level);
      return;
    }
    if (!level || field(e)) return;
    if (e.key === 'Escape') {
      take(e);
      if (typed) { typed = ''; if (level === 2) draw(); else tabBadges(); } else if (level === 2) show(true); else show(false);
      return;
    }
    const k = e.key.length === 1 ? e.key.toUpperCase() : '';
    if (!k || e.ctrlKey || e.metaKey || e.altKey) return;
    take(e);
    const want = typed + k;
    if (level === 2) {
      const hits = tips.filter((t) => t.k.startsWith(want));
      if (!hits.length) return;
      const exact = hits.find((t) => t.k === want);
      if (exact) return press(exact);
      typed = want; draw();
      return;
    }
    // (Y then Y opens Help too, as it always has here)
    const hits = tabTips().filter(([, t]) => t.startsWith(want) || (want === 'YY' && t === 'Y2'));
    if (!hits.length) return;
    const exact = hits.find(([, t]) => t === want || (want === 'YY' && t === 'Y2'));
    if (exact) return open(exact[0]);
    typed = want; tabBadges();
  }, true);
  document.addEventListener('keyup', (e) => {
    if (e.key !== 'Alt') return;
    // (in a dialog Alt shows the dialog's own letters, src/ui/kit.js accessKeys, as Word's)
    const alone = altDown && !altUsed && !e.ctrlKey && !e.metaKey && !e.shiftKey && !field(e) && !(e.target.closest && e.target.closest('[role=dialog]'));
    altDown = false;
    if (alone && !mac) { e.preventDefault(); show(!level); }
  }, true);
  // (anything else puts them away: a press, the window resized or scrolled, the focus gone)
  const away = () => { if (level) show(false); };
  document.addEventListener('pointerdown', away, true);
  addEventListener('resize', away);
  addEventListener('blur', away);
  $('#ribbon').addEventListener('scroll', away);
}

// A control that the scrolling panel's right edge would cut in two is hidden whole until the panel
// is scrolled to it: the panel is clipped at that control's left edge (app.css, the Download button
// on a touch screen).
function clipRibbonEdge() {
  const rb = document.getElementById('ribbon');
  if (!rb) return;
  const panels = [...rb.querySelectorAll('.rb-panel')];
  const on = besideDownload();
  for (const p of panels) {
    const tb0 = p.querySelector(':scope > .rb-tb') || p;
    if (!on || p.hidden) { if (tb0.style.clipPath) tb0.style.clipPath = ''; continue; }
    const tb = p.querySelector(':scope > .rb-tb') || p;
    const pr = tb.getBoundingClientRect();
    let cut = pr.right;
    for (const c of tb.querySelectorAll('button, select, input, .fbx, .rb-split, .rb-glab')) {
      if (!c.offsetParent || c.closest('.rb-dl') || (c.parentElement && c.parentElement.closest('.rb-split'))) continue;
      const r = c.getBoundingClientRect();
      if (r.width && r.left < pr.right - 1 && r.right > pr.right + 1) cut = Math.min(cut, r.left);
    }
    const v = cut < pr.right - 0.5 ? 'inset(0 ' + Math.ceil(pr.right - cut) + 'px 0 0)' : '';
    if (tb0.style.clipPath !== v) tb0.style.clipPath = v;
  }
}
document.addEventListener('scroll', (e) => { if (e.target && e.target.classList && e.target.classList.contains('rb-tb')) clipRibbonEdge(); }, true);
addEventListener('resize', () => requestAnimationFrame(clipRibbonEdge));
