// Power-user UI/UX wave 32: Document Navigation & Cleanup (Tell Me only).
//   - Audit Broken File References (\input / \include / \includegraphics / \subfile)
//   - Remove Empty LaTeX Environments (Document)
//   - Toggle \iffalse ... \fi Block Comment

import { maskIgnoredExtended } from './mathclean.js';
import { scanEnvironments } from '../mathdelims.js';
import { mk } from './dom.js';

function toast(app, msg) { if (app && app.toast) app.toast(msg); }

function lineOf(src, pos) {
  let n = 1;
  for (let i = 0; i < pos; i++) if (src[i] === '\n') n++;
  return n;
}

const normPath = (p) => String(p || '').trim().replace(/\\/g, '/').replace(/^\.?\//, '').replace(/\/+/g, '/');

function joinPath(dir, p) {
  const parts = (dir + p).split('/');
  const out = [];
  for (const x of parts) {
    if (x === '' || x === '.') continue;
    if (x === '..') { out.pop(); continue; }
    out.push(x);
  }
  return out.join('/');
}

function dirOf(f) {
  const i = String(f || '').lastIndexOf('/');
  return i < 0 ? '' : f.slice(0, i + 1);
}

// ---- 1. Audit Broken File References -----------------------------------------------------------

const IMG_EXTS = ['.pdf', '.png', '.jpg', '.jpeg', '.svg', '.eps', '.pgf'];

export function projectFileSet(app) {
  const set = new Set();
  for (const m of [app.files, app.assets, app.assetBlobs, app.extra]) {
    if (!m || typeof m.keys !== 'function') continue;
    for (const k of m.keys()) { const n = normPath(k); if (n) set.add(n); }
  }
  return set;
}

function graphicsPaths(app) {
  const paths = [];
  const srcs = [];
  if (app.files) for (const [f, t] of app.files) if (/\.(tex|ltx|sty|cls)$/i.test(f) && typeof t === 'string') srcs.push(t);
  for (const src of srcs) {
    const masked = maskIgnoredExtended(src);
    const re = /\\graphicspath\s*\{/g;
    for (let m; (m = re.exec(masked));) {
      let i = m.index + m[0].length, depth = 1;
      const start = i;
      while (i < masked.length && depth > 0) {
        if (masked[i] === '\\') { i += 2; continue; }
        if (masked[i] === '{') depth++;
        else if (masked[i] === '}') depth--;
        i++;
      }
      const grpRe = /\{([^{}]+)\}/g;
      for (let g; (g = grpRe.exec(src.slice(start, i - 1)));) {
        let dir = normPath(g[1]);
        if (dir && !dir.endsWith('/')) dir += '/';
        if (dir && !paths.includes(dir)) paths.push(dir);
      }
    }
  }
  return paths;
}

function resolves(kind, raw, fileDir, files, gpaths) {
  const clean = normPath(raw);
  if (!clean || /[#\\]/.test(raw)) return true; // macros / parameters: cannot check, assume fine
  const dirs = [''];
  if (fileDir && !dirs.includes(fileDir)) dirs.push(fileDir);
  if (kind === 'graphics') for (const g of gpaths) if (!dirs.includes(g)) dirs.push(g);
  const hasExt = /\.[A-Za-z0-9]{1,5}$/.test(clean.split('/').pop());
  for (const d of dirs) {
    const base = joinPath(d, clean);
    if (files.has(base)) return true;
    if (kind === 'graphics') {
      if (!hasExt) for (const ext of IMG_EXTS) if (files.has(base + ext)) return true;
    } else if (!hasExt && files.has(base + '.tex')) return true;
    else if (!/\.tex$/i.test(clean) && files.has(base + '.tex')) return true;
  }
  return false;
}

export function scanFileRefs(app) {
  const files = projectFileSet(app);
  const gpaths = graphicsPaths(app);
  const refs = [];
  const list = [];
  if (app.files) for (const [f, t] of app.files) if (/\.(tex|ltx|sty|cls)$/i.test(f) && typeof t === 'string') list.push([f, t]);
  list.sort((x, y) => (x[0] === app.main ? -1 : y[0] === app.main ? 1 : x[0].localeCompare(y[0])));
  const re = /\\(includegraphics|input|include|subfile|InputIfFileExists|subfileinclude)\*?\s*(?:\[[^\]]*\]\s*)*\{([^{}]*)\}|\\(input)\s+([^\s{}\\%]+)/g;
  for (const [f, src] of list) {
    const masked = maskIgnoredExtended(src);
    re.lastIndex = 0;
    for (let m; (m = re.exec(masked));) {
      const cmd = m[1] || m[3];
      const raw = (m[2] != null ? src.slice(m.index + m[0].lastIndexOf('{') + 1, m.index + m[0].lastIndexOf('}')) : m[4]).trim();
      if (!raw) continue;
      if (cmd === 'InputIfFileExists') continue;
      const kind = cmd === 'includegraphics' ? 'graphics' : 'tex';
      const ok = resolves(kind, raw, dirOf(f), files, gpaths);
      refs.push({ f, s: m.index, cmd, path: raw, line: lineOf(src, m.index), ok });
    }
  }
  return refs;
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
    await app.reveal(f, p, true);
    return;
  }
  if (srcOn && app.reveal && (app.srcFile || app.main) !== f) {
    await app.reveal(f, p, true);
    return;
  }
  if (app.root) app.root.focus({ preventScroll: true });
  if (app.restoreCaret) app.restoreCaret({ f, p, bias: 1 }, true);
  if (app.scrollToCaret) app.scrollToCaret();
}

export function openBrokenFileRefsAudit(app) {
  if (!app || !app.files || !app.files.size) return false;
  const refs = scanFileRefs(app);
  const missing = refs.filter((r) => !r.ok);
  if (!refs.length) { toast(app, 'No \\input, \\include, \\subfile or \\includegraphics references found.'); return false; }
  if (!missing.length) {
    toast(app, 'All ' + refs.length + ' file reference' + (refs.length === 1 ? '' : 's') + ' resolve' + (refs.length === 1 ? 's' : '') + '.');
    return true;
  }
  const kept = keptCaret(app);
  const p = app.makePop(null, 'pop-checklist pop-broken-file-refs', 'Broken File References');
  if (!p) return false;
  const W = Math.min(540, window.innerWidth - 16);
  app.pop.rect = { left: window.innerWidth / 2 - W / 2, right: window.innerWidth / 2 + W / 2, top: 56, bottom: 56, width: W, height: 0 };
  if (kept) app.pop.returnCaret = kept;

  const summary = mk('div', 'chk-summary', missing.length + ' of ' + refs.length + ' file reference' + (refs.length === 1 ? '' : 's') + ' ' + (missing.length === 1 ? 'does' : 'do') + ' not resolve');
  summary.setAttribute('aria-live', 'polite');
  p.append(summary);
  const list = mk('div', 'chk-list');
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Broken file references');
  p.append(list);
  const rows = [];
  let selIdx = 0;
  missing.forEach((r) => {
    const row = mk('div', 'chk-row');
    row.setAttribute('role', 'option');
    row.dataset.path = r.path;
    row.tabIndex = -1;
    const main = mk('div', 'chk-main');
    main.append(mk('div', 'chk-title', '\\' + r.cmd + '{' + r.path + '}'), mk('div', 'chk-detail', (r.f !== app.main ? r.f + ', ' : '') + 'line ' + r.line + ' · missing'));
    row.append(main);
    const go = () => jumpTo(app, kept, r.f, r.s);
    const btn = mk('button', 'chk-jump', 'Jump');
    btn.type = 'button';
    btn.tabIndex = -1;
    btn.setAttribute('aria-label', 'Jump to \\' + r.cmd + '{' + r.path + '}');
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
  const foot = mk('div', 'chk-foot');
  foot.append(document.createTextNode('Up/Down to select · Enter to jump · Esc to close'));
  p.append(foot);
  p.addEventListener('keydown', (e) => {
    if (!rows.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      selIdx = (selIdx + (e.key === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length;
      syncSel();
      rows[selIdx].el.focus({ preventScroll: true });
      rows[selIdx].el.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      rows[selIdx].go();
    }
  });
  syncSel();
  app.positionPop();
  requestAnimationFrame(() => { if (rows.length) rows[0].el.focus({ preventScroll: true }); });
  return true;
}

// ---- 2. Remove Empty Environments --------------------------------------------------------------

const KEEP_ENVS = new Set(['document', 'verbatim', 'verbatim*', 'Verbatim', 'Verbatim*', 'lstlisting', 'minted', 'comment', 'alltt', 'filecontents', 'filecontents*', 'tikzpicture', 'picture']);

export function removeEmptyEnvironmentsEdits(src, range) {
  const masked = maskIgnoredExtended(src);
  const lo = range ? range.s : 0, hi = range ? range.e : src.length;
  const envs = scanEnvironments(masked).filter((env) => env.beginStart >= lo && env.endEnd <= hi);
  const removed = [];
  // innermost first: an outer environment whose body is only nested empty environments is empty too
  for (const env of [...envs].sort((x, y) => (x.endEnd - x.beginStart) - (y.endEnd - y.beginStart))) {
    if (KEEP_ENVS.has(env.name)) continue;
    if (masked.slice(env.beginStart, env.beginStart + 6) !== '\\begin') continue; // inside verbatim/comment
    let body = src.slice(env.beginEnd, env.endStart);
    // (mask: nested removed environments count as whitespace)
    const inner = removed.filter((r) => r.env.beginStart >= env.beginEnd && r.env.endEnd <= env.endStart);
    if (inner.length) {
      const chars = body.split('');
      for (const r of inner) for (let k = r.env.beginStart; k < r.env.endEnd; k++) chars[k - env.beginEnd] = ' ';
      body = chars.join('');
    }
    if (body.trim()) continue;
    removed.push({ env });
  }
  if (!removed.length) return { edits: [], count: 0 };
  const tops = removed.filter((r) => !removed.some((o) => o !== r && o.env.beginStart <= r.env.beginStart && r.env.endEnd <= o.env.endEnd));
  const edits = [];
  for (const { env } of tops) {
    let s = env.beginStart, e = env.endEnd;
    const ls = src.lastIndexOf('\n', s - 1) + 1;
    let le = src.indexOf('\n', e);
    if (le < 0) le = src.length;
    if (/^[ \t]*$/.test(src.slice(ls, s)) && /^[ \t\r]*$/.test(src.slice(e, le))) {
      s = ls;
      e = le < src.length ? le + 1 : le;
      if (le >= src.length && ls > 0) s = ls - 1;
    } else {
      // inline: leave a single separating space at most
      if (s > 0 && /[ \t]/.test(src[s - 1]) && /[ \t]/.test(src[e] || '')) s--;
      else if (s > 0 && /[ \t]/.test(src[s - 1]) && (e >= src.length || src[e] === '\n')) s--;
    }
    edits.push({ s, e, t: '' });
  }
  edits.sort((x, y) => x.s - y.s);
  return { edits, count: removed.length };
}

// ---- 3. Toggle \iffalse ... \fi ----------------------------------------------------------------

const IF_RE = /\\(if[a-zA-Z]*|fi|else)(?![a-zA-Z])/g;

// \iffalse blocks: [{ s, e, openE, closeS }] (closed by matching \fi or top-level \else)
export function scanIfFalse(src) {
  const masked = maskIgnoredExtended(src);
  const blocks = [];
  const stack = [];
  IF_RE.lastIndex = 0;
  for (let m; (m = IF_RE.exec(masked));) {
    const w = m[1];
    if (w === 'iff' || w === 'ifthenelse') continue;
    if (w === 'fi') {
      const top = stack.pop();
      if (top && top.iffalse) blocks.push({ s: top.s, openE: top.e, closeS: m.index, e: m.index + m[0].length });
    } else if (w === 'else') {
      const top = stack[stack.length - 1];
      if (top && top.iffalse && !top.elsed) { top.elsed = true; }
    } else {
      stack.push({ s: m.index, e: m.index + m[0].length, iffalse: w === 'iffalse' });
    }
  }
  return blocks;
}

function dropToken(src, s, e) {
  // a token alone on its line takes the line (and its newline) with it
  const ls = src.lastIndexOf('\n', s - 1) + 1;
  let le = src.indexOf('\n', e);
  if (le < 0) le = src.length;
  if (/^[ \t]*$/.test(src.slice(ls, s)) && /^[ \t\r]*$/.test(src.slice(e, le))) {
    if (le < src.length) return { s: ls, e: le + 1 };
    return { s: ls > 0 ? ls - 1 : ls, e: le };
  }
  return { s, e };
}

export function toggleIfFalseEdit(src, a, b) {
  const blocks = scanIfFalse(src).filter((bl) => bl.s <= a && b <= bl.e && !(b <= bl.s) );
  const inside = scanIfFalse(src).filter((bl) => bl.openE <= a && b <= bl.closeS || (bl.s <= a && b <= bl.e && a >= bl.s && b <= bl.e && b > a && a === bl.s));
  void blocks;
  const hit = inside.sort((x, y) => (y.e - y.s) - (x.e - x.s) === 0 ? 0 : (x.e - x.s) - (y.e - y.s))[0]
    || scanIfFalse(src).find((bl) => bl.s === a && bl.e === b);
  if (hit) {
    const o = dropToken(src, hit.s, hit.openE);
    const c = dropToken(src, hit.closeS, hit.e);
    // inline \iffalse / i: take the single space written beside them
    if (o.s === hit.s && o.e === hit.openE && /[ \t]/.test(src[o.e] || '') && (o.s === 0 || /[\s]/.test(src[o.s - 1]))) o.e++;
    if (c.s === hit.closeS && c.e === hit.e && c.s > 0 && /[ \t]/.test(src[c.s - 1]) && (c.s - 1 > o.e)) c.s--;
    const edits = [o, c].map((r) => ({ ...r, t: '' }));
    let caret = a;
    if (a >= o.e) caret -= o.e - o.s; else if (a > o.s) caret = o.s;
    return { edits, caret, action: 'unwrap' };
  }
  if (b <= a) return { error: 'no-selection' };
  const eol = src.includes('\r\n') ? '\r\n' : '\n';
  const sel = src.slice(a, b);
  const ls = src.lastIndexOf('\n', a - 1) + 1;
  const ownLines = !src.slice(ls, a).trim();
  const indent = ownLines ? src.slice(ls, a) : '';
  if (ownLines) {
    const trailNl = sel.endsWith('\n');
    const core = trailNl ? sel.slice(0, -1).replace(/\r$/, '') : sel;
    const t = indent + '\\iffalse' + eol + core + eol + indent + '\\fi' + (trailNl ? eol : '');
    return { edits: [{ s: ls, e: b, t }], caret: ls + t.length, action: 'wrap' };
  }
  const t = '\\iffalse ' + sel + ' \\fi';
  return { edits: [{ s: a, e: b, t }], caret: a + t.length, action: 'wrap' };
}
