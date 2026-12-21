// Power-user UI/UX wave 18: Academic Table Column Alignment Popover & Numeric Row Sorting
// - Edit Table Column Alignments: keyboard popover showing each column (Col 1, Col 2, ...) with
//   header preview and l / c / r / S alignment buttons, auto-inserting \usepackage{siunitx}
//   when any S column is chosen, in one atomic Undo step.
// - Sort Table Rows Ascending / Descending (by Active Column): numeric-aware sort (stripping
//   \textbf{}, $...$, commas, %, * significance stars) preserving header rows (above \midrule
//   or row 0) and table rules in one atomic Undo step.

import { mk } from './dom.js';

const SUPPORTED_ENVS = new Set(['tabular', 'tabular*', 'tabularx']);
const ALIGN_OPTS = [
  { id: 'l', label: 'l', title: 'Left aligned' },
  { id: 'c', label: 'c', title: 'Centered' },
  { id: 'r', label: 'r', title: 'Right aligned' },
  { id: 'S', label: 'S', title: 'Decimal aligned (siunitx)' },
];

function cleanCellPreview(raw) {
  if (!raw) return '';
  let s = raw
    .replace(/%[^\n]*/g, '')
    .replace(/\\(?:textbf|textit|emph|text|mathrm|mathbf|mathit|num|underline|textsc)\s*\{([^{}]*)\}/g, '$1')
    .replace(/\\[a-zA-Z@]+\*?(?:\[[^\]]*\])?/g, ' ')
    .replace(/[$\{\}~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (s.length > 26) s = s.slice(0, 25) + '…';
  return s;
}

export function parseTableSortKey(raw) {
  if (!raw) return { isNum: false, empty: true, num: NaN, text: '' };
  let s = raw.replace(/%[^\n]*/g, '').trim();
  // Unwrap nested formatting macros like \textbf{...}, \num{...}, \textcolor{red}{...}
  for (let pass = 0; pass < 4; pass++) {
    const prev = s;
    s = s
      .replace(/\\textcolor\s*\{[^}]*\}\s*\{([^{}]*)\}/g, '$1')
      .replace(/\\color\s*\{[^}]*\}/g, '')
      .replace(/\\(?:textbf|textit|emph|text|mathrm|mathbf|mathit|num|underline|textsc|mbox|hbox)\s*\{([^{}]*)\}/g, '$1')
      .replace(/\\SI\s*\{([^{}]*)\}\s*\{[^}]*\}/g, '$1');
    if (s === prev) break;
  }
  s = s
    .replace(/\\[()]/g, '')
    .replace(/[$\{\}]/g, '')
    .replace(/\u2212/g, '-')
    .replace(/\s+/g, ' ')
    .trim();

  if (!s || /^[-–—]+$/.test(s) || /^n\/?a$/i.test(s)) {
    return { isNum: false, empty: true, num: NaN, text: s };
  }

  // Strip commas, %, trailing significance stars/daggers (*, **, ***, †, ‡), and spaces around sign
  const numCandidate = s
    .replace(/[*†‡]+$/g, '')
    .replace(/%$/g, '')
    .replace(/,/g, '')
    .replace(/^([+-])\s+/, '$1')
    .trim();

  if (/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(numCandidate)) {
    const n = Number(numCandidate);
    if (Number.isFinite(n)) {
      return { isNum: true, empty: false, num: n, text: s };
    }
  }
  return { isNum: false, empty: false, num: NaN, text: s };
}

function getTableHere(app, at) {
  if (!app) return null;
  const ctx = at || (app.ribbonAt && app.ribbonAt());
  if (!ctx) return null;
  const m = ctx.memo || (ctx.memo = {});
  if (!('table' in m)) {
    try { m.table = app.tableHere ? app.tableHere(ctx) : null; } catch { m.table = null; }
  }
  return m.table;
}

export function buildUpdatedSpec(src, T, chosen) {
  const oldSpec = src.slice(T.specS, T.specE);
  const cols = (T.spec && T.spec.cols) || [];
  const hasStars = !!(T.spec && T.spec.stars && T.spec.stars.length);

  if (!hasStars && cols.length === chosen.length && cols.every((c) => c.ls != null && c.le != null)) {
    // Patch individual column letters in reverse order so bars |, @{}, >{}, <{} stay intact
    let out = oldSpec;
    for (let i = cols.length - 1; i >= 0; i--) {
      const col = cols[i];
      if (chosen[i] === col.letter) continue;
      const relS = col.ls - T.specS;
      const relE = col.le - T.specS;
      if (relS >= 0 && relE <= out.length && relS <= relE) {
        out = out.slice(0, relS) + chosen[i] + out.slice(relE);
      }
    }
    return out;
  }

  // Fallback when spec used *{n}{...}
  const hasBars = /\|/.test(oldSpec);
  return hasBars ? '|' + chosen.join('|') + '|' : chosen.join('');
}

export function openTableColumnAlignPopover(app, at) {
  const h = getTableHere(app, at);
  if (!h || !h.T || !SUPPORTED_ENVS.has(h.T.name)) {
    if (app.toast) app.toast('Place the caret inside a tabular, tabular*, or tabularx table.');
    return false;
  }
  const src = app.src(h.f);
  if (typeof src !== 'string') return false;

  const dataRows = h.T.rows.filter((r) => r.kind === 'row');
  const specCols = (h.T.spec && h.T.spec.cols) || [];
  const colCount = specCols.length || (dataRows[0] ? dataRows[0].cells.length : 0);
  if (!colCount) {
    if (app.toast) app.toast('Table has no columns.');
    return false;
  }

  const c = (at && at.c) || (app.caretNow && app.caretNow());
  const kept = c && !c.ghost && c.f != null
    ? (c.collapsed ? { f: c.f, p: c.a, bias: 1 } : { f: c.f, selA: c.a, selB: c.b })
    : null;

  const initial = [];
  const headers = [];
  for (let i = 0; i < colCount; i++) {
    const letter = specCols[i] ? specCols[i].letter : 'l';
    initial.push(letter);
    const cell = dataRows[0] && dataRows[0].cells[i];
    headers.push(cell ? cleanCellPreview(src.slice(cell.cs, cell.ce)) : '');
  }
  const chosen = [...initial];

  const p = app.makePop(null, 'pop-tbl-align', 'Table Column Alignments');
  if (!p) return false;
  if (app.pop) {
    const w = Math.min(440, (typeof innerWidth !== 'undefined' ? innerWidth : 1024) - 24);
    const l = Math.max(12, Math.round(((typeof innerWidth !== 'undefined' ? innerWidth : 1024) - w) / 2));
    app.pop.rect = { left: l, top: 88, right: l + w, bottom: 108 };
    app.pop.returnCaret = kept;
  }

  const head = mk('div', 'tca-head');
  head.append(
    mk('span', 'tca-title', 'Table Column Alignments'),
    mk('span', 'tca-spec', '{' + chosen.join('') + '}'),
  );
  const specBadge = head.lastChild;
  p.append(head);

  const list = mk('div', 'tca-list');
  list.setAttribute('role', 'list');
  p.append(list);

  const note = mk('div', 'tca-note');
  p.append(note);

  const foot = mk('div', 'tca-foot');
  const cancelBtn = mk('button', 'tca-btn', 'Cancel');
  cancelBtn.type = 'button';
  cancelBtn.dataset.action = 'cancel';
  const applyBtn = mk('button', 'tca-btn tca-apply', 'Apply');
  applyBtn.type = 'button';
  applyBtn.dataset.action = 'apply';
  foot.append(cancelBtn, applyBtn);
  p.append(foot);

  let activeRow = Math.min(Math.max(0, h.k || 0), colCount - 1);
  const rowEls = [];

  const updateSummary = () => {
    specBadge.textContent = '{' + chosen.join('') + '}';
    const usesS = chosen.includes('S');
    note.textContent = usesS
      ? 'Decimal alignment (S) will auto-load \\usepackage{siunitx}. · Keys: ↑/↓ row, l/c/r/S align, Enter apply'
      : 'Keys: ↑/↓ select column · l / c / r / S set alignment · Enter apply · Esc close';
    rowEls.forEach((el, idx) => {
      el.classList.toggle('on', idx === activeRow);
      el.querySelectorAll('.tca-seg').forEach((btn) => {
        const isOn = btn.dataset.align === chosen[idx];
        btn.classList.toggle('on', isOn);
        btn.setAttribute('aria-pressed', isOn ? 'true' : 'false');
      });
    });
  };

  for (let i = 0; i < colCount; i++) {
    const row = mk('div', 'tca-row');
    row.setAttribute('role', 'listitem');
    row.dataset.col = String(i);
    row.tabIndex = -1;

    const info = mk('div', 'tca-col-info');
    info.append(
      mk('span', 'tca-col-num', 'Col ' + (i + 1)),
      mk('span', 'tca-col-hdr', headers[i] || '—'),
    );

    const grp = mk('div', 'tca-grp');
    grp.setAttribute('role', 'group');
    grp.setAttribute('aria-label', 'Column ' + (i + 1) + ' alignment');
    for (const opt of ALIGN_OPTS) {
      const btn = mk('button', 'tca-seg', opt.label);
      btn.type = 'button';
      btn.title = opt.title;
      btn.dataset.col = String(i);
      btn.dataset.align = opt.id;
      btn.addEventListener('click', () => {
        activeRow = i;
        chosen[i] = opt.id;
        updateSummary();
      });
      grp.append(btn);
    }

    row.addEventListener('mousedown', () => { activeRow = i; updateSummary(); });
    row.append(info, grp);
    list.append(row);
    rowEls.push(row);
  }

  const applyChanges = () => {
    const curSrc = app.src(h.f);
    if (typeof curSrc !== 'string') return;
    const newSpec = buildUpdatedSpec(curSrc, h.T, chosen);
    const oldSpec = curSrc.slice(h.T.specS, h.T.specE);
    const edits = [];
    if (newSpec !== oldSpec) {
      edits.push({ f: h.f, s: h.T.specS, e: h.T.specE, t: newSpec });
    }
    const wantsSiunitx = chosen.includes('S');
    const pkgEdits = wantsSiunitx && app.packageEdits ? app.packageEdits(['siunitx']) : [];
    const allEdits = [...pkgEdits, ...edits];

    if (app.pop) app.pop.returnCaret = null;
    app.closePop();

    if (!allEdits.length) {
      if (kept) { app.root.focus({ preventScroll: true }); app.restoreCaret(kept, true); }
      if (app.toast) app.toast('Column alignments unchanged.');
      return;
    }

    app.closeGroup();
    app.commit(allEdits, kept, 'table');
    app.closeGroup();
    app.root.focus({ preventScroll: true });
    if (app.toast) {
      app.toast(
        pkgEdits.length
          ? 'Updated column alignments to {' + newSpec + '} (added \\usepackage{siunitx}).'
          : 'Updated column alignments to {' + newSpec + '}.'
      );
    }
  };

  cancelBtn.addEventListener('click', () => app.closePop());
  applyBtn.addEventListener('click', applyChanges);

  p.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      activeRow = (activeRow + 1) % colCount;
      updateSummary();
      const firstBtn = rowEls[activeRow].querySelector('.tca-seg.on') || rowEls[activeRow].querySelector('.tca-seg');
      if (firstBtn) firstBtn.focus({ preventScroll: true });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      activeRow = (activeRow - 1 + colCount) % colCount;
      updateSummary();
      const firstBtn = rowEls[activeRow].querySelector('.tca-seg.on') || rowEls[activeRow].querySelector('.tca-seg');
      if (firstBtn) firstBtn.focus({ preventScroll: true });
    } else if (!e.ctrlKey && !e.metaKey && !e.altKey) {
      const k = e.key;
      if (k === 'l' || k === 'c' || k === 'r' || k === 's' || k === 'S') {
        e.preventDefault();
        chosen[activeRow] = (k === 's' || k === 'S') ? 'S' : k;
        updateSummary();
      } else if (k === 'Enter' && e.target !== cancelBtn) {
        e.preventDefault();
        applyChanges();
      }
    }
  });

  updateSummary();
  if (app.positionPop) app.positionPop();
  requestAnimationFrame(() => {
    const btn = rowEls[activeRow] && (rowEls[activeRow].querySelector('.tca-seg.on') || rowEls[activeRow].querySelector('.tca-seg'));
    if (btn) btn.focus({ preventScroll: true });
  });
  return true;
}

export function sortTableRows(app, at, direction = 'asc') {
  const h = getTableHere(app, at);
  if (!h || !h.T || !SUPPORTED_ENVS.has(h.T.name)) {
    if (app.toast) app.toast('Place the caret inside a tabular, tabular*, or tabularx table.');
    return false;
  }
  const src = app.src(h.f);
  if (typeof src !== 'string') return false;
  const T = h.T;
  const dataRows = T.rows.filter((r) => r.kind === 'row');
  if (dataRows.length < 3) {
    if (app.toast) app.toast('Table needs a header row and at least two data rows to sort.');
    return false;
  }

  const colCount = dataRows[0].cells.length;
  if (!colCount) {
    if (app.toast) app.toast('Table has no columns.');
    return false;
  }

  for (const row of dataRows) {
    if (row.cells.length !== colCount) {
      if (app.toast) app.toast('Cannot sort an irregular table with varying column counts.');
      return false;
    }
    for (const cell of row.cells) {
      const raw = src.slice(cell.cs, cell.ce);
      if (cell.span > 1 || cell.mc || cell.mr || /\\(?:multicolumn|multirow)(?![A-Za-z@])/.test(raw)) {
        if (app.toast) app.toast('Cannot sort a table containing \\multicolumn or \\multirow.');
        return false;
      }
    }
  }

  // Keep header rows fixed: everything above \midrule (if present), otherwise row 0.
  let bodyStartIdx = 1;
  const midIdx = dataRows.findIndex((r, idx) => idx >= 1 && r.lead && r.lead.some((x) => x.name === 'midrule'));
  if (midIdx >= 1) {
    bodyStartIdx = midIdx;
  }

  const bodyRows = dataRows.slice(bodyStartIdx);
  if (bodyRows.length < 2) {
    if (app.toast) app.toast('Need at least two body rows to sort.');
    return false;
  }

  const colIdx = Math.min(Math.max(0, h.k != null ? h.k : 0), colCount - 1);
  const mult = direction === 'desc' ? -1 : 1;

  const entries = bodyRows.map((row, idx) => {
    const lastCell = row.cells[row.cells.length - 1];
    const rowEnd = (lastCell && lastCell.ce >= row.cs)
      ? lastCell.ce
      : (row.sepS != null ? row.sepS : row.e);
    const slice = src.slice(row.cs, rowEnd);
    const cell = row.cells[colIdx];
    const key = parseTableSortKey(cell ? src.slice(cell.cs, cell.ce) : '');
    return { idx, row, s: row.cs, e: rowEnd, slice, key };
  });

  const sorted = [...entries].sort((a, b) => {
    if (a.key.empty && b.key.empty) return a.idx - b.idx;
    if (a.key.empty) return 1;
    if (b.key.empty) return -1;
    if (a.key.isNum && b.key.isNum) {
      if (a.key.num !== b.key.num) return (a.key.num - b.key.num) * mult;
      return a.idx - b.idx;
    }
    const cmp = a.key.text.localeCompare(b.key.text, undefined, { numeric: true, sensitivity: 'base' });
    if (cmp !== 0) return cmp * mult;
    return a.idx - b.idx;
  });

  const edits = [];
  for (let i = 0; i < entries.length; i++) {
    if (entries[i].slice !== sorted[i].slice) {
      edits.push({ f: h.f, s: entries[i].s, e: entries[i].e, t: sorted[i].slice });
    }
  }

  if (!edits.length) {
    if (app.toast) app.toast('Table rows are already sorted ' + (direction === 'desc' ? 'descending' : 'ascending') + ' by Col ' + (colIdx + 1) + '.');
    return true;
  }

  const c = (at && at.c) || (app.caretNow && app.caretNow());
  const caret = c && !c.ghost && c.f != null ? { f: c.f, p: c.a, bias: 1 } : null;

  app.closeGroup();
  app.commit(edits, caret, 'table');
  app.closeGroup();
  if (app.toast) app.toast('Sorted ' + bodyRows.length + ' rows ' + (direction === 'desc' ? 'descending' : 'ascending') + ' by Col ' + (colIdx + 1) + '.');
  return true;
}
