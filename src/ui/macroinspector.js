// Project Macro & Notation Inspector (power-user wave 16).
// Scans all project .tex / .sty files for \newcommand, \renewcommand, \providecommand,
// \DeclareMathOperator, and \def, counts project-wide usages (skipping comments & verbatim),
// supports Insert at Caret, Jump to Definition (with jumpHistory), and inline Define New Macro.

import { preambleEnd, eolOf } from '../preamble.js';
import { mk } from './dom.js';

const VERBATIM_ENVS = new Set([
  'verbatim', 'verbatim*', 'lstlisting', 'minted',
  'Verbatim', 'BVerbatim', 'LVerbatim', 'comment',
  'filecontents', 'filecontents*',
]);

function isEscaped(src, idx) {
  let bs = 0;
  for (let i = idx - 1; i >= 0 && src[i] === '\\'; i--) bs++;
  return (bs & 1) === 1;
}

// Replace comments, verbatim environments, and \verb inline spans with spaces (preserving newlines & offsets).
export function maskCommentsAndVerbatim(src) {
  if (typeof src !== 'string' || !src.length) return '';
  const out = src.split('');
  const blank = (a, b) => {
    for (let i = a; i < b && i < out.length; i++) {
      if (out[i] !== '\n' && out[i] !== '\r') out[i] = ' ';
    }
  };
  let i = 0;
  const n = src.length;
  while (i < n) {
    const ch = src[i];
    if (ch === '%' && !isEscaped(src, i)) {
      let j = i;
      while (j < n && src[j] !== '\n' && src[j] !== '\r') j++;
      blank(i, j);
      i = j;
      continue;
    }
    if (ch === '\\' && !isEscaped(src, i)) {
      // \verb*?<delim>...<delim>
      const vm = /^\\verb\*?([^\sA-Za-z])/.exec(src.slice(i, i + 16));
      if (vm) {
        const delim = vm[1];
        const end = src.indexOf(delim, i + vm[0].length);
        const stop = end >= 0 ? end + 1 : Math.min(n, src.indexOf('\n', i) >= 0 ? src.indexOf('\n', i) : n);
        blank(i, stop);
        i = stop;
        continue;
      }
      // \begin{verbatim|lstlisting|minted|...}
      if (src.startsWith('\\begin{', i)) {
        const close = src.indexOf('}', i + 7);
        if (close > i + 7) {
          const env = src.slice(i + 7, close).trim();
          if (VERBATIM_ENVS.has(env)) {
            const endTag = '\\end{' + env + '}';
            const endIdx = src.indexOf(endTag, close + 1);
            const stop = endIdx >= 0 ? endIdx + endTag.length : n;
            blank(i, stop);
            i = stop;
            continue;
          }
        }
      }
    }
    i++;
  }
  return out.join('');
}

function lineNumberAt(src, offset) {
  let line = 1;
  for (let i = 0; i < offset && i < src.length; i++) {
    if (src[i] === '\n') line++;
  }
  return line;
}

function readBalanced(src, start, openCh = '{', closeCh = '}') {
  if (start >= src.length || src[start] !== openCh) return null;
  let depth = 0;
  for (let i = start; i < src.length; i++) {
    const ch = src[i];
    if (ch === openCh && !isEscaped(src, i)) depth++;
    else if (ch === closeCh && !isEscaped(src, i)) {
      depth--;
      if (depth === 0) {
        return { start, end: i + 1, inner: src.slice(start + 1, i) };
      }
    }
  }
  return null;
}

function skipWs(src, i) {
  while (i < src.length && /[ \t\r\n]/.test(src[i])) i++;
  return i;
}

function parseMacrosInFile(f, rawSrc) {
  const masked = maskCommentsAndVerbatim(rawSrc);
  const defs = [];
  const re = /\\(newcommand|renewcommand|providecommand|DeclareMathOperator|def)(?![A-Za-z@])/g;
  let m;
  while ((m = re.exec(masked)) !== null) {
    if (isEscaped(masked, m.index)) continue;
    const kind = m[1];
    const defOffset = m.index;
    let p = m.index + m[0].length;

    if (kind !== 'def' && masked[p] === '*') p++;
    p = skipWs(masked, p);

    let name = '';
    let nameOffset = -1;

    if (kind === 'def') {
      if (masked[p] !== '\\') continue;
      const nm = /^\\[A-Za-z@]+/.exec(masked.slice(p));
      if (!nm) continue;
      name = nm[0];
      nameOffset = p;
      p += name.length;
      // Parameter text up to '{'
      const braceIdx = masked.indexOf('{', p);
      if (braceIdx < 0) continue;
      const paramText = masked.slice(p, braceIdx);
      let args = 0;
      const pm = paramText.match(/#[1-9]/g);
      if (pm) {
        for (const tok of pm) {
          const d = parseInt(tok[1], 10);
          if (d > args) args = d;
        }
      }
      const bodyGrp = readBalanced(rawSrc, braceIdx, '{', '}');
      if (!bodyGrp) continue;
      defs.push({
        f,
        kind,
        name,
        args,
        defaultArg: null,
        body: bodyGrp.inner.trim(),
        offset: defOffset,
        nameOffset,
        line: lineNumberAt(rawSrc, defOffset),
        uses: 0,
      });
      re.lastIndex = bodyGrp.end;
      continue;
    }

    // newcommand / renewcommand / providecommand / DeclareMathOperator
    if (masked[p] === '{') {
      const grp = readBalanced(masked, p, '{', '}');
      if (!grp) continue;
      const trimmed = grp.inner.trim();
      const nm = /^\\[A-Za-z@]+$/.exec(trimmed);
      if (!nm) continue;
      name = trimmed;
      nameOffset = p + 1 + grp.inner.indexOf(trimmed);
      p = grp.end;
    } else if (masked[p] === '\\') {
      const nm = /^\\[A-Za-z@]+/.exec(masked.slice(p));
      if (!nm) continue;
      name = nm[0];
      nameOffset = p;
      p += name.length;
    } else {
      continue;
    }

    p = skipWs(masked, p);
    let args = 0;
    let defaultArg = null;

    if (kind !== 'DeclareMathOperator') {
      if (masked[p] === '[') {
        const opt1 = readBalanced(masked, p, '[', ']');
        if (opt1 && /^\d+$/.test(opt1.inner.trim())) {
          args = Math.min(9, parseInt(opt1.inner.trim(), 10));
          p = skipWs(masked, opt1.end);
          if (masked[p] === '[') {
            const opt2 = readBalanced(rawSrc, p, '[', ']');
            if (opt2) {
              defaultArg = opt2.inner;
              p = skipWs(masked, opt2.end);
            }
          }
        }
      }
    }

    const bodyGrp = readBalanced(rawSrc, p, '{', '}');
    if (!bodyGrp) continue;
    defs.push({
      f,
      kind,
      name,
      args,
      defaultArg,
      body: bodyGrp.inner.trim(),
      offset: defOffset,
      nameOffset,
      line: lineNumberAt(rawSrc, defOffset),
      uses: 0,
    });
    re.lastIndex = bodyGrp.end;
  }
  return { defs, masked };
}

export function scanProjectMacros(app) {
  if (!app || !app.files) return [];
  const active = app.cur || app.main;
  const files = Array.from(app.files.keys())
    .filter((f) => /\.(tex|sty)$/i.test(f))
    .sort((a, b) => {
      if (a === active) return -1;
      if (b === active) return 1;
      if (a === app.main) return -1;
      if (b === app.main) return 1;
      return a.localeCompare(b);
    });

  const allDefs = [];
  const maskedByFile = new Map();
  const defOffsetsByFile = new Map();

  for (const f of files) {
    const raw = app.src(f);
    if (typeof raw !== 'string') continue;
    const { defs, masked } = parseMacrosInFile(f, raw);
    maskedByFile.set(f, masked);
    const set = new Set();
    for (const d of defs) {
      allDefs.push(d);
      if (d.nameOffset >= 0) set.add(d.nameOffset);
    }
    defOffsetsByFile.set(f, set);
  }

  // Count project-wide usages for each unique macro name, excluding definition sites
  const usageCache = new Map();
  for (const d of allDefs) {
    if (!usageCache.has(d.name)) {
      const esc = d.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const useRe = new RegExp(esc + '(?![A-Za-z@])', 'g');
      let count = 0;
      for (const [f, masked] of maskedByFile.entries()) {
        const defSet = defOffsetsByFile.get(f);
        useRe.lastIndex = 0;
        let um;
        while ((um = useRe.exec(masked)) !== null) {
          if (isEscaped(masked, um.index)) continue;
          if (defSet && defSet.has(um.index)) continue;
          count++;
        }
      }
      usageCache.set(d.name, count);
    }
    d.uses = usageCache.get(d.name);
  }

  return allDefs;
}

export function buildDefineMacroEdit(src, { name, args, body }, existingNames = null) {
  const rawName = String(name || '').trim();
  const normName = rawName.startsWith('\\') ? rawName : '\\' + rawName;
  if (!/^\\[A-Za-z@]+$/.test(normName)) {
    return { status: 'invalid-name', message: 'Macro name must contain only letters (e.g. \\E or R).' };
  }
  const cleanBody = String(body || '').trim();
  if (!cleanBody) {
    return { status: 'invalid-body', message: 'Expansion body cannot be empty.' };
  }
  const nArgs = Number.isFinite(Number(args)) ? Math.max(0, Math.min(9, parseInt(String(args || 0), 10) || 0)) : 0;

  if (existingNames && existingNames.has(normName)) {
    return { status: 'duplicate', name: normName, message: 'Macro ' + normName + ' is already defined.' };
  }
  // Also guard against duplicate inside src directly
  const local = parseMacrosInFile('main.tex', src).defs;
  if (local.some((d) => d.name === normName)) {
    return { status: 'duplicate', name: normName, message: 'Macro ' + normName + ' is already defined.' };
  }

  const eol = eolOf(src);
  const argPart = nArgs > 0 ? '[' + nArgs + ']' : '';
  const line = '\\newcommand{' + normName + '}' + argPart + '{' + cleanBody + '}';
  const pe = preambleEnd(src);
  if (pe >= 0) {
    const before = src.slice(0, pe);
    const prefix = before.length && !before.endsWith('\n') ? eol : '';
    return {
      status: 'ok',
      name: normName,
      edits: [{ s: pe, e: pe, t: prefix + line + eol }],
    };
  }
  return {
    status: 'ok',
    name: normName,
    edits: [{ s: 0, e: 0, t: line + eol }],
  };
}

function insertMacroAtCaret(app, macro, target) {
  const placeholders = macro.args > 0 ? '{}'.repeat(macro.args) : '';
  const text = macro.name + placeholders;
  const relCaret = macro.args > 0 ? macro.name.length + 1 : text.length;

  if (target && target.mode === 'cm' && app.cm) {
    const doc = app.cm.getDoc();
    const from = doc.getCursor('from');
    const to = doc.getCursor('to');
    const startIdx = doc.indexFromPos(from);
    doc.replaceRange(text, from, to, 'macro-insert');
    doc.setCursor(doc.posFromIndex(startIdx + relCaret));
    app.cm.focus();
    if (app.toast) app.toast('Inserted ' + macro.name);
    return true;
  }

  const f = (target && target.f && app.files.get(target.f) != null) ? target.f : (app.cur || app.main);
  const src = app.src(f) || '';
  const s = target && target.s != null ? Math.max(0, Math.min(target.s, src.length)) : src.length;
  const e = target && target.e != null ? Math.max(s, Math.min(target.e, src.length)) : s;

  app.closeGroup();
  app.commit([{ f, s, e, t: text }], { f, p: s + relCaret, bias: 1 }, 'macro-insert');
  app.closeGroup();
  app.root.focus({ preventScroll: true });
  if (app.scrollToCaret) app.scrollToCaret();
  if (app.toast) app.toast('Inserted ' + macro.name);
  return true;
}

async function jumpToMacroDefinition(app, macro, beforeSpot) {
  if (!app || !macro || app.files.get(macro.f) == null) return false;
  if (app.jumpHistory && beforeSpot) {
    app.jumpHistory.record(beforeSpot);
  }
  if (app.pop) app.pop.returnCaret = null;
  app.closePop();

  if (!document.body.classList.contains('src-on')) {
    await app.toggleSource(true);
  }
  await app.ensureCM();
  await app.reveal(macro.f, macro.offset, true);
  if (app.toast) app.toast('Jumped to ' + macro.name + ' (' + macro.f + ':' + macro.line + ')');
  return true;
}

export function openMacroInspector(app) {
  if (!app || !app.files || !app.files.size) return false;

  const inSrc = !!(app.cm && app.cm.hasFocus && app.cm.hasFocus());
  const c = app.caretNow && app.caretNow();
  const kept = c && !c.ghost && c.f != null
    ? (c.collapsed ? { f: c.f, p: c.a, bias: 1 } : { f: c.f, selA: c.a, selB: c.b })
    : null;
  const beforeSpot = c && !c.ghost && c.f != null
    ? { f: c.f, p: c.a, selA: c.collapsed ? undefined : c.a, selB: c.collapsed ? undefined : c.b }
    : (app.jumpHistory && app.jumpHistory.last) || null;

  const resolveTarget = () => {
    if (inSrc && app.cm) return { mode: 'cm' };
    const f = (kept && kept.f && app.files.get(kept.f) != null) ? kept.f : (app.cur || app.main);
    const src = app.src(f) || '';
    if (kept && kept.selA != null && kept.selB != null) {
      return { mode: 'page', f, s: Math.min(kept.selA, src.length), e: Math.min(kept.selB, src.length) };
    }
    if (kept && kept.p != null) {
      const pos = Math.min(kept.p, src.length);
      return { mode: 'page', f, s: pos, e: pos };
    }
    const endDoc = src.lastIndexOf('\\end{document}');
    const pos = endDoc >= 0 ? endDoc : src.length;
    return { mode: 'page', f, s: pos, e: pos };
  };

  const target = resolveTarget();

  const p = app.makePop(null, 'pop-macro', 'Macro & Notation Inspector');
  if (!p) return false;
  if (app.pop) {
    const w = Math.min(580, (typeof innerWidth !== 'undefined' ? innerWidth : 1024) - 24);
    const l = Math.max(12, Math.round(((typeof innerWidth !== 'undefined' ? innerWidth : 1024) - w) / 2));
    app.pop.rect = { left: l, top: 82, right: l + w, bottom: 102 };
    app.pop.returnCaret = kept;
  }

  const restoreFocus = () => {
    if (inSrc && app.cm) {
      app.cm.focus();
    } else if (kept && app.files.get(kept.f) != null) {
      app.root.focus({ preventScroll: true });
      app.restoreCaret(kept, true);
      if (app.scrollToCaret) app.scrollToCaret();
    } else {
      app.root.focus({ preventScroll: true });
    }
  };

  const head = mk('div', 'macro-head');
  // The dialog's own header already names it; this line only carries the count.
  const titleEl = mk('span', 'macro-title', '');
  const defToggle = mk('button', 'macro-def-btn', '+ Define Macro');
  defToggle.type = 'button';
  defToggle.dataset.action = 'toggle-define';
  head.append(titleEl, defToggle);
  p.append(head);

  const inp = mk('input', 'code macro-q');
  inp.type = 'search';
  inp.placeholder = 'Search macros by name, expansion body, or file…';
  inp.autocomplete = 'off';
  inp.spellcheck = false;
  inp.setAttribute('aria-label', 'Search project macros');
  p.append(inp);

  // Inline Define New Macro form (hidden until toggled)
  const form = mk('form', 'macro-form');
  form.hidden = true;
  const fRow1 = mk('div', 'macro-form-row');
  const nameInp = mk('input', 'code macro-f-name');
  nameInp.type = 'text';
  nameInp.placeholder = '\\name (e.g. \\E)';
  nameInp.setAttribute('aria-label', 'Macro name');
  nameInp.autocomplete = 'off';
  nameInp.spellcheck = false;

  const argsInp = mk('input', 'code macro-f-args');
  argsInp.type = 'number';
  argsInp.min = '0';
  argsInp.max = '9';
  argsInp.value = '0';
  argsInp.title = 'Number of arguments (0–9)';
  argsInp.setAttribute('aria-label', 'Argument count');

  fRow1.append(nameInp, argsInp);

  const bodyInp = mk('input', 'code macro-f-body');
  bodyInp.type = 'text';
  bodyInp.placeholder = 'Expansion body (e.g. \\mathbb{E}[#1])';
  bodyInp.setAttribute('aria-label', 'Macro expansion body');
  bodyInp.autocomplete = 'off';
  bodyInp.spellcheck = false;

  const formErr = mk('div', 'macro-form-err');
  formErr.hidden = true;

  const fActs = mk('div', 'macro-form-acts');
  const saveBtn = mk('button', 'macro-act macro-act-pri', 'Define in Preamble');
  saveBtn.type = 'submit';
  const cancelBtn = mk('button', 'macro-act', 'Cancel');
  cancelBtn.type = 'button';
  fActs.append(saveBtn, cancelBtn);

  form.append(fRow1, bodyInp, formErr, fActs);
  p.append(form);

  const listEl = mk('div', 'macro-list');
  listEl.setAttribute('role', 'listbox');
  listEl.setAttribute('aria-label', 'Project macros');
  p.append(listEl);

  const foot = mk('div', 'macro-foot', 'Enter to insert · Alt+Enter to jump to definition · Esc to close');
  p.append(foot);

  let macros = scanProjectMacros(app);
  let filtered = [];
  let idx = 0;

  const syncSel = () => {
    const rows = listEl.querySelectorAll('.macro-row');
    rows.forEach((r, i) => {
      r.classList.toggle('on', i === idx);
      r.setAttribute('aria-selected', i === idx ? 'true' : 'false');
    });
    const cur = rows[idx];
    if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest' });
  };

  const render = () => {
    const q = inp.value.trim().toLowerCase();
    filtered = macros.filter((m) => {
      if (!q) return true;
      return (m.name + ' ' + m.body + ' ' + m.f + ' ' + m.kind).toLowerCase().includes(q);
    });
    if (idx >= filtered.length) idx = Math.max(0, filtered.length - 1);
    titleEl.textContent = macros.length + (macros.length === 1 ? ' macro' : ' macros');

    listEl.textContent = '';
    if (!filtered.length) {
      listEl.append(mk('div', 'macro-empty', macros.length ? 'No macros match your filter.' : 'No macros defined in this project yet.'));
      return;
    }

    filtered.forEach((m, i) => {
      const row = mk('div', 'macro-row' + (i === idx ? ' on' : ''));
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', i === idx ? 'true' : 'false');
      row.dataset.macro = m.name;

      const main = mk('div', 'macro-row-main');
      const top = mk('div', 'macro-row-top');
      top.append(mk('span', 'macro-name mono', m.name));
      if (m.args > 0) top.append(mk('span', 'macro-arg-badge mono', '[' + m.args + ']'));
      if (m.kind === 'DeclareMathOperator' || m.kind === 'def') {
        top.append(mk('span', 'macro-kind-badge', m.kind === 'DeclareMathOperator' ? 'op' : 'def'));
      }
      top.append(mk('span', 'macro-uses', m.uses + (m.uses === 1 ? ' use' : ' uses')));
      top.append(mk('span', 'macro-loc', m.f + ':' + m.line));

      const bodyPreview = m.body.replace(/\s+/g, ' ');
      const prev = mk('div', 'macro-body mono', bodyPreview.length > 90 ? bodyPreview.slice(0, 89) + '…' : bodyPreview);
      main.append(top, prev);
      main.addEventListener('click', () => {
        idx = i;
        if (app.pop) app.pop.returnCaret = null;
        app.closePop();
        insertMacroAtCaret(app, m, target);
      });

      const acts = mk('div', 'macro-row-acts');
      const insBtn = mk('button', 'macro-act', 'Insert');
      insBtn.type = 'button';
      insBtn.dataset.action = 'insert';
      insBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (app.pop) app.pop.returnCaret = null;
        app.closePop();
        insertMacroAtCaret(app, m, target);
      });

      const jmpBtn = mk('button', 'macro-act', 'Jump');
      jmpBtn.type = 'button';
      jmpBtn.dataset.action = 'jump';
      jmpBtn.title = 'Jump to definition in source';
      jmpBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        jumpToMacroDefinition(app, m, beforeSpot);
      });

      acts.append(insBtn, jmpBtn);
      row.append(main, acts);
      listEl.append(row);
    });
  };

  const toggleForm = (show) => {
    form.hidden = !show;
    formErr.hidden = true;
    formErr.textContent = '';
    defToggle.textContent = show ? 'Hide Form' : '+ Define Macro';
    if (show) {
      nameInp.focus();
    } else {
      inp.focus();
    }
  };

  defToggle.addEventListener('click', () => toggleForm(form.hidden));
  cancelBtn.addEventListener('click', () => toggleForm(false));

  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const mainFile = app.main;
    const src = app.src(mainFile) || '';
    const existing = new Set(scanProjectMacros(app).map((m) => m.name));
    const res = buildDefineMacroEdit(src, {
      name: nameInp.value,
      args: argsInp.value,
      body: bodyInp.value,
    }, existing);

    if (res.status !== 'ok') {
      formErr.textContent = res.message;
      formErr.hidden = false;
      if (app.toast) app.toast(res.message);
      return;
    }

    const mapped = res.edits.map((ed) => ({ f: mainFile, s: ed.s, e: ed.e, t: ed.t }));
    app.closeGroup();
    app.commit(mapped, null, 'define-macro');
    app.closeGroup();
    if (app.toast) app.toast('Defined ' + res.name + ' in preamble');

    nameInp.value = '';
    argsInp.value = '0';
    bodyInp.value = '';
    macros = scanProjectMacros(app);
    toggleForm(false);
    render();
  });

  inp.addEventListener('input', () => {
    idx = 0;
    render();
  });

  p.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      ev.preventDefault();
      ev.stopPropagation();
      if (!form.hidden) {
        toggleForm(false);
        return;
      }
      app.closePop();
      restoreFocus();
      return;
    }
    if (!form.hidden) return; // let form handle Enter/arrows normally
    if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      if (filtered.length) {
        idx = (idx + 1) % filtered.length;
        syncSel();
      }
    } else if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      if (filtered.length) {
        idx = (idx - 1 + filtered.length) % filtered.length;
        syncSel();
      }
    } else if (ev.key === 'Enter') {
      ev.preventDefault();
      const chosen = filtered[idx];
      if (!chosen) return;
      if (ev.altKey) {
        jumpToMacroDefinition(app, chosen, beforeSpot);
      } else {
        if (app.pop) app.pop.returnCaret = null;
        app.closePop();
        insertMacroAtCaret(app, chosen, target);
      }
    }
  });

  render();
  app.positionPop();
  setTimeout(() => inp.focus(), 0);
  return true;
}
