// Power-user UI/UX wave 29: Label Hygiene & Navigation.
//   - Audit Unused Labels in Document (modal with Jump and Remove All Unused Labels)
//   - Normalize Semantic Label Prefixes (Document)
//   - Jump to Label Definition at Caret

import { maskIgnored } from './refinspector.js';
import { scanEnvironments } from '../mathdelims.js';
import { mk } from './dom.js';

const REF_CMDS = 'eqref|cpageref|Cpageref|autoref|nameref|pageref|cref|Cref|vref|Vref|Vpageref|ref';
const REF_RE = new RegExp('\\\\(' + REF_CMDS + ')\\*?\\s*(?:\\[[^\\]]*\\]\\s*)*\\{([^{}]*)\\}', 'g');
const LABEL_RE = /\\label\s*\{([^{}]*)\}/g;

function toast(app, msg) { if (app && app.toast) app.toast(msg); }

function texFiles(app) {
  const out = [];
  if (!app.files) return out;
  for (const [f, text] of app.files.entries()) {
    if (/\.(tex|ltx|sty|cls)$/i.test(f) && typeof text === 'string') out.push([f, text]);
  }
  out.sort((x, y) => (x[0] === app.main ? -1 : y[0] === app.main ? 1 : x[0].localeCompare(y[0])));
  return out;
}

function lineOf(src, pos) {
  let n = 1;
  for (let i = 0; i < pos; i++) if (src[i] === '\n') n++;
  return n;
}

export function scanLabels(app) {
  const labels = [];
  const refs = [];
  for (const [f, text] of texFiles(app)) {
    const masked = maskIgnored(text);
    LABEL_RE.lastIndex = 0;
    for (let m; (m = LABEL_RE.exec(masked));) {
      const key = m[1].trim();
      if (!key) continue;
      const brace = m.index + m[0].indexOf('{');
      labels.push({ f, s: m.index, e: m.index + m[0].length, key, keyS: brace + 1 + m[1].indexOf(key), line: lineOf(text, m.index) });
    }
    REF_RE.lastIndex = 0;
    for (let m; (m = REF_RE.exec(masked));) {
      const argS = m.index + m[0].lastIndexOf('{') + 1;
      const keys = [];
      let off = 0;
      for (const part of m[2].split(',')) {
        const k = part.trim();
        if (k) keys.push({ key: k, s: argS + off + part.indexOf(k), e: argS + off + part.indexOf(k) + k.length });
        off += part.length + 1;
      }
      refs.push({ f, s: m.index, e: m.index + m[0].length, cmd: m[1], argS, argE: argS + m[2].length, keys });
    }
  }
  return { labels, refs };
}

// ---- Audit Unused Labels -----------------------------------------------------------------------

export function findUnusedLabels(app) {
  const { labels, refs } = scanLabels(app);
  const used = new Set();
  for (const r of refs) for (const k of r.keys) used.add(k.key);
  return { total: labels.length, unused: labels.filter((l) => !used.has(l.key)) };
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
  const onPage = app.renderer && app.renderer.blocks && app.renderer.blocks.some((B) => B.f === f && B.e > B.s);
  const srcOn = typeof document !== 'undefined' && document.body.classList.contains('src-on');
  if (f !== app.main && !onPage && app.reveal) {
    await app.reveal(f, p, srcOn || true);
    return;
  }
  if (srcOn && app.reveal && (app.srcFile || app.main) !== f) {
    await app.reveal(f, p, true);
    return;
  }
  if (app.root) app.root.focus({ preventScroll: true });
  // (restoreCaret + scroll, not goTo: goTo would record its own, possibly stale, history entry)
  if (app.restoreCaret) app.restoreCaret({ f, p, bias: 1 }, true);
  if (app.scrollToCaret) app.scrollToCaret();
}

export function removeUnusedLabels(app, unused) {
  if (!unused || !unused.length) return 0;
  const byFile = new Map();
  for (const l of unused) {
    if (!byFile.has(l.f)) byFile.set(l.f, []);
    byFile.get(l.f).push(l);
  }
  const edits = [];
  for (const [f, list] of byFile) {
    const src = app.src(f) || '';
    for (const l of list) {
      let s = l.s, e = l.e;
      // \label{k} that is all its line takes the line with it; otherwise one space before it
      const ls = src.lastIndexOf('\n', s - 1) + 1;
      let le = src.indexOf('\n', e);
      if (le < 0) le = src.length;
      if (/^[ \t]*$/.test(src.slice(ls, s)) && /^[ \t\r]*$/.test(src.slice(e, le)) && le < src.length) { s = ls; e = le + 1; }
      else if (s > 0 && (src[s - 1] === ' ' || src[s - 1] === '\t') && !/^[ \t]*$/.test(src.slice(ls, s))) s--;
      edits.push({ f, s, e, t: '' });
    }
  }
  edits.sort((x, y) => (x.f === y.f ? x.s - y.s : String(x.f).localeCompare(String(y.f))));
  // merge nothing: ranges are disjoint
  app.closeGroup();
  app.commit(edits, null, 'remove-unused-labels');
  app.closeGroup();
  return unused.length;
}

export function openUnusedLabelsAudit(app) {
  if (!app || !app.files || !app.files.size) return false;
  const { total, unused } = findUnusedLabels(app);
  if (!total) { toast(app, 'No \\label{...} found in this project.'); return false; }
  if (!unused.length) {
    toast(app, 'All ' + total + ' label' + (total === 1 ? ' is' : 's are') + ' referenced.');
    return true;
  }
  const kept = keptCaret(app);
  const p = app.makePop(null, 'pop-checklist pop-unused-labels', 'Unused Labels');
  if (!p) return false;
  const W = Math.min(520, window.innerWidth - 16);
  app.pop.rect = { left: window.innerWidth / 2 - W / 2, right: window.innerWidth / 2 + W / 2, top: 56, bottom: 56, width: W, height: 0 };
  if (kept) app.pop.returnCaret = kept;

  const summary = mk('div', 'chk-summary', unused.length + ' of ' + total + ' label' + (total === 1 ? '' : 's') + ' ' + (unused.length === 1 ? 'is' : 'are') + ' never referenced');
  summary.setAttribute('aria-live', 'polite');
  p.append(summary);
  const list = mk('div', 'chk-list');
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Unused labels');
  p.append(list);
  const rows = [];
  let selIdx = 0;
  unused.forEach((l) => {
    const row = mk('div', 'chk-row');
    row.setAttribute('role', 'option');
    row.dataset.key = l.key;
    row.tabIndex = -1;
    const main = mk('div', 'chk-main');
    main.append(mk('div', 'chk-title', '\\label{' + l.key + '}'), mk('div', 'chk-detail', (l.f !== app.main ? l.f + ', ' : '') + 'line ' + l.line));
    row.append(main);
    const go = () => jumpTo(app, kept, l.f, l.s);
    const btn = mk('button', 'chk-jump', 'Jump');
    btn.type = 'button';
    btn.tabIndex = -1;
    btn.setAttribute('aria-label', 'Jump to label ' + l.key);
    btn.addEventListener('click', (e) => { e.stopPropagation(); go(); });
    row.append(btn);
    row.addEventListener('click', () => go());
    list.append(row);
    rows.push({ el: row, go });
  });
  const syncSel = () => rows.forEach((r, i) => {
    r.el.classList.toggle('on', i === selIdx);
    r.el.setAttribute('aria-selected', i === selIdx ? 'true' : 'false');
    r.el.tabIndex = i === selIdx ? 0 : -1;
  });
  const actions = mk('div', 'chk-foot');
  const removeBtn = mk('button', 'chk-jump ul-remove-all', 'Remove All Unused Labels');
  removeBtn.type = 'button';
  removeBtn.addEventListener('click', () => {
    if (app.pop) app.pop.returnCaret = null;
    app.closePop();
    const fresh = findUnusedLabels(app).unused;
    const n = removeUnusedLabels(app, fresh);
    toast(app, 'Removed ' + n + ' unused label' + (n === 1 ? '' : 's') + '.');
  });
  actions.append(removeBtn, document.createTextNode(' · Up/Down to select · Enter to jump · Esc to close'));
  p.append(actions);
  p.addEventListener('keydown', (e) => {
    if (!rows.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      selIdx = (selIdx + (e.key === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length;
      syncSel();
      rows[selIdx].el.focus({ preventScroll: true });
      rows[selIdx].el.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && e.target !== removeBtn) {
      e.preventDefault();
      rows[selIdx].go();
    }
  });
  syncSel();
  app.positionPop();
  requestAnimationFrame(() => { if (rows.length) rows[0].el.focus({ preventScroll: true }); });
  return true;
}

// ---- Normalize Semantic Label Prefixes ---------------------------------------------------------

const THM_PREFIX = {
  theorem: 'thm', lemma: 'lem', proposition: 'prop', corollary: 'cor', definition: 'def',
  thm: 'thm', lem: 'lem', prop: 'prop', cor: 'cor', defin: 'def', defn: 'def', def: 'def',
};
const EQ_ENVS = new Set(['equation', 'equation*', 'align', 'align*', 'alignat', 'alignat*', 'flalign', 'flalign*', 'gather', 'gather*', 'multline', 'multline*', 'eqnarray', 'eqnarray*', 'displaymath', 'IEEEeqnarray']);
const SEC_RE = /\\(part|chapter|section|subsection|subsubsection|paragraph|subparagraph)\*?\s*(?:\[[^\]]*\]\s*)?\{/g;

export function prefixForLabel(src, masked, envs, label) {
  // innermost environment containing the label
  let best = null;
  for (const env of envs) {
    if (env.beginStart <= label.s && label.e <= env.endEnd) {
      if (!best || env.beginStart >= best.beginStart) best = env;
    }
  }
  // walk outwards through inner envs (e.g. cases inside equation)
  if (best) {
    const chain = envs.filter((env) => env.beginStart <= label.s && label.e <= env.endEnd).sort((x, y) => y.beginStart - x.beginStart);
    for (const env of chain) {
      const n = env.name;
      if (n === 'figure' || n === 'figure*') return 'fig';
      if (n === 'table' || n === 'table*' || n === 'longtable') return 'tab';
      if (EQ_ENVS.has(n)) return 'eq';
      const base = n.replace(/\*$/, '');
      if (THM_PREFIX[base]) return THM_PREFIX[base];
    }
  }
  // sectioning command whose argument holds the label, or the last one before it
  let last = null;
  SEC_RE.lastIndex = 0;
  for (let m; (m = SEC_RE.exec(masked));) {
    if (m.index > label.s) break;
    last = m;
  }
  if (last) {
    // not if a float/equation environment closed between the sectioning and the label? fine: section labels follow
    const between = masked.slice(last.index, label.s);
    if (!/\\begin\s*\{(figure|table|equation|align|gather)/.test(between) || true) return 'sec';
  }
  return null;
}

export function normalizeLabelPrefixesEdits(app) {
  const { labels, refs } = scanLabels(app);
  const existing = new Set(labels.map((l) => l.key));
  const renames = new Map(); // old -> new
  const edits = [];
  let skipped = 0;
  const cache = new Map();
  const dupCount = new Map();
  for (const l of labels) dupCount.set(l.key, (dupCount.get(l.key) || 0) + 1);
  for (const l of labels) {
    if (l.key.includes(':')) continue;
    if (!cache.has(l.f)) {
      const src = app.src(l.f);
      cache.set(l.f, { masked: maskIgnored(src), envs: scanEnvironments(maskIgnored(src)) });
    }
    const { masked, envs } = cache.get(l.f);
    const prefix = prefixForLabel(app.src(l.f), masked, envs, l);
    if (!prefix) continue;
    if (dupCount.get(l.key) > 1) { skipped++; continue; }
    const nk = prefix + ':' + l.key;
    if (existing.has(nk) || [...renames.values()].includes(nk)) { skipped++; continue; }
    if (renames.has(l.key)) continue;
    renames.set(l.key, nk);
    edits.push({ f: l.f, s: l.keyS, e: l.keyS + l.key.length, t: nk });
  }
  for (const r of refs) {
    for (const k of r.keys) {
      if (renames.has(k.key)) edits.push({ f: r.f, s: k.s, e: k.e, t: renames.get(k.key) });
    }
  }
  return { edits, count: renames.size, skipped, renames };
}

// ---- Jump to Label Definition ------------------------------------------------------------------

export function refAtCaret(src, caret) {
  const masked = maskIgnored(src);
  REF_RE.lastIndex = 0;
  let best = null;
  for (let m; (m = REF_RE.exec(masked));) {
    const s = m.index, e = s + m[0].length;
    if (s - 1 <= caret && caret <= e + 0 && (s <= caret || caret === s - 1 ? true : true)) {
      if (caret >= s && caret <= e) { best = { m, s, e }; break; }
    }
  }
  if (!best) {
    // adjacent: caret right before the backslash or right after the closing brace
    REF_RE.lastIndex = 0;
    for (let m; (m = REF_RE.exec(masked));) {
      const s = m.index, e = s + m[0].length;
      if (caret === s || caret === e) { best = { m, s, e }; break; }
    }
  }
  if (!best) return null;
  const m = best.m;
  const argS = best.s + m[0].lastIndexOf('{') + 1;
  const keys = [];
  let off = 0;
  for (const part of m[2].split(',')) {
    const k = part.trim();
    if (k) keys.push({ key: k, s: argS + off + part.indexOf(k), e: argS + off + part.indexOf(k) + k.length });
    off += part.length + 1;
  }
  if (!keys.length) return null;
  let pick = keys.find((k) => k.s <= caret && caret <= k.e);
  if (!pick) {
    // nearest key after the caret within the argument, else the last one before it
    pick = keys.find((k) => k.s >= caret) || keys[keys.length - 1];
  }
  return { cmd: m[1], key: pick.key, s: best.s, e: best.e };
}

export async function jumpToLabelDefinition(app, cur) {
  const src = app.src(cur.f);
  if (typeof src !== 'string') return false;
  const ref = refAtCaret(src, cur.a) || (cur.b !== cur.a ? refAtCaret(src, cur.b) : null);
  if (!ref) { toast(app, 'Put the caret on a reference (\\ref{...}, \\cref{...}, \\eqref{...}).'); return false; }
  const { labels } = scanLabels(app);
  const here = labels.find((l) => l.key === ref.key && l.f === cur.f);
  const target = here || labels.find((l) => l.key === ref.key);
  if (!target) { toast(app, 'No \\label{' + ref.key + '} found in this project.'); return false; }
  const kept = { f: cur.f, p: cur.a, ...(cur.b > cur.a ? { selA: cur.a, selB: cur.b } : {}) };
  await jumpTo(app, kept, target.f, target.s);
  toast(app, 'Jumped to \\label{' + ref.key + '}' + (target.f !== cur.f ? ' in ' + target.f : '') + '.');
  return true;
}
