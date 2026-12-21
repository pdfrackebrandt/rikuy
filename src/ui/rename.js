// Smart Rename Symbol (Label / Citation Key / Macro) Across Project (power-user wave 13).
// Detects a \label / cross-reference, \cite* / \bibitem / .bib entry key, or user-defined macro
// under the caret, shows a floating inline rename popover with exact project-wide match count
// and collision validation, and atomically renames all definitions and usages in one Undo step
// (skipping % comments, verbatim blocks, and partial-word substrings).

import { mk } from './dom.js';
import { maskIgnored } from './refinspector.js';

const REF_CMDS = new Set([
  'ref', 'eqref', 'cref', 'Cref', 'pageref', 'autoref', 'nameref',
  'vref', 'Vref', 'cpageref', 'Cpageref',
]);

const CITE_CMDS = new Set([
  'cite', 'citep', 'citet', 'citealt', 'citealp', 'citeauthor', 'citeyear',
  'citeyearpar', 'autocite', 'textcite', 'parencite', 'footcite', 'fullcite',
  'nocite', 'supercite', 'smartcite', 'cites', 'parencites', 'textcites',
]);

const CMD_ARG_RE = /\\([A-Za-z]+\*?)\s*(?:\[[^\]]*\]\s*)*\{([^{}]*)\}/g;
const BIBITEM_RE = /\\bibitem\s*(?:\[[^\]]*\]\s*)*\{([^{}]*)\}/g;
const MACRO_DEF_RE = /\\(?:(?:re|provide)?newcommand\*?|DeclareMathOperator\*?)\s*(?:\{\s*\\([A-Za-z@]+)\s*\}|\\([A-Za-z@]+))|\\def\s*\\([A-Za-z@]+)/g;
const BIB_ENTRY_RE = /@([A-Za-z]+)\s*\{\s*([^,\s{}]+)\s*,/g;
const BIB_SKIP = new Set(['comment', 'preamble', 'string']);

function isTexFile(f) {
  return /\.(?:tex|ltx|sty|cls)$/i.test(f || '');
}

function isBibFile(f) {
  return /\.bib$/i.test(f || '');
}

// Mask % line comments in .bib files while preserving exact offsets.
function maskBibComments(src) {
  if (!src) return '';
  const chars = [...src];
  let i = 0;
  while (i < chars.length) {
    if (chars[i] === '\\') { i += 2; continue; }
    if (chars[i] === '%') {
      while (i < chars.length && chars[i] !== '\n') {
        if (chars[i] !== '\r') chars[i] = ' ';
        i++;
      }
      continue;
    }
    i++;
  }
  return chars.join('');
}

// Split a comma-separated {a, b} argument starting at argStart into [{ key, s, e }].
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

// Pick the specific key in a comma-separated list closest to [ca, cb].
function pickKeyAt(spans, ca, cb) {
  if (!spans.length) return null;
  for (const sp of spans) {
    if (sp.s <= cb && sp.e >= ca) return sp;
  }
  let best = spans[0], bestDist = Infinity;
  for (const sp of spans) {
    const d = ca < sp.s ? sp.s - ca : cb > sp.e ? cb - sp.e : 0;
    if (d < bestDist) { bestDist = d; best = sp; }
  }
  return best;
}

// Collect all user-defined macro names (without leading \) across all .tex files.
export function collectUserMacros(app) {
  const macros = new Set();
  if (!app || !app.files) return macros;
  for (const [f, text] of app.files.entries()) {
    if (!isTexFile(f) || typeof text !== 'string') continue;
    const masked = maskIgnored(text);
    MACRO_DEF_RE.lastIndex = 0;
    for (let m; (m = MACRO_DEF_RE.exec(masked));) {
      const nm = m[1] || m[2] || m[3];
      if (nm) macros.add(nm);
    }
  }
  return macros;
}

// Collect all existing symbols of a given kind across the project (for collision warnings).
export function collectExistingSymbols(app, kind) {
  const out = new Set();
  if (!app || !app.files) return out;
  if (kind === 'macro') return collectUserMacros(app);
  for (const [f, text] of app.files.entries()) {
    if (typeof text !== 'string') continue;
    if (kind === 'label' && isTexFile(f)) {
      const masked = maskIgnored(text);
      CMD_ARG_RE.lastIndex = 0;
      for (let m; (m = CMD_ARG_RE.exec(masked));) {
        const base = m[1].replace(/\*$/, '');
        if (base === 'label' || REF_CMDS.has(base)) {
          for (const sp of splitKeySpans(m[2], 0)) out.add(sp.key);
        }
      }
    } else if (kind === 'cite') {
      if (isTexFile(f)) {
        const masked = maskIgnored(text);
        CMD_ARG_RE.lastIndex = 0;
        for (let m; (m = CMD_ARG_RE.exec(masked));) {
          const base = m[1].replace(/\*$/, '');
          if (CITE_CMDS.has(base)) {
            for (const sp of splitKeySpans(m[2], 0)) out.add(sp.key);
          }
        }
        BIBITEM_RE.lastIndex = 0;
        for (let m; (m = BIBITEM_RE.exec(masked));) {
          const k = m[1].trim();
          if (k) out.add(k);
        }
      } else if (isBibFile(f)) {
        const masked = maskBibComments(text);
        BIB_ENTRY_RE.lastIndex = 0;
        for (let m; (m = BIB_ENTRY_RE.exec(masked));) {
          if (BIB_SKIP.has(m[1].toLowerCase())) continue;
          if (m[2]) out.add(m[2].trim());
        }
      }
    }
  }
  return out;
}

// Find every project-wide occurrence of (kind, key), skipping % comments and verbatim blocks.
export function findSymbolOccurrences(app, kind, key) {
  const occurrences = [];
  const filesHit = new Set();
  if (!app || !app.files || !key) return { occurrences, fileCount: 0 };

  for (const [f, text] of app.files.entries()) {
    if (typeof text !== 'string') continue;

    if (kind === 'label' && isTexFile(f)) {
      const masked = maskIgnored(text);
      CMD_ARG_RE.lastIndex = 0;
      for (let m; (m = CMD_ARG_RE.exec(masked));) {
        const base = m[1].replace(/\*$/, '');
        if (base !== 'label' && !REF_CMDS.has(base)) continue;
        const braceIdx = m[0].lastIndexOf('{');
        const argStart = m.index + braceIdx + 1;
        for (const sp of splitKeySpans(m[2], argStart)) {
          if (sp.key === key) {
            occurrences.push({ f, s: sp.s, e: sp.e, role: base === 'label' ? 'def' : 'ref' });
            filesHit.add(f);
          }
        }
      }
    } else if (kind === 'cite') {
      if (isTexFile(f)) {
        const masked = maskIgnored(text);
        CMD_ARG_RE.lastIndex = 0;
        for (let m; (m = CMD_ARG_RE.exec(masked));) {
          const base = m[1].replace(/\*$/, '');
          if (!CITE_CMDS.has(base)) continue;
          const braceIdx = m[0].lastIndexOf('{');
          const argStart = m.index + braceIdx + 1;
          for (const sp of splitKeySpans(m[2], argStart)) {
            if (sp.key === key) {
              occurrences.push({ f, s: sp.s, e: sp.e, role: 'ref' });
              filesHit.add(f);
            }
          }
        }
        BIBITEM_RE.lastIndex = 0;
        for (let m; (m = BIBITEM_RE.exec(masked));) {
          const braceIdx = m[0].lastIndexOf('{');
          const argStart = m.index + braceIdx + 1;
          for (const sp of splitKeySpans(m[1], argStart)) {
            if (sp.key === key) {
              occurrences.push({ f, s: sp.s, e: sp.e, role: 'def' });
              filesHit.add(f);
            }
          }
        }
      } else if (isBibFile(f)) {
        const masked = maskBibComments(text);
        BIB_ENTRY_RE.lastIndex = 0;
        for (let m; (m = BIB_ENTRY_RE.exec(masked));) {
          if (BIB_SKIP.has(m[1].toLowerCase())) continue;
          const entryKey = m[2];
          if (entryKey === key) {
            const braceIdx = m[0].indexOf('{');
            const keyOff = m[0].indexOf(entryKey, braceIdx + 1);
            const s = m.index + keyOff;
            occurrences.push({ f, s, e: s + entryKey.length, role: 'bib' });
            filesHit.add(f);
          }
        }
      }
    } else if (kind === 'macro' && isTexFile(f)) {
      const masked = maskIgnored(text);
      const re = /\\([A-Za-z@]+)(?![A-Za-z@])/g;
      for (let m; (m = re.exec(masked));) {
        if (m[1] === key) {
          // span covers the macro name after backslash (m.index + 1 .. m.index + 1 + key.length)
          occurrences.push({ f, s: m.index + 1, e: m.index + 1 + key.length, role: 'macro' });
          filesHit.add(f);
        }
      }
    }
  }

  return { occurrences, fileCount: filesHit.size };
}

function activeCursor(app, at) {
  const act = typeof document !== 'undefined' ? document.activeElement : null;
  if (act && act.closest && act.closest('#srcpane') && app.cm) {
    const doc = app.cm.getDoc();
    const f = app.srcFile || app.main;
    const from = doc.indexFromPos(doc.getCursor('from'));
    const to = doc.indexFromPos(doc.getCursor('to'));
    return { f, a: Math.min(from, to), b: Math.max(from, to), fromSource: true };
  }
  const c = (at && at.c) || (app.caretNow && app.caretNow());
  if (!c || c.ghost || c.f == null) return null;
  return { f: c.f, a: c.a, b: c.b, collapsed: c.collapsed, fromSource: false };
}

// Detect a renameable symbol (label, citation, or user macro) at or touching the caret.
export function detectRenameTarget(app, at) {
  if (!app) return null;
  const cur = activeCursor(app, at);
  if (!cur) return null;
  const { f, a, b } = cur;
  const src = app.src(f);
  if (typeof src !== 'string') return null;

  // 1. If a rendered ref/cite/label atom is selected on the page
  if (!cur.fromSource && app.atomSelected) {
    const selAtom = app.atomSelected();
    if (selAtom && selAtom.info && selAtom.info.f === f) {
      const raw = src.slice(selAtom.info.s, selAtom.info.e);
      CMD_ARG_RE.lastIndex = 0;
      const m = CMD_ARG_RE.exec(raw);
      if (m) {
        const base = m[1].replace(/\*$/, '');
        const braceIdx = m[0].lastIndexOf('{');
        const spans = splitKeySpans(m[2], selAtom.info.s + braceIdx + 1);
        const picked = pickKeyAt(spans, a, b);
        if (picked) {
          if (base === 'label' || REF_CMDS.has(base)) return { kind: 'label', key: picked.key, f, s: picked.s, e: picked.e, cur };
          if (CITE_CMDS.has(base)) return { kind: 'cite', key: picked.key, f, s: picked.s, e: picked.e, cur };
        }
      }
    }
  }

  // 2. If active file is a .bib file, detect @type{key,
  if (isBibFile(f)) {
    const masked = maskBibComments(src);
    BIB_ENTRY_RE.lastIndex = 0;
    for (let m; (m = BIB_ENTRY_RE.exec(masked));) {
      if (BIB_SKIP.has(m[1].toLowerCase())) continue;
      const s = m.index, e = m.index + m[0].length;
      if (s <= b && e >= a) {
        const braceIdx = m[0].indexOf('{');
        const keyOff = m[0].indexOf(m[2], braceIdx + 1);
        return { kind: 'cite', key: m[2], f, s: m.index + keyOff, e: m.index + keyOff + m[2].length, cur };
      }
    }
    return null;
  }

  // 3. Scan masked .tex source around caret
  const masked = maskIgnored(src);
  const lo = Math.max(0, a - 260);
  const hi = Math.min(masked.length, b + 260);
  const win = masked.slice(lo, hi);

  let best = null;
  const consider = (cand, score) => {
    if (!best || score > best.score) best = { cand, score };
  };

  // 3a. \label / \ref* / \cite* commands
  CMD_ARG_RE.lastIndex = 0;
  for (let m; (m = CMD_ARG_RE.exec(win));) {
    const s = lo + m.index, e = s + m[0].length;
    if (s > b || e < a) continue;
    const base = m[1].replace(/\*$/, '');
    const kind = (base === 'label' || REF_CMDS.has(base)) ? 'label' : CITE_CMDS.has(base) ? 'cite' : null;
    if (!kind) continue;
    const braceIdx = m[0].lastIndexOf('{');
    const spans = splitKeySpans(m[2], s + braceIdx + 1);
    const picked = pickKeyAt(spans, a, b);
    if (!picked) continue;
    const score = (picked.s <= a && b <= picked.e) ? 4 : (s < a && b < e) ? 3 : 2;
    consider({ kind, key: picked.key, f, s: picked.s, e: picked.e, cur }, score);
  }

  // 3b. \bibitem[opt]{key}
  BIBITEM_RE.lastIndex = 0;
  for (let m; (m = BIBITEM_RE.exec(win));) {
    const s = lo + m.index, e = s + m[0].length;
    if (s > b || e < a) continue;
    const braceIdx = m[0].lastIndexOf('{');
    const spans = splitKeySpans(m[1], s + braceIdx + 1);
    const picked = pickKeyAt(spans, a, b);
    if (!picked) continue;
    consider({ kind: 'cite', key: picked.key, f, s: picked.s, e: picked.e, cur }, 3);
  }

  // 3c. User-defined macro definition or usage
  const userMacros = collectUserMacros(app);
  if (userMacros.size) {
    // Check macro definitions directly touching caret
    MACRO_DEF_RE.lastIndex = 0;
    for (let m; (m = MACRO_DEF_RE.exec(win));) {
      const s = lo + m.index, e = s + m[0].length;
      if (s > b || e < a) continue;
      const nm = m[1] || m[2] || m[3];
      if (!nm) continue;
      const nmOff = m[0].lastIndexOf('\\' + nm);
      const ns = s + nmOff + 1;
      consider({ kind: 'macro', key: nm, f, s: ns, e: ns + nm.length, cur }, 3.5);
    }
    // Check macro usage \foo touching caret
    const useRe = /\\([A-Za-z@]+)(?![A-Za-z@])/g;
    for (let m; (m = useRe.exec(win));) {
      const s = lo + m.index, e = s + m[0].length;
      if (s > b || e < a) continue;
      if (!userMacros.has(m[1])) continue;
      const score = (s < a && b < e) ? 3.2 : 2.5;
      consider({ kind: 'macro', key: m[1], f, s: s + 1, e, cur }, score);
    }
  }

  if (best) return best.cand;

  // 4. Fallback: heading/equation/figure/table with a \label{...}
  if (!cur.fromSource && app.labelHere) {
    const lh = app.labelHere(at);
    if (lh && lh.key) {
      return { kind: 'label', key: lh.key, f: lh.f || f, s: lh.s ?? a, e: lh.e ?? b, cur };
    }
  }

  return null;
}

export function validateNewSymbol(kind, raw, oldKey, existing) {
  let next = String(raw || '').trim();
  if (kind === 'macro' && next.startsWith('\\')) next = next.slice(1);
  if (!next) return { ok: false, value: '', error: 'Name cannot be empty.' };
  if (kind === 'macro') {
    if (!/^[A-Za-z]+$/.test(next)) {
      return { ok: false, value: next, error: 'Macro names must contain only ASCII letters (A–Z, a–z).' };
    }
  } else if (kind === 'label') {
    if (/[\s{},%\\]/.test(next)) {
      return { ok: false, value: next, error: 'Labels cannot contain spaces, braces, commas, % or \\.' };
    }
  } else if (kind === 'cite') {
    if (/[\s{},%\\~#]/.test(next)) {
      return { ok: false, value: next, error: 'Citation keys cannot contain spaces, braces, commas, %, ~, # or \\.' };
    }
  }
  const unchanged = next === oldKey;
  const collision = !unchanged && existing && existing.has(next);
  return {
    ok: true,
    value: next,
    unchanged,
    warning: collision ? `Warning: ${kind === 'macro' ? '\\' + next : next} already exists in this project.` : '',
  };
}

function caretAnchorRect(app) {
  const sel = typeof getSelection === 'function' ? getSelection() : null;
  if (sel && sel.rangeCount && app.root && app.root.contains(sel.anchorNode)) {
    const r = sel.getRangeAt(0).getBoundingClientRect();
    if (r && (r.width || r.height || r.top || r.left)) return r;
  }
  const box = app.root ? app.root.getBoundingClientRect() : { left: 80, top: 80, right: 300, bottom: 100 };
  return { left: box.left + 40, top: Math.max(60, box.top + 40), right: box.left + 40, bottom: Math.max(80, box.top + 60), width: 0, height: 20 };
}

function adjustPos(pos, fileEdits) {
  let delta = 0;
  for (const ed of fileEdits) {
    if (ed.e <= pos) delta += ed.t.length - (ed.e - ed.s);
    else if (ed.s < pos && pos < ed.e) return ed.s + delta + ed.t.length;
  }
  return Math.max(0, pos + delta);
}

const KIND_LABEL = { label: 'Label', cite: 'Citation', macro: 'Macro' };

export function openRenamePopover(app, at) {
  const target = detectRenameTarget(app, at);
  if (!target) {
    app.toast('Place the caret on a \\label, \\ref, \\cite, or user macro to rename.');
    return false;
  }

  const { kind, key, cur } = target;
  const { occurrences, fileCount } = findSymbolOccurrences(app, kind, key);
  if (!occurrences.length) {
    app.toast('No renameable occurrences found for ' + (kind === 'macro' ? '\\' + key : key) + '.');
    return false;
  }

  const existing = collectExistingSymbols(app, kind);
  const origCaret = cur.fromSource ? null : (
    cur.collapsed === false && cur.b > cur.a
      ? { f: cur.f, selA: cur.a, selB: cur.b }
      : { f: cur.f, p: cur.a, bias: 1 }
  );

  const rect = caretAnchorRect(app);
  const p = app.makePop(null, 'pop-rename', 'Rename Symbol');
  app.pop.rect = rect;
  app.pop.returnCaret = origCaret;

  const head = mk('div', 'ren-head');
  head.append(mk('span', 'ren-kind ren-kind-' + kind, KIND_LABEL[kind] || kind));
  head.append(mk('span', 'ren-old mono', kind === 'macro' ? '\\' + key : key));
  head.append(mk('span', 'ren-count', `${occurrences.length} ${occurrences.length === 1 ? 'match' : 'matches'} in ${fileCount} ${fileCount === 1 ? 'file' : 'files'}`));
  p.append(head);

  const row = mk('div', 'ren-row');
  if (kind === 'macro') row.append(mk('span', 'ren-prefix mono', '\\'));
  const inp = mk('input', 'code ren-inp');
  inp.type = 'text';
  inp.id = 'pop-rename-inp';
  inp.value = key;
  inp.autocomplete = 'off';
  inp.spellcheck = false;
  inp.setAttribute('aria-label', 'New ' + (KIND_LABEL[kind] || 'symbol') + ' name');
  row.append(inp);

  const btn = mk('button', 'btn-pri ren-btn', 'Rename');
  btn.type = 'button';
  row.append(btn);
  p.append(row);

  const status = mk('div', 'ren-status');
  status.setAttribute('role', 'status');
  p.append(status);

  const foot = mk('div', 'ren-foot', 'Enter to rename across project · Esc to cancel');
  p.append(foot);

  const syncState = () => {
    const v = validateNewSymbol(kind, inp.value, key, existing);
    status.className = 'ren-status';
    if (!v.ok) {
      status.textContent = v.error;
      status.classList.add('err');
      btn.disabled = true;
    } else if (v.warning) {
      status.textContent = v.warning;
      status.classList.add('warn');
      btn.disabled = false;
    } else if (v.unchanged) {
      status.textContent = 'Type a new name to rename all occurrences.';
      btn.disabled = true;
    } else {
      status.textContent = `Will update ${occurrences.length} ${occurrences.length === 1 ? 'occurrence' : 'occurrences'} in ${fileCount} ${fileCount === 1 ? 'file' : 'files'}.`;
      btn.disabled = false;
    }
    return v;
  };

  const applyRename = () => {
    const v = syncState();
    if (!v.ok || v.unchanged) return;
    const newKey = v.value;
    const edits = occurrences.map((occ) => ({ f: occ.f, s: occ.s, e: occ.e, t: newKey }));
    const curFileEdits = edits.filter((ed) => ed.f === cur.f).sort((x, y) => x.s - y.s);
    const nextPos = adjustPos(cur.a, curFileEdits);
    const nextCaret = cur.fromSource ? null : { f: cur.f, p: nextPos, bias: 1 };

    if (app.pop) app.pop.returnCaret = null;
    app.closePop();
    app.closeGroup();
    app.commit(edits, nextCaret, 'rename');
    app.closeGroup();

    if (cur.fromSource && app.cm) {
      const doc = app.cm.getDoc();
      doc.setCursor(doc.posFromIndex(nextPos));
      app.cm.focus();
    }

    const oldDisp = kind === 'macro' ? '\\' + key : key;
    const newDisp = kind === 'macro' ? '\\' + newKey : newKey;
    app.toast(`Renamed ${oldDisp} → ${newDisp} (${occurrences.length} ${occurrences.length === 1 ? 'occurrence' : 'occurrences'} in ${fileCount} ${fileCount === 1 ? 'file' : 'files'})`);
  };

  inp.addEventListener('input', syncState);
  btn.addEventListener('click', applyRename);
  p.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      applyRename();
    }
  });

  syncState();
  app.positionPop();
  requestAnimationFrame(() => {
    inp.focus();
    inp.select();
  });
  return true;
}
