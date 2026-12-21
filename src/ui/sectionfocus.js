// Power-user UI/UX wave 17: Narrow / Focus Current Section
// Visually narrows the typeset editor to the active top-level \section (hoisting the enclosing
// \section when inside a \subsection or deeper) without mutating the document, keeping Undo/Redo
// and accessibility intact.

import { BLOCKS } from '../render.js';

function currentFileAndPos(app, at) {
  // Check if source pane (CodeMirror) is focused
  if (app.cm && app.cm.hasFocus) {
    const f = app.activeFile || app.main;
    const pos = app.cm.state.selection.main.head;
    return { f, pos };
  }
  const c = (at && at.c && at.c.f != null) ? at.c : (app.caretNow ? app.caretNow() : null) || app.lastCaret;
  if (c && c.f != null) return { f: c.f, pos: c.a != null ? c.a : (c.p || 0) };
  if (at && at.B) return { f: at.B.f, pos: at.B.s };
  return null;
}

function findEnclosingSectionIndex(app, at) {
  const H = app.model && app.model.headings;
  if (!H || !H.length) return -1;

  let idx = app.containingSectionIndex ? app.containingSectionIndex(at) : -1;
  if (idx < 0) {
    const cur = currentFileAndPos(app, at);
    if (cur) {
      for (let i = 0; i < H.length; i++) {
        if (H[i].f === cur.f && H[i].s <= cur.pos) idx = i;
      }
    }
  }
  if (idx < 0) return -1;

  // Hoist to enclosing top-level \section (level <= 1) when inside a \subsection or deeper
  const h = H[idx];
  if (h.level > 1) {
    for (let j = idx - 1; j >= 0; j--) {
      if (H[j].f === h.f && H[j].level <= 1) {
        return j;
      }
    }
  }
  return idx;
}

function sectionEndInFile(app, H, idx) {
  const h = H[idx];
  for (let j = idx + 1; j < H.length; j++) {
    if (H[j].f === h.f && H[j].level <= h.level) return H[j].s;
  }
  // If this is the last section in the file, stop before bibliography / end of document if present
  const src = app.src ? app.src(h.f) : '';
  if (src) {
    const tail = src.slice(h.e);
    const m = /\\(?:bibliography\s*\{|printbibliography\b|begin\s*\{thebibliography\})/.exec(tail);
    if (m) return h.e + m.index;
  }
  return Infinity;
}

function removeBanner() {
  const el = document.getElementById('sf-banner');
  if (el) el.remove();
}

function ensureBanner(app, title) {
  const desk = app.desk || document.getElementById('desk');
  if (!desk) return;
  let banner = document.getElementById('sf-banner');
  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'sf-banner';
    banner.className = 'sf-banner';
    banner.setAttribute('role', 'region');
    banner.setAttribute('aria-label', 'Section Focus');

    const label = document.createElement('span');
    label.className = 'sf-label';
    label.append('Focusing: ');
    const strong = document.createElement('strong');
    strong.className = 'sf-title';
    label.append(strong);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sf-exit';
    btn.textContent = 'Show Full Document';
    btn.title = 'Exit Section Focus and show the full document (Ctrl+Alt+Shift+H)';
    btn.addEventListener('mousedown', (e) => e.preventDefault());
    btn.addEventListener('click', () => exitSectionFocus(app));

    banner.append(label, btn);
    desk.prepend(banner);
  }
  const strong = banner.querySelector('.sf-title');
  if (strong && strong.textContent !== title) strong.textContent = title;
}

export function isSectionFocusActive(app) {
  return !!(app && app._secFocus);
}

export function applySectionFocus(app) {
  if (!app || !app._secFocus) return;
  const focus = app._secFocus;
  const H = app.model && app.model.headings;
  if (!app.files || !app.files.has(focus.f) || !H || !H.length) {
    exitSectionFocus(app, true);
    return;
  }

  // Re-resolve the focused heading by ordinal among same-or-higher-level headings in the file
  const candidates = [];
  for (let i = 0; i < H.length; i++) {
    if (H[i].f === focus.f && H[i].level <= focus.level) candidates.push(i);
  }
  if (!candidates.length) {
    exitSectionFocus(app, true);
    return;
  }
  let idx = candidates[Math.min(focus.ordinal, candidates.length - 1)];
  // Prefer exact title match if ordinal shifted
  if (H[idx].text !== focus.title) {
    const byTitle = candidates.find((i) => H[i].text === focus.title);
    if (byTitle != null) idx = byTitle;
  }

  const h = H[idx];
  focus.title = h.text || focus.title;
  const startPos = h.s;
  const endPos = sectionEndInFile(app, H, idx);

  const root = app.root;
  if (root) {
    const items = root.querySelectorAll('.it');
    for (const el of items) {
      const bid = el.dataset && el.dataset.b;
      const B = bid != null ? BLOCKS.get(+bid) : null;
      const keep = !!(B && B.f === focus.f && B.s >= startPos && B.s < endPos);
      el.classList.toggle('sf-hidden', !keep);
      if (keep) el.removeAttribute('aria-hidden');
      else el.setAttribute('aria-hidden', 'true');
    }
    const pages = root.querySelectorAll('.page');
    for (const pg of pages) {
      const hasVisible = !!pg.querySelector('.it[data-b]:not(.sf-hidden)');
      pg.classList.toggle('sf-page-hidden', !hasVisible);
      if (hasVisible) pg.removeAttribute('aria-hidden');
      else pg.setAttribute('aria-hidden', 'true');
    }
  }

  const desk = app.desk || document.getElementById('desk');
  if (desk) desk.classList.add('sec-focus-on');
  ensureBanner(app, focus.title);
}

export function enterSectionFocus(app, at) {
  if (!app || !app.model || !app.model.headings || !app.model.headings.length) {
    if (app && app.toast) app.toast('No sections found to focus');
    return false;
  }
  const idx = findEnclosingSectionIndex(app, at);
  if (idx < 0) {
    if (app.toast) app.toast('Place the caret inside a section to focus');
    return false;
  }
  const H = app.model.headings;
  const h = H[idx];
  let ordinal = 0;
  for (let i = 0; i < idx; i++) {
    if (H[i].f === h.f && H[i].level <= h.level) ordinal++;
  }
  app._secFocus = {
    f: h.f,
    level: h.level,
    ordinal,
    title: h.text || 'Untitled section',
    savedScrollTop: app.desk ? app.desk.scrollTop : 0,
  };
  applySectionFocus(app);
  if (app.desk) app.desk.scrollTop = 0;
  if (app.scrollToCaret) {
    try { app.scrollToCaret(); } catch { /* ignore */ }
  }
  if (app.toast) app.toast('Focusing: ' + app._secFocus.title);
  return true;
}

export function exitSectionFocus(app, silent = false) {
  if (!app) return false;
  const prev = app._secFocus;
  app._secFocus = null;
  removeBanner();
  const desk = app.desk || document.getElementById('desk');
  if (desk) desk.classList.remove('sec-focus-on');
  if (app.root) {
    for (const el of app.root.querySelectorAll('.sf-hidden')) {
      el.classList.remove('sf-hidden');
      el.removeAttribute('aria-hidden');
    }
    for (const pg of app.root.querySelectorAll('.sf-page-hidden')) {
      pg.classList.remove('sf-page-hidden');
      pg.removeAttribute('aria-hidden');
    }
  }
  if (!silent) {
    if (app.caretNow && app.caretNow() && app.scrollToCaret) {
      try { app.scrollToCaret(); } catch { /* ignore */ }
    } else if (prev && desk) {
      desk.scrollTop = prev.savedScrollTop || 0;
    }
    if (app.toast) app.toast('Showing full document');
  }
  return true;
}

export function toggleSectionFocus(app, at) {
  if (isSectionFocusActive(app)) return exitSectionFocus(app, false);
  return enterSectionFocus(app, at);
}
