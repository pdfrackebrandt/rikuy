// The Quick Access Toolbar's customize button and its compact popover (Power-user wave 7).
//
// Word puts a small arrow at the right end of its Quick Access Toolbar, "Customize Quick Access
// Toolbar". Rikuy's toolbar keeps Save, Undo and Redo as they are and adds the commands a person
// pins (Help › Quick Access Toolbar, src/cmd/help.js: prefs.qat, Alt+1 to Alt+9). The arrow shows
// while the pointer is over the toolbar or the keys are in it, and stays once a command is pinned,
// so the toolbar nobody customized looks as it did. The popover lists the pinned commands in their
// order (moved up or down, or taken off), finds any command by its name to pin or unpin it, and
// resets to the defaults. What is pinned is kept in the prefs (localStorage, where it can be written).

import { commands, command, search } from '../commands.js';
import { firstKey, macUA } from '../keys.js';
import { mk } from './dom.js';

const SVG = (paths) => '<svg viewBox="0 0 20 20" aria-hidden="true">' + paths + '</svg>';

export function installQat(app) {
  const bar = document.querySelector('#bar .qat');
  if (!bar || document.getElementById('qat-more') || !app.qatList) return;
  const b = mk('button', 'btn ghost icon qat-more');
  b.type = 'button';
  b.id = 'qat-more';
  b.setAttribute('aria-label', 'Customize Quick Access Toolbar');
  b.setAttribute('aria-haspopup', 'dialog');
  b.setAttribute('aria-expanded', 'false');
  b.title = 'Customize Quick Access Toolbar: pin, move or take off commands';
  b.insertAdjacentHTML('beforeend', SVG('<path d="M6 8.5l4 4 4-4"/>'));
  b.addEventListener('mousedown', (e) => e.preventDefault());
  b.addEventListener('click', () => openQatPop(app, b));
  // (beside the toolbar, not in it: ribbon.py reads .qat's buttons as Save, Undo and Redo)
  bar.after(b);
  // (the pinned buttons' tooltips say their Alt number and their own shortcut, as Word's do)
  const draw = app.qatDraw.bind(app);
  app.qatDraw = () => { draw(); decorate(app, bar, b); };
  app.qatDraw();
}

function decorate(app, bar, more) {
  const list = app.qatList();
  bar.classList.toggle('qat-custom', list.length > 0);
  list.forEach((id, i) => {
    const el = bar.querySelector('.qat-own[data-cmd="' + CSS.escape(id) + '"]'), c = command(id);
    if (!el || !c) return;
    const k = firstKey(c, macUA());
    el.title = c.name + (k ? ' (' + k + ')' : '') + ' (Alt+' + (i + 1) + '): run it from the Quick Access Toolbar; right click to move or remove it';
  });

}

function openQatPop(app, anchor) {
  if (app.pop && app.pop.el.classList.contains('pop-qatx')) { app.closePop(); return; }
  const p = app.makePop(anchor, 'pop-qatx', 'Customize Quick Access Toolbar');
  anchor.setAttribute('aria-expanded', 'true');
  if (app.pop) app.pop.onClose = () => { anchor.setAttribute('aria-expanded', 'false'); };
  const now = mk('ul', 'qatx-now');
  now.setAttribute('aria-label', 'On the Quick Access Toolbar');
  const q = mk('input', 'fd-in qatx-q');
  q.type = 'search'; q.autocomplete = 'off'; q.spellcheck = false;
  q.setAttribute('aria-label', 'Find a command to pin');
  q.placeholder = 'Find a command (Bold, Table, Zoom…)';
  const list = mk('div', 'qatx-pick');
  list.setAttribute('role', 'group');
  list.setAttribute('aria-label', 'Commands');
  const note = mk('p', 'hint qatx-note');
  note.setAttribute('aria-live', 'polite');
  const mac = macUA();
  let focusBack = null;
  const draw = () => {
    const have = app.qatList(), full = have.length >= 9;
    now.replaceChildren();
    if (!have.length) now.append(mk('li', 'hint qatx-none', 'Nothing pinned yet: Save, Undo and Redo stay on the toolbar.'));
    have.forEach((id, i) => {
      const c = command(id), li = mk('li', 'qatx-row');
      li.dataset.id = id;
      li.append(mk('span', 'qat-key', 'Alt+' + (i + 1)), mk('span', 'qat-name', c.name));
      const mkb = (txt, label, k, fn, off) => { const x = mk('button', 'btn ghost sm icon', txt); x.type = 'button'; x.setAttribute('aria-label', label); x.title = label; x.dataset.k = k; x.disabled = !!off; x.addEventListener('click', fn); return x; };
      li.append(
        mkb('↑', 'Move ' + c.name + ' up', 'up', () => { app.qatMove(id, -1); focusBack = ['up', id]; draw(); }, i === 0),
        mkb('↓', 'Move ' + c.name + ' down', 'dn', () => { app.qatMove(id, 1); focusBack = ['dn', id]; draw(); }, i === have.length - 1),
        mkb('×', 'Remove ' + c.name + ' from Quick Access Toolbar', 'rm', () => { app.qatRemove(id); focusBack = ['q']; draw(); })
      );
      now.append(li);
    });
    list.replaceChildren();
    const want = q.value.trim();
    const found = (want ? search(want, { max: 60 }) : commands()).filter((c) => c && c.tab && c.place !== 'bar' && c.name);
    const seen = new Set();
    let n = 0;
    for (const c of found) {
      if (seen.has(c.id) || n >= 60) continue;
      seen.add(c.id);
      const on = have.includes(c.id);
      const row = mk('button', 'btn ghost sm qatx-cmd' + (on ? ' on' : ''));
      row.type = 'button';
      row.dataset.cmd = c.id;
      row.setAttribute('role', 'menuitemcheckbox');
      row.setAttribute('aria-checked', on ? 'true' : 'false');
      row.setAttribute('aria-label', (on ? 'Unpin ' : 'Pin ') + c.name);
      const k = firstKey(c, mac);
      row.append(mk('span', 'qatx-tick', on ? '✓' : ''), mk('span', 'qat-name', c.name));
      if (k) row.append(mk('span', 'qatx-key', k));
      if (!on && full) { row.disabled = true; row.title = 'The toolbar holds 9: remove one first'; }
      row.addEventListener('click', () => { if (on) app.qatRemove(c.id); else app.qatAdd(c.id); focusBack = ['cmd', c.id]; draw(); });
      list.append(row);
      n++;
    }
    note.textContent = (want && !n ? 'No command by that name. ' : '') + (full ? 'The toolbar is full (9): remove one to pin another.' : have.length + ' of 9 pinned.');
    if (focusBack) {
      const [k, id] = focusBack;
      focusBack = null;
      let t = null;
      if (k === 'cmd') t = list.querySelector('[data-cmd="' + CSS.escape(id) + '"]');
      else if (k !== 'q') { const row = now.querySelector('[data-id="' + CSS.escape(id) + '"]'); t = row && row.querySelector('[data-k="' + k + '"]'); }
      (t && !t.disabled ? t : q).focus({ preventScroll: true });
    }
  };
  q.addEventListener('input', draw);
  q.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const r = list.querySelector('button:not(:disabled)');
      if (r) r.click();
      q.focus({ preventScroll: true }); q.select();
    } else if (e.key === 'ArrowDown') {
      const r = list.querySelector('button:not(:disabled)');
      if (r) { e.preventDefault(); r.focus(); }
    }
  });
  list.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const all = [...list.querySelectorAll('button:not(:disabled)')], i = all.indexOf(document.activeElement);
    if (i < 0) return;
    e.preventDefault();
    if (e.key === 'ArrowUp' && i === 0) q.focus();
    else all[Math.max(0, Math.min(all.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))].focus();
  });
  const reset = mk('button', 'btn sm qatx-reset', 'Reset to Defaults');
  reset.type = 'button';
  reset.title = 'Take every pinned command off: Save, Undo and Redo stay';
  reset.addEventListener('click', () => { app.prefs.qat = []; app.savePrefs(); app.qatDraw(); focusBack = ['q']; draw(); });
  const row = mk('div', 'pop-row');
  row.append(note, mk('span', 'grow'), reset);
  p.append(now, q, list, row);
  app.positionPop();
  draw();
  q.focus({ preventScroll: true });
}
