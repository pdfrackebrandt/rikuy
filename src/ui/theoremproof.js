// Power-user UI/UX wave 46: Theorems, Proofs & Assumptions (Tell Me only).
//   - Insert Theorem & Proof Scaffold
//   - Cycle Theorem Environment Type (theorem -> lemma -> proposition -> corollary -> definition -> assumption -> remark)
//   - Audit Theorems & Proofs (read-only modal with Jump)
// Comments and verbatim are ignored. Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { hasPackage, usePackage, preambleEnd, stripComments, eolOf } from '../preamble.js';
import { mk } from './dom.js';

export const THEOREM_CYCLE = [
  { env: 'theorem',     title: 'Theorem',     prefix: 'thm',    needsProof: true  },
  { env: 'lemma',       title: 'Lemma',       prefix: 'lem',    needsProof: true  },
  { env: 'proposition', title: 'Proposition', prefix: 'prop',   needsProof: true  },
  { env: 'corollary',   title: 'Corollary',   prefix: 'cor',    needsProof: true  },
  { env: 'definition',  title: 'Definition',  prefix: 'def',    needsProof: false },
  { env: 'assumption',  title: 'Assumption',  prefix: 'assump', needsProof: false },
  { env: 'remark',      title: 'Remark',      prefix: 'rem',    needsProof: false },
];

const ENV_MAP = new Map(THEOREM_CYCLE.map((x) => [x.env, x]));
const PREFIX_RE = /^(?:thm|lem|prop|cor|def|assump|rem):(.*)$/;

function lineOf(src, pos) {
  let n = 1;
  for (let i = 0; i < pos && i < src.length; i++) if (src[i] === '\n') n++;
  return n;
}

export function existingLabels(texts) {
  const set = new Set();
  const list = Array.isArray(texts) ? texts : [texts];
  for (const s of list) {
    if (typeof s !== 'string') continue;
    const masked = maskIgnoredExtended(s);
    const re = /\\label\{([^{}]+)\}/g;
    let m;
    while ((m = re.exec(masked))) {
      const k = s.slice(m.index + 7, m.index + m[0].length - 1).trim();
      if (k) set.add(k);
    }
  }
  return set;
}

export function uniqueLabel(prefix, base, taken) {
  const first = prefix + ':' + base;
  if (!taken.has(first)) return first;
  for (let n = 2; n < 10000; n++) {
    const cand = prefix + ':' + base + '-' + n;
    if (!taken.has(cand)) return cand;
  }
  return prefix + ':' + base + '-' + Date.now();
}

export function nextNumericLabel(prefix, taken) {
  for (let n = 1; n < 10000; n++) {
    const cand = prefix + ':' + n;
    if (!taken.has(cand)) return cand;
  }
  return prefix + ':' + Date.now();
}

export function hasNewtheorem(src, env) {
  const end = preambleEnd(src);
  const pre = stripComments(end >= 0 ? src.slice(0, end) : src);
  const re = new RegExp('\\\\newtheorem\\*?\\s*\\{' + env + '\\}');
  return re.test(pre);
}

// Returns edits on mainSrc (or active src) to ensure \usepackage{amsthm} and \newtheorem{env}{Title}
export function ensureTheoremPreambleEdits(src, env, title) {
  const end = preambleEnd(src);
  if (end < 0) return [];
  const nl = eolOf(src);
  const needPkg = !hasPackage(src, 'amsthm');
  const needDecl = !hasNewtheorem(src, env);
  if (!needPkg && !needDecl) return [];

  const edits = [];
  if (needPkg) {
    const pkgEdits = usePackage(src, 'amsthm');
    for (const e of pkgEdits) edits.push(e);
  }
  if (needDecl) {
    const decl = '\\newtheorem{' + env + '}{' + title + '}' + nl;
    // Insert right before \begin{document} (after any existing \newtheorem lines)
    let insertAt = end;
    while (insertAt > 0 && (src[insertAt - 1] === ' ' || src[insertAt - 1] === '\t')) insertAt--;
    const prefix = insertAt > 0 && src[insertAt - 1] !== '\n' ? nl : '';
    edits.push({ s: insertAt, e: insertAt, t: prefix + decl });
  }
  return edits;
}

// ---- 1. Insert Theorem & Proof Scaffold --------------------------------------------------------

export function insertTheoremProofEdits(src, a, b, mainSrc, allTexts) {
  const s = Math.min(a, b);
  const e = Math.max(a, b);
  const selected = s < e ? src.slice(s, e).trim() : '';
  const taken = existingLabels(allTexts || [src]);
  const label = nextNumericLabel('thm', taken);
  const nl = eolOf(src);

  const before = src.slice(0, s);
  const after = src.slice(e);
  const lead = before.length && !before.endsWith('\n') ? nl : '';
  const trail = after.length && !after.startsWith('\n') ? nl : '';

  const stmt = selected || 'Statement of the theorem.';
  const body =
    '\\begin{theorem}[Title]\\label{' + label + '}' + nl +
    stmt + nl +
    '\\end{theorem}' + nl +
    '\\begin{proof}' + nl +
    'Proof.' + nl +
    '\\end{proof}';

  const inserted = lead + body + trail;
  const stmtOffset = s + lead.length + ('\\begin{theorem}[Title]\\label{' + label + '}' + nl).length;

  const sameFile = mainSrc == null || mainSrc === src;
  const preambleEdits = ensureTheoremPreambleEdits(sameFile ? src : mainSrc, 'theorem', 'Theorem');

  return {
    bodyEdit: { s, e, t: inserted },
    preambleEdits,
    preambleInMain: !sameFile,
    label,
    cursorPos: stmtOffset,
  };
}

// ---- 2. Find & Cycle Theorem Environment Type --------------------------------------------------

export function scanTheoremBlocks(src) {
  const masked = maskIgnoredExtended(src);
  const envNames = THEOREM_CYCLE.map((x) => x.env).join('|');
  const re = new RegExp('\\\\(begin|end)\\{(' + envNames + ')\\}', 'g');
  const stack = [];
  const blocks = [];
  let m;
  while ((m = re.exec(masked))) {
    const kind = m[1];
    const env = m[2];
    if (kind === 'begin') {
      stack.push({ env, start: m.index, beginEnd: m.index + m[0].length });
    } else {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].env === env) {
          const open = stack.splice(i, 1)[0];
          blocks.push({
            env,
            start: open.start,
            beginEnd: open.beginEnd,
            endStart: m.index,
            end: m.index + m[0].length,
            line: lineOf(src, open.start),
          });
          break;
        }
      }
    }
  }
  blocks.sort((x, y) => x.start - y.start);
  return blocks;
}

export function enclosingTheoremBlock(src, pos) {
  const blocks = scanTheoremBlocks(src);
  let best = null;
  for (const b of blocks) {
    if (pos >= b.start && pos <= b.end) {
      if (!best || (b.end - b.start) <= (best.end - best.start)) best = b;
    }
  }
  return best;
}

export function cycleTheoremEnvEdits(src, pos, mainSrc, allTexts) {
  const block = enclosingTheoremBlock(src, pos);
  if (!block) return { error: 'no-theorem' };

  const idx = THEOREM_CYCLE.findIndex((x) => x.env === block.env);
  const next = THEOREM_CYCLE[(idx + 1) % THEOREM_CYCLE.length];

  const bodyEdits = [
    { s: block.start + 7, e: block.start + 7 + block.env.length, t: next.env },
    { s: block.endStart + 5, e: block.endStart + 5 + block.env.length, t: next.env },
  ];

  // Check if there is a \label{...} inside this block with a known theorem prefix
  const innerRaw = src.slice(block.beginEnd, block.endStart);
  const innerMasked = maskIgnoredExtended(innerRaw);
  const lm = /\\label\{([^{}]+)\}/.exec(innerMasked);
  let updatedLabel = null;
  if (lm) {
    const keyStart = block.beginEnd + lm.index + 7;
    const keyEnd = block.beginEnd + lm.index + lm[0].length - 1;
    const oldKey = src.slice(keyStart, keyEnd).trim();
    const pm = PREFIX_RE.exec(oldKey);
    if (pm) {
      const taken = existingLabels(allTexts || [src]);
      taken.delete(oldKey);
      const newKey = uniqueLabel(next.prefix, pm[1], taken);
      if (newKey !== oldKey) {
        bodyEdits.push({ s: keyStart, e: keyEnd, t: newKey });
        updatedLabel = { from: oldKey, to: newKey };
      }
    }
  }

  const sameFile = mainSrc == null || mainSrc === src;
  const preambleEdits = ensureTheoremPreambleEdits(sameFile ? src : mainSrc, next.env, next.title);

  return {
    from: block.env,
    to: next.env,
    title: next.title,
    updatedLabel,
    bodyEdits,
    preambleEdits,
    preambleInMain: !sameFile,
  };
}

// ---- 3. Audit Theorems & Proofs ----------------------------------------------------------------

function countRefsAcross(texts) {
  const counts = new Map();
  const list = Array.isArray(texts) ? texts : [texts];
  const re = /\\(?:eq|c|C|auto|name|page|v|V)?ref\*?\{([^{}]+)\}/g;
  for (const s of list) {
    if (typeof s !== 'string') continue;
    const masked = maskIgnoredExtended(s);
    let m;
    while ((m = re.exec(masked))) {
      const raw = s.slice(m.index + m[0].indexOf('{') + 1, m.index + m[0].length - 1);
      for (const k of raw.split(',').map((x) => x.trim()).filter(Boolean)) {
        counts.set(k, (counts.get(k) || 0) + 1);
      }
    }
  }
  return counts;
}

function hasFollowingProof(masked, endPos) {
  let i = endPos;
  while (i < masked.length && /\s/.test(masked[i])) i++;
  return masked.slice(i, i + 13) === '\\begin{proof}';
}

export function auditTheoremsAndProofs(src, allTexts) {
  const masked = maskIgnoredExtended(src);
  const blocks = scanTheoremBlocks(src);
  const refCounts = countRefsAcross(allTexts || [src]);

  const items = blocks.map((b) => {
    const info = ENV_MAP.get(b.env);
    const innerRaw = src.slice(b.beginEnd, b.endStart);
    const innerMasked = maskIgnoredExtended(innerRaw);

    // Optional [Title] right after \begin{env}
    let title = '';
    const tm = /^\s*\[([^\]]*)\]/.exec(innerMasked);
    if (tm) title = innerRaw.slice(tm.index + tm[0].indexOf('[') + 1, tm.index + tm[0].length - 1).trim();

    // \label{...}
    const lm = /\\label\{([^{}]+)\}/.exec(innerMasked);
    const label = lm ? innerRaw.slice(lm.index + 7, lm.index + lm[0].length - 1).trim() : null;
    const refs = label ? (refCounts.get(label) || 0) : 0;
    const proofFollows = hasFollowingProof(masked, b.end);
    const missingProof = !!(info && info.needsProof && !proofFollows);
    const missingLabel = !label;

    return {
      env: b.env,
      envTitle: info ? info.title : b.env,
      title,
      label,
      refs,
      needsProof: !!(info && info.needsProof),
      proofFollows,
      missingProof,
      missingLabel,
      pos: b.start,
      line: b.line,
    };
  });

  const missingLabels = items.filter((x) => x.missingLabel).length;
  const missingProofs = items.filter((x) => x.missingProof).length;
  return { items, total: items.length, missingLabels, missingProofs };
}

function keptCaret(app) {
  const c = app.caretNow && app.caretNow();
  if (!c || c.ghost || c.f == null) return null;
  return c.collapsed ? { f: c.f, p: c.a, bias: 1 } : { f: c.f, selA: Math.min(c.a, c.b), selB: Math.max(c.a, c.b) };
}

function jumpTo(app, kept, f, pos) {
  if (app.jumpHistory && app.jumpHistory.record && kept) app.jumpHistory.record({ ...kept });
  if (app.pop) app.pop.returnCaret = null;
  if (app.pop) app.closePop();
  if (app.root) app.root.focus({ preventScroll: true });
  if (app.restoreCaret) app.restoreCaret({ f, p: pos, bias: 1 }, true);
  if (app.scrollToCaret) app.scrollToCaret();
}

export function openTheoremProofAudit(app, f, allTexts) {
  if (!app || !app.files || !app.files.size) return false;
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;

  const r = auditTheoremsAndProofs(src, allTexts);
  if (!r.total) {
    if (app.toast) app.toast('No theorem-like environments found in ' + f + '.');
    return true;
  }

  const summary =
    r.total + ' block' + (r.total === 1 ? '' : 's') +
    ' · ' + r.missingLabels + ' missing label' + (r.missingLabels === 1 ? '' : 's') +
    ' · ' + r.missingProofs + ' missing proof' + (r.missingProofs === 1 ? '' : 's');
  if (app.toast) app.toast('Theorem audit: ' + summary + '.');

  const kept = keptCaret(app);
  const p = app.makePop(null, 'pop-checklist pop-theorem-audit46', 'Audit Theorems & Proofs');
  if (!p) return false;
  const W = Math.min(620, window.innerWidth - 16);
  app.pop.rect = { left: window.innerWidth / 2 - W / 2, right: window.innerWidth / 2 + W / 2, top: 56, bottom: 56, width: W, height: 0 };
  if (kept) app.pop.returnCaret = kept;

  const sum = mk('div', 'chk-summary', summary + ' in ' + f);
  sum.setAttribute('aria-live', 'polite');
  p.append(sum);

  const list = mk('div', 'chk-list');
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Audit Theorems & Proofs');
  p.append(list);

  const rows = [];
  let selIdx = 0;
  for (const it of r.items) {
    const row = mk('div', 'chk-row');
    row.setAttribute('role', 'option');
    row.dataset.env = it.env;
    row.dataset.missingLabel = it.missingLabel ? '1' : '0';
    row.dataset.missingProof = it.missingProof ? '1' : '0';
    row.tabIndex = -1;

    const heading = it.envTitle + (it.title ? ' [' + it.title + ']' : '') + (it.label ? ' — ' + it.label : '');
    const parts = ['line ' + it.line];
    parts.push(it.missingLabel ? '⚠ missing \label' : it.refs + ' ref' + (it.refs === 1 ? '' : 's'));
    if (it.needsProof) parts.push(it.missingProof ? '⚠ missing proof' : '✓ proof follows');

    const main = mk('div', 'chk-main');
    main.append(mk('div', 'chk-title', heading), mk('div', 'chk-detail', parts.join(' · ')));
    row.append(main);

    const go = () => jumpTo(app, kept, f, it.pos);
    const btn = mk('button', 'chk-jump', 'Jump');
    btn.type = 'button';
    btn.tabIndex = -1;
    btn.setAttribute('aria-label', 'Jump to ' + it.envTitle + ' on line ' + it.line);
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
