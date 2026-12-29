// Batch B12, Help: Help in the bar, and the Help tab: how Rikuy works, Learn Rikuy (a document to
// try things in, src/tour.js), Interactive graphs (how a live figure is made and how it prints),
// the keyboard shortcuts (every key of the registry, as it is bound now), what's new, a problem
// reported, the guide for AI agents.

import { register, commands, command, search } from '../commands.js';
import { chordsOf, boundChords, keyLabel, keysInText, macUA, KEPT, parseChord, setKeyOverrides, chordText } from '../keys.js';
import { dialog, accessKeys, openMenu } from '../ui/kit.js';
import { mk } from '../ui/dom.js';
import { TABS } from '../ribbon/order.js';
import { tourTex, TOUR_STY, TOUR_WIDGET, tourPdf } from '../tour.js';

// Where a dialog opens: under its button when the button is in view, else at the top of the
// window, in the middle (from the search box, a key, a folded group)
export function where(el, w) {
  const b = document.getElementById(el);
  if (b && b.offsetParent && b.getBoundingClientRect().width) return { anchor: b };
  const x = Math.max(8, (window.innerWidth - w) / 2);
  // (below the ribbon, which the dialog's height leaves in view: .pop-guide's max-height)
  const rb = document.getElementById('ribbon'), top = Math.max(56, rb && rb.offsetParent ? rb.getBoundingClientRect().bottom : 56);
  return { rect: new DOMRect(x, top, 0, 0), top };
}
// a guide's dialog under its button or below the ribbon, never taller than the window leaves it
export function guide(app, title, el, w, cls) {
  // (below the ribbon, centred, never under its button: a tall dialog there was pushed up over the ribbon)
  const at = where(null, w), p = dialog(app, { title, rect: at.rect, cls });
  // (positionPop keeps a dialog inside the window; this keeps it below the ribbon too)
  p.style.setProperty('--guide-top', ((at.top || 56) + 8) + 'px');
  // (and above the status bar)
  const st = document.getElementById('status');
  p.style.setProperty('--guide-bottom', (st && st.offsetParent ? Math.max(0, window.innerHeight - st.getBoundingClientRect().top) : 0) + 'px');
  return p;
}

const always = () => true;
register(
  { id: 'help', name: 'Help', el: 'b-help', static: true, place: 'bar', only: 'wide', title: 'Read how Rikuy works, beside the page', when: always, run: (app) => app.openHelp() },
  { id: 'help-how', name: 'How it works', order: 10, title: 'What Rikuy is and how to work in it (F1)', synonyms: ['Help', 'Guide', 'Manual'], tab: 'help', group: 'help', el: 'rh-how', label: 'How it works', keys: ['F1'], keyScope: 'app',
    icon: '<circle cx="10" cy="10" r="7"/><path d="M8 8a2 2 0 1 1 2.8 1.8c-.5.3-.8.7-.8 1.2v.5M10 14v.2"/>', when: always, run: (app) => app.openHelp() },
  { id: 'help-tour', name: 'Learn Rikuy', order: 20, title: 'A short document to try things in: typing on the page, Page, LaTeX and PDF, an equation, a live graph', synonyms: ['Tour', 'Tutorial', 'Getting started', 'Show me', 'Training'],
    tab: 'help', group: 'help', el: 'rh-tour', label: 'Learn Rikuy', icon: '<path d="M3 6.5 10 3l7 3.5-7 3.5z"/><path d="M6 8v4c2.5 2 5.5 2 8 0V8M17 6.5V11"/>', when: always, run: (app) => app.openTour() },
  { id: 'help-graphs', name: 'Interactive graphs', order: 30, title: 'Live figures: graphs with sliders on the page, the same graph in the PDF; Graph this, the templates, the web page', synonyms: ['Live figure', 'Widget', 'Interactive figure', 'Slider', 'rikuywidget', 'Chart'],
    tab: 'help', group: 'help', el: 'rh-graphs', label: 'Interactive graphs', icon: '<path d="M3 16.5h14M4 13c2-6 4-8 6-3s4 3 6-5"/><circle cx="10" cy="10" r="1.3"/>', when: always, run: (app) => app.openGraphsHelp() },
  { id: 'ask-grok', name: 'Ask Grok', order: 35, tab: 'help', group: 'help', el: 'rh-grok', label: 'Ask Grok',
    title: 'Open grok.com with the words you selected. Rikuy is not part of xAI.',
    synonyms: ['Grok', 'Grok Bot'],
    icon: '<path d="M10 2.2 11.3 7 16 8.2 11.3 9.5 10 14.2 8.7 9.5 4 8.2 8.7 7z"/>',
    when: always, run: (app) => app.askGrok() },
  { id: 'help-qat', name: 'Quick Access Toolbar', order: 42, title: 'Choose the commands on the Quick Access Toolbar. Alt+1 to Alt+9 run them', synonyms: ['Quick Access', 'Customize Quick Access Toolbar', 'QAT', 'customize'],
    tab: 'help', group: 'help', el: 'rh-qat', label: 'Quick Access', icon: '<path d="M3.5 6h13M3.5 10h8M3.5 14h10"/>', when: always, run: (app) => app.openQat() },
  { id: 'help-custom-keys', name: 'Customize Keyboard', order: 44, title: 'Give a command the keys you want, and see which command had them', synonyms: ['Customize Keyboard', 'Keyboard shortcuts customize', 'Key bindings', 'customize'],
    tab: 'help', group: 'help', el: 'rh-custom-keys', label: 'Custom keys', icon: '<rect x="2.5" y="5.5" width="15" height="9" rx="1.5"/><path d="M6 11.5h4"/>', when: always, run: (app, args) => app.openCustomKeys(args && args.id) },
  { id: 'help-keys', name: 'Keyboard shortcuts', order: 40, title: 'Keyboard shortcuts (Alt+Shift+K): every key of Rikuy, by tab, as it works on this computer', synonyms: ['Shortcuts', 'Keys', 'Hotkeys', 'Key bindings'], keys: ['Alt+Shift+K'], keyScope: 'app', mac: { 'Alt+Shift+K': 'Control+Shift+K' },
    tab: 'help', group: 'help', el: 'rh-keys', label: 'Keyboard shortcuts', icon: '<rect x="2.5" y="5.5" width="15" height="9" rx="1.5"/><path d="M5.5 8.5h.01M8.5 8.5h.01M11.5 8.5h.01M14.5 8.5h.01M6.5 11.5h7"/>', when: always, run: (app) => app.openShortcuts() },
  { id: 'help-new', name: 'What\'s new', order: 50, title: 'What changed in Rikuy lately', synonyms: ['Release notes', 'Changes', 'New features', 'Changelog'],
    tab: 'help', group: 'help', el: 'rh-new', label: 'What\'s new', icon: '<path d="M10 2.5l2 4.6 5 .5-3.8 3.3 1.1 4.9L10 13.3l-4.3 2.5 1.1-4.9L3 7.6l5-.5z"/>', when: always, run: (app) => app.openWhatsNew() },
  { id: 'help-report', name: 'Report a problem', order: 60, title: 'Say what broke, on GitHub', synonyms: ['Feedback', 'Bug', 'Contact'], tab: 'help', group: 'help', el: 'rh-report', label: 'Report a problem',
    icon: '<path d="M10 3.5 17 16H3zM10 8.5v3.5M10 14v.2"/>', when: always, run: (app) => app.openLink('https://github.com/pdfrackebrandt/rikuy/issues/new/choose') },
  { id: 'help-agents', name: 'For AI agents', order: 70, title: 'What an AI agent reads about Rikuy: llms.txt', synonyms: ['llms.txt', 'Agents', 'API'], tab: 'help', group: 'help', el: 'rh-agents', label: 'For AI agents',
    icon: '<rect x="4" y="6" width="12" height="9" rx="2"/><path d="M10 3.5V6M7.5 10h.01M12.5 10h.01"/>', when: always, run: (app) => app.openLink('https://rikuy.rackebrandt.pe/llms.txt') }
);

// a paragraph of plain text with <code> for the words between backquotes (text only: no markup)
function para(text, tag = 'p') {
  const p = mk(tag);
  String(text).split('`').forEach((part, i) => p.append(i % 2 ? mk('code', null, part) : document.createTextNode(part)));
  return p;
}
const WHATS_NEW = [
  ['Page, LaTeX, PDF', 'At the bottom right: the typeset page, the source or TeX\'s PDF across the window, each at the place you were.'],
  ['Show LaTeX', 'Shift+F9, or the right click menu: a paragraph or an equation turns into its LaTeX where it stands, to edit; Esc shows it typeset. In the equation field Ctrl+Shift+= does it, as Word\'s Linear.'],
  ['Learn Rikuy and Interactive graphs', 'Help opens a document to try things in, with a live graph, and says how to make one.'],
  ['The View tab', 'Read Mode, Print Layout, LaTeX Mode, Draft, One page, Multiple pages, Side to Side, Dark page, Focus; a zoom slider in the status bar.'],
  ['The File tab', 'New from a template, Recent documents, Properties, Check accessibility, Export as HTML, Markdown, OpenDocument, RTF, EPUB or plain text, Set as default.'],
  ['Repeat and Undo\'s list', 'F4 (or Ctrl+Y with nothing to redo) does the last command again where the caret is; the arrow beside Undo undoes several steps at once.'],
  ['Word\'s ribbon', 'Home, Insert, Design, Layout, References, Review, View and Help, with Word\'s names, keys and right click menus, every button writing clean LaTeX.']
];

const SVG = (paths) => '<svg viewBox="0 0 20 20" aria-hidden="true">' + paths + '</svg>';

export const methods = {
  qatList() { return Array.isArray(this.prefs.qat) ? this.prefs.qat.filter((id) => command(id)) : []; },
  qatAdd(id) {
    if (!command(id)) return false;
    const q = this.qatList().filter((x) => x !== id);
    if (q.length >= 9) { this.toast('The Quick Access Toolbar holds 9 commands (Alt+1 to Alt+9). Remove one first.'); return false; }
    q.push(id);
    this.prefs.qat = q;
    this.savePrefs();
    this.qatDraw();
    return true;
  },
  qatRemove(id) {
    this.prefs.qat = this.qatList().filter((x) => x !== id);
    this.savePrefs();
    this.qatDraw();
    return true;
  },
  // one place along the toolbar (Word's Move Up and Move Down): its Alt number changes with it
  qatMove(id, d) {
    const q = this.qatList(), i = q.indexOf(id), j = i + d;
    if (i < 0 || j < 0 || j >= q.length) return false;
    [q[i], q[j]] = [q[j], q[i]];
    this.prefs.qat = q;
    this.savePrefs();
    this.qatDraw();
    return true;
  },
  qatDraw() {
    const bar = document.querySelector('#bar .qat');
    if (!bar) return;
    for (const el of [...bar.querySelectorAll('.qat-own')]) el.remove();
    let after = document.getElementById('b-redo');
    const list = this.qatList();
    list.forEach((id, i) => {
      const c = command(id);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn ghost icon qat-own';
      b.dataset.cmd = id;
      b.setAttribute('aria-label', c.name);
      b.title = c.name + ' (Alt+' + (i + 1) + '): run it from the Quick Access Toolbar; right click to move or remove it';
      if (c.icon) b.insertAdjacentHTML('beforeend', SVG(c.icon));
      else b.append(document.createTextNode(c.name.slice(0, 1)));
      b.addEventListener('click', () => this.runCommand(id));
      // (a menu, as Word's: a right click took the command off at once, with no way back but finding
      // it again on the ribbon)
      b.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        openMenu(this, b, [
          { name: 'Remove from Quick Access Toolbar', title: 'Take ' + c.name + ' off the toolbar', run: () => { this.qatRemove(id); this.toast(c.name + ' left the Quick Access Toolbar.'); } },
          { name: 'Move Left', title: 'One place to the left: Alt+' + i, disabled: i === 0, run: () => this.qatMove(id, -1) },
          { name: 'Move Right', title: 'One place to the right: Alt+' + (i + 2), disabled: i === list.length - 1, run: () => this.qatMove(id, 1) },
          null,
          { name: 'Customize Quick Access Toolbar…', title: 'Every command, in the order Alt+1 to Alt+9 run them', run: () => this.openQat() },
          { name: 'Customize Keyboard…', title: 'Give ' + c.name + ' a shortcut of its own', run: () => this.openCustomKeys(id) }
        ], { label: c.name });
      });
      if (after && after.parentNode === bar) after.after(b);
      else bar.appendChild(b);
      after = b;
    });
  },
  // Customize Quick Access Toolbar: the toolbar in its order (Alt+1 to Alt+9), each moved up, down
  // or off; every command found by its name or Word's (the search box's ranking), added with a press
  openQat() {
    const p = guide(this, 'Quick Access Toolbar', 'rh-qat', 440, 'pop-guide pop-qat');
    p.append(para('Alt+1 to Alt+9 run these, in this order. Right click a ribbon command to add it, or find it here.'));
    const now = mk('ol', 'qat-now');
    now.setAttribute('aria-label', 'On the Quick Access Toolbar');
    const q = mk('input', 'fd-in qat-q');
    q.type = 'search'; q.autocomplete = 'off'; q.spellcheck = false;
    q.setAttribute('aria-label', 'Find a command'); q.placeholder = 'Find a command (Bold, Table, Zoom…)';
    const list = mk('div', 'qat-pick');
    list.setAttribute('role', 'group'); list.setAttribute('aria-label', 'Commands');
    const count = mk('p', 'hint qat-count');
    count.setAttribute('aria-live', 'polite');
    const btn = (label, cls, aria, fn) => { const b = mk('button', 'btn ' + cls, label); b.type = 'button'; if (aria) b.setAttribute('aria-label', aria); b.addEventListener('click', fn); return b; };
    let focusAfter = null;
    const draw = () => {
      const have = this.qatList();
      now.replaceChildren();
      if (!have.length) now.append(mk('li', 'hint', 'Nothing yet: Save, Undo and Redo stay on the toolbar.'));
      have.forEach((id, i) => {
        const c = command(id), li = mk('li', 'qat-row');
        li.append(mk('span', 'qat-key', 'Alt+' + (i + 1)), mk('span', 'qat-name', c.name));
        const up = btn('↑', 'ghost sm icon', 'Move ' + c.name + ' up', () => { this.qatMove(id, -1); focusAfter = ['up', id]; draw(); });
        const dn = btn('↓', 'ghost sm icon', 'Move ' + c.name + ' down', () => { this.qatMove(id, 1); focusAfter = ['dn', id]; draw(); });
        const rm = btn('Remove', 'ghost sm', 'Remove ' + c.name, () => { this.qatRemove(id); focusAfter = ['q']; draw(); });
        up.disabled = i === 0; dn.disabled = i === have.length - 1;
        up.dataset.k = 'up'; dn.dataset.k = 'dn'; li.dataset.id = id;
        li.append(up, dn, rm);
        now.append(li);
      });
      list.replaceChildren();
      const want = q.value.trim(), full = have.length >= 9;
      const found = (want ? search(want, { max: 60 }) : commands()).filter((c) => c && c.tab && c.place !== 'bar' && c.name);
      const seen = new Set();
      let shown = 0;
      for (const c of found) {
        if (seen.has(c.id)) continue;
        seen.add(c.id);
        if (shown >= 60) break;
        const on = have.includes(c.id);
        const b = btn((on ? 'Remove ' : 'Add ') + c.name, 'ghost sm' + (on ? ' on' : ''), null, () => { if (on) this.qatRemove(c.id); else this.qatAdd(c.id); focusAfter = ['q']; draw(); });
        b.dataset.cmd = c.id;
        if (!on && full) { b.disabled = true; b.title = 'The toolbar holds 9: remove one first'; }
        list.append(b);
        shown++;
      }
      count.textContent = want ? (shown ? shown + (shown === 1 ? ' command' : ' commands') + (shown >= 60 ? ' shown: type more to narrow them' : '') : 'No command by that name.') + (full ? ' The toolbar is full (9).' : '') : (full ? 'The toolbar is full (9): remove one to add another.' : 'Type to find any command.');
      if (focusAfter) {
        const [k, id] = focusAfter;
        focusAfter = null;
        const row = id && now.querySelector('[data-id="' + id + '"]');
        const t = row ? row.querySelector('[data-k="' + k + '"]') : null;
        (t && !t.disabled ? t : q).focus({ preventScroll: true });
      }
    };
    q.addEventListener('input', draw);
    q.addEventListener('keydown', (e) => {
      // (Enter adds the first command found, as the search box runs its first)
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const b = list.querySelector('button:not(:disabled)');
      if (b) b.click();
      // (the name stays, selected: the next name typed replaces it)
      q.focus({ preventScroll: true }); q.select();
    });
    const reset = btn('Reset', 'ghost sm', 'Reset the Quick Access Toolbar', () => { this.prefs.qat = []; this.savePrefs(); this.qatDraw(); focusAfter = ['q']; draw(); });
    const row = mk('div', 'pop-row');
    row.append(count, reset);
    p.append(now, q, list, row);
    draw();
    this.positionPop();
    q.focus({ preventScroll: true });
    return true;
  },
  // Customize Keyboard, as Word's: a command found by its name (the list offers every one), its
  // Current keys each removable, a new shortcut pressed and assigned beside them; a key taken from
  // another command leaves that command its other keys; Reset All gives Rikuy's keys back
  openCustomKeys(id) {
    const mac = macUA();
    const p = guide(this, 'Customize Keyboard', 'rh-custom-keys', 440, 'pop-guide pop-keys');
    const lab = mk('label', 'fd-l', 'Command');
    const inp = mk('input', 'fd-in');
    inp.setAttribute('aria-label', 'Command');
    inp.autocomplete = 'off'; inp.spellcheck = false;
    // (every command's name to choose from, as the browser lists a datalist's as one types)
    const dl = mk('datalist');
    dl.id = 'ck-names';
    const names = new Set();
    for (const c of commands()) if (c.name && c.run && !names.has(c.name)) { names.add(c.name); dl.append(new Option(c.name)); }
    inp.setAttribute('list', dl.id);
    const curL = mk('p', 'fd-l', 'Current keys');
    const cur = mk('ul', 'ck-cur');
    cur.setAttribute('aria-label', 'Current keys');
    const chord = mk('input', 'fd-in');
    chord.readOnly = true;
    chord.setAttribute('aria-label', 'New shortcut');
    chord.placeholder = 'Press the new shortcut';
    const note = mk('p', 'hint', 'Name a command, then press the keys. Assign adds them to its keys.');
    note.setAttribute('aria-live', 'polite');
    let picked = id ? command(id) || null : null, next = '';
    const find = () => {
      const v = inp.value.trim().toLowerCase();
      if (!v) return null;
      return commands().find((c) => c.name && c.name.toLowerCase() === v) || search(inp.value.trim(), { max: 1 })[0] || commands().find((c) => c.name && c.name.toLowerCase().startsWith(v)) || null;
    };
    const save = (map) => {
      const clean = Object.keys(map).length ? map : null;
      if (clean) this.prefs.keyMap = clean; else delete this.prefs.keyMap;
      setKeyOverrides(clean);
      this.savePrefs();
    };
    const elsewhere = (c) => { const b = boundChords(c, mac); return chordsOf(c, mac).filter((k) => !b.includes(k)); };
    const drawCur = () => {
      cur.replaceChildren();
      if (!picked) { cur.append(mk('li', 'hint', 'No command chosen.')); return; }
      const own = boundChords(picked, mac), other = elsewhere(picked);
      if (!own.length && !other.length) cur.append(mk('li', 'hint', 'None.'));
      for (const k of own) {
        const li = mk('li', 'ck-k');
        const rm = mk('button', 'btn ghost sm', 'Remove');
        rm.type = 'button'; rm.setAttribute('aria-label', 'Remove ' + chordText(k) + ' from ' + picked.name);
        rm.addEventListener('click', () => {
          const map = { ...(this.prefs.keyMap || {}) };
          map[picked.id] = boundChords(picked, mac).filter((x) => x !== k);
          save(map);
          note.textContent = chordText(k) + ' no longer runs ' + picked.name + '.';
          drawCur();
          (cur.querySelector('button') || inp).focus({ preventScroll: true });
        });
        li.append(mk('kbd', null, keyLabel(k, mac)), rm);
        cur.append(li);
      }
      for (const k of other) cur.append(mk('li', 'ck-k hint', keyLabel(k, mac) + ' (the page\'s own key, kept)'));
    };
    const pick = () => { picked = find(); drawCur(); note.textContent = picked ? (picked.name + (inp.value.trim().toLowerCase() === picked.name.toLowerCase() ? '' : ' (found by ' + JSON.stringify(inp.value.trim()) + ')') + ': press the new shortcut.') : 'No command of that name.'; };
    inp.addEventListener('input', pick);
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); pick(); if (picked) { inp.value = picked.name; chord.focus(); } } });
    if (picked) inp.value = picked.name;
    chord.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' || e.key === 'Tab') return;
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey && next) { assign.click(); return; }
      const parts = [];
      if (e.ctrlKey || e.metaKey) parts.push('Ctrl');
      if (e.altKey) parts.push('Alt');
      if (e.shiftKey) parts.push('Shift');
      const k = e.key === ' ' ? 'Space' : e.key;
      if (k === 'Control' || k === 'Shift' || k === 'Alt' || k === 'Meta') { chord.value = parts.join('+') + '+'; return; }
      if (k.length === 1) parts.push(/[a-z]/.test(k) ? k.toUpperCase() : k);
      else parts.push(k);
      next = parts.join('+');
      let parsed = null;
      try { parsed = parseChord(next); } catch (err) { parsed = null; }
      if (!parsed || !parsed.key) { note.textContent = 'That is not a shortcut Rikuy can use.'; next = ''; return; }
      chord.value = chordText(next);
      const who = commands().find((c) => c.id !== (picked && picked.id) && boundChords(c, mac).includes(next));
      note.textContent = who ? 'Assign takes ' + chordText(next) + ' from ' + who.name + ' (its other keys stay).' : chordText(next) + ' is free.';
    });
    const assign = mk('button', 'btn sm', 'Assign');
    assign.type = 'button';
    assign.addEventListener('click', () => {
      picked = picked || find();
      let parsed = null;
      try { parsed = parseChord(next); } catch (err) { parsed = null; }
      if (!picked || !parsed || !parsed.key) { this.toast('Name a command and press a shortcut.'); return; }
      // (a chord the browser keeps never reaches the page; one of the page's own editing keys is
      // caught before any command: either would be a key that does nothing)
      const kept = KEPT.find((k) => k.keys === next && (!k.only || k.only === (mac ? 'mac' : 'win')));
      if (kept) { note.textContent = chordText(next) + ' is the browser\'s: ' + kept.here; return; }
      const page = commands().find((c) => elsewhere(c).includes(next));
      if (page) { note.textContent = chordText(next) + ' is the page\'s own key (' + page.name + '): choose another.'; return; }
      const map = { ...(this.prefs.keyMap || {}) };
      for (const c of commands()) if (c.id !== picked.id && boundChords(c, mac).includes(next)) map[c.id] = boundChords(c, mac).filter((x) => x !== next);
      const mine = boundChords(picked, mac);
      map[picked.id] = mine.includes(next) ? mine : [...mine, next];
      save(map);
      this.toast(picked.name + ': ' + chordText(next) + '.');
      note.textContent = chordText(next) + ' now runs ' + picked.name + '.';
      next = ''; chord.value = '';
      drawCur();
    });
    // (Reset All asks once more, as Word's does: it drops every key of one's own)
    const reset = mk('button', 'btn ghost sm', 'Reset All');
    reset.type = 'button';
    let armed = false;
    reset.addEventListener('click', () => {
      if (!this.prefs.keyMap) { note.textContent = 'Every key is Rikuy\'s already.'; return; }
      if (!armed) { armed = true; reset.textContent = 'Reset All: press again'; note.textContent = 'Press Reset All again to give every command Rikuy\'s keys back.'; return; }
      armed = false; reset.textContent = 'Reset All';
      save({});
      note.textContent = 'Every command has Rikuy\'s keys again.';
      drawCur();
    });
    reset.addEventListener('blur', () => { if (armed) { armed = false; reset.textContent = 'Reset All'; } });
    const row = mk('div', 'pop-row');
    row.append(assign, reset);
    accessKeys(p, {});
    p.append(lab, inp, dl, curL, cur, mk('label', 'fd-l', 'New shortcut'), chord, note, row);
    drawCur();
    this.positionPop();
    (picked ? chord : inp).focus();
    return true;
  },
  // the tour: a new document beside the others (the open one stays in File, Recent)
  async openTour() {
    await this.snapshot('Before opening Learn Rikuy', { force: !this.lastSig });
    await this.stashBinary();
    const taken = new Set((await this.allSnaps()).map((v) => v.name));
    let name = 'Learn Rikuy';
    for (let k = 2; taken.has(name) || name === this.name; k++) name = 'Learn Rikuy ' + k;
    this.clearLink(name, 'main.tex');
    for (const u of this.assets.values()) URL.revokeObjectURL(u);
    this.assets.clear(); this.assetBlobs.clear(); this.extra.clear(); this.orig.clear();
    this.assetBlobs.set('figures/wave.pdf', new Blob([tourPdf()], { type: 'application/pdf' }));
    this.loadProject(new Map([['main.tex', tourTex(!!command('insert-interactive-graph'))], ['rikuy.sty', TOUR_STY], ['widgets/wave.html', TOUR_WIDGET]]), 'main.tex', name, 'Learn Rikuy', true);
    if (this.view && this.view !== 'page') this.setView('page');
    // its name to type over selected, as a template's placeholder is (newFromTemplate): the first
    // keys typed replace it. It read "Click here and type your name", and the click put the caret
    // inside those words. On a computer only, as a first visit's caret: a phone's keyboard stays down
    getSelection().removeAllRanges();
    this.placeInitialCaret();
    const at = this.src('main.tex').indexOf('\\author{Your name}');
    if (at >= 0 && this.caretNow()) this.restoreCaret({ f: 'main.tex', selA: at + 8, selB: at + 17 });
    // (the selection's toolbar goes above the selected name, where it lay over the title "Learn
    // Rikuy": under the name it sits in the space before the first heading)
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const b = document.getElementById('bubble'), sel = getSelection();
      if (!b || b.hidden || !sel.rangeCount || sel.isCollapsed || sel.toString() !== 'Your name') return;
      const r = sel.getRangeAt(0).getBoundingClientRect(), bb = b.getBoundingClientRect();
      if (bb.bottom <= r.top + 1 && r.bottom + 8 + bb.height <= window.innerHeight - 8) b.style.top = (r.bottom + 8) + 'px';
    }));
    this.toast('Learn Rikuy: a document of your own to try things in. The one you had is in File, Recent.', 6000);
    // (on a short touch screen in landscape the note sat over the title and the selected name:
    // it goes into the space above the title instead)
    requestAnimationFrame(() => {
      const t = document.getElementById('toast');
      if (!t || t.hidden) return;
      const block = [...document.querySelectorAll('#pages .it')].find((e) => e.textContent.trim().startsWith('Learn Rikuy'));
      if (!block) return;
      const tr = t.getBoundingClientRect(), br = block.getBoundingClientRect();
      const overText = [...document.querySelectorAll('#pages .it, #pages .ln')].some((e) => { const q = e.getBoundingClientRect(); return q.height && q.bottom > tr.top + 1 && q.top < tr.bottom - 1 && q.right > tr.left && q.left < tr.right; });
      if (!overText && (tr.bottom <= br.top || tr.top >= br.bottom)) return;
      if (window.innerHeight > 480) return;
      const ribbon = document.getElementById('ribbon');
      const topMin = (ribbon && ribbon.getClientRects().length ? ribbon.getBoundingClientRect().bottom : 52) + 8;
      if (br.top - 8 - tr.height < topMin) return;
      t.style.bottom = 'auto';
      t.style.top = (br.top - 8 - tr.height) + 'px';
      const clear = () => { t.style.bottom = ''; t.style.top = ''; };
      const obs = new MutationObserver(() => { if (t.hidden) { clear(); obs.disconnect(); } });
      obs.observe(t, { attributes: true, attributeFilter: ['hidden'] });
    });
    return true;
  },

  openGraphsHelp() {
    const p = guide(this, 'Interactive graphs', 'rh-graphs', 560, 'pop-help pop-guide');
    p.append(
      para('A live figure is a graph you can move on the typeset page: drag a slider and it redraws. In the PDF, and in any TeX anywhere (Overleaf, arXiv, a desktop TeX Live), it is the same graph at the sliders\' starting values, drawn as lines with its labels in the document\'s own fonts. So the paper prints as every journal wants, and your readers can play with it.'),
      mk('h3', null, 'Make one'),
      para('Right click any equation and choose Graph this: y = f(x), f(x) alone, x = g(t) with y = h(t), F(x, y) = c, or a pair of time derivatives becomes a live graph below it, every other letter a slider. Or Insert, Interactive graph: a function, data with a fit, a curve, an implicit curve (an indifference curve, an isoquant), a phase portrait (its field, its nullclines, a path from a point you drag), a distribution; or a template: supply and demand, IS–LM, Solow, Ramsey, a budget line and an indifference curve, densities, the central limit theorem. Where curves cross is marked; areas between them shade (a surplus, an integral); while a slider moves, the curve at its start stays faint.'),
      para('Everything works from the keyboard: Tab to a slider, then the arrows, Page Up and Down, Home and End; Tab to a phase portrait and the arrows move where its path starts. In the dialog, Ctrl+Z and Ctrl+Y undo and redo its own changes.'),
      mk('h3', null, 'On your website'),
      para('File, Export as, Web page with live graphs: one .html file that reads like the paper, its math set, its graphs live, with a link that opens the source in Rikuy. It runs no script from the document, only Rikuy\'s drawing of its graphs.'),
      mk('h3', null, 'How it is written'),
      para('One line where the figure goes, from the package `rikuy.sty` (keep it beside the main file; Learn Rikuy has a copy):'),
      Object.assign(mk('pre', 'code-ex'), { textContent: '\\usepackage{rikuy}\n...\n\\rikuywidget[width=\\textwidth]{widgets/my.html}{figures/my.png}' }),
      para('The first file is the live figure, the second the picture TeX prints. The options in brackets are those of `\\includegraphics`: TeX reads the line as `\\includegraphics[width=\\textwidth]{figures/my.png}`.'),
      mk('h3', null, 'The live figure'),
      para('A self contained HTML file: its script and style inline, its pictures and fonts as data. It runs in a sealed frame as wide as the text, with no network, no access to this page, your storage or the document. It tells the page how tall it is:'),
      Object.assign(mk('pre', 'code-ex'), { textContent: 'parent.postMessage({ rikuy: "height", px: 320 }, "*")' }),
      para(command('insert-interactive-graph') ? 'Insert, Interactive graph makes one from a template, its picture included. By hand: add the .html and the picture with Open (or drop them on the page). A figure in a document from someone else waits for your click before it runs.' : 'Add the .html and the picture with Open (or drop them on the page), then write the line above where the figure goes. A figure in a document from someone else waits for your click before it runs.'),
      mk('h3', null, 'The picture'),
      para('For a graph made by Rikuy, a .pgf file Rikuy draws again whenever the graph changes. For a figure of your own, any picture TeX takes: PNG, JPEG or PDF, made from the figure at the values it opens with, so the PDF shows what the page first shows. Press PDF in the status bar to see it.'),
      mk('h3', null, 'Downloads'),
      para('Download LaTeX keeps the figure live. A PDF or a Word file carries its picture.')
    );
    const row = mk('div', 'pop-row');
    const tour = mk('button', 'btn sm', 'Open Learn Rikuy');
    tour.type = 'button';
    tour.addEventListener('click', () => { this.closePop(true); this.runCommand('help-tour'); });
    row.append(tour);
    // (Insert > Interactive graph, B11's gallery and dialog, where this copy has it: the guide
    // never builds an insert of its own)
    const ins = command('insert-interactive-graph');
    if (ins) {
      const b = mk('button', 'btn ghost sm', 'Insert an interactive graph');
      b.type = 'button';
      b.addEventListener('click', () => { this.closePop(true); this.ribbonBack(); this.runCommand(ins.id); });
      row.append(b);
    }
    p.append(row);
    this.positionPop();
    tour.focus({ preventScroll: true });
    return true;
  },

  // Every key the registry binds, by the tab its command sits on, as this computer has them; then
  // Word's keys the browser keeps, with what to use instead
  openShortcuts() {
    const p = guide(this, 'Keyboard shortcuts', 'rh-keys', 560, 'pop-help pop-guide');
    const mac = macUA(), T = (t) => keysInText(t, mac);
    p.append(para(mac ? 'The keys as a Mac has them: \u2318 is Command, \u2325 Option, \u2303 Control, \u21e7 Shift. They act with the caret on the page unless said.' : 'The keys act with the caret on the page unless said.'));
    p.append(para((mac ? 'F10' : 'Alt alone, or F10,') + ' shows the letters on the tabs (H Home, N Insert, G Design, P Layout, S References, R Review, W View, F File, Y then 2 Help); a tab\'s letter shows its buttons\' letters (' + (mac ? 'F10' : 'Alt') + ', N, T is Table). Esc goes back a step.'));
    const byTab = new Map();
    for (const c of commands()) {
      const keys = chordsOf(c, mac);
      if (!keys.length || c.searchable === false) continue;
      const t = c.tab && TABS.find((x) => x.id === c.tab);
      const tab = t ? t.name : 'More keys';
      if (!byTab.has(tab)) byTab.set(tab, []);
      byTab.get(tab).push({ name: c.name, keys: keys.map((k) => keyLabel(k, mac)).join(', ') });
    }
    const order = [...TABS.map((t) => t.name), 'More keys'];
    for (const tab of order) {
      const list = byTab.get(tab);
      if (!list) continue;
      p.append(mk('h3', null, tab));
      const dl = mk('dl', 'keys');
      for (const x of list) dl.append(mk('dt', null, x.keys), mk('dd', null, x.name));
      p.append(dl);
    }
    p.append(mk('h3', null, 'Word\'s keys the browser keeps'));
    p.append(para('A browser keeps a few of Word\'s keys for itself, and a few mean something else here. What to press instead:'));
    const dl = mk('dl', 'keys kept');
    for (const k of KEPT) if (!k.only || k.only === (mac ? 'mac' : 'win')) dl.append(mk('dt', null, keyLabel(k.keys, mac)), mk('dd', null, k.word + ': ' + T(k.here)));
    p.append(dl);
    this.positionPop();
    return true;
  },

  // The selected words, if any, go in the address of grok.com. Nothing is sent until this is pressed,
  // and only those words (not the document). The title says Rikuy is not part of xAI.
  askGrok() {
    const s = getSelection();
    let t = '';
    if (s && s.rangeCount && this.root && this.root.contains(s.anchorNode)) t = String(s).replace(/\s+/g, ' ').trim().slice(0, 500);
    this.openLink(t ? 'https://grok.com/?q=' + encodeURIComponent(t) : 'https://grok.com/');
    return true;
  },

  openWhatsNew() {
    const p = guide(this, 'What\'s new', 'rh-new', 560, 'pop-help pop-guide');
    const dl = mk('dl', 'news');
    for (const [h, t] of WHATS_NEW) dl.append(mk('dt', null, h), mk('dd', null, t));
    p.append(dl);
    const row = mk('div', 'pop-row');
    const b = mk('button', 'btn sm', 'Open Learn Rikuy');
    b.type = 'button';
    b.addEventListener('click', () => { this.closePop(true); this.runCommand('help-tour'); });
    row.append(b);
    p.append(row);
    this.positionPop();
    return true;
  }
};
