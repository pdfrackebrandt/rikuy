// Power-user UI/UX wave 36: Economics, Proof & Theorem Authoring (Tell Me only).
//   - Insert Theorem / Lemma / Proposition / Corollary / Definition Block (Modal Picker)
//   - Audit Theorems / Lemmas / Propositions Missing a Following Proof (Modal)
//   - Cycle Enclosing cases <-> dcases <-> rcases (or Wrap Selection in dcases)

import { maskIgnored } from './refinspector.js';
import { mk } from './dom.js';

export const THEOREM_ENVS = [
  { env: 'theorem', label: 'Theorem', prefix: 'thm', desc: 'Main numbered theorem statement' },
  { env: 'lemma', label: 'Lemma', prefix: 'lem', desc: 'Supporting lemma for a main proof' },
  { env: 'proposition', label: 'Proposition', prefix: 'prop', desc: 'Intermediate numbered proposition' },
  { env: 'corollary', label: 'Corollary', prefix: 'cor', desc: 'Direct consequence of a theorem' },
  { env: 'definition', label: 'Definition', prefix: 'def', desc: 'Formal definition block' },
  { env: 'remark', label: 'Remark', prefix: 'rem', desc: 'Clarifying remark or discussion' },
  { env: 'assumption', label: 'Assumption', prefix: 'assump', desc: 'Modeling or identification assumption' },
  { env: 'example', label: 'Example', prefix: 'ex', desc: 'Illustrative example block' },
];

export const CASES_CYCLE = ['cases', 'dcases', 'rcases'];

function toast(app, msg) { if (app && app.toast) app.toast(msg); }

function lineOf(src, pos) {
  let n = 1;
  for (let i = 0; i < pos; i++) if (src[i] === '\n') n++;
  return n;
}

function escapeRe(s) {
  return s.replace(/[.*+?^$()|[\]\\{}]/g, '\\$&');
}

function matchDelim(src, open, openCh, closeCh) {
  if (src[open] !== openCh) return -1;
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (c === '\\') { i++; continue; }
    if (c === openCh) depth++;
    else if (c === closeCh) { depth--; if (depth === 0) return i; }
  }
  return -1;
}

function keptCaret(app) {
  const c = app.caretNow && app.caretNow();
  if (!c || c.ghost || c.f == null) return null;
  if (c.collapsed) return { f: c.f, p: c.p, bias: 1 };
  return { f: c.f, selA: Math.min(c.a, c.b), selB: Math.max(c.a, c.b) };
}

async function jumpTo(app, kept, f, p) {
  if (app.jumpHistory && app.jumpHistory.record && kept) app.jumpHistory.record({ ...kept });
  if (app.pop) app.pop.returnCaret = null;
  if (app.pop) app.closePop();
  const onPage = app.renderer && app.renderer.blocks && app.renderer.blocks.some((B) => B.f === f && B.e > B.s);
  const srcOn = typeof document !== 'undefined' && document.body.classList.contains('src-on');
  if (f !== app.main && !onPage && app.reveal) { await app.reveal(f, p, srcOn || true); return; }
  if (srcOn && app.reveal && (app.srcFile || app.main) !== f) { await app.reveal(f, p, true); return; }
  if (app.root) app.root.focus({ preventScroll: true });
  if (app.restoreCaret) app.restoreCaret({ f, p, bias: 1 }, true);
  if (app.scrollToCaret) app.scrollToCaret();
}

export function slugifyTheoremLabel(prefix, title, src) {
  const existing = new Set();
  const masked = maskIgnored(src || '');
  const re = /\\label\s*\{([^}]+)\}/g;
  for (let m; (m = re.exec(masked));) existing.add(m[1].trim());

  const clean = (title || '')
    .toLowerCase()
    .replace(/\\[A-Za-z]+/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);

  if (clean) {
    let base = prefix + ':' + clean;
    if (!existing.has(base)) return base;
    for (let n = 2; n < 1000; n++) {
      if (!existing.has(base + '-' + n)) return base + '-' + n;
    }
    return base;
  }

  for (let n = 1; n < 1000; n++) {
    const cand = prefix + ':' + n;
    if (!existing.has(cand)) return cand;
  }
  return prefix + ':1';
}

// 1. Insert Theorem / Lemma / Proposition / Corollary / Definition Block
export function insertTheoremEnvBlockEdit(src, a, b, envName, title) {
  const info = THEOREM_ENVS.find((x) => x.env === envName) || THEOREM_ENVS[0];
  const masked = maskIgnored(src);
  let lo = Math.min(a, b);
  let hi = Math.max(a, b);

  const beginDoc = /\\begin\s*\{document\}/.exec(masked);
  if (beginDoc && lo < beginDoc.index + beginDoc[0].length) {
    lo = beginDoc.index + beginDoc[0].length;
    hi = lo;
  }

  const trimmedTitle = (title || '').trim();
  const labelKey = slugifyTheoremLabel(info.prefix, trimmedTitle, src);
  const head = '\\begin{' + info.env + '}' + (trimmedTitle ? '[' + trimmedTitle + ']' : '');
  const labelLine = '\\label{' + labelKey + '}';
  const bodyPrefix = head + '\n' + labelLine + '\n';
  const block = bodyPrefix + '\n\\end{' + info.env + '}';

  const before = src.slice(0, lo);
  const after = src.slice(hi);
  const prefix = before.length === 0 ? '' : (before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n');
  const suffix = after.length === 0 ? '\n' : (after.startsWith('\n\n') ? '' : after.startsWith('\n') ? '\n' : '\n\n');
  const text = prefix + block + suffix;

  const caret = lo + prefix.length + bodyPrefix.length;
  return {
    edits: [{ s: lo, e: hi, t: text }],
    env: info.env,
    label: labelKey,
    caret,
  };
}

export function openTheoremEnvPicker(app, cur, commitFn) {
  if (!app || !app.files || !app.files.size || !cur) return false;
  const src = app.src(cur.f);
  if (typeof src !== 'string') return false;

  const kept = keptCaret(app);
  const p = app.makePop(null, 'pop-wrap pop-thm-picker', 'Insert Theorem / Statement Block');
  if (!p) return false;
  const W = Math.min(460, window.innerWidth - 16);
  app.pop.rect = { left: window.innerWidth / 2 - W / 2, right: window.innerWidth / 2 + W / 2, top: 64, bottom: 64, width: W, height: 0 };
  if (kept) app.pop.returnCaret = kept;

  const inp = mk('input', 'code wrap-q');
  inp.type = 'text';
  inp.id = 'pop-thm-title';
  inp.placeholder = 'Optional title (e.g. Main Identification Result)\u2026';
  inp.autocomplete = 'off';
  inp.spellcheck = false;
  inp.setAttribute('aria-label', 'Optional theorem title');
  p.append(inp);

  const preview = mk('div', 'wrap-target thm-label-preview', '');
  p.append(preview);

  const list = mk('div', 'wrap-list');
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Theorem environments');
  p.append(list);

  let selIdx = 0;
  const rows = [];

  const updatePreview = () => {
    const info = THEOREM_ENVS[selIdx] || THEOREM_ENVS[0];
    const slug = slugifyTheoremLabel(info.prefix, inp.value, src);
    preview.textContent = 'Label: \\label{' + slug + '}';
  };

  const choose = (info) => {
    const title = inp.value;
    if (app.pop) app.pop.returnCaret = null;
    if (app.pop) app.closePop();
    const res = insertTheoremEnvBlockEdit(app.src(cur.f), cur.a, cur.b, info.env, title);
    if (res.error) { toast(app, res.error); return; }
    commitFn(app, cur, res.edits, 'insert-theorem-env-block', res.caret);
    toast(app, 'Inserted \\begin{' + res.env + '} (\\label{' + res.label + '}).');
  };

  THEOREM_ENVS.forEach((info, idx) => {
    const row = mk('button', 'wrap-item thm-pick-item' + (idx === selIdx ? ' on' : ''));
    row.type = 'button';
    row.dataset.env = info.env;
    row.setAttribute('role', 'option');
    row.setAttribute('aria-selected', idx === selIdx ? 'true' : 'false');
    row.append(mk('span', 'wrap-lbl mono', info.env), mk('span', 'wrap-desc', info.desc));
    row.addEventListener('click', () => choose(info));
    list.append(row);
    rows.push(row);
  });

  const syncSel = () => {
    rows.forEach((r, idx) => {
      r.classList.toggle('on', idx === selIdx);
      r.setAttribute('aria-selected', idx === selIdx ? 'true' : 'false');
    });
    if (rows[selIdx] && rows[selIdx].scrollIntoView) rows[selIdx].scrollIntoView({ block: 'nearest' });
    updatePreview();
  };

  inp.addEventListener('input', updatePreview);
  p.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      selIdx = (selIdx + 1) % THEOREM_ENVS.length;
      syncSel();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      selIdx = (selIdx + THEOREM_ENVS.length - 1) % THEOREM_ENVS.length;
      syncSel();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      choose(THEOREM_ENVS[selIdx]);
    }
  });

  p.append(mk('div', 'wrap-foot', 'Up/Down to choose environment \u00b7 Enter to insert \u00b7 Esc to cancel'));
  syncSel();
  app.positionPop();
  requestAnimationFrame(() => inp.focus({ preventScroll: true }));
  return true;
}

// 2. Audit Theorems / Lemmas / Propositions Missing a Following Proof (Modal)
const PROVABLE_ENVS = new Set(['theorem', 'lemma', 'proposition', 'corollary', 'theorem*', 'lemma*', 'proposition*', 'corollary*']);

function scanEnvsInBody(src, masked, bodyStart) {
  const tokens = [];
  const re = /\\(begin|end)\s*\{([A-Za-z*]+)\}/g;
  re.lastIndex = bodyStart;
  for (let m; (m = re.exec(masked));) {
    tokens.push({ kind: m[1], env: m[2], index: m.index, end: m.index + m[0].length });
  }
  const stack = [];
  const envs = [];
  for (const t of tokens) {
    if (t.kind === 'begin') {
      let optTitle = '';
      let bodyBegin = t.end;
      let k = t.end;
      while (k < masked.length && /[ \t]/.test(masked[k])) k++;
      if (masked[k] === '[') {
        const close = matchDelim(masked, k, '[', ']');
        if (close > k) {
          optTitle = src.slice(k + 1, close);
          bodyBegin = close + 1;
        }
      }
      stack.push({ env: t.env, start: t.index, beginEnd: t.end, bodyStart: bodyBegin, optTitle });
    } else {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].env === t.env) {
          const open = stack.splice(i, 1)[0];
          envs.push({
            env: open.env,
            start: open.start,
            bodyStart: open.bodyStart,
            bodyEnd: t.index,
            end: t.end,
            optTitle: open.optTitle,
            line: lineOf(src, open.start),
          });
          break;
        }
      }
    }
  }
  envs.sort((x, y) => x.start - y.start);
  return envs;
}

export function auditUnprovedTheorems(src) {
  const masked = maskIgnored(src);
  const beginDoc = /\\begin\s*\{document\}/.exec(masked);
  const bodyStart = beginDoc ? beginDoc.index + beginDoc[0].length : 0;

  const envs = scanEnvsInBody(src, masked, bodyStart);
  const statements = envs.filter((e) => PROVABLE_ENVS.has(e.env));
  const proofs = envs.filter((e) => e.env === 'proof');

  // Collect all labels referenced inside \begin{proof}[... \ref{...} ...] optional titles
  const provedLabels = new Set();
  const refRe = /\\(?:eq|c|C|auto|name)?ref\s*\{([^}]+)\}/g;
  for (const pr of proofs) {
    if (!pr.optTitle) continue;
    refRe.lastIndex = 0;
    for (let m; (m = refRe.exec(pr.optTitle));) {
      for (const part of m[1].split(',')) {
        const key = part.trim();
        if (key) provedLabels.add(key);
      }
    }
  }

  // Collect sectioning command positions in body (barriers for "directly followed by proof")
  const secPositions = [];
  const secRe = /\\(?:part|chapter|section|subsection|subsubsection|appendix)\*?(?![A-Za-z])/g;
  secRe.lastIndex = bodyStart;
  for (let m; (m = secRe.exec(masked));) secPositions.push(m.index);

  const missing = [];
  for (let i = 0; i < statements.length; i++) {
    const st = statements[i];
    const bodyMasked = masked.slice(st.bodyStart, st.bodyEnd);
    const labMatch = /\\label\s*\{([^}]+)\}/.exec(bodyMasked);
    const label = labMatch ? labMatch[1].trim() : null;

    // 1) Proved via referenced label in any \begin{proof}[... \ref{label} ...]
    if (label && provedLabels.has(label)) continue;

    // 2) Directly followed by a proof before the next statement or sectioning command
    let barrier = src.length;
    if (i + 1 < statements.length) barrier = Math.min(barrier, statements[i + 1].start);
    for (const sp of secPositions) {
      if (sp > st.end) { barrier = Math.min(barrier, sp); break; }
    }
    const hasFollowingProof = proofs.some((pr) => pr.start >= st.end && pr.start < barrier);
    if (hasFollowingProof) continue;

    missing.push({
      env: st.env,
      pos: st.start,
      line: st.line,
      label,
      optTitle: st.optTitle.trim(),
      title: st.env + (st.optTitle.trim() ? ' (' + st.optTitle.trim() + ')' : '') + ' \u00b7 line ' + st.line,
      detail: (label ? '\\label{' + label + '} \u00b7 ' : '') + 'No following proof or referencing proof environment found.',
    });
  }

  return { statements, proofs, missing };
}

export function openUnprovedTheoremsAuditModal(app) {
  if (!app || !app.files || !app.files.size) return false;
  const f = app.cur || app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;

  const { statements, missing } = auditUnprovedTheorems(src);
  if (!statements.length) {
    toast(app, 'No theorem, lemma, proposition, or corollary environments found.');
    return true;
  }
  if (!missing.length) {
    toast(app, (statements.length === 1 ? '1 statement has' : 'All ' + statements.length + ' statements have') + ' a matching proof.');
    return true;
  }

  const kept = keptCaret(app);
  const p = app.makePop(null, 'pop-checklist pop-thm-audit', 'Unproved Theorems & Lemmas Audit');
  if (!p) return false;
  const W = Math.min(560, window.innerWidth - 16);
  app.pop.rect = { left: window.innerWidth / 2 - W / 2, right: window.innerWidth / 2 + W / 2, top: 56, bottom: 56, width: W, height: 0 };
  if (kept) app.pop.returnCaret = kept;

  const summary = mk(
    'div',
    'chk-summary',
    missing.length + ' of ' + statements.length + ' statement' + (statements.length === 1 ? '' : 's') + ' missing a proof'
  );
  summary.setAttribute('aria-live', 'polite');
  p.append(summary);

  const list = mk('div', 'chk-list');
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Unproved theorem statements');
  p.append(list);

  const ui = [];
  let selIdx = 0;
  for (const it of missing) {
    const row = mk('div', 'chk-row thm-audit-row');
    row.dataset.env = it.env;
    row.setAttribute('role', 'option');
    row.tabIndex = -1;
    const main = mk('div', 'chk-main');
    main.append(mk('div', 'chk-title', it.title), mk('div', 'chk-detail', it.detail));
    row.append(main);
    const go = () => jumpTo(app, kept, f, it.pos);
    const btn = mk('button', 'chk-jump', 'Jump');
    btn.type = 'button';
    btn.tabIndex = -1;
    btn.setAttribute('aria-label', 'Jump to ' + it.title);
    btn.addEventListener('click', (e) => { e.stopPropagation(); go(); });
    row.append(btn);
    row.addEventListener('click', () => go());
    list.append(row);
    ui.push({ el: row, go });
  }

  const syncSel = () => ui.forEach((r, i) => {
    r.el.classList.toggle('on', i === selIdx);
    r.el.setAttribute('aria-selected', i === selIdx ? 'true' : 'false');
    r.el.tabIndex = i === selIdx ? 0 : -1;
  });

  p.append(mk('div', 'chk-foot', 'Up/Down to select \u00b7 Enter to jump \u00b7 Esc to close'));
  p.addEventListener('keydown', (e) => {
    if (!ui.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      selIdx = (selIdx + (e.key === 'ArrowDown' ? 1 : ui.length - 1)) % ui.length;
      syncSel();
      ui[selIdx].el.focus({ preventScroll: true });
      ui[selIdx].el.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      ui[selIdx].go();
    }
  });
  syncSel();
  app.positionPop();
  requestAnimationFrame(() => { if (ui.length) ui[0].el.focus({ preventScroll: true }); });
  return true;
}

// 3. Cycle Enclosing cases <-> dcases <-> rcases (or Wrap Selection in dcases)
function findEnclosingCases(src, lo, hi) {
  const masked = maskIgnored(src);
  const re = /\\(begin|end)\s*\{(cases|dcases|rcases)\}/g;
  const stack = [];
  let best = null;
  for (let m; (m = re.exec(masked));) {
    const kind = m[1];
    const env = m[2];
    const nameStart = m.index + m[0].lastIndexOf(env);
    const nameEnd = nameStart + env.length;
    if (kind === 'begin') {
      stack.push({ env, start: m.index, openNameStart: nameStart, openNameEnd: nameEnd });
    } else {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].env === env) {
          const open = stack.splice(i, 1)[0];
          const end = m.index + m[0].length;
          if (open.start <= lo && hi <= end) {
            if (!best || (end - open.start) < (best.end - best.start)) {
              best = {
                env,
                start: open.start,
                end,
                openNameStart: open.openNameStart,
                openNameEnd: open.openNameEnd,
                closeNameStart: nameStart,
                closeNameEnd: nameEnd,
              };
            }
          }
          break;
        }
      }
    }
  }
  return best;
}

function maybeMathtoolsEdit(src, masked) {
  const beginDoc = /\\begin\s*\{document\}/.exec(masked);
  if (!beginDoc) return null;
  const maskedPreamble = masked.slice(0, beginDoc.index);
  if (/\\usepackage(?:\[[^\]]*\])?\{[^}]*\bmathtools\b[^}]*\}/.test(maskedPreamble)) return null;
  const before = src.slice(0, beginDoc.index);
  const prefix = before.length === 0 || before.endsWith('\n') ? '' : '\n';
  return { s: beginDoc.index, e: beginDoc.index, t: prefix + '\\usepackage{mathtools}\n' };
}

export function cycleCasesEnvironmentEdit(src, a, b) {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const masked = maskIgnored(src);
  const enc = findEnclosingCases(src, lo, hi);

  if (enc) {
    const idx = CASES_CYCLE.indexOf(enc.env);
    const next = CASES_CYCLE[(idx + 1) % CASES_CYCLE.length];
    const edits = [];
    let addedMathtools = false;
    if (next === 'dcases' || next === 'rcases') {
      const mt = maybeMathtoolsEdit(src, masked);
      if (mt) { edits.push(mt); addedMathtools = true; }
    }
    edits.push(
      { s: enc.openNameStart, e: enc.openNameEnd, t: next },
      { s: enc.closeNameStart, e: enc.closeNameEnd, t: next },
    );
    return {
      mode: 'cycle',
      edits,
      oldEnv: enc.env,
      nextEnv: next,
      addedMathtools,
    };
  }

  if (hi > lo) {
    const body = src.slice(lo, hi).replace(/^\n+|\n+$/g, '');
    if (!body.trim()) {
      return { error: 'Select non-empty lines to wrap in dcases, or place the caret inside a cases environment.' };
    }
    const edits = [];
    let deltaBefore = 0;
    let addedMathtools = false;
    const mt = maybeMathtoolsEdit(src, masked);
    if (mt) {
      edits.push(mt);
      addedMathtools = true;
      if (mt.s <= lo) deltaBefore += mt.t.length;
    }
    const wrapped = '\\begin{dcases}\n' + body + '\n\\end{dcases}';
    edits.push({ s: lo, e: hi, t: wrapped });
    return {
      mode: 'wrap',
      edits,
      nextEnv: 'dcases',
      addedMathtools,
      caret: lo + deltaBefore + '\\begin{dcases}\n'.length,
    };
  }

  return { error: 'Place the caret inside a cases/dcases/rcases environment, or select lines to wrap in dcases.' };
}
