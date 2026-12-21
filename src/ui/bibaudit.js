// Power-user UI/UX wave 46: Bibliography & .bib Hygiene (Tell Me only).
//   - Sort Bibliography Entries Alphabetically (.bib or \begin{thebibliography})
//   - Audit Bibliography Entries & Missing Fields (duplicates, required fields, uncited, missing cited, Jump)
//   - Format Bibliography Entries Consistently (lowercase @type, 2-space indent, aligned =, {...} values, trailing commas, single blank line)
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { mk } from './dom.js';

const MONTHS = new Set(['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']);
const SPECIAL_TYPES = new Set(['preamble', 'string', 'comment']);

function lineOf(src, pos) {
  let n = 1;
  for (let i = 0; i < pos && i < src.length; i++) if (src[i] === '\n') n++;
  return n;
}

// ---- BibTeX parser -----------------------------------------------------------------------------

export function scanBibTopLevel(text) {
  const blocks = [];
  let i = 0;
  const n = text.length;
  while (i < n) {
    const start = i;
    // Skip whitespace & % comments
    if (/\s/.test(text[i]) || text[i] === '%') {
      while (i < n) {
        if (text[i] === '%') {
          while (i < n && text[i] !== '\n') i++;
        } else if (/\s/.test(text[i])) {
          i++;
        } else {
          break;
        }
      }
      blocks.push({ kind: 'junk', start, end: i });
      continue;
    }
    if (text[i] === '@') {
      const m = /^@([A-Za-z]+)\s*([{(])/.exec(text.slice(i));
      if (m) {
        const typeRaw = m[1];
        const type = typeRaw.toLowerCase();
        const open = m[2];
        const close = open === '{' ? '}' : ')';
        let p = i + m[0].length;
        let depth = 1;
        let inQuote = false;
        while (p < n && depth > 0) {
          const ch = text[p];
          if (ch === '\\') { p += 2; continue; }
          if (ch === '"' && depth === 1) inQuote = !inQuote;
          else if (!inQuote) {
            if (ch === open) depth++;
            else if (ch === close) depth--;
          }
          p++;
        }
        const end = p;
        if (SPECIAL_TYPES.has(type)) {
          blocks.push({ kind: 'special', type, start, end, line: lineOf(text, start) });
        } else {
          const inner = text.slice(i + m[0].length, Math.max(i + m[0].length, end - 1));
          const parsed = parseBibInner(inner);
          blocks.push({
            kind: 'entry',
            typeRaw,
            type,
            open,
            close,
            key: parsed.key,
            fields: parsed.fields,
            start,
            end,
            line: lineOf(text, start),
          });
        }
        i = end;
        continue;
      }
    }
    // Non-entry text chunk
    while (i < n && text[i] !== '@') i++;
    blocks.push({ kind: 'junk', start, end: i });
  }
  return blocks;
}

export function parseBibInner(inner) {
  let i = 0;
  const n = inner.length;
  while (i < n && /\s/.test(inner[i])) i++;
  const ks = i;
  while (i < n && inner[i] !== ',' && !/\s/.test(inner[i])) i++;
  const key = inner.slice(ks, i).trim();
  while (i < n && /\s/.test(inner[i])) i++;
  if (inner[i] === ',') i++;

  const fields = [];
  while (i < n) {
    while (i < n && (/\s/.test(inner[i]) || inner[i] === ',')) i++;
    if (i >= n) break;
    const ns = i;
    while (i < n && /[A-Za-z0-9_\-]/.test(inner[i])) i++;
    const name = inner.slice(ns, i).trim();
    if (!name) break;
    while (i < n && /\s/.test(inner[i])) i++;
    if (inner[i] !== '=') break;
    i++;
    while (i < n && /\s/.test(inner[i])) i++;
    const vs = i;
    // Read value (may contain # concatenations)
    for (;;) {
      if (i >= n) break;
      if (inner[i] === '{') {
        let d = 0;
        for (; i < n; i++) {
          if (inner[i] === '\\') { i++; continue; }
          if (inner[i] === '{') d++;
          else if (inner[i] === '}') { d--; if (d === 0) { i++; break; } }
        }
      } else if (inner[i] === '"') {
        i++;
        let d = 0;
        for (; i < n; i++) {
          if (inner[i] === '\\') { i++; continue; }
          if (inner[i] === '{') d++;
          else if (inner[i] === '}') d = Math.max(0, d - 1);
          else if (inner[i] === '"' && d === 0) { i++; break; }
        }
      } else {
        while (i < n && inner[i] !== ',' && inner[i] !== '#' && inner[i] !== '\n' && inner[i] !== '\r') i++;
      }
      let q = i;
      while (q < n && /\s/.test(inner[q])) q++;
      if (inner[q] === '#') {
        i = q + 1;
        while (i < n && /\s/.test(inner[i])) i++;
        continue;
      }
      break;
    }
    const value = inner.slice(vs, i).trim();
    fields.push({ name: name.toLowerCase(), rawName: name, value });
    while (i < n && /\s/.test(inner[i])) i++;
    if (inner[i] === ',') i++;
  }
  return { key, fields };
}

// ---- 1. Sort Bibliography Entries Alphabetically -----------------------------------------------

export function sortBibTextEdit(text) {
  const blocks = scanBibTopLevel(text);
  const entries = blocks.filter((b) => b.kind === 'entry');
  if (!entries.length) return { error: 'no-entries' };

  // Keep everything before the first entry (leading comments, @preamble, @string) plus any @preamble/@string
  const firstEntryIdx = blocks.findIndex((b) => b.kind === 'entry');
  const preambleParts = [];
  for (let i = 0; i < firstEntryIdx; i++) preambleParts.push(text.slice(blocks[i].start, blocks[i].end));
  const extraSpecials = [];
  for (let i = firstEntryIdx + 1; i < blocks.length; i++) {
    if (blocks[i].kind === 'special') extraSpecials.push(text.slice(blocks[i].start, blocks[i].end).trim());
  }

  const keyed = entries.map((b, idx) => ({
    key: b.key,
    keyLower: b.key.toLowerCase(),
    text: text.slice(b.start, b.end).trim(),
    idx,
  }));

  const sorted = keyed.slice().sort((a, b) => {
    if (a.keyLower < b.keyLower) return -1;
    if (a.keyLower > b.keyLower) return 1;
    return a.idx - b.idx;
  });

  const alreadySorted = sorted.every((x, i) => x.idx === i) && !extraSpecials.length;
  if (alreadySorted) return { already: true, count: entries.length };

  let head = preambleParts.join('');
  if (extraSpecials.length) {
    head = (head.trimEnd() ? head.trimEnd() + '\n\n' : '') + extraSpecials.join('\n\n') + '\n\n';
  } else if (head && !head.endsWith('\n\n')) {
    head = head.trimEnd() ? head.trimEnd() + '\n\n' : '';
  }

  const out = head + sorted.map((x) => x.text).join('\n\n') + '\n';
  if (out === text) return { already: true, count: entries.length };
  return { edit: { s: 0, e: text.length, t: out }, count: entries.length, mode: 'bib' };
}

export function sortThebibliographyEdit(src) {
  const masked = maskIgnoredExtended(src);
  const bm = /\\begin\{thebibliography\}(?:\{[^{}]*\})?/.exec(masked);
  if (!bm) return { error: 'no-thebibliography' };
  const bodyStart = bm.index + bm[0].length;
  const em = /\\end\{thebibliography\}/.exec(masked.slice(bodyStart));
  if (!em) return { error: 'no-thebibliography' };
  const bodyEnd = bodyStart + em.index;

  const bodyRaw = src.slice(bodyStart, bodyEnd);
  const bodyMasked = masked.slice(bodyStart, bodyEnd);

  const re = /\\bibitem(?:\[[^\]]*\])?\{([^{}]+)\}/g;
  const starts = [];
  let m;
  while ((m = re.exec(bodyMasked))) {
    const key = bodyRaw.slice(m.index + m[0].lastIndexOf('{') + 1, m.index + m[0].length - 1).trim();
    starts.push({ index: m.index, key, keyLower: key.toLowerCase() });
  }
  if (!starts.length) return { error: 'no-bibitems' };

  const prefix = bodyRaw.slice(0, starts[0].index);
  const items = starts.map((st, idx) => {
    const end = idx + 1 < starts.length ? starts[idx + 1].index : bodyRaw.length;
    return {
      key: st.key,
      keyLower: st.keyLower,
      text: bodyRaw.slice(st.index, end).trim(),
      idx,
    };
  });

  const sorted = items.slice().sort((a, b) => {
    if (a.keyLower < b.keyLower) return -1;
    if (a.keyLower > b.keyLower) return 1;
    return a.idx - b.idx;
  });

  if (sorted.every((x, i) => x.idx === i)) return { already: true, count: items.length };

  const lead = prefix.trim() ? prefix.trimEnd() + '\n\n' : '\n';
  const rebuilt = lead + sorted.map((x) => x.text).join('\n\n') + '\n';
  return { edit: { s: bodyStart, e: bodyEnd, t: rebuilt }, count: items.length, mode: 'thebibliography' };
}

// ---- 2. Format Bibliography Entries Consistently -----------------------------------------------

function normalizeBibValue(val) {
  const v = val.trim();
  if (!v) return '{}';
  // Preserve pure integers (e.g. 2024), 3-letter month macros (jan..dec), and # concatenations
  if (/^\d+$/.test(v)) return v;
  if (MONTHS.has(v.toLowerCase())) return v.toLowerCase();
  if (v.includes('#')) return v;
  if (v.startsWith('{') && v.endsWith('}')) return v;
  if (v.startsWith('"') && v.endsWith('"') && v.length >= 2) {
    return '{' + v.slice(1, -1) + '}';
  }
  // Unbraced non-numeric, non-month value -> wrap in {...}
  return '{' + v + '}';
}

export function formatSingleBibEntry(block) {
  const header = '@' + block.type + '{' + block.key + ',';
  if (!block.fields.length) return header + '\n}';
  const maxW = Math.max(...block.fields.map((f) => f.name.length));
  const lines = [header];
  for (const f of block.fields) {
    const pad = ' '.repeat(maxW - f.name.length);
    lines.push('  ' + f.name + pad + ' = ' + normalizeBibValue(f.value) + ',');
  }
  lines.push('}');
  return lines.join('\n');
}

export function formatBibFileEdit(text) {
  const blocks = scanBibTopLevel(text);
  const entries = blocks.filter((b) => b.kind === 'entry');
  if (!entries.length) return { error: 'no-entries' };

  const outParts = [];
  for (const b of blocks) {
    if (b.kind === 'entry') {
      outParts.push(formatSingleBibEntry(b));
    } else if (b.kind === 'special') {
      outParts.push(text.slice(b.start, b.end).trim());
    } else {
      const trimmed = text.slice(b.start, b.end).trim();
      if (trimmed) outParts.push(trimmed);
    }
  }

  const formatted = outParts.join('\n\n') + '\n';
  if (formatted === text) return { already: true, count: entries.length };
  return { edit: { s: 0, e: text.length, t: formatted }, count: entries.length };
}

// ---- 3. Audit Bibliography Entries & Missing Fields --------------------------------------------

function missingRequiredFields(type, fields) {
  const present = new Set(fields.filter((f) => f.value && f.value !== '{}' && f.value !== '""').map((f) => f.name));
  const missing = [];
  if (type === 'article') {
    if (!present.has('author')) missing.push('author');
    if (!present.has('title')) missing.push('title');
    if (!present.has('year') && !present.has('date')) missing.push('year');
    if (!present.has('journal') && !present.has('journaltitle')) missing.push('journal');
  } else if (type === 'book') {
    if (!present.has('author') && !present.has('editor')) missing.push('author/editor');
    if (!present.has('title')) missing.push('title');
    if (!present.has('year') && !present.has('date')) missing.push('year');
  } else if (type === 'inproceedings' || type === 'conference' || type === 'incollection') {
    if (!present.has('author')) missing.push('author');
    if (!present.has('title')) missing.push('title');
    if (!present.has('booktitle')) missing.push('booktitle');
    if (!present.has('year') && !present.has('date')) missing.push('year');
  } else if (type === 'phdthesis' || type === 'mastersthesis') {
    if (!present.has('author')) missing.push('author');
    if (!present.has('title')) missing.push('title');
    if (!present.has('school') && !present.has('institution')) missing.push('school');
    if (!present.has('year') && !present.has('date')) missing.push('year');
  } else if (type === 'techreport') {
    if (!present.has('author')) missing.push('author');
    if (!present.has('title')) missing.push('title');
    if (!present.has('institution')) missing.push('institution');
    if (!present.has('year') && !present.has('date')) missing.push('year');
  }
  return missing;
}

function scanCitationsInTex(src, file) {
  const masked = maskIgnoredExtended(src);
  const re = /\\(?:no|auto|text|paren|foot|full|super|smart|cite[pt]?|Cite[pt]?|citealt|citealp|citeauthor|citeyear|citeyearpar|cite)\*?(?:\[[^\]]*\])*\{([^{}]+)\}/g;
  // Use a clear citation command pattern
  const citeRe = /\\(?:(?:no|auto|text|paren|foot|full|super|smart)?[Cc]ite[a-zA-Z]*\*?)(?:\[[^\]]*\])*\{([^{}]+)\}/g;
  const cites = [];
  let star = false;
  let m;
  while ((m = citeRe.exec(masked))) {
    // Skip \citestyle, \citealias, etc. that are declarations not citations
    const cmdName = m[0].slice(1, m[0].search(/[^A-Za-z]/));
    if (/^(?:citestyle|defcitealias|citetitle)$/i.test(cmdName)) continue;
    const raw = src.slice(m.index + m[0].lastIndexOf('{') + 1, m.index + m[0].length - 1);
    for (const k of raw.split(',').map((x) => x.trim()).filter(Boolean)) {
      if (k === '*') { star = true; continue; }
      cites.push({ key: k, file, pos: m.index, line: lineOf(src, m.index) });
    }
  }
  void re;
  return { cites, star };
}

function scanBibitemsInTex(src, file) {
  const masked = maskIgnoredExtended(src);
  const re = /\\bibitem(?:\[[^\]]*\])?\{([^{}]+)\}/g;
  const out = [];
  let m;
  while ((m = re.exec(masked))) {
    const key = src.slice(m.index + m[0].lastIndexOf('{') + 1, m.index + m[0].length - 1).trim();
    if (key) out.push({ kind: 'bibitem', type: 'bibitem', key, fields: [], file, pos: m.index, line: lineOf(src, m.index) });
  }
  return out;
}

export function auditBibProject(app) {
  const bibFiles = [...app.files.keys()].filter((f) => /\.bib$/i.test(f) && typeof app.src(f) === 'string').sort();
  const texFiles = [...app.files.keys()].filter((f) => /\.(tex|ltx)$/i.test(f) && typeof app.src(f) === 'string').sort();

  const entries = [];
  for (const f of bibFiles) {
    const text = app.src(f);
    for (const b of scanBibTopLevel(text)) {
      if (b.kind === 'entry' && b.key) {
        entries.push({ kind: 'bib', type: b.type, key: b.key, fields: b.fields, file: f, pos: b.start, line: b.line });
      }
    }
  }
  for (const f of texFiles) {
    entries.push(...scanBibitemsInTex(app.src(f), f));
  }

  const allCites = [];
  let nociteStar = false;
  for (const f of texFiles) {
    const r = scanCitationsInTex(app.src(f), f);
    if (r.star) nociteStar = true;
    allCites.push(...r.cites);
  }

  const issues = [];
  const seenKeys = new Map(); // key -> first entry
  for (const e of entries) {
    if (seenKeys.has(e.key)) {
      const first = seenKeys.get(e.key);
      issues.push({
        category: 'duplicate',
        key: e.key,
        file: e.file,
        pos: e.pos,
        line: e.line,
        title: 'Duplicate key: ' + e.key,
        detail: e.file + ':' + e.line + ' · duplicates ' + first.file + ':' + first.line,
      });
    } else {
      seenKeys.set(e.key, e);
    }

    if (e.kind === 'bib') {
      const missing = missingRequiredFields(e.type, e.fields);
      if (missing.length) {
        issues.push({
          category: 'missing-fields',
          key: e.key,
          file: e.file,
          pos: e.pos,
          line: e.line,
          title: 'Missing fields (@' + e.type + ' ' + e.key + ')',
          detail: e.file + ':' + e.line + ' · missing: ' + missing.join(', '),
        });
      }
    }
  }

  const citedKeys = new Set(allCites.map((c) => c.key));
  const definedKeys = new Set(entries.map((e) => e.key));

  // Uncited entries (only if there is at least one .tex file and no \nocite{*})
  if (texFiles.length && !nociteStar) {
    for (const e of entries) {
      if (!citedKeys.has(e.key)) {
        issues.push({
          category: 'uncited',
          key: e.key,
          file: e.file,
          pos: e.pos,
          line: e.line,
          title: 'Uncited key: ' + e.key,
          detail: e.file + ':' + e.line + ' · never cited in project .tex files',
        });
      }
    }
  }

  // Missing cited keys (cited in .tex, not defined in any .bib or thebibliography)
  const reportedMissingCite = new Set();
  for (const c of allCites) {
    if (!definedKeys.has(c.key) && !reportedMissingCite.has(c.key)) {
      reportedMissingCite.add(c.key);
      issues.push({
        category: 'missing-cited',
        key: c.key,
        file: c.file,
        pos: c.pos,
        line: c.line,
        title: 'Undefined citation: ' + c.key,
        detail: c.file + ':' + c.line + ' · cited but not found in bibliography',
      });
    }
  }

  return {
    entriesCount: entries.length,
    issues,
    duplicates: issues.filter((x) => x.category === 'duplicate').length,
    missingFields: issues.filter((x) => x.category === 'missing-fields').length,
    uncited: issues.filter((x) => x.category === 'uncited').length,
    missingCited: issues.filter((x) => x.category === 'missing-cited').length,
  };
}

function keptCaret(app) {
  const c = app.caretNow && app.caretNow();
  if (!c || c.ghost || c.f == null) return null;
  return c.collapsed ? { f: c.f, p: c.a, bias: 1 } : { f: c.f, selA: Math.min(c.a, c.b), selB: Math.max(c.a, c.b) };
}

function jumpToSpot(app, spot, kept) {
  if (app.jumpHistory && app.jumpHistory.record && kept) app.jumpHistory.record({ ...kept });
  if (app.pop) app.pop.returnCaret = null;
  if (app.pop) app.closePop();
  const f = spot.file;
  if (/\.bib$/i.test(f) && app.reveal) {
    app.reveal(f, spot.pos, true);
  } else if (f !== app.main && app.reveal && !(app.renderer && app.renderer.blocks && app.renderer.blocks.some((B) => B.f === f && B.e > B.s))) {
    app.reveal(f, spot.pos, true);
  } else {
    if (app.root) app.root.focus({ preventScroll: true });
    if (app.restoreCaret) app.restoreCaret({ f, p: spot.pos, bias: 1 }, true);
  }
  if (app.scrollToCaret) app.scrollToCaret();
}

export function openBibAuditModal(app) {
  if (!app || !app.files || !app.files.size) return false;
  const r = auditBibProject(app);
  if (!r.entriesCount && !r.issues.length) {
    if (app.toast) app.toast('No .bib files, \bibitem entries, or citations found in the project.');
    return true;
  }
  if (!r.issues.length) {
    if (app.toast) app.toast('Bibliography audit clean: ' + r.entriesCount + ' entr' + (r.entriesCount === 1 ? 'y' : 'ies') + ', 0 issues.');
    return true;
  }

  const parts = [];
  if (r.duplicates) parts.push(r.duplicates + ' duplicate' + (r.duplicates === 1 ? '' : 's'));
  if (r.missingFields) parts.push(r.missingFields + ' missing-field');
  if (r.uncited) parts.push(r.uncited + ' uncited');
  if (r.missingCited) parts.push(r.missingCited + ' undefined citation' + (r.missingCited === 1 ? '' : 's'));
  const summary = r.issues.length + ' issue' + (r.issues.length === 1 ? '' : 's') + ' (' + parts.join(' · ') + ')';
  if (app.toast) app.toast('Bibliography audit: ' + summary + '.');

  const kept = keptCaret(app);
  const p = app.makePop(null, 'pop-checklist pop-bib-audit46', 'Audit Bibliography Entries & Missing Fields');
  if (!p) return false;
  const W = Math.min(620, window.innerWidth - 16);
  app.pop.rect = { left: window.innerWidth / 2 - W / 2, right: window.innerWidth / 2 + W / 2, top: 56, bottom: 56, width: W, height: 0 };
  if (kept) app.pop.returnCaret = kept;

  const sum = mk('div', 'chk-summary', summary);
  sum.setAttribute('aria-live', 'polite');
  p.append(sum);

  const list = mk('div', 'chk-list');
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Audit Bibliography Entries & Missing Fields');
  p.append(list);

  const rows = [];
  let selIdx = 0;
  for (const it of r.issues) {
    const row = mk('div', 'chk-row');
    row.setAttribute('role', 'option');
    row.dataset.category = it.category;
    row.dataset.key = it.key;
    row.dataset.file = it.file;
    row.tabIndex = -1;

    const main = mk('div', 'chk-main');
    main.append(mk('div', 'chk-title', it.title), mk('div', 'chk-detail', it.detail));
    row.append(main);

    const go = () => jumpToSpot(app, it, kept);
    const btn = mk('button', 'chk-jump', 'Jump');
    btn.type = 'button';
    btn.tabIndex = -1;
    btn.setAttribute('aria-label', 'Jump to ' + it.key + ' in ' + it.file);
    btn.addEventListener('click', (e) => { e.stopPropagation(); go(); });
    row.append(btn);
    row.addEventListener('click', () => go());
    list.append(row);
    rows.push({ el: row, go });
  }

  const syncSel = () => rows.forEach((x, i) => {
    x.el.classList.toggle('on', i === selIdx);
    x.el.setAttribute('aria-selected', i === selIdx ? 'true' : 'false');
    x.el.tabIndex = i === selIdx ? 0 : -1;
  });
  p.append(mk('div', 'chk-foot', 'Up/Down to select · Enter to jump · Esc to close'));
  p.addEventListener('keydown', (e) => {
    if (!rows.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      selIdx = (selIdx + (e.key === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length;
      syncSel();
      rows[selIdx].el.focus({ preventScroll: true });
      rows[selIdx].el.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && !(e.target && e.target.tagName === 'BUTTON' && !e.target.classList.contains('chk-jump'))) {
      e.preventDefault();
      rows[selIdx].go();
    }
  });
  syncSel();
  app.positionPop();
  requestAnimationFrame(() => { if (rows.length) rows[0].el.focus({ preventScroll: true }); });
  return true;
}
