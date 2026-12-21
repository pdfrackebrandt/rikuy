// Reference & Citation Integrity Inspector (power-user wave 11).
// Scans all .tex and .bib files in the current project (ignoring % comments and verbatim blocks)
// to surface:
//   - Undefined references (\ref, \eqref, \cref, \Cref, \pageref, \autoref, ...)
//   - Duplicate labels (\label{key} defined more than once)
//   - Missing citations (\cite, \citep, \citet, \citealp, \textcite, \parencite, \autocite, ...)
//   - Unused labels (\label{key} never referenced)
// Keyboard-first popover: filter search, All/Errors/Unused pills, ArrowUp/Down + Enter jump
// (recording into jump history), Esc closes and restores exact caret/selection.

import { parseBib } from '../bib.js';
import { mk } from './dom.js';

const REF_CMDS = new Set([
  'ref', 'eqref', 'cref', 'Cref', 'pageref', 'autoref', 'nameref',
  'vref', 'Vref', 'cpageref', 'Cpageref',
]);

const CITE_CMDS = new Set([
  'cite', 'citep', 'citet', 'citealt', 'citealp', 'citeauthor', 'citeyear',
  'citeyearpar', 'autocite', 'textcite', 'parencite', 'footcite', 'fullcite',
  'nocite', 'supercite', 'smartcite', 'cites', 'parencites', 'textcites',
]);

const VERB_ENVS = ['verbatim', 'verbatim*', 'lstlisting', 'minted', 'comment'];

// Replace comments (%...) and verbatim/code environments and \verb|...| with spaces,
// preserving exact string length and all newline positions so offsets/line numbers remain exact.
export function maskIgnored(src) {
  if (!src) return '';
  const chars = [...src];
  const blank = (from, to) => {
    for (let i = from; i < to; i++) {
      if (chars[i] !== '\n' && chars[i] !== '\r') chars[i] = ' ';
    }
  };

  // 1. Verbatim-like environments
  for (const env of VERB_ENVS) {
    const esc = env.replace('*', '\\*');
    const re = new RegExp('\\\\begin\\{' + esc + '\\}[\\s\\S]*?(?:\\\\end\\{' + esc + '\\}|$)', 'g');
    for (let m; (m = re.exec(src));) blank(m.index, m.index + m[0].length);
  }

  // 2. Inline \verb|...| or \verb*|...|
  const verbRe = /\\verb\*?([^A-Za-z\s\n])/g;
  for (let m; (m = verbRe.exec(src));) {
    const delim = m[1];
    const start = m.index;
    const end = src.indexOf(delim, start + m[0].length);
    if (end > start) {
      blank(start, end + 1);
      verbRe.lastIndex = end + 1;
    }
  }

  // 3. Line comments (unescaped %)
  let i = 0;
  while (i < chars.length) {
    if (chars[i] === '\\') { i += 2; continue; }
    if (chars[i] === '%') {
      const start = i;
      while (i < chars.length && chars[i] !== '\n') i++;
      blank(start, i);
      continue;
    }
    i++;
  }
  return chars.join('');
}

function lineInfo(src, pos) {
  let line = 1;
  for (let i = 0; i < pos; i++) if (src[i] === '\n') line++;
  const ls = src.lastIndexOf('\n', pos - 1) + 1;
  const leIdx = src.indexOf('\n', pos);
  const le = leIdx < 0 ? src.length : leIdx;
  const excerpt = src.slice(ls, le).trim().slice(0, 120);
  return { line, excerpt };
}

function collectBibKeys(app) {
  const keys = new Set();
  if (app.files) {
    for (const [f, text] of app.files.entries()) {
      if (!text) continue;
      if (/\.bib$/i.test(f)) {
        try {
          const parsed = parseBib(text);
          if (Array.isArray(parsed)) {
            for (const e of parsed) if (e && e.key) keys.add(e.key.trim());
          } else if (parsed && typeof parsed === 'object') {
            for (const k of Object.keys(parsed)) keys.add(k.trim());
          }
        } catch {}
        const re = /@[A-Za-z]+\s*\{\s*([^,\s}]+)/g;
        for (let m; (m = re.exec(text));) {
          const k = m[1].trim();
          if (k && !/^(preamble|string|comment)$/i.test(k)) keys.add(k);
        }
      } else if (/\.tex$/i.test(f)) {
        const masked = maskIgnored(text);
        const biRe = /\\bibitem(?:\[[^\]]*\])?\s*\{([^}]*)\}/g;
        for (let m; (m = biRe.exec(masked));) {
          const k = m[1].trim();
          if (k) keys.add(k);
        }
      }
    }
  }
  const mb = app.model && app.model.bib;
  if (mb) {
    if (mb instanceof Map) { for (const k of mb.keys()) keys.add(String(k).trim()); }
    else if (typeof mb === 'object') { for (const k of Object.keys(mb)) keys.add(String(k).trim()); }
  }
  return keys;
}

export function scanReferenceIntegrity(app) {
  const labelsByKey = new Map();
  const refs = [];
  const cites = [];
  const bibKeys = collectBibKeys(app);

  // Match \cmd*?[opt][opt]{arg}
  const cmdRe = /\\([A-Za-z]+)\*?\s*(?:\[[^\]]*\]\s*)*\{([^{}]*)\}/g;

  if (app.files) {
    for (const [f, text] of app.files.entries()) {
      if (!/\.tex$/i.test(f) || !text) continue;
      const masked = maskIgnored(text);
      cmdRe.lastIndex = 0;
      for (let m; (m = cmdRe.exec(masked));) {
        const cmd = m[1];
        const arg = m[2];
        const s = m.index;
        const e = s + m[0].length;
        if (cmd === 'label') {
          const key = arg.trim();
          if (!key) continue;
          const info = lineInfo(text, s);
          if (!labelsByKey.has(key)) labelsByKey.set(key, []);
          labelsByKey.get(key).push({ f, s, e, key, line: info.line, excerpt: info.excerpt });
        } else if (REF_CMDS.has(cmd)) {
          const info = lineInfo(text, s);
          for (const rawK of arg.split(',')) {
            const key = rawK.trim();
            if (!key) continue;
            refs.push({ f, s, e, cmd, key, line: info.line, excerpt: info.excerpt });
          }
        } else if (CITE_CMDS.has(cmd)) {
          const info = lineInfo(text, s);
          for (const rawK of arg.split(',')) {
            const key = rawK.trim();
            if (!key) continue;
            cites.push({ f, s, e, cmd, key, line: info.line, excerpt: info.excerpt });
          }
        }
      }
    }
  }

  const referencedKeys = new Set(refs.map((r) => r.key));
  const issues = [];

  // 1. Undefined references
  for (const r of refs) {
    if (!labelsByKey.has(r.key)) {
      issues.push({
        kind: 'undefined-ref',
        severity: 'error',
        badge: 'Undefined \\' + r.cmd,
        key: r.key,
        f: r.f,
        s: r.s,
        e: r.e,
        line: r.line,
        excerpt: r.excerpt,
        detail: 'No \\label{' + r.key + '} found in project',
      });
    }
  }

  // 2. Duplicate labels
  for (const [key, defs] of labelsByKey.entries()) {
    if (defs.length > 1) {
      const first = defs[0];
      for (let idx = 1; idx < defs.length; idx++) {
        const d = defs[idx];
        issues.push({
          kind: 'duplicate-label',
          severity: 'error',
          badge: 'Duplicate \\label',
          key,
          f: d.f,
          s: d.s,
          e: d.e,
          line: d.line,
          excerpt: d.excerpt,
          detail: 'Also defined at ' + (first.f === d.f ? 'line ' + first.line : first.f + ':' + first.line),
        });
      }
    }
  }

  // 3. Missing citations
  for (const c of cites) {
    if (!bibKeys.has(c.key)) {
      issues.push({
        kind: 'missing-cite',
        severity: 'error',
        badge: 'Missing \\' + c.cmd,
        key: c.key,
        f: c.f,
        s: c.s,
        e: c.e,
        line: c.line,
        excerpt: c.excerpt,
        detail: 'Not found in .bib files or \\bibitem entries',
      });
    }
  }

  // 4. Unused labels
  for (const [key, defs] of labelsByKey.entries()) {
    if (!referencedKeys.has(key)) {
      const d = defs[0];
      issues.push({
        kind: 'unused-label',
        severity: 'unused',
        badge: 'Unused \\label',
        key,
        f: d.f,
        s: d.s,
        e: d.e,
        line: d.line,
        excerpt: d.excerpt,
        detail: 'Never referenced by \\ref, \\eqref, or \\cref',
      });
    }
  }

  return {
    issues,
    counts: {
      all: issues.length,
      error: issues.filter((x) => x.severity === 'error').length,
      unused: issues.filter((x) => x.severity === 'unused').length,
    },
  };
}

export function openRefInspector(app) {
  const c = app.caretNow && app.caretNow();
  const kept = c && !c.ghost && c.f != null
    ? (c.collapsed ? { f: c.f, p: c.a, bias: 1 } : { f: c.f, selA: c.a, selB: c.b })
    : null;

  const report = scanReferenceIntegrity(app);
  const p = app.makePop(null, 'pop-ri', 'Reference & Citation Inspector');
  const W = Math.min(540, window.innerWidth - 16);
  app.pop.rect = { left: window.innerWidth / 2 - W / 2, right: window.innerWidth / 2 + W / 2, top: 70, bottom: 70, width: W, height: 0 };
  app.pop.returnCaret = kept;

  const search = mk('input', 'code ri-q');
  search.type = 'text';
  search.id = 'pop-ri-q';
  search.placeholder = 'Filter by key, type, file, or snippet…';
  search.autocomplete = 'off';
  search.spellcheck = false;
  search.setAttribute('aria-label', 'Filter reference and citation issues');
  p.append(search);

  let activeFilter = 'all';
  const tabs = mk('div', 'ri-tabs');
  tabs.setAttribute('role', 'group');
  tabs.setAttribute('aria-label', 'Filter by category');

  const pills = [
    { id: 'all', label: 'All', count: report.counts.all },
    { id: 'error', label: 'Errors', count: report.counts.error },
    { id: 'unused', label: 'Unused', count: report.counts.unused },
  ];
  const pillEls = new Map();
  for (const pl of pills) {
    const btn = mk('button', 'ri-pill' + (pl.id === activeFilter ? ' on' : ''), pl.label + ' (' + pl.count + ')');
    btn.type = 'button';
    btn.dataset.filter = pl.id;
    btn.setAttribute('aria-pressed', pl.id === activeFilter ? 'true' : 'false');
    btn.addEventListener('click', () => {
      activeFilter = pl.id;
      for (const [k, el] of pillEls.entries()) {
        el.classList.toggle('on', k === activeFilter);
        el.setAttribute('aria-pressed', k === activeFilter ? 'true' : 'false');
      }
      render();
      search.focus();
    });
    pillEls.set(pl.id, btn);
    tabs.append(btn);
  }
  p.append(tabs);

  const list = mk('div', 'ri-list');
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Reference and citation issues');
  p.append(list);

  const foot = mk('div', 'ri-foot', 'Up/Down to select · Enter to jump · Esc to close');
  p.append(foot);

  let visible = [];
  let selIdx = 0;

  const jumpTo = (item) => {
    if (!item) return;
    if (app.jumpHistory && app.jumpHistory.record && kept) {
      app.jumpHistory.record({
        f: kept.f,
        p: kept.selA != null ? kept.selA : kept.p,
        ...(kept.selA != null ? { selA: kept.selA, selB: kept.selB } : {}),
      });
    }
    if (app.pop) app.pop.returnCaret = null;
    app.closePop();
    app.restoreCaret({ f: item.f, p: item.s, bias: 1 }, true);
    if (app.goTo) app.goTo(item.f, item.s);
    if (app.scrollToCaret) app.scrollToCaret();
  };

  const render = () => {
    const q = search.value.trim().toLowerCase();
    visible = report.issues.filter((it) => {
      if (activeFilter !== 'all' && it.severity !== activeFilter) return false;
      if (!q) return true;
      const hay = (it.key + ' ' + it.badge + ' ' + it.kind + ' ' + it.f + ' ' + it.excerpt + ' ' + it.detail).toLowerCase();
      return hay.includes(q);
    });
    if (selIdx >= visible.length) selIdx = Math.max(0, visible.length - 1);
    list.textContent = '';

    if (!report.issues.length) {
      list.append(mk('div', 'ri-empty', 'All references and citations look clean.'));
      return;
    }
    if (!visible.length) {
      list.append(mk('div', 'ri-empty', 'No matching issues.'));
      return;
    }

    visible.forEach((it, idx) => {
      const row = mk('button', 'ri-item' + (idx === selIdx ? ' on' : ''));
      row.type = 'button';
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', idx === selIdx ? 'true' : 'false');
      row.dataset.kind = it.kind;
      row.dataset.key = it.key;

      const top = mk('div', 'ri-item-h');
      top.append(mk('span', 'ri-badge ri-' + it.severity, it.badge));
      top.append(mk('span', 'ri-key mono', it.key));
      const loc = (app.files && app.files.size > 1 ? it.f + ':' : 'Line ') + it.line;
      top.append(mk('span', 'ri-loc', loc));
      row.append(top);

      if (it.excerpt) row.append(mk('div', 'ri-ex mono', it.excerpt));
      row.addEventListener('click', () => jumpTo(it));
      list.append(row);
    });
  };

  const syncSel = () => {
    const rows = list.querySelectorAll('.ri-item');
    rows.forEach((r, idx) => {
      r.classList.toggle('on', idx === selIdx);
      r.setAttribute('aria-selected', idx === selIdx ? 'true' : 'false');
    });
    const cur = rows[selIdx];
    if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest' });
  };

  search.addEventListener('input', () => { selIdx = 0; render(); });
  p.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (visible.length) { selIdx = (selIdx + 1) % visible.length; syncSel(); }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (visible.length) { selIdx = (selIdx - 1 + visible.length) % visible.length; syncSel(); }
    } else if (e.key === 'Enter') {
      if (e.target && e.target.classList && e.target.classList.contains('ri-pill')) return;
      e.preventDefault();
      if (visible[selIdx]) jumpTo(visible[selIdx]);
    }
  });

  render();
  app.positionPop();
  requestAnimationFrame(() => search.focus());
  return true;
}
