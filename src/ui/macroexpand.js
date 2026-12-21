// Power-user UI/UX wave 23: Custom Macro Expander / Inliner.
// Resolves \newcommand, \renewcommand, \providecommand, and \DeclareMathOperator definitions
// from the current file's preamble (and project .tex/.sty files), parses required {...} and
// optional [...] arguments (#1..#9, nested braces), and expands either the invocation at caret
// or all body uses of that macro in a single atomic Undo step.

import { maskCommentsAndVerbatim } from './macroinspector.js';
import { preambleEnd } from '../preamble.js';

function isEscaped(src, idx) {
  let bs = 0;
  for (let i = idx - 1; i >= 0 && src[i] === '\\'; i--) bs++;
  return (bs & 1) === 1;
}

function toast(app, msg) { if (app && app.toast) app.toast(msg); }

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
  return { f: c.f, a: c.a, b: c.b, fromSource: false };
}

function commitEdits(app, cur, edits, caretPos, kind) {
  const list = edits.filter((e) => e && !(e.s === e.e && !e.t))
    .map((e) => ({ f: e.f || cur.f, s: e.s, e: e.e, t: e.t }));
  if (!list.length) return false;
  list.sort((x, y) => (x.f === y.f ? x.s - y.s : String(x.f).localeCompare(String(y.f))));
  const next = { f: cur.f, p: caretPos, bias: 1 };
  app.closeGroup();
  app.commit(list, cur.fromSource ? null : next, kind);
  app.closeGroup();
  if (cur.fromSource && app.cm) {
    const doc = app.cm.getDoc();
    const clamped = Math.max(0, Math.min(caretPos, doc.getValue().length));
    doc.setCursor(doc.posFromIndex(clamped));
    app.cm.focus();
  }
  return true;
}

function readBalanced(src, start, openCh = '{', closeCh = '}') {
  if (start >= src.length || src[start] !== openCh) return null;
  let depth = 0;
  for (let i = start; i < src.length; i++) {
    const ch = src[i];
    if (ch === '\\') { i++; continue; }
    if (openCh === '[' && ch === '{') {
      const inner = readBalanced(src, i, '{', '}');
      if (!inner) return null;
      i = inner.end - 1;
      continue;
    }
    if (ch === openCh) depth++;
    else if (ch === closeCh) {
      depth--;
      if (depth === 0) return { start, end: i + 1, inner: src.slice(start + 1, i) };
    }
  }
  return null;
}

function skipWs(src, i) {
  while (i < src.length && /[ \t\r\n]/.test(src[i])) i++;
  return i;
}

// TeX skips spaces/tabs and at most one newline between a command and its arguments.
function skipArgWs(src, i) {
  let nl = 0;
  while (i < src.length) {
    const ch = src[i];
    if (ch === ' ' || ch === '\t' || ch === '\r') { i++; continue; }
    if (ch === '\n' && nl === 0) { nl++; i++; continue; }
    break;
  }
  return i;
}

export function parseCustomMacroDefs(f, rawSrc) {
  const masked = maskCommentsAndVerbatim(rawSrc);
  const defs = [];
  const re = /\\(newcommand|renewcommand|providecommand|DeclareMathOperator)(?![A-Za-z@])/g;
  let m;
  while ((m = re.exec(masked)) !== null) {
    if (isEscaped(masked, m.index)) continue;
    const kind = m[1];
    const defStart = m.index;
    let p = m.index + m[0].length;
    let starred = false;
    if (masked[p] === '*') { starred = true; p++; }
    p = skipWs(masked, p);

    let name = '';
    let nameOffset = -1;
    if (masked[p] === '{') {
      const grp = readBalanced(masked, p, '{', '}');
      if (!grp) continue;
      const trimmed = grp.inner.trim();
      if (!/^\\[A-Za-z@]+$/.test(trimmed)) continue;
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
    const body = kind === 'DeclareMathOperator'
      ? (starred ? '\\operatorname*{' : '\\operatorname{') + bodyGrp.inner + '}'
      : bodyGrp.inner;
    defs.push({
      f,
      kind,
      starred,
      name,
      args,
      defaultArg,
      body,
      defStart,
      defEnd: bodyGrp.end,
      nameOffset,
    });
    re.lastIndex = bodyGrp.end;
  }
  return { defs, masked };
}

function collectMacroMap(app, activeFile) {
  const map = new Map();
  const defRangesByFile = new Map();
  if (!app || !app.files) return { map, defRangesByFile };

  // Order: other project files first, then main, then activeFile last so local definitions win.
  const files = Array.from(app.files.keys())
    .filter((f) => /\.(tex|sty|ltx)$/i.test(f) || f === activeFile || f === app.main)
    .sort((a, b) => {
      if (a === activeFile) return 1;
      if (b === activeFile) return -1;
      if (a === app.main) return 1;
      if (b === app.main) return -1;
      return a.localeCompare(b);
    });

  for (const f of files) {
    const raw = app.src(f);
    if (typeof raw !== 'string') continue;
    const { defs } = parseCustomMacroDefs(f, raw);
    defRangesByFile.set(f, defs.map((d) => ({ s: d.defStart, e: d.defEnd, name: d.name, nameOffset: d.nameOffset })));
    for (const d of defs) {
      map.set(d.name, d);
    }
  }
  return { map, defRangesByFile };
}

function substituteParams(body, args) {
  let out = '';
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (ch === '#' && !isEscaped(body, i)) {
      const next = body[i + 1];
      if (next === '#') {
        out += '#';
        i++;
        continue;
      }
      if (next >= '1' && next <= '9') {
        const idx = parseInt(next, 10) - 1;
        out += idx < args.length ? args[idx] : '';
        i++;
        continue;
      }
    }
    out += ch;
  }
  return out;
}

export function parseInvocation(rawSrc, masked, def, start) {
  if (!rawSrc.startsWith(def.name, start)) return null;
  let p = start + def.name.length;
  if (p < rawSrc.length && /[A-Za-z@]/.test(rawSrc[p])) return null;

  const parsedArgs = [];
  if (def.args > 0) {
    if (def.defaultArg !== null) {
      const p1 = skipArgWs(rawSrc, p);
      if (masked[p1] === '[') {
        const opt = readBalanced(rawSrc, p1, '[', ']');
        if (!opt) return null;
        parsedArgs.push(opt.inner);
        p = opt.end;
      } else {
        parsedArgs.push(def.defaultArg);
      }
    }
    while (parsedArgs.length < def.args) {
      p = skipArgWs(rawSrc, p);
      if (p >= rawSrc.length) return null;
      if (rawSrc[p] === '{') {
        const grp = readBalanced(rawSrc, p, '{', '}');
        if (!grp) return null;
        parsedArgs.push(grp.inner);
        p = grp.end;
      } else if (rawSrc[p] === '\\') {
        const tok = /^\\(?:[A-Za-z@]+|[^A-Za-z@])/.exec(rawSrc.slice(p));
        if (!tok) return null;
        parsedArgs.push(tok[0]);
        p += tok[0].length;
      } else {
        parsedArgs.push(rawSrc[p]);
        p += 1;
      }
    }
  }

  let expanded = substituteParams(def.body, parsedArgs);
  // Avoid fusing a trailing control word with a following letter in the source.
  if (/\\[A-Za-z@]+$/.test(expanded) && p < rawSrc.length && /[A-Za-z@]/.test(rawSrc[p])) {
    expanded += ' ';
  }
  return { start, end: p, args: parsedArgs, expanded };
}

function insideDefRange(ranges, pos) {
  if (!ranges) return null;
  for (const r of ranges) {
    if (pos >= r.s && pos < r.e) return r;
  }
  return null;
}

function macroTokenAt(masked, pos) {
  if (!masked) return null;
  const n = masked.length;
  const tryAt = (idx) => {
    if (idx < 0 || idx > n) return null;
    let s = idx;
    if (s < n && masked[s] === '\\' && !isEscaped(masked, s)) {
      const m = /^\\[A-Za-z@]+/.exec(masked.slice(s));
      if (m) return { name: m[0], start: s, end: s + m[0].length };
    }
    while (s > 0 && /[A-Za-z@]/.test(masked[s - 1])) s--;
    if (s > 0 && masked[s - 1] === '\\' && !isEscaped(masked, s - 1)) {
      const m = /^\\[A-Za-z@]+/.exec(masked.slice(s - 1));
      if (m) return { name: m[0], start: s - 1, end: s - 1 + m[0].length };
    }
    return null;
  };
  return tryAt(pos) || (pos > 0 ? tryAt(pos - 1) : null);
}

// Find the innermost custom macro invocation at or immediately surrounding pos.
function findInvocationAtCaret(rawSrc, masked, defMap, defRanges, pos) {
  // 1. Direct token under or touching caret
  const tok = macroTokenAt(masked, pos);
  if (tok) {
    const def = defMap.get(tok.name);
    if (def) {
      if (insideDefRange(defRanges, tok.start)) {
        return { kind: 'in-definition', def, tok };
      }
      const inv = parseInvocation(rawSrc, masked, def, tok.start);
      if (inv) return { kind: 'ok', def, inv };
      return { kind: 'incomplete', def, tok };
    }
  }

  // 2. Enclosing custom macro invocation on the surrounding region (e.g. caret inside \foo{here})
  const winStart = Math.max(0, pos - 2000);
  const winEnd = Math.min(rawSrc.length, pos + 2000);
  const re = /\\[A-Za-z@]+/g;
  re.lastIndex = winStart;
  let best = null;
  let m;
  while ((m = re.exec(masked)) !== null && m.index <= pos) {
    if (isEscaped(masked, m.index)) continue;
    const def = defMap.get(m[0]);
    if (!def) continue;
    if (insideDefRange(defRanges, m.index)) continue;
    const inv = parseInvocation(rawSrc, masked, def, m.index);
    if (inv && inv.start <= pos && pos <= inv.end && inv.end <= winEnd + 2000) {
      if (!best || (inv.end - inv.start) < (best.inv.end - best.inv.start)) {
        best = { kind: 'ok', def, inv };
      }
    }
  }
  if (best) return best;
  if (tok) return { kind: 'not-custom', name: tok.name };
  return { kind: 'none' };
}

export function expandMacroAtCaret(app, at) {
  const cur = activeCursor(app, at);
  if (!cur) { toast(app, 'Put the caret on a custom \\macro first.'); return false; }
  const rawSrc = app.src(cur.f);
  if (typeof rawSrc !== 'string') return false;
  const masked = maskCommentsAndVerbatim(rawSrc);
  const { map: defMap, defRangesByFile } = collectMacroMap(app, cur.f);
  const defRanges = defRangesByFile.get(cur.f) || [];

  const found = findInvocationAtCaret(rawSrc, masked, defMap, defRanges, cur.a);
  if (found.kind === 'in-definition') {
    toast(app, 'Caret is on the definition of ' + found.def.name + '. Put the caret on a usage to expand it.');
    return false;
  }
  if (found.kind === 'incomplete') {
    toast(app, 'Incomplete arguments for ' + found.def.name + '.');
    return false;
  }
  if (found.kind === 'not-custom') {
    toast(app, found.name + ' is not a user-defined macro.');
    return false;
  }
  if (found.kind !== 'ok') {
    toast(app, 'Put the caret on a custom \\macro first.');
    return false;
  }

  const { def, inv } = found;
  const ok = commitEdits(
    app,
    cur,
    [{ f: cur.f, s: inv.start, e: inv.end, t: inv.expanded }],
    inv.start + inv.expanded.length,
    'macro-expand'
  );
  if (ok) toast(app, 'Expanded ' + def.name);
  return ok;
}

function expandAllInSnippet(text, def, depth = 0) {
  if (depth > 10 || !text.includes(def.name)) return { text, count: 0 };
  const masked = maskCommentsAndVerbatim(text);
  const esc = def.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(esc + '(?![A-Za-z@])', 'g');
  let out = '';
  let last = 0;
  let count = 0;
  let m;
  while ((m = re.exec(masked)) !== null) {
    if (isEscaped(masked, m.index)) continue;
    const inv = parseInvocation(text, masked, def, m.index);
    if (!inv) continue;
    // Recursively expand any nested occurrences of the same macro inside its own arguments
    const innerArgs = inv.args.map((a) => {
      const r = expandAllInSnippet(a, def, depth + 1);
      count += r.count;
      return r.text;
    });
    let expanded = substituteParams(def.body, innerArgs);
    if (/\\[A-Za-z@]+$/.test(expanded) && inv.end < text.length && /[A-Za-z@]/.test(text[inv.end])) {
      expanded += ' ';
    }
    out += text.slice(last, inv.start) + expanded;
    last = inv.end;
    count++;
    re.lastIndex = inv.end;
  }
  out += text.slice(last);
  return { text: out, count };
}

export function expandAllMacroUses(app, at) {
  const cur = activeCursor(app, at);
  if (!cur) { toast(app, 'Put the caret on a custom \\macro first.'); return false; }
  const rawSrc = app.src(cur.f);
  if (typeof rawSrc !== 'string') return false;
  const masked = maskCommentsAndVerbatim(rawSrc);
  const { map: defMap, defRangesByFile } = collectMacroMap(app, cur.f);
  const defRanges = defRangesByFile.get(cur.f) || [];

  // Identify macro under caret (works both on a usage AND on its definition header!)
  let def = null;
  const found = findInvocationAtCaret(rawSrc, masked, defMap, defRanges, cur.a);
  if (found.kind === 'ok' || found.kind === 'in-definition' || found.kind === 'incomplete') {
    def = found.def;
  } else {
    const dr = insideDefRange(defRanges, cur.a);
    if (dr) def = defMap.get(dr.name) || null;
  }

  if (!def) {
    toast(app, found.kind === 'not-custom'
      ? found.name + ' is not a user-defined macro.'
      : 'Put the caret on a custom \\macro first.');
    return false;
  }

  const pe = preambleEnd(rawSrc);
  const bodyStart = pe >= 0 ? pe : 0;
  const esc = def.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(esc + '(?![A-Za-z@])', 'g');
  re.lastIndex = bodyStart;

  const edits = [];
  let totalExpanded = 0;
  let m;
  while ((m = re.exec(masked)) !== null) {
    if (isEscaped(masked, m.index)) continue;
    if (insideDefRange(defRanges, m.index)) continue;
    const inv = parseInvocation(rawSrc, masked, def, m.index);
    if (!inv) continue;
    let innerCount = 0;
    const innerArgs = inv.args.map((a) => {
      const r = expandAllInSnippet(a, def, 1);
      innerCount += r.count;
      return r.text;
    });
    let expanded = substituteParams(def.body, innerArgs);
    if (/\\[A-Za-z@]+$/.test(expanded) && inv.end < rawSrc.length && /[A-Za-z@]/.test(rawSrc[inv.end])) {
      expanded += ' ';
    }
    edits.push({ f: cur.f, s: inv.start, e: inv.end, t: expanded });
    totalExpanded += 1 + innerCount;
    re.lastIndex = inv.end;
  }

  if (!edits.length) {
    toast(app, 'No body uses of ' + def.name + ' to expand.');
    return false;
  }

  // Map caret to updated position
  let nextPos = cur.a;
  for (const e of edits) {
    if (e.e <= cur.a) nextPos += e.t.length - (e.e - e.s);
    else if (e.s <= cur.a && cur.a < e.e) { nextPos = e.s + e.t.length + (nextPos - cur.a); break; }
  }

  const ok = commitEdits(app, cur, edits, Math.max(0, nextPos), 'macro-expand-all');
  if (ok) {
    toast(app, 'Expanded ' + totalExpanded + ' use' + (totalExpanded === 1 ? '' : 's') + ' of ' + def.name);
  }
  return ok;
}
