// Quick Add BibTeX Entry Dialog (Power-user wave 12):
// Fast, keyboard-first modal/popover dialog with two modes (tabs):
// 1. Structured Form: Entry Type, auto-suggested editable Cite Key, Author, Title, Year, Journal/Venue, DOI/URL
// 2. Raw BibTeX Paste: monospace textarea with live cite-key extraction and balanced-brace validation
// Actions: Add & Insert \cite{key} (default) and Add to Bibliography Only.

import { mk } from './dom.js';
import { parseBib, bibKey, bibEntryText, bibAppendEdit, bibEscape } from '../bib.js';
import { sourceFiles, allSources } from './sourceform.js';

const SAFE_KEY = /^[A-Za-z0-9_:.+/-]{1,80}$/;

export const QUICK_BIB_TYPES = [
  ['article', 'Article (@article)', 'journal', 'Journal name'],
  ['book', 'Book (@book)', 'publisher', 'Publisher'],
  ['inproceedings', 'InProceedings (@inproceedings)', 'booktitle', 'Conference / Proceedings'],
  ['misc', 'Misc (@misc)', 'howpublished', 'Venue / How published'],
  ['techreport', 'TechReport (@techreport)', 'institution', 'Institution'],
];

export function venueFieldForType(type) {
  const row = QUICK_BIB_TYPES.find((x) => x[0] === type);
  return row ? { field: row[2], label: row[3] } : { field: 'journal', label: 'Journal / Venue' };
}

// Validate balanced braces in raw BibTeX (ignoring escaped \{ and \} and % comments outside quotes/braces)
export function validateBibBraces(text) {
  const s = String(text || '');
  let depth = 0;
  let inQuote = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '\\') { i++; continue; }
    if (c === '"' && depth === 1) { inQuote = !inQuote; continue; }
    if (!inQuote) {
      if (c === '{') depth++;
      else if (c === '}') {
        depth--;
        if (depth < 0) return { ok: false, error: 'Unbalanced braces: extra closing "}"' };
      }
    }
  }
  if (depth > 0) return { ok: false, error: 'Unbalanced braces: ' + depth + ' unclosed "{"' };
  if (inQuote) return { ok: false, error: 'Unclosed quotation mark in BibTeX entry' };
  return { ok: true, error: '' };
}

// Parse a pasted raw BibTeX entry: validates braces and extracts type & cite key
export function parseRawBibEntry(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return { ok: false, error: 'Paste a BibTeX entry starting with @type{key, ...}' };
  const bal = validateBibBraces(trimmed);
  if (!bal.ok) return { ok: false, error: bal.error };
  const head = /^@([A-Za-z][A-Za-z0-9_-]*)s*{s*([^,s{}]+)s*,/m.exec(trimmed);
  if (!head) return { ok: false, error: 'Expected @type{citekey, ...} entry format' };
  const type = head[1].toLowerCase();
  const key = head[2].trim();
  if (!SAFE_KEY.test(key)) return { ok: false, error: 'Invalid cite key "' + key + '"' };
  const map = parseBib(trimmed, 'pasted.bib');
  if (!map || !map.size) return { ok: false, error: 'Could not parse BibTeX entry' };
  const first = map.values().next().value;
  return { ok: true, type: first ? first.type : type, key: first ? first.key : key, text: trimmed.endsWith('\n') ? trimmed : trimmed + '\n' };
}

// Collect all existing cite keys across every .bib file in the project
export function existingBibKeys(app) {
  const keys = new Set();
  for (const e of allSources(app)) keys.add(e.key);
  for (const [name, content] of app.files) {
    if (!/\.bib$/i.test(name) || typeof content !== 'string') continue;
    for (const e of parseBib(content, name).values()) keys.add(e.key);
  }
  return keys;
}

// Detect target .bib file: \bibliography / \addbibresource first, then first .bib in project, else references.bib
export function resolveTargetBibFile(app) {
  const list = sourceFiles(app);
  if (list.length) return { file: list[0].name, created: !app.files.has(list[0].name) };
  for (const name of app.files.keys()) {
    if (/\.bib$/i.test(name)) return { file: name, created: false };
  }
  return { file: 'references.bib', created: true };
}

// Format structured form values into clean BibTeX entry text
export function formatStructuredBib(type, key, data, eol = '\n') {
  const fields = {};
  const put = (k, v) => {
    const t = String(v ?? '').trim();
    if (t) fields[k] = bibEscape(t);
  };
  put('author', data.author);
  put('title', data.title);
  put('year', data.year);
  const vf = venueFieldForType(type).field;
  put(vf, data.venue);
  const du = String(data.doiUrl || '').trim();
  if (du) {
    if (/^(?:https?:\/\/|www\.)/i.test(du)) {
      fields.url = du.replace(/[\\{}\s]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0'));
    } else {
      put('doi', du.replace(/^doi:\s*/i, ''));
    }
  }
  return bibEntryText(type, key, fields, eol);
}

export function openQuickBibDialog(app) {
  const back = app.caretNow();
  const kept = back && !back.ghost && back.f != null
    ? (back.collapsed ? { f: back.f, p: back.a, bias: 1 } : { f: back.f, p: back.a, selA: back.a, selB: back.b })
    : null;
  const savedAt = app.at ? app.at() : null;

  const p = app.makePop(null, 'pop-qb', 'Quick Add BibTeX Entry');
  const W = Math.min(540, window.innerWidth - 16);
  app.pop.rect = { left: (window.innerWidth - W) / 2, right: (window.innerWidth + W) / 2, top: 64, bottom: 64, width: W, height: 0 };
  app.pop.returnCaret = kept;

  const target = resolveTargetBibFile(app);
  const taken = existingBibKeys(app);

  // Target file hint
  const sub = mk('div', 'qb-sub', 'Target: ' + target.file + (target.created ? ' (will be created)' : ''));

  // Mode tabs
  const tabs = mk('div', 'qb-tabs');
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', 'BibTeX entry mode');
  const tabStruct = mk('button', 'qb-tab on', 'Structured Form');
  tabStruct.type = 'button'; tabStruct.id = 'qb-tab-structured';
  tabStruct.setAttribute('role', 'tab'); tabStruct.setAttribute('aria-selected', 'true');
  tabStruct.setAttribute('aria-controls', 'qb-panel-structured');
  const tabRaw = mk('button', 'qb-tab', 'Raw BibTeX Paste');
  tabRaw.type = 'button'; tabRaw.id = 'qb-tab-raw';
  tabRaw.setAttribute('role', 'tab'); tabRaw.setAttribute('aria-selected', 'false');
  tabRaw.setAttribute('aria-controls', 'qb-panel-raw');
  tabs.append(tabStruct, tabRaw);

  // Structured panel
  const panelStruct = mk('div', 'qb-panel');
  panelStruct.id = 'qb-panel-structured';
  panelStruct.setAttribute('role', 'tabpanel');
  panelStruct.setAttribute('aria-labelledby', 'qb-tab-structured');

  const mkRow = (id, labelText, ctrl) => {
    const row = mk('div', 'qb-row');
    const lbl = mk('label', 'qb-lbl', labelText);
    lbl.htmlFor = id;
    ctrl.id = id;
    row.append(lbl, ctrl);
    return { row, lbl, ctrl };
  };

  const typeSel = mk('select', 'qb-in');
  for (const [val, label] of QUICK_BIB_TYPES) typeSel.add(new Option(label, val));
  const keyIn = mk('input', 'qb-in qb-mono');
  keyIn.type = 'text'; keyIn.placeholder = 'e.g. smith2026inference'; keyIn.autocomplete = 'off'; keyIn.spellcheck = false;
  const authorIn = mk('input', 'qb-in');
  authorIn.type = 'text'; authorIn.placeholder = 'e.g. Smith, Jane and Doe, John'; authorIn.autocomplete = 'off';
  const titleIn = mk('input', 'qb-in');
  titleIn.type = 'text'; titleIn.placeholder = 'Paper or book title'; titleIn.autocomplete = 'off';
  const yearIn = mk('input', 'qb-in');
  yearIn.type = 'text'; yearIn.placeholder = String(new Date().getFullYear()); yearIn.autocomplete = 'off';
  const venueIn = mk('input', 'qb-in');
  venueIn.type = 'text'; venueIn.placeholder = 'Journal name'; venueIn.autocomplete = 'off';
  const doiIn = mk('input', 'qb-in');
  doiIn.type = 'text'; doiIn.placeholder = '10.1234/example or https://...'; doiIn.autocomplete = 'off'; doiIn.spellcheck = false;

  const gridTop = mk('div', 'qb-grid2');
  gridTop.append(
    mkRow('qb-type', 'Entry Type', typeSel).row,
    mkRow('qb-key', 'Cite Key', keyIn).row
  );
  const rAuthor = mkRow('qb-author', 'Author', authorIn);
  const rTitle = mkRow('qb-title', 'Title', titleIn);
  const gridMeta = mk('div', 'qb-grid2');
  const rYear = mkRow('qb-year', 'Year', yearIn);
  const rVenue = mkRow('qb-venue', 'Journal / Venue', venueIn);
  gridMeta.append(rYear.row, rVenue.row);
  const rDoi = mkRow('qb-doi', 'DOI / URL', doiIn);

  panelStruct.append(gridTop, rAuthor.row, rTitle.row, gridMeta, rDoi.row);

  // Raw paste panel
  const panelRaw = mk('div', 'qb-panel');
  panelRaw.id = 'qb-panel-raw';
  panelRaw.setAttribute('role', 'tabpanel');
  panelRaw.setAttribute('aria-labelledby', 'qb-tab-raw');
  panelRaw.hidden = true;

  const rawLbl = mk('label', 'qb-lbl', 'Paste BibTeX entry');
  rawLbl.htmlFor = 'qb-raw';
  const rawArea = mk('textarea', 'qb-raw qb-mono');
  rawArea.id = 'qb-raw';
  rawArea.rows = 8;
  rawArea.spellcheck = false;
  rawArea.placeholder = '@article{smith2026,\n  author  = {Smith, Jane},\n  title   = {Causal Inference},\n  journal = {Econometrica},\n  year    = 2026\n}';
  const rawInfo = mk('div', 'qb-raw-info', 'Paste a @type{key, ...} entry to auto-extract its cite key.');
  rawInfo.id = 'qb-raw-info';
  panelRaw.append(rawLbl, rawArea, rawInfo);

  // Inline error & actions
  const errEl = mk('div', 'qb-err');
  errEl.id = 'qb-err';
  errEl.setAttribute('role', 'alert');
  errEl.hidden = true;

  const foot = mk('div', 'qb-foot');
  const btnOnly = mk('button', 'btn', 'Add to Bibliography Only');
  btnOnly.type = 'button'; btnOnly.id = 'qb-add-only';
  const btnCite = mk('button', 'btn primary', 'Add & Insert \\cite{key}');
  btnCite.type = 'button'; btnCite.id = 'qb-add-cite';
  btnCite.dataset.default = '1';
  foot.append(btnOnly, btnCite);

  p.append(sub, tabs, panelStruct, panelRaw, errEl, foot);

  let mode = 'structured';
  let keyEdited = false;

  const showErr = (msg) => {
    errEl.textContent = msg || '';
    errEl.hidden = !msg;
  };

  const updateCiteBtn = (k) => {
    btnCite.textContent = 'Add & Insert \\cite{' + (k || 'key') + '}';
  };

  const autoSuggestKey = () => {
    if (keyEdited) return;
    if (!authorIn.value.trim() && !titleIn.value.trim() && !yearIn.value.trim()) {
      keyIn.value = '';
      updateCiteBtn('');
      return;
    }
    const suggested = bibKey({ author: authorIn.value, title: titleIn.value, year: yearIn.value }, taken);
    keyIn.value = suggested;
    updateCiteBtn(suggested);
  };

  const updateRawStatus = () => {
    const t = rawArea.value.trim();
    if (!t) {
      rawInfo.textContent = 'Paste a @type{key, ...} entry to auto-extract its cite key.';
      rawInfo.className = 'qb-raw-info';
      updateCiteBtn('');
      showErr('');
      return;
    }
    const parsed = parseRawBibEntry(t);
    if (!parsed.ok) {
      rawInfo.textContent = parsed.error;
      rawInfo.className = 'qb-raw-info bad';
      updateCiteBtn('');
      return;
    }
    const dup = taken.has(parsed.key);
    rawInfo.textContent = 'Detected: @' + parsed.type + '{' + parsed.key + '}' + (dup ? ' — duplicate cite key!' : '');
    rawInfo.className = 'qb-raw-info ' + (dup ? 'bad' : 'ok');
    updateCiteBtn(parsed.key);
    if (!dup) showErr('');
  };

  const setMode = (next) => {
    mode = next;
    const isStruct = mode === 'structured';
    tabStruct.classList.toggle('on', isStruct);
    tabStruct.setAttribute('aria-selected', isStruct ? 'true' : 'false');
    tabRaw.classList.toggle('on', !isStruct);
    tabRaw.setAttribute('aria-selected', !isStruct ? 'true' : 'false');
    panelStruct.hidden = !isStruct;
    panelRaw.hidden = isStruct;
    showErr('');
    if (isStruct) {
      updateCiteBtn(keyIn.value.trim());
      authorIn.focus();
    } else {
      updateRawStatus();
      rawArea.focus();
    }
  };

  tabStruct.addEventListener('click', () => setMode('structured'));
  tabRaw.addEventListener('click', () => setMode('raw'));
  tabs.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      setMode(mode === 'structured' ? 'raw' : 'structured');
    }
  });

  typeSel.addEventListener('change', () => {
    const vf = venueFieldForType(typeSel.value);
    venueIn.placeholder = vf.label;
  });
  keyIn.addEventListener('input', () => {
    keyEdited = keyIn.value.trim().length > 0;
    updateCiteBtn(keyIn.value.trim());
    showErr('');
  });
  for (const el of [authorIn, titleIn, yearIn]) {
    el.addEventListener('input', () => { autoSuggestKey(); showErr(''); });
  }
  rawArea.addEventListener('input', updateRawStatus);

  const submit = (insertCite) => {
    let key = '';
    let entryText = '';
    const existingText = app.files.has(target.file) ? (app.src(target.file) || '') : '';
    const eol = /\r\n/.test(existingText.slice(0, 4000)) ? '\r\n' : '\n';

    if (mode === 'structured') {
      const type = typeSel.value || 'article';
      const author = authorIn.value.trim();
      const title = titleIn.value.trim();
      if (!author && !title) {
        showErr('Enter at least an Author or Title.');
        (author ? titleIn : authorIn).focus();
        return;
      }
      key = keyIn.value.trim() || bibKey({ author, title, year: yearIn.value }, taken);
      if (!SAFE_KEY.test(key)) {
        showErr('Cite key may only contain letters, digits, and : _ . - + /');
        keyIn.focus();
        return;
      }
      if (taken.has(key)) {
        showErr('Duplicate cite key "' + key + '" already exists in the bibliography.');
        keyIn.focus();
        return;
      }
      entryText = formatStructuredBib(type, key, {
        author,
        title,
        year: yearIn.value,
        venue: venueIn.value,
        doiUrl: doiIn.value,
      }, eol);
    } else {
      const parsed = parseRawBibEntry(rawArea.value);
      if (!parsed.ok) {
        showErr(parsed.error);
        rawArea.focus();
        return;
      }
      key = parsed.key;
      if (taken.has(key)) {
        showErr('Duplicate cite key "' + key + '" already exists in the bibliography.');
        rawArea.focus();
        return;
      }
      entryText = parsed.text;
    }

    const w = app.refsWork();
    w.apply(target.file, [bibAppendEdit(w.src(target.file), entryText)]);

    let finalCaret = kept;
    let cited = false;
    if (insertCite) {
      let f = kept ? kept.f : null;
      let pos = kept ? kept.p : -1;
      let delEnd = kept && kept.selB != null ? Math.max(kept.selA, kept.selB) : pos;
      let delStart = kept && kept.selA != null ? Math.min(kept.selA, kept.selB) : pos;
      if (f == null && savedAt && savedAt.c && savedAt.c.f != null) {
        f = savedAt.c.f;
        delStart = Math.min(savedAt.c.a, savedAt.c.b);
        delEnd = Math.max(savedAt.c.a, savedAt.c.b);
      }
      if (f != null && app.files.has(f) && delStart >= 0) {
        const citeText = '\\cite{' + key + '}';
        w.apply(f, [{ s: delStart, e: delEnd, t: citeText }]);
        finalCaret = { f, p: delStart + citeText.length, bias: 1 };
        cited = true;
      }
    }

    app.closePop(true);
    w.commit(finalCaret, 'insert');
    if (finalCaret && app.files.has(finalCaret.f)) {
      app.root.focus({ preventScroll: true });
      app.restoreCaret(finalCaret, true);
    }
    const prefix = target.created ? 'Created ' + target.file + ' and added ' : 'Added ';
    app.toast(prefix + key + (cited ? ' · inserted \\cite{' + key + '}' : ' to ' + target.file));
  };

  btnCite.addEventListener('click', () => submit(true));
  btnOnly.addEventListener('click', () => submit(false));

  p.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      app.closePop(true);
      if (kept && app.files.get(kept.f) != null) {
        app.root.focus({ preventScroll: true });
        app.restoreCaret(kept, true);
        app.scrollToCaret();
      } else {
        app.root.focus({ preventScroll: true });
      }
    } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      submit(true);
    }
  });

  app.positionPop();
  authorIn.focus();
  return true;
}
