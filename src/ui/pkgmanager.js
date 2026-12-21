// Quick Preamble & Package Manager Popover (power-user wave 13).
// Lists active and commented-out \usepackage lines in the active document's preamble with
// single-Undo Comment/Uncomment and Remove actions, plus a searchable curated academic package
// catalog and custom package entry (duplicate-guarded), and a Jump to Preamble action.

import { preambleEnd, usePackage, eolOf } from '../preamble.js';
import { mk } from './dom.js';

export const CURATED_PACKAGES = [
  { name: 'booktabs', desc: 'Publication-quality horizontal rules (\toprule, \midrule, \bottomrule)' },
  { name: 'siunitx', desc: 'SI units, aligned decimal columns, and scientific numbers' },
  { name: 'cleveref', desc: 'Smart cross-references (\cref automatically adds Fig., Eq., Sec.)' },
  { name: 'microtype', desc: 'Micro-typographic protrusion and font expansion for cleaner margins' },
  { name: 'hyperref', desc: 'Clickable cross-references, citations, URLs, and PDF bookmarks' },
  { name: 'subcaption', desc: 'Side-by-side subfigures and subtables with individual captions' },
  { name: 'algorithm2e', desc: 'Floating algorithm environments with structured pseudocode' },
  { name: 'tikz', desc: 'Programmatic vector graphics, diagrams, and plots' },
  { name: 'xcolor', desc: 'Flexible color definitions, mixing, and colored text/tables' },
  { name: 'amsthm', desc: 'Customizable theorem, lemma, proposition, and proof environments' },
  { name: 'mathtools', desc: 'Extensions and fixes for amsmath (\coloneqq, dcases, etc.)' },
  { name: 'natbib', desc: 'Author-year and numerical citations (\citet, \citep)' },
  { name: 'biblatex', desc: 'Modern bibliography management with Biber and rich styles' },
  { name: 'geometry', desc: 'Simple page dimensions and margin configuration' },
  { name: 'setspace', desc: 'Double, one-and-a-half, and custom line spacing' },
  { name: 'graphicx', desc: 'Include external images and scale/rotate boxes (\includegraphics)' },
  { name: 'listings', desc: 'Syntax-highlighted source code listings' },
  { name: 'enumitem', desc: 'Fine control over itemize, enumerate, and description lists' },
];

const ACTIVE_PKG_LINE = /^([ \t]*)\\(usepackage|RequirePackage)(?![A-Za-z@])\s*(?:\[([^\]]*)\])?\s*\{([^{}]+)\}(.*)$/;
const COMMENTED_PKG_LINE = /^([ \t]*)(%+[ \t]*)\\(usepackage|RequirePackage)(?![A-Za-z@])\s*(?:\[([^\]]*)\])?\s*\{([^{}]+)\}(.*)$/;

// Parse all active and commented-out \usepackage / \RequirePackage lines in the preamble.
export function parsePreamblePackages(src) {
  if (typeof src !== 'string') return { entries: [], preambleEnd: -1 };
  const end = preambleEnd(src);
  const pre = end < 0 ? src : src.slice(0, end);
  const entries = [];
  let pos = 0;
  while (pos < pre.length) {
    const nl = pre.indexOf('\n', pos);
    const lineEnd = nl < 0 ? pre.length : nl + 1;
    const rawLine = pre.slice(pos, lineEnd);
    const stripped = rawLine.replace(/\r?\n$/, '');

    let m = ACTIVE_PKG_LINE.exec(stripped);
    let commented = false;
    let indent = '', commentPrefix = '', cmd = '', opts = '', listRaw = '', tail = '';
    if (m) {
      [, indent, cmd, opts, listRaw, tail] = m;
    } else {
      m = COMMENTED_PKG_LINE.exec(stripped);
      if (m) {
        commented = true;
        [, indent, commentPrefix, cmd, opts, listRaw, tail] = m;
      }
    }

    if (m) {
      const names = listRaw.split(',').map((s) => s.trim()).filter(Boolean);
      for (const name of names) {
        entries.push({
          name,
          opts: (opts || '').trim(),
          cmd,
          commented,
          indent,
          commentPrefix,
          listRaw,
          tail,
          names,
          multi: names.length > 1,
          lineStart: pos,
          lineEnd,
          rawLine,
        });
      }
    }
    pos = lineEnd;
  }
  return { entries, preambleEnd: end };
}

export function togglePackageCommentEdits(src, entry) {
  const eol = eolOf(src);
  if (entry.commented) {
    // Strip one leading comment marker (% + optional single space)
    const next = entry.rawLine.replace(/^([ \t]*)%[ \t]?/, '$1');
    return [{ s: entry.lineStart, e: entry.lineEnd, t: next }];
  }
  if (!entry.multi) {
    const next = entry.indent + '% ' + entry.rawLine.slice(entry.indent.length);
    return [{ s: entry.lineStart, e: entry.lineEnd, t: next }];
  }
  // Multi-package line: remove entry.name from the active line and add a commented line right below it
  const rest = entry.names.filter((n) => n !== entry.name);
  const optPart = entry.opts ? `[${entry.opts}]` : '';
  const hasNl = /\r?\n$/.test(entry.rawLine);
  const lineEol = entry.rawLine.endsWith('\r\n') ? '\r\n' : hasNl ? '\n' : eol;
  const kept = `${entry.indent}\\${entry.cmd}${optPart}{${rest.join(', ')}}${entry.tail}${lineEol}`;
  const comm = `${entry.indent}% \\${entry.cmd}${optPart}{${entry.name}}${lineEol}`;
  return [{ s: entry.lineStart, e: entry.lineEnd, t: kept + comm }];
}

export function removePackageEdits(src, entry) {
  if (!entry.multi) {
    return [{ s: entry.lineStart, e: entry.lineEnd, t: '' }];
  }
  const rest = entry.names.filter((n) => n !== entry.name);
  const optPart = entry.opts ? `[${entry.opts}]` : '';
  const lineEol = entry.rawLine.endsWith('\r\n') ? '\r\n' : entry.rawLine.endsWith('\n') ? '\n' : '';
  const prefix = entry.commented ? entry.indent + entry.commentPrefix : entry.indent;
  const kept = `${prefix}\\${entry.cmd}${optPart}{${rest.join(', ')}}${entry.tail}${lineEol}`;
  return [{ s: entry.lineStart, e: entry.lineEnd, t: kept }];
}

export function addPackageEdits(src, rawName) {
  const name = String(rawName || '').trim();
  if (!name || !/^[A-Za-z0-9_.-]+$/.test(name)) {
    return { status: 'invalid', edits: [] };
  }
  const { entries } = parsePreamblePackages(src);
  const active = entries.find((e) => !e.commented && e.name === name);
  if (active) {
    return { status: 'exists', edits: [] };
  }
  const commented = entries.find((e) => e.commented && e.name === name);
  if (commented) {
    return { status: 'uncommented', edits: togglePackageCommentEdits(src, commented) };
  }
  const edits = usePackage(src, name, null);
  return { status: edits.length ? 'added' : 'exists', edits };
}

function caretAnchorRect(app) {
  const box = app.root ? app.root.getBoundingClientRect() : { left: 80, top: 80, right: 600, bottom: 100 };
  const midX = Math.max(40, Math.round((box.left + box.right) / 2 - 210));
  return { left: midX, top: Math.max(56, box.top + 16), right: midX + 420, bottom: Math.max(76, box.top + 36), width: 420, height: 20 };
}

export function openPackageManager(app, at) {
  const mainFile = app.main;
  const src0 = app.src(mainFile);
  if (typeof src0 !== 'string') return false;

  const c = (at && at.c) || (app.caretNow && app.caretNow());
  const origCaret = (c && !c.ghost && c.f != null)
    ? (c.collapsed === false && c.b > c.a ? { f: c.f, selA: c.a, selB: c.b } : { f: c.f, p: c.a, bias: 1 })
    : null;

  const rect = caretAnchorRect(app);
  const p = app.makePop(null, 'pop-pkgmgr', 'Preamble & Package Manager');
  app.pop.rect = rect;
  app.pop.returnCaret = origCaret;

  const head = mk('div', 'pkg-head');
  head.append(mk('span', 'pkg-title', 'Preamble & Packages'));
  const jumpBtn = mk('button', 'pkg-jump', 'Jump to Preamble');
  jumpBtn.type = 'button';
  jumpBtn.title = 'Open the LaTeX source pane at the document preamble';
  head.append(jumpBtn);
  p.append(head);

  const inp = mk('input', 'code pkg-q');
  inp.type = 'text';
  inp.id = 'pop-pkg-q';
  inp.placeholder = 'Search loaded or catalog packages, or type any package name…';
  inp.autocomplete = 'off';
  inp.spellcheck = false;
  inp.setAttribute('aria-label', 'Search or add LaTeX package');
  p.append(inp);

  const body = mk('div', 'pkg-body');
  p.append(body);

  const foot = mk('div', 'pkg-foot', 'Up/Down to select · Enter to add · Esc to close');
  p.append(foot);

  let addItems = [];
  let selIdx = 0;

  const commitMain = (edits, msg) => {
    if (!edits.length) return;
    const mapped = edits.map((ed) => ({ f: mainFile, s: ed.s, e: ed.e, t: ed.t }));
    app.closeGroup();
    app.commit(mapped, null, 'preamble');
    app.closeGroup();
    if (msg) app.toast(msg);
    render();
    inp.focus();
  };

  const doAdd = (name) => {
    const src = app.src(mainFile) || '';
    const res = addPackageEdits(src, name);
    if (res.status === 'invalid') {
      app.toast('Invalid package name: ' + name);
      return;
    }
    if (res.status === 'exists') {
      app.toast(`Package ${name} is already loaded.`);
      return;
    }
    if (res.status === 'uncommented') {
      commitMain(res.edits, `Uncommented \\usepackage{${name}}`);
      return;
    }
    commitMain(res.edits, `Added \\usepackage{${name}}`);
  };

  jumpBtn.addEventListener('click', async () => {
    const src = app.src(mainFile) || '';
    const { entries, preambleEnd: pe } = parsePreamblePackages(src);
    const pos = entries.length ? entries[0].lineStart : Math.max(0, Math.min(pe >= 0 ? pe : 0, src.indexOf('\\documentclass') >= 0 ? src.indexOf('\\documentclass') : 0));
    if (app.pop) app.pop.returnCaret = null;
    app.closePop();
    if (!document.body.classList.contains('src-on')) {
      await app.toggleSource(true);
    }
    await app.ensureCM();
    await app.reveal(mainFile, pos, true);
  });

  const syncSel = () => {
    const rows = body.querySelectorAll('.pkg-add-item');
    rows.forEach((r, idx) => {
      r.classList.toggle('on', idx === selIdx);
      r.setAttribute('aria-selected', idx === selIdx ? 'true' : 'false');
    });
    const cur = rows[selIdx];
    if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest' });
  };

  const render = () => {
    const src = app.src(mainFile) || '';
    const { entries, preambleEnd: pe } = parsePreamblePackages(src);
    const raw = inp.value.trim();
    const q = raw.toLowerCase();

    body.textContent = '';

    // Section 1: Loaded Packages
    const loadedSec = mk('div', 'pkg-sec');
    const loadedFiltered = entries.filter((e) => !q || (e.name + ' ' + e.opts).toLowerCase().includes(q));
    loadedSec.append(mk('div', 'pkg-sec-hdr', `Loaded Packages (${entries.filter((e) => !e.commented).length})`));

    if (pe < 0) {
      loadedSec.append(mk('div', 'pkg-empty', 'No \\begin{document} preamble boundary found in this file.'));
    } else if (!loadedFiltered.length) {
      loadedSec.append(mk('div', 'pkg-empty', entries.length ? 'No loaded packages match your filter.' : 'No \\usepackage lines in preamble yet.'));
    } else {
      const list = mk('div', 'pkg-loaded-list');
      for (const entry of loadedFiltered) {
        const row = mk('div', 'pkg-loaded-row' + (entry.commented ? ' is-commented' : ''));
        row.dataset.pkg = entry.name;
        const info = mk('div', 'pkg-loaded-info');
        info.append(mk('span', 'pkg-name mono', entry.name));
        if (entry.opts) info.append(mk('span', 'pkg-opts mono', '[' + entry.opts + ']'));
        if (entry.commented) info.append(mk('span', 'pkg-badge', 'commented'));
        row.append(info);

        const acts = mk('div', 'pkg-actions');
        const toggleBtn = mk('button', 'pkg-act', entry.commented ? 'Uncomment' : 'Comment');
        toggleBtn.type = 'button';
        toggleBtn.dataset.action = entry.commented ? 'uncomment' : 'comment';
        toggleBtn.addEventListener('click', () => {
          const curSrc = app.src(mainFile) || '';
          const fresh = parsePreamblePackages(curSrc).entries.find((e) => e.name === entry.name && e.commented === entry.commented);
          if (!fresh) return;
          commitMain(togglePackageCommentEdits(curSrc, fresh), (fresh.commented ? 'Uncommented ' : 'Commented ') + fresh.name);
        });
        const remBtn = mk('button', 'pkg-act pkg-act-del', 'Remove');
        remBtn.type = 'button';
        remBtn.dataset.action = 'remove';
        remBtn.addEventListener('click', () => {
          const curSrc = app.src(mainFile) || '';
          const fresh = parsePreamblePackages(curSrc).entries.find((e) => e.name === entry.name && e.commented === entry.commented);
          if (!fresh) return;
          commitMain(removePackageEdits(curSrc, fresh), `Removed \\usepackage{${fresh.name}}`);
        });
        acts.append(toggleBtn, remBtn);
        row.append(acts);
        list.append(row);
      }
      loadedSec.append(list);
    }
    body.append(loadedSec);

    // Section 2: Add Package (Curated Academic Catalog + Custom)
    const activeSet = new Set(entries.filter((e) => !e.commented).map((e) => e.name));
    const addSec = mk('div', 'pkg-sec');
    addSec.append(mk('div', 'pkg-sec-hdr', 'Add Package'));

    const matched = CURATED_PACKAGES.filter((c) => !q || (c.name + ' ' + c.desc).toLowerCase().includes(q));
    addItems = matched.map((c) => ({ ...c, loaded: activeSet.has(c.name), custom: false }));
    if (raw && /^[A-Za-z0-9_.-]+$/.test(raw) && !addItems.some((x) => x.name === raw)) {
      addItems.unshift({
        name: raw,
        desc: activeSet.has(raw) ? 'Already loaded in preamble' : `Insert \\usepackage{${raw}}`,
        loaded: activeSet.has(raw),
        custom: true,
      });
    }
    if (selIdx >= addItems.length) selIdx = Math.max(0, addItems.length - 1);

    const addList = mk('div', 'pkg-add-list');
    addList.setAttribute('role', 'listbox');
    addList.setAttribute('aria-label', 'Packages to add');
    if (!addItems.length) {
      addList.append(mk('div', 'pkg-empty', 'Type a valid package name (letters, digits, hyphens) to add it.'));
    } else {
      addItems.forEach((it, idx) => {
        const btn = mk('button', 'pkg-add-item' + (idx === selIdx ? ' on' : '') + (it.loaded ? ' is-loaded' : ''));
        btn.type = 'button';
        btn.setAttribute('role', 'option');
        btn.setAttribute('aria-selected', idx === selIdx ? 'true' : 'false');
        btn.dataset.pkgAdd = it.name;
        const top = mk('div', 'pkg-add-top');
        top.append(mk('span', 'pkg-name mono', it.custom ? '+ ' + it.name : it.name));
        if (it.loaded) top.append(mk('span', 'pkg-badge pkg-badge-ok', 'loaded'));
        btn.append(top);
        btn.append(mk('div', 'pkg-desc', it.desc));
        btn.addEventListener('click', () => doAdd(it.name));
        addList.append(btn);
      });
    }
    addSec.append(addList);
    body.append(addSec);
  };

  inp.addEventListener('input', () => { selIdx = 0; render(); });
  p.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (addItems.length) { selIdx = (selIdx + 1) % addItems.length; syncSel(); }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (addItems.length) { selIdx = (selIdx - 1 + addItems.length) % addItems.length; syncSel(); }
    } else if (e.key === 'Enter') {
      if (document.activeElement && document.activeElement.classList.contains('pkg-act')) return;
      if (document.activeElement === jumpBtn) return;
      e.preventDefault();
      if (addItems[selIdx]) doAdd(addItems[selIdx].name);
      else if (inp.value.trim()) doAdd(inp.value.trim());
    }
  });

  render();
  app.positionPop();
  requestAnimationFrame(() => inp.focus());
  return true;
}
