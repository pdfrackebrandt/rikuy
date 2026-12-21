// Power-user UI/UX wave 33: Preamble & Package Hygiene.
//   1. Audit Preamble \usepackage Dependencies (modal with duplicates, hazards & Jump buttons)
//   2. Sort & Deduplicate Preamble \usepackage Lines (keeps hyperref -> bookmark -> cleveref last)
//   3. Insert microtype + hyperref Preamble Setup

import { packages, hasPackage, preambleEnd, stripComments, eolOf } from '../preamble.js';
import { mk } from './dom.js';

const LOAD_BEFORE_HYPERREF = new Set([
  'amsmath', 'amsthm', 'natbib', 'graphicx', 'booktabs', 'geometry',
  'xcolor', 'enumitem', 'subcaption', 'float', 'algorithm', 'algorithmic',
  'algorithm2e', 'siunitx', 'biblatex', 'microtype', 'setspace',
  'tabularx', 'multirow', 'amssymb', 'amsfonts', 'mathtools',
]);

const LATE_ORDER = {
  hyperref: 1,
  bookmark: 2,
  cleveref: 3,
};

function lineOf(src, pos) {
  let n = 1;
  for (let i = 0; i < pos; i++) if (src[i] === '\n') n++;
  return n;
}

function keptCaret(app) {
  const c = app.caretNow && app.caretNow();
  if (!c || c.ghost || c.f == null) return null;
  return c.collapsed ? { f: c.f, p: c.a } : { f: c.f, p: c.a, selA: c.a, selB: c.b };
}

async function jumpTo(app, kept, f, p) {
  if (app.jumpHistory && app.jumpHistory.record && kept) app.jumpHistory.record({ ...kept });
  if (app.pop) app.pop.returnCaret = null;
  if (app.pop) app.closePop();
  const srcOn = typeof document !== 'undefined' && document.body.classList.contains('src-on');
  if (app.reveal && (!srcOn || (app.srcFile || app.main) !== f)) {
    await app.reveal(f, p, true);
    return;
  }
  if (app.cm) {
    const doc = app.cm.getDoc();
    doc.setCursor(doc.posFromIndex(Math.min(p, doc.getValue().length)));
    app.cm.focus();
  } else if (app.restoreCaret) {
    app.restoreCaret({ f, p, bias: 1 }, true);
    if (app.scrollToCaret) app.scrollToCaret();
  }
}

// ---- 1. Audit Preamble \usepackage Dependencies -------------------------------------------------

export function auditPreamblePackages(src) {
  const end = preambleEnd(src);
  const rawPkgs = packages(src, end);
  const items = [];
  for (const p of rawPkgs) {
    const opts = p.opts ? src.slice(p.opts[0] + 1, p.opts[1] - 1).trim() : '';
    for (const nm of p.names) {
      items.push({
        name: nm.name,
        opts,
        cmd: p.cmd,
        s: p.s,
        e: p.e,
        nameS: nm.s,
        line: lineOf(src, nm.s),
      });
    }
  }

  // Duplicates
  const byName = new Map();
  for (const it of items) {
    if (!byName.has(it.name)) byName.set(it.name, []);
    byName.get(it.name).push(it);
  }
  const duplicates = [];
  for (const [name, list] of byName.entries()) {
    if (list.length > 1) {
      duplicates.push({
        kind: 'duplicate',
        name,
        entries: list,
        message: name + ' is loaded ' + list.length + ' times (lines ' + list.map((x) => x.line).join(', ') + ')',
      });
    }
  }

  // Ordering hazards
  const hazards = [];
  const firstIdx = new Map();
  const lastIdx = new Map();
  items.forEach((it, idx) => {
    if (!firstIdx.has(it.name)) firstIdx.set(it.name, idx);
    lastIdx.set(it.name, idx);
  });

  if (firstIdx.has('hyperref')) {
    const hIdx = firstIdx.get('hyperref');
    const hItem = items[hIdx];
    const seenAfter = new Set();
    for (let i = hIdx + 1; i < items.length; i++) {
      const it = items[i];
      if (LOAD_BEFORE_HYPERREF.has(it.name) && !seenAfter.has(it.name)) {
        seenAfter.add(it.name);
        hazards.push({
          kind: 'order',
          pkg: it.name,
          item: it,
          message: 'hyperref (line ' + hItem.line + ') is loaded before ' + it.name + ' (line ' + it.line + '); load hyperref after ' + it.name,
        });
      }
    }
  }

  if (firstIdx.has('cleveref') && lastIdx.has('hyperref')) {
    const cIdx = firstIdx.get('cleveref');
    const hIdx = lastIdx.get('hyperref');
    if (cIdx < hIdx) {
      const cItem = items[cIdx];
      const hItem = items[hIdx];
      hazards.push({
        kind: 'order',
        pkg: 'cleveref',
        item: cItem,
        message: 'cleveref (line ' + cItem.line + ') is loaded before hyperref (line ' + hItem.line + '); load cleveref after hyperref',
      });
    }
  }

  if (firstIdx.has('bookmark') && lastIdx.has('hyperref')) {
    const bIdx = firstIdx.get('bookmark');
    const hIdx = lastIdx.get('hyperref');
    if (bIdx < hIdx) {
      const bItem = items[bIdx];
      const hItem = items[hIdx];
      hazards.push({
        kind: 'order',
        pkg: 'bookmark',
        item: bItem,
        message: 'bookmark (line ' + bItem.line + ') is loaded before hyperref (line ' + hItem.line + '); load bookmark after hyperref',
      });
    }
  }

  return { items, duplicates, hazards };
}

export function openPreambleAuditModal(app, f) {
  const src = f ? app.src(f) : '';
  if (!f || typeof src !== 'string') {
    if (app.toast) app.toast('Open a document first.');
    return false;
  }
  const { items, duplicates, hazards } = auditPreamblePackages(src);
  if (!items.length) {
    if (app.toast) app.toast('No \\usepackage declarations found in the preamble.');
    return false;
  }

  const kept = keptCaret(app);
  const p = app.makePop(null, 'pop-checklist pop-pkg-audit', 'Preamble Package Audit');
  if (!p) return false;
  const W = Math.min(640, window.innerWidth - 16);
  app.pop.rect = { left: window.innerWidth / 2 - W / 2, right: window.innerWidth / 2 + W / 2, top: 56, bottom: 56, width: W, height: 0 };
  if (kept) app.pop.returnCaret = kept;

  const summary = mk('div', 'chk-summary');
  summary.id = 'pux33-pkgaudit-summary';
  summary.setAttribute('aria-live', 'polite');
  summary.textContent =
    items.length + ' package load' + (items.length === 1 ? '' : 's') +
    ' · ' + duplicates.length + ' duplicate' + (duplicates.length === 1 ? '' : 's') +
    ' · ' + hazards.length + ' ordering hazard' + (hazards.length === 1 ? '' : 's');
  p.append(summary);

  const body = mk('div', 'bc-body');
  body.id = 'pux33-pkgaudit-list';
  const jumps = [];

  if (duplicates.length || hazards.length) {
    const warnSec = mk('div', 'bc-group pux33-pkgaudit-issues');
    warnSec.append(mk('div', 'bc-gh', 'Issues (' + (duplicates.length + hazards.length) + ')'));
    for (const d of duplicates) {
      const row = mk('div', 'bc-row pux33-pkgaudit-issue');
      row.dataset.issue = 'duplicate';
      row.append(mk('span', 'bc-key mono', 'DUP ' + d.name));
      row.append(mk('span', 'bc-meta', d.message));
      const target = d.entries[1];
      const btn = mk('button', 'bc-btn chk-jump pux33-pkgaudit-jump', 'Jump');
      btn.type = 'button';
      btn.setAttribute('aria-label', 'Jump to duplicate package ' + d.name + ' on line ' + target.line);
      btn.addEventListener('click', (ev) => { ev.stopPropagation(); jumpTo(app, kept, f, target.s); });
      row.append(btn);
      warnSec.append(row);
      jumps.push(btn);
    }
    for (const h of hazards) {
      const row = mk('div', 'bc-row pux33-pkgaudit-issue');
      row.dataset.issue = 'order';
      row.append(mk('span', 'bc-key mono', 'ORDER'));
      row.append(mk('span', 'bc-meta', h.message));
      const btn = mk('button', 'bc-btn chk-jump pux33-pkgaudit-jump', 'Jump');
      btn.type = 'button';
      btn.setAttribute('aria-label', 'Jump to ordering hazard for ' + h.pkg + ' on line ' + h.item.line);
      btn.addEventListener('click', (ev) => { ev.stopPropagation(); jumpTo(app, kept, f, h.item.s); });
      row.append(btn);
      warnSec.append(row);
      jumps.push(btn);
    }
    body.append(warnSec);
  }

  const allSec = mk('div', 'bc-group pux33-pkgaudit-all');
  allSec.append(mk('div', 'bc-gh', 'Loaded Packages (' + items.length + ')'));
  for (const it of items) {
    const row = mk('div', 'bc-row pux33-pkgaudit-pkg');
    row.dataset.pkg = it.name;
    row.append(mk('span', 'bc-key mono', it.name));
    row.append(mk('span', 'bc-meta', 'line ' + it.line + (it.opts ? ' · [' + it.opts + ']' : '')));
    const btn = mk('button', 'bc-btn chk-jump pux33-pkgaudit-jump', 'Jump');
    btn.type = 'button';
    btn.setAttribute('aria-label', 'Jump to ' + it.name + ' on line ' + it.line);
    btn.addEventListener('click', (ev) => { ev.stopPropagation(); jumpTo(app, kept, f, it.s); });
    row.append(btn);
    allSec.append(row);
    jumps.push(btn);
  }
  body.append(allSec);

  p.append(body);
  p.append(mk('div', 'chk-foot', 'Tab moves between Jump buttons · Enter jumps · Esc closes'));
  app.positionPop();
  requestAnimationFrame(() => { if (jumps.length) jumps[0].focus({ preventScroll: true }); });
  return true;
}

// ---- 2. Sort & Deduplicate Preamble \usepackage Lines -----------------------------------------

// Parse a single preamble line if it is solely a \usepackage[opts]{pkg} statement (optional trailing % comment).
const PLAIN_PKG_LINE_RE = /^([ \t]*)\\usepackage(?:\[([^\]\n]*)\])?\s*\{([^{}\n]+)\}([ \t]*(?:%.*)?)$/;

function parsePlainUsepackageLine(rawLine) {
  const m = PLAIN_PKG_LINE_RE.exec(rawLine);
  if (!m) return null;
  const opts = (m[2] || '').trim();
  const names = m[3].split(',').map((s) => s.trim()).filter(Boolean);
  if (!names.length) return null;
  const primary = names[0].toLowerCase();
  // Priority: regular packages (0), hyperref (1), bookmark (2), cleveref (3)
  let priority = 0;
  for (const nm of names) {
    const pr = LATE_ORDER[nm.toLowerCase()] || 0;
    if (pr > priority) priority = pr;
  }
  const canonical = '\\usepackage' + (opts ? '[' + opts + ']' : '') + '{' + names.join(',') + '}';
  return { rawLine, primary, opts, names, priority, canonical };
}

export function sortPreamblePackagesEdits(src) {
  const end = preambleEnd(src);
  const preEnd = end >= 0 ? end : src.length;
  const pre = src.slice(0, preEnd);
  const eol = eolOf(src);

  // Split preamble into lines with exact character offsets [s, e) (excluding line break) and fullE (including line break)
  const lines = [];
  let i = 0;
  while (i < pre.length) {
    const nl = pre.indexOf('\n', i);
    if (nl < 0) {
      lines.push({ s: i, e: pre.length, fullE: pre.length, text: pre.slice(i), breakStr: '' });
      break;
    }
    const cr = nl > i && pre[nl - 1] === '\r' ? nl - 1 : nl;
    lines.push({ s: i, e: cr, fullE: nl + 1, text: pre.slice(i, cr), breakStr: pre.slice(cr, nl + 1) });
    i = nl + 1;
  }

  const parsed = lines.map((ln) => parsePlainUsepackageLine(ln.text));

  // Track identical canonical \usepackage lines already seen across earlier blocks in the preamble
  const seenGlobal = new Set();
  const edits = [];
  let removedDuplicates = 0;
  let blocksSorted = 0;

  let idx = 0;
  while (idx < lines.length) {
    if (!parsed[idx]) { idx++; continue; }
    const startIdx = idx;
    while (idx < lines.length && parsed[idx]) idx++;
    const endIdx = idx; // exclusive

    const blockLines = [];
    for (let k = startIdx; k < endIdx; k++) {
      const info = parsed[k];
      if (seenGlobal.has(info.canonical)) {
        removedDuplicates++;
        continue;
      }
      seenGlobal.add(info.canonical);
      blockLines.push(info);
    }

    blockLines.sort((a, b) => {
      if (a.priority !== b.priority) return a.priority - b.priority;
      const cmp = a.primary.localeCompare(b.primary);
      if (cmp !== 0) return cmp;
      return a.rawLine.localeCompare(b.rawLine);
    });

    const origBlock = lines.slice(startIdx, endIdx).map((l) => l.text + l.breakStr).join('');
    const lastBreak = lines[endIdx - 1].breakStr;
    const newBlock = blockLines.length
      ? blockLines.map((b, j) => b.rawLine + (j < blockLines.length - 1 ? eol : lastBreak)).join('')
      : '';

    if (newBlock !== origBlock) {
      edits.push({ s: lines[startIdx].s, e: lines[endIdx - 1].fullE, t: newBlock });
      blocksSorted++;
    }
  }

  return { edits, removedDuplicates, blocksSorted };
}

// ---- 3. Insert microtype + hyperref Preamble Setup ---------------------------------------------

export function insertMicrotypeHyperrefEdits(src) {
  const eol = eolOf(src);
  const end = preambleEnd(src);
  const hasMicrotype = hasPackage(src, 'microtype');
  const hasHyperref = hasPackage(src, 'hyperref');

  const toAdd = [];
  const added = [];
  if (!hasMicrotype) { toAdd.push('\\usepackage{microtype}'); added.push('microtype'); }
  if (!hasHyperref) { toAdd.push('\\usepackage[hidelinks]{hyperref}'); added.push('hyperref'); }

  if (!toAdd.length) {
    return { alreadyLoaded: true, edits: [], added: [] };
  }

  let insAt;
  let prefix = '';
  let suffix = eol;

  if (end >= 0) {
    // Insert right before \begin{document}
    insAt = end;
    if (insAt > 0 && src[insAt - 1] !== '\n') prefix = eol;
  } else {
    // No \begin{document}: insert at end of preamble (after last \usepackage or \documentclass, or end of file)
    const pkgs = packages(src, -1);
    if (pkgs.length) {
      insAt = pkgs[pkgs.length - 1].line[1];
      if (insAt > 0 && src[insAt - 1] !== '\n') prefix = eol;
    } else {
      const stripped = stripComments(src);
      const dc = /\\documentclass(?:\[[^\]]*\])?\s*\{[^{}]*\}/.exec(stripped);
      if (dc) {
        const nl = src.indexOf('\n', dc.index + dc[0].length);
        insAt = nl >= 0 ? nl + 1 : src.length;
        if (insAt > 0 && src[insAt - 1] !== '\n') prefix = eol;
      } else {
        insAt = src.length;
        if (insAt > 0 && src[insAt - 1] !== '\n') prefix = eol;
      }
    }
  }

  const text = prefix + toAdd.join(eol) + suffix;
  return {
    alreadyLoaded: false,
    edits: [{ s: insAt, e: insAt, t: text }],
    added,
  };
}
