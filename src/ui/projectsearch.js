// Project-Wide Search & Replace Across Files (power-user wave 15).
// Searches across all .tex, .bib, .sty, .cls (and related text) files in the active project.
// Supports Case Sensitive, Whole Word, Regex toggles, File Filter, grouped results with line
// numbers and highlighted snippets, jump-to-match with jumpHistory recording, and atomic
// Replace (file) / Replace All Across Project in one Undo step.

import { mk } from './dom.js';

const TEXT_FILE_RE = /\.(?:tex|ltx|bib|sty|cls|bst|txt|md)$/i;
const MAX_DISPLAY_MATCHES = 500;

const FILE_FILTERS = [
  { id: 'all', label: 'All files', test: (f) => TEXT_FILE_RE.test(f) },
  { id: 'tex', label: '*.tex', test: (f) => /\.(?:tex|ltx)$/i.test(f) },
  { id: 'bib', label: '*.bib', test: (f) => /\.bib$/i.test(f) },
  { id: 'style', label: '*.sty / *.cls', test: (f) => /\.(?:sty|cls)$/i.test(f) },
];

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function buildSearchRegex(query, opts = {}) {
  if (!query) return { re: null, error: '' };
  let pat = opts.regex ? query : escapeRegex(query);
  if (opts.wholeWord) pat = '\\b(?:' + pat + ')\\b';
  const flags = opts.caseSensitive ? 'g' : 'gi';
  try {
    return { re: new RegExp(pat, flags), error: '' };
  } catch (err) {
    return { re: null, error: err && err.message ? 'Invalid regex: ' + err.message : 'Invalid regular expression.' };
  }
}

export function projectTextFiles(app, fileFilter = 'all') {
  if (!app || !app.files) return [];
  const fdef = FILE_FILTERS.find((x) => x.id === fileFilter) || FILE_FILTERS[0];
  const names = [];
  for (const [f, text] of app.files.entries()) {
    if (typeof text !== 'string') continue;
    if (fdef.test(f)) names.push(f);
  }
  const rank = (f) => (f === app.main ? 0 : /\.(?:tex|ltx)$/i.test(f) ? 1 : /\.bib$/i.test(f) ? 2 : 3);
  names.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
  return names;
}

// Compute 1-based line number, line start/end offsets, and snippet parts for a match [s, e].
function matchSnippet(text, s, e) {
  let line = 1;
  let lineStart = 0;
  for (let i = 0; i < s; i++) {
    if (text.charCodeAt(i) === 10) {
      line++;
      lineStart = i + 1;
    }
  }
  let lineEnd = text.indexOf('\n', e);
  if (lineEnd < 0) lineEnd = text.length;
  if (lineEnd > lineStart && text.charCodeAt(lineEnd - 1) === 13) lineEnd--;

  const rawBefore = text.slice(lineStart, s);
  const match = text.slice(s, e);
  const rawAfter = text.slice(e, lineEnd);

  const MAX_CTX = 34;
  const before = rawBefore.length > MAX_CTX ? '…' + rawBefore.slice(rawBefore.length - MAX_CTX) : rawBefore;
  const after = rawAfter.length > MAX_CTX ? rawAfter.slice(0, MAX_CTX) + '…' : rawAfter;

  return { line, col: s - lineStart + 1, before, match, after };
}

export function searchProjectFiles(app, query, opts = {}) {
  if (!query) return { groups: [], totalMatches: 0, fileCount: 0, error: '', truncated: false };
  const { re, error } = buildSearchRegex(query, opts);
  if (error) return { groups: [], totalMatches: 0, fileCount: 0, error, truncated: false };

  const files = projectTextFiles(app, opts.fileFilter || 'all');
  const groups = [];
  let totalMatches = 0;
  let shownMatches = 0;
  let truncated = false;

  for (const f of files) {
    const text = app.files.get(f);
    if (typeof text !== 'string') continue;
    re.lastIndex = 0;
    const matches = [];
    let fileTotal = 0;
    for (let m; (m = re.exec(text));) {
      const s = m.index;
      const e = s + m[0].length;
      if (m[0].length === 0) {
        re.lastIndex = s + 1;
        if (re.lastIndex > text.length) break;
        continue;
      }
      fileTotal++;
      totalMatches++;
      if (shownMatches < MAX_DISPLAY_MATCHES) {
        const snip = matchSnippet(text, s, e);
        matches.push({ f, s, e, ...snip });
        shownMatches++;
      } else {
        truncated = true;
      }
    }
    if (fileTotal > 0) {
      groups.push({ file: f, count: fileTotal, matches });
    }
  }
  return { groups, totalMatches, fileCount: groups.length, error: '', truncated };
}

// Build atomic edit list for Replace (single file or all matched files).
export function buildReplaceEdits(app, query, replacement, opts = {}) {
  if (!query) return { edits: [], count: 0, fileCount: 0, error: '' };
  const { re, error } = buildSearchRegex(query, opts);
  if (error) return { edits: [], count: 0, fileCount: 0, error };

  const files = opts.onlyFile
    ? (app.files.has(opts.onlyFile) ? [opts.onlyFile] : [])
    : projectTextFiles(app, opts.fileFilter || 'all');

  const edits = [];
  const filesHit = new Set();
  const rep = String(replacement ?? '');

  for (const f of files) {
    const text = app.files.get(f);
    if (typeof text !== 'string') continue;
    re.lastIndex = 0;
    for (let m; (m = re.exec(text));) {
      const s = m.index;
      const e = s + m[0].length;
      if (m[0].length === 0) {
        re.lastIndex = s + 1;
        if (re.lastIndex > text.length) break;
        continue;
      }
      let outText = rep;
      if (opts.regex) {
        // Evaluate regex replacement groups ($1, $&, etc.) on this single match
        const single = new RegExp(re.source, opts.caseSensitive ? '' : 'i');
        outText = m[0].replace(single, rep);
      }
      edits.push({ f, s, e, t: outText });
      filesHit.add(f);
    }
  }
  return { edits, count: edits.length, fileCount: filesHit.size, error: '' };
}

function captureOriginSpot(app, at) {
  const act = typeof document !== 'undefined' ? document.activeElement : null;
  if (act && act.closest && act.closest('#srcpane') && app.cm) {
    const doc = app.cm.getDoc();
    const f = app.srcFile || app.main;
    const from = doc.indexFromPos(doc.getCursor('from'));
    const to = doc.indexFromPos(doc.getCursor('to'));
    const a = Math.min(from, to), b = Math.max(from, to);
    return { f, p: a, selA: b > a ? a : undefined, selB: b > a ? b : undefined, fromSource: true };
  }
  const c = (at && at.c) || (app.caretNow && app.caretNow());
  if (!c || c.ghost || c.f == null) return null;
  return {
    f: c.f,
    p: c.a,
    selA: c.collapsed === false && c.b > c.a ? c.a : undefined,
    selB: c.collapsed === false && c.b > c.a ? c.b : undefined,
    fromSource: false,
  };
}

function isRenderedAt(app, f, s, e) {
  if (!app.renderer || !app.renderer.blocks) return false;
  return app.renderer.blocks.some((B) => B.f === f && B.e > B.s && B.s <= e && B.e >= s);
}

async function jumpToMatch(app, match, originSpot) {
  if (!app || !match) return;
  if (app.jumpHistory && typeof app.jumpHistory.record === 'function' && originSpot) {
    app.jumpHistory.record({ f: originSpot.f, p: originSpot.p, selA: originSpot.selA, selB: originSpot.selB });
  }
  if (app.pop) app.pop.returnCaret = null;
  app.closePop(true);

  const onPage = isRenderedAt(app, match.f, match.s, match.e);
  if (onPage && !/\.bib$|\.sty$|\.cls$/i.test(match.f)) {
    app.goTo(match.f, match.s);
    app.restoreCaret({ f: match.f, p: match.s, selA: match.s, selB: match.e }, true);
    if (document.body.classList.contains('src-on') && app.reveal) {
      await app.reveal(match.f, match.s, false, match.e);
    }
  } else {
    await app.reveal(match.f, match.s, true, match.e);
  }
}

export function openProjectSearch(app, at) {
  if (!app) return false;
  const originSpot = captureOriginSpot(app, at);

  // Pre-fill query from current non-empty single-line selection if any
  let initialQuery = '';
  if (originSpot && originSpot.selA != null && originSpot.selB != null && originSpot.selB > originSpot.selA) {
    const t = app.src(originSpot.f) || '';
    const selText = t.slice(originSpot.selA, originSpot.selB);
    if (selText && !/[\r\n]/.test(selText) && selText.length <= 120) initialQuery = selText;
  }

  const p = app.makePop(null, 'pop-proj-search', 'Search & Replace Across Project');
  const W = Math.min(680, window.innerWidth - 24);
  app.pop.rect = { left: (window.innerWidth - W) / 2, right: (window.innerWidth + W) / 2, top: 56, bottom: 56, width: W, height: 0 };
  app.pop.returnCaret = originSpot && !originSpot.fromSource
    ? (originSpot.selA != null ? { f: originSpot.f, p: originSpot.p, selA: originSpot.selA, selB: originSpot.selB } : { f: originSpot.f, p: originSpot.p, bias: 1 })
    : null;

  const state = {
    caseSensitive: false,
    wholeWord: false,
    regex: false,
    fileFilter: 'all',
    selectedFile: originSpot ? originSpot.f : app.main,
    activeIdx: 0,
    flatRows: [],
    lastResult: { groups: [], totalMatches: 0, fileCount: 0, error: '', truncated: false },
  };

  // Header
  const head = mk('div', 'ps-head');
  head.append(mk('span', 'ps-title', 'Search & Replace Across Project'));
  const filterWrap = mk('label', 'ps-filter-wrap');
  filterWrap.append(mk('span', 'ps-filter-lbl', 'Files:'));
  const filterSel = mk('select', 'ps-filter');
  filterSel.id = 'ps-filter';
  filterSel.setAttribute('aria-label', 'Filter files');
  for (const ff of FILE_FILTERS) {
    const opt = document.createElement('option');
    opt.value = ff.id;
    opt.textContent = ff.label;
    filterSel.append(opt);
  }
  filterWrap.append(filterSel);
  head.append(filterWrap);
  p.append(head);

  // Search row
  const qRow = mk('div', 'ps-row');
  const qInp = mk('input', 'code ps-inp');
  qInp.type = 'text';
  qInp.id = 'ps-q';
  qInp.placeholder = 'Search across project files…';
  qInp.autocomplete = 'off';
  qInp.spellcheck = false;
  qInp.value = initialQuery;
  qInp.setAttribute('aria-label', 'Search query');

  const mkToggle = (id, text, title, key) => {
    const b = mk('button', 'ps-tog', text);
    b.type = 'button';
    b.id = id;
    b.title = title;
    b.setAttribute('aria-label', title);
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => {
      state[key] = !state[key];
      b.classList.toggle('on', state[key]);
      b.setAttribute('aria-pressed', state[key] ? 'true' : 'false');
      refresh();
    });
    return b;
  };
  const btnCase = mkToggle('ps-case', 'Aa', 'Case Sensitive', 'caseSensitive');
  const btnWord = mkToggle('ps-word', 'W', 'Whole Word', 'wholeWord');
  const btnRegex = mkToggle('ps-regex', '.*', 'Regular Expression', 'regex');
  qRow.append(qInp, btnCase, btnWord, btnRegex);
  p.append(qRow);

  // Replace row
  const rRow = mk('div', 'ps-row');
  const rInp = mk('input', 'code ps-inp');
  rInp.type = 'text';
  rInp.id = 'ps-rep';
  rInp.placeholder = 'Replace with…';
  rInp.autocomplete = 'off';
  rInp.spellcheck = false;
  rInp.setAttribute('aria-label', 'Replacement text');

  const btnRepFile = mk('button', 'btn sm ps-act', 'Replace in File');
  btnRepFile.type = 'button';
  btnRepFile.id = 'ps-rep-file';
  const btnRepAll = mk('button', 'btn-pri sm ps-act', 'Replace All');
  btnRepAll.type = 'button';
  btnRepAll.id = 'ps-rep-all';
  rRow.append(rInp, btnRepFile, btnRepAll);
  p.append(rRow);

  // Summary bar
  const summary = mk('div', 'ps-summary');
  summary.id = 'ps-summary';
  summary.setAttribute('role', 'status');
  summary.setAttribute('aria-live', 'polite');
  p.append(summary);

  // Results container
  const results = mk('div', 'ps-results');
  results.id = 'ps-results';
  results.setAttribute('role', 'listbox');
  results.setAttribute('aria-label', 'Project search results');
  p.append(results);

  const foot = mk('div', 'ps-foot', 'Enter jumps to match · ↑/↓ navigates · Esc closes');
  p.append(foot);

  const updateActiveRow = () => {
    state.flatRows.forEach((row, i) => {
      const on = i === state.activeIdx;
      row.el.classList.toggle('on', on);
      row.el.setAttribute('aria-selected', on ? 'true' : 'false');
      if (on) {
        state.selectedFile = row.match.f;
        row.el.scrollIntoView({ block: 'nearest' });
      }
    });
    updateReplaceButtons();
  };

  const updateReplaceButtons = () => {
    const res = state.lastResult;
    const valid = !res.error && res.totalMatches > 0;
    const fileGroup = res.groups.find((g) => g.file === state.selectedFile) || res.groups[0] || null;
    if (fileGroup) state.selectedFile = fileGroup.file;

    btnRepAll.disabled = !valid;
    btnRepAll.textContent = valid
      ? 'Replace All (' + res.totalMatches + ' in ' + res.fileCount + (res.fileCount === 1 ? ' file)' : ' files)')
      : 'Replace All';

    btnRepFile.disabled = !valid || !fileGroup;
    btnRepFile.textContent = valid && fileGroup
      ? 'Replace in ' + fileGroup.file + ' (' + fileGroup.count + ')'
      : 'Replace in File';
  };

  const refresh = () => {
    const q = qInp.value;
    const res = searchProjectFiles(app, q, {
      caseSensitive: state.caseSensitive,
      wholeWord: state.wholeWord,
      regex: state.regex,
      fileFilter: state.fileFilter,
    });
    state.lastResult = res;
    state.flatRows = [];
    state.activeIdx = 0;
    results.replaceChildren();
    summary.className = 'ps-summary';

    if (!q) {
      summary.textContent = 'Type to search across ' + projectTextFiles(app, state.fileFilter).length + ' project ' + (projectTextFiles(app, state.fileFilter).length === 1 ? 'file' : 'files') + '.';
      results.append(mk('div', 'ps-empty', 'Enter a search term or regular expression.'));
      updateReplaceButtons();
      return;
    }

    if (res.error) {
      summary.textContent = res.error;
      summary.classList.add('err');
      results.append(mk('div', 'ps-empty err', res.error));
      updateReplaceButtons();
      return;
    }

    if (!res.totalMatches) {
      summary.textContent = '0 matches found.';
      results.append(mk('div', 'ps-empty', 'No matches for "' + q + '".'));
      updateReplaceButtons();
      return;
    }

    summary.textContent = res.totalMatches + (res.totalMatches === 1 ? ' match' : ' matches') + ' in ' + res.fileCount + (res.fileCount === 1 ? ' file' : ' files') + (res.truncated ? ' (showing first ' + MAX_DISPLAY_MATCHES + ')' : '');

    for (const g of res.groups) {
      const sec = mk('div', 'ps-group');
      sec.dataset.file = g.file;
      const hdr = mk('div', 'ps-ghdr');
      hdr.append(mk('span', 'ps-gfile mono', g.file));
      hdr.append(mk('span', 'ps-gcnt', String(g.count)));
      sec.append(hdr);

      for (const m of g.matches) {
        const idx = state.flatRows.length;
        const row = mk('button', 'ps-item' + (idx === 0 ? ' on' : ''));
        row.type = 'button';
        row.setAttribute('role', 'option');
        row.setAttribute('aria-selected', idx === 0 ? 'true' : 'false');
        row.dataset.file = m.f;
        row.dataset.line = String(m.line);
        row.append(mk('span', 'ps-ln mono', 'L' + m.line));
        const snip = mk('span', 'ps-snip mono');
        if (m.before) snip.append(document.createTextNode(m.before));
        snip.append(mk('mark', 'ps-hi', m.match));
        if (m.after) snip.append(document.createTextNode(m.after));
        row.append(snip);
        row.addEventListener('click', () => jumpToMatch(app, m, originSpot));
        sec.append(row);
        state.flatRows.push({ el: row, match: m });
      }
      results.append(sec);
    }

    if (state.flatRows.length) state.selectedFile = state.flatRows[0].match.f;
    updateReplaceButtons();
  };

  const applyReplace = (onlyFile) => {
    const q = qInp.value;
    if (!q || state.lastResult.error) return;
    const rep = rInp.value;
    const built = buildReplaceEdits(app, q, rep, {
      caseSensitive: state.caseSensitive,
      wholeWord: state.wholeWord,
      regex: state.regex,
      fileFilter: state.fileFilter,
      onlyFile: onlyFile || undefined,
    });
    if (built.error) {
      summary.textContent = built.error;
      summary.classList.add('err');
      return;
    }
    if (!built.edits.length) return;

    const keepCaret = originSpot && !originSpot.fromSource && app.files.has(originSpot.f)
      ? { f: originSpot.f, p: Math.min(originSpot.p, (app.src(originSpot.f) || '').length), bias: 1 }
      : null;

    app.closeGroup();
    app.commit(built.edits, keepCaret, 'project-replace');
    app.closeGroup();

    // Keep Source pane in sync if visible
    if (document.body.classList.contains('src-on') && app.cm && app.showSrcFile) {
      app.showSrcFile(app.srcFile || app.main);
    }

    app.toast('Replaced ' + built.count + (built.count === 1 ? ' match' : ' matches') + ' in ' + built.fileCount + (built.fileCount === 1 ? ' file.' : ' files.'));
    refresh();
  };

  qInp.addEventListener('input', refresh);
  filterSel.addEventListener('change', () => {
    state.fileFilter = filterSel.value;
    refresh();
  });
  btnRepFile.addEventListener('click', () => applyReplace(state.selectedFile));
  btnRepAll.addEventListener('click', () => applyReplace(null));

  p.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' && state.flatRows.length) {
      e.preventDefault();
      state.activeIdx = (state.activeIdx + 1) % state.flatRows.length;
      updateActiveRow();
    } else if (e.key === 'ArrowUp' && state.flatRows.length) {
      e.preventDefault();
      state.activeIdx = (state.activeIdx - 1 + state.flatRows.length) % state.flatRows.length;
      updateActiveRow();
    } else if (e.key === 'Enter') {
      if (document.activeElement === rInp) {
        e.preventDefault();
        applyReplace(null);
      } else if (state.flatRows[state.activeIdx]) {
        e.preventDefault();
        jumpToMatch(app, state.flatRows[state.activeIdx].match, originSpot);
      }
    }
  });

  refresh();
  app.positionPop();
  requestAnimationFrame(() => {
    qInp.focus();
    if (initialQuery) qInp.select();
  });
  return true;
}
