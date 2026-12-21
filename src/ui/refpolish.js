// Power-user UI/UX wave 33: Cross-Reference & Citation Polish.
//   1. Convert \ref / \eqref to \cref / \Cref (selection or document body)
//   2. Find Duplicate \label{...} Definitions (modal with Jump buttons)
//   3. Rename \label{...} and All References (modal + single Undo step)

import { maskIgnored } from './refinspector.js';
import { mk } from './dom.js';

const ALL_REF_CMDS = 'eqref|cpageref|Cpageref|autoref|nameref|pageref|cref|Cref|vref|Vref|ref';
const ALL_REF_RE = new RegExp('\\\\(' + ALL_REF_CMDS + ')\\*?\\s*(?:\\[[^\\]]*\\]\\s*)*\\{([^{}]*)\\}', 'g');
const LABEL_RE = /\\label\s*\{([^{}]*)\}/g;

const PREFIX_WORDS = [
  'Figures', 'Figure', 'Figs\.', 'Fig\.',
  'Tables', 'Table', 'Tabs\.', 'Tab\.',
  'Sections', 'Section', 'Secs\.', 'Sec\.',
  'Theorems', 'Theorem', 'Thms\.', 'Thm\.',
  'Lemmas', 'Lemma', 'Lems\.', 'Lem\.',
  'Propositions', 'Proposition', 'Props\.', 'Prop\.',
  'Corollaries', 'Corollary', 'Cors\.', 'Cor\.',
  'Definitions', 'Definition', 'Defs\.', 'Def\.',
  'Equations', 'Equation', 'Eqs\.', 'Eq\.',
  'Appendices', 'Appendix', 'Apps\.', 'App\.',
  'Chapters', 'Chapter', 'Chs\.', 'Ch\.',
  'Remarks', 'Remark', 'Rems\.', 'Rem\.',
  'Examples', 'Example', 'Exs\.', 'Ex\.',
  'Assumptions', 'Assumption',
].join('|');

// Matches either a prefixed ref ("Figure~\ref{a}", "Eq.~\eqref{b}", "Equation~(\ref{b})")
// or a bare \ref{a} / \eqref{b}.
const CONVERT_RE = new RegExp(
  '(?:\\b(' + PREFIX_WORDS + ')(?:~|\\\\[ \\t]|[ \\t]+)(?:\\(\\s*\\\\ref\\{([^{}]+)\\}\\s*\\)|\\\\(eq)?ref\\{([^{}]+)\\})|\\\\(eq)?ref\\{([^{}]+)\\})',
  'gi',
);

function isEscaped(s, i) {
  let bs = 0;
  for (let k = i - 1; k >= 0 && s[k] === '\\'; k--) bs++;
  return (bs & 1) === 1;
}

function texFiles(app) {
  const out = [];
  if (!app || !app.files) return out;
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

function lineSnippet(src, pos) {
  const ls = src.lastIndexOf('\n', Math.max(0, pos - 1)) + 1;
  const leRaw = src.indexOf('\n', pos);
  const le = leRaw < 0 ? src.length : leRaw;
  const s = src.slice(ls, le).trim();
  return s.length > 72 ? s.slice(0, 69) + '…' : s;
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
  if (app.root && app.root.focus) app.root.focus({ preventScroll: true });
  if (app.restoreCaret) app.restoreCaret({ f, p, bias: 1 }, true);
  if (app.scrollToCaret) app.scrollToCaret();
}

// ---- 1. Convert \ref / \eqref to \cref / \Cref -----------------------------------------------

function bodyRange(src) {
  const masked = maskIgnored(src);
  const b = /\\begin\{document\}/.exec(masked);
  const e = masked.lastIndexOf('\\end{document}');
  return [b ? b.index + b[0].length : 0, e >= 0 ? e : src.length];
}

function isSentenceStart(src, idx, rangeStart) {
  let k = idx - 1;
  // Walk back over horizontal spaces and opening quotes/parens
  while (k >= rangeStart && (src[k] === ' ' || src[k] === '\t' || src[k] === '`' || src[k] === '"' || src[k] === '(')) k--;
  if (k < rangeStart) return true;
  if (src[k] === '\n') {
    // Start of a new line after a blank line, or after sentence-ending punctuation, or after \item / \begin{...} / \section{...}
    let j = k - 1;
    while (j >= rangeStart && (src[j] === ' ' || src[j] === '\t' || src[j] === '\r')) j--;
    if (j < rangeStart || src[j] === '\n') return true;
    if (/[.!?}]/.test(src[j])) return true;
    // Check if the previous line ended with a LaTeX macro like \item
    const prevLineStart = src.lastIndexOf('\n', j) + 1;
    if (/\\(item|noindent)\s*$/.test(src.slice(prevLineStart, j + 1))) return true;
    return false;
  }
  if (src[k] === '.' || src[k] === '!' || src[k] === '?') return true;
  return false;
}

export function convertRefToCleverefEdits(src, selA, selB) {
  const hasSel = selA != null && selB != null && selB > selA;
  const [rs, re] = hasSel ? [selA, selB] : bodyRange(src);
  const masked = maskIgnored(src);
  const slice = masked.slice(rs, re);
  const edits = [];

  CONVERT_RE.lastIndex = 0;
  for (let m; (m = CONVERT_RE.exec(slice));) {
    const absS = rs + m.index;
    const absE = absS + m[0].length;
    const prefix = m[1] || '';
    const key = (m[2] || m[4] || m[6] || '').trim();
    if (!key) continue;
    // For bare \ref / \eqref, ensure the leading backslash is not escaped
    if (!prefix && isEscaped(masked, absS)) continue;
    // For prefixed form, ensure prefix wasn't part of a LaTeX macro like \Figure
    if (prefix && absS > 0 && src[absS - 1] === '\\') continue;

    const startsCap = prefix.length > 0 && /^[A-Z]/.test(prefix);
    const useCap = startsCap && isSentenceStart(src, absS, rs);
    const cmd = useCap ? '\\Cref{' + key + '}' : '\\cref{' + key + '}';
    edits.push({ s: absS, e: absE, t: cmd });
  }

  return { edits, count: edits.length, scoped: hasSel };
}

// ---- 2. Find Duplicate \label{...} Definitions -------------------------------------------------

export function findDuplicateLabels(app) {
  const byKey = new Map();
  let total = 0;
  for (const [f, text] of texFiles(app)) {
    const masked = maskIgnored(text);
    LABEL_RE.lastIndex = 0;
    for (let m; (m = LABEL_RE.exec(masked));) {
      if (isEscaped(masked, m.index)) continue;
      const key = m[1].trim();
      if (!key) continue;
      total++;
      const brace = m.index + m[0].indexOf('{');
      const keyS = brace + 1 + m[1].indexOf(key);
      if (!byKey.has(key)) byKey.set(key, []);
      byKey.get(key).push({
        f,
        s: m.index,
        e: m.index + m[0].length,
        keyS,
        line: lineOf(text, m.index),
        snippet: lineSnippet(text, m.index),
      });
    }
  }
  const groups = [];
  for (const [key, entries] of byKey.entries()) {
    if (entries.length > 1) groups.push({ key, entries });
  }
  groups.sort((a, b) => b.entries.length - a.entries.length || a.key.localeCompare(b.key));
  return { groups, total };
}

export function openDuplicateLabelsModal(app) {
  const { groups, total } = findDuplicateLabels(app);
  if (!groups.length) {
    if (app.toast) app.toast('No duplicate \\label definitions found (' + total + ' label' + (total === 1 ? '' : 's') + ' checked).');
    return false;
  }
  const kept = keptCaret(app);
  const p = app.makePop(null, 'pop-checklist pop-dup-labels', 'Duplicate \\label Definitions');
  if (!p) return false;
  const W = Math.min(640, window.innerWidth - 16);
  app.pop.rect = { left: window.innerWidth / 2 - W / 2, right: window.innerWidth / 2 + W / 2, top: 56, bottom: 56, width: W, height: 0 };
  if (kept) app.pop.returnCaret = kept;

  const nOcc = groups.reduce((acc, g) => acc + g.entries.length, 0);
  const summary = mk('div', 'chk-summary');
  summary.id = 'pux33-duplabel-summary';
  summary.setAttribute('aria-live', 'polite');
  summary.textContent = groups.length + ' duplicate key' + (groups.length === 1 ? '' : 's') + ' · ' + nOcc + ' definitions of ' + total + ' total labels';
  p.append(summary);

  const body = mk('div', 'bc-body');
  body.id = 'pux33-duplabel-list';
  const jumps = [];
  for (const g of groups) {
    const sec = mk('div', 'bc-group pux33-duplabel-group');
    sec.dataset.key = g.key;
    sec.append(mk('div', 'bc-gh', '\\label{' + g.key + '} (' + g.entries.length + ' definitions)'));
    for (const e of g.entries) {
      const row = mk('div', 'bc-row pux33-duplabel-row');
      row.append(mk('span', 'bc-key mono', e.f + ':' + e.line));
      row.append(mk('span', 'bc-meta', e.snippet));
      const btn = mk('button', 'bc-btn chk-jump pux33-duplabel-jump', 'Jump');
      btn.type = 'button';
      btn.setAttribute('aria-label', 'Jump to duplicate label ' + g.key + ' in ' + e.f + ' line ' + e.line);
      btn.addEventListener('click', (ev) => { ev.stopPropagation(); jumpTo(app, kept, e.f, e.keyS); });
      row.append(btn);
      sec.append(row);
      jumps.push(btn);
    }
    body.append(sec);
  }
  p.append(body);
  p.append(mk('div', 'chk-foot', 'Tab moves between Jump buttons · Enter jumps · Esc closes'));
  app.positionPop();
  requestAnimationFrame(() => { if (jumps.length) jumps[0].focus({ preventScroll: true }); });
  return true;
}

// ---- 3. Rename \label{...} and All References --------------------------------------------------

function splitKeySpans(raw, argStart) {
  const out = [];
  let partStart = 0;
  for (let i = 0; i <= raw.length; i++) {
    if (i === raw.length || raw[i] === ',') {
      let a = partStart, b = i;
      while (a < b && /\s/.test(raw[a])) a++;
      while (b > a && /\s/.test(raw[b - 1])) b--;
      if (b > a) out.push({ key: raw.slice(a, b), s: argStart + a, e: argStart + b });
      partStart = i + 1;
    }
  }
  return out;
}

function pickSpanAt(spans, pos) {
  if (!spans.length) return null;
  for (const sp of spans) {
    if (pos >= sp.s && pos <= sp.e) return sp;
  }
  let best = spans[0], bestDist = Infinity;
  for (const sp of spans) {
    const d = pos < sp.s ? sp.s - pos : pos > sp.e ? pos - sp.e : 0;
    if (d < bestDist) { bestDist = d; best = sp; }
  }
  return best;
}

export function detectLabelOrRefKeyAt(src, pos) {
  const masked = maskIgnored(src);

  LABEL_RE.lastIndex = 0;
  for (let m; (m = LABEL_RE.exec(masked));) {
    if (isEscaped(masked, m.index)) continue;
    const s = m.index, e = s + m[0].length;
    if (pos >= s && pos <= e) {
      const key = m[1].trim();
      if (key) return { key, kind: 'label' };
    }
  }

  ALL_REF_RE.lastIndex = 0;
  for (let m; (m = ALL_REF_RE.exec(masked));) {
    if (isEscaped(masked, m.index)) continue;
    const s = m.index, e = s + m[0].length;
    if (pos >= s && pos <= e) {
      const argS = s + m[0].lastIndexOf('{') + 1;
      const spans = splitKeySpans(m[2], argS);
      const picked = pickSpanAt(spans, pos);
      if (picked) return { key: picked.key, kind: 'ref', cmd: m[1] };
    }
  }

  return null;
}

export function collectLabelAndRefOccurrences(app, key) {
  const occurrences = [];
  let labelCount = 0;
  let refCount = 0;
  const existingLabels = new Set();

  for (const [f, text] of texFiles(app)) {
    const masked = maskIgnored(text);

    LABEL_RE.lastIndex = 0;
    for (let m; (m = LABEL_RE.exec(masked));) {
      if (isEscaped(masked, m.index)) continue;
      const k = m[1].trim();
      if (!k) continue;
      existingLabels.add(k);
      if (k === key) {
        const argS = m.index + m[0].indexOf('{') + 1;
        const off = m[1].indexOf(k);
        occurrences.push({ f, s: argS + off, e: argS + off + k.length, kind: 'label' });
        labelCount++;
      }
    }

    ALL_REF_RE.lastIndex = 0;
    for (let m; (m = ALL_REF_RE.exec(masked));) {
      if (isEscaped(masked, m.index)) continue;
      const argS = m.index + m[0].lastIndexOf('{') + 1;
      for (const sp of splitKeySpans(m[2], argS)) {
        if (sp.key === key) {
          occurrences.push({ f, s: sp.s, e: sp.e, kind: 'ref' });
          refCount++;
        }
      }
    }
  }

  occurrences.sort((a, b) => (a.f === b.f ? a.s - b.s : a.f.localeCompare(b.f)));
  return { occurrences, labelCount, refCount, existingLabels };
}

export function validateNewLabelKey(raw, oldKey, existingLabels) {
  const next = String(raw || '').trim();
  if (!next) return { ok: false, error: 'Enter a new label key.' };
  if (next === oldKey) return { ok: false, error: 'New key matches the current key.' };
  if (/[\s{},%\\]/.test(next)) return { ok: false, error: 'Label keys cannot contain spaces, commas, braces, %, or backslashes.' };
  const warn = existingLabels && existingLabels.has(next)
    ? 'Warning: \\label{' + next + '} already exists in the project.'
    : '';
  return { ok: true, key: next, warn };
}

export function openRenameLabelModal(app, cur) {
  const f = cur ? cur.f : (app.cur || app.main);
  const src = f ? app.src(f) : '';
  if (!f || typeof src !== 'string' || !cur) {
    if (app.toast) app.toast('Place the caret inside a \\label{...} or \\ref{...} key.');
    return false;
  }

  const target = detectLabelOrRefKeyAt(src, cur.a);
  if (!target) {
    if (app.toast) app.toast('Place the caret inside a \\label{...} or \\ref{...} key.');
    return false;
  }

  const { occurrences, labelCount, refCount, existingLabels } = collectLabelAndRefOccurrences(app, target.key);
  const kept = keptCaret(app);
  const p = app.makePop(null, 'pop-rename pop-rename-label', 'Rename Label & References');
  if (!p) return false;
  const W = Math.min(440, window.innerWidth - 16);
  app.pop.rect = { left: window.innerWidth / 2 - W / 2, right: window.innerWidth / 2 + W / 2, top: 84, bottom: 84, width: W, height: 0 };
  if (kept) app.pop.returnCaret = kept;

  const summary = mk('div', 'chk-summary');
  summary.id = 'pux33-rename-summary';
  summary.textContent = target.key + ' · ' + labelCount + ' label' + (labelCount === 1 ? '' : 's') + ', ' + refCount + ' reference' + (refCount === 1 ? '' : 's');
  p.append(summary);

  const labelEl = mk('label', 'props-row');
  labelEl.append(mk('span', '', 'New label key'));
  const inp = mk('input');
  inp.type = 'text';
  inp.id = 'pux33-rename-input';
  inp.value = target.key;
  inp.setAttribute('aria-label', 'New label key');
  labelEl.append(inp);
  p.append(labelEl);

  const msg = mk('div', 'chk-summary');
  msg.id = 'pux33-rename-msg';
  msg.setAttribute('aria-live', 'polite');
  p.append(msg);

  const actions = mk('div', 'bc-row');
  actions.style.justifyContent = 'flex-end';
  actions.style.borderBottom = '0';
  actions.style.padding = '4px 0 0';

  const cancelBtn = mk('button', 'btn', 'Cancel');
  cancelBtn.type = 'button';
  cancelBtn.id = 'pux33-rename-cancel';
  cancelBtn.addEventListener('click', () => app.closePop());

  const applyBtn = mk('button', 'btn primary', 'Rename');
  applyBtn.type = 'button';
  applyBtn.id = 'pux33-rename-apply';

  const refreshState = () => {
    const v = validateNewLabelKey(inp.value, target.key, existingLabels);
    applyBtn.disabled = !v.ok;
    msg.textContent = v.ok ? (v.warn || '') : v.error;
    return v;
  };

  const commitRename = () => {
    const v = refreshState();
    if (!v.ok) return;
    const edits = occurrences.map((o) => ({ f: o.f, s: o.s, e: o.e, t: v.key }));
    if (app.pop) app.pop.returnCaret = null;
    app.closePop();
    // Compute adjusted caret position in active file
    let delta = 0;
    for (const ed of edits) {
      if (ed.f !== f) continue;
      if (ed.e <= cur.a) delta += ed.t.length - (ed.e - ed.s);
      else if (ed.s < cur.a && cur.a < ed.e) { delta += ed.s + ed.t.length - cur.a; break; }
    }
    const nextPos = Math.max(0, cur.a + delta);
    const nextCaret = !cur.fromSource ? { f, p: nextPos, bias: 1 } : null;
    app.closeGroup();
    app.commit(edits, nextCaret, 'rename-label-and-refs');
    app.closeGroup();
    if (cur.fromSource && app.cm) {
      const doc = app.cm.getDoc();
      doc.setCursor(doc.posFromIndex(Math.min(nextPos, doc.getValue().length)));
      app.cm.focus();
    } else if (app.root && app.root.focus) {
      app.root.focus({ preventScroll: true });
    }
    if (app.toast) {
      app.toast('Renamed "' + target.key + '" to "' + v.key + '" (' + edits.length + ' occurrence' + (edits.length === 1 ? '' : 's') + ').');
    }
  };

  inp.addEventListener('input', refreshState);
  inp.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') { ev.preventDefault(); commitRename(); }
    else if (ev.key === 'Escape') { ev.preventDefault(); app.closePop(); }
  });
  applyBtn.addEventListener('click', commitRename);

  actions.append(cancelBtn, applyBtn);
  p.append(actions);
  refreshState();
  app.positionPop();
  requestAnimationFrame(() => { inp.focus({ preventScroll: true }); inp.select(); });
  return true;
}
