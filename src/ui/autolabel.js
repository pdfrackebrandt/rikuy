// Power-user UI/UX wave 17: Auto-Generate Semantic \label & Copy Reference
// Inspects the caret context (section, table, figure, numbered display equation, or theorem-like
// environment), generates a collision-free semantic \label{prefix:slug}, inserts it in one atomic
// Undo step (or reuses an existing \label without duplicating), and copies \ref{...} or \eqref{...}.

import { maskCommentsAndVerbatim } from './macroinspector.js';

const EQ_ENVS = new Set(['equation', 'align', 'gather', 'multline', 'flalign', 'alignat']);
const TABLE_ENVS = new Set(['table', 'table*', 'longtable', 'tabular', 'tabularx', 'tabulary']);
const OUTER_TABLE_ENVS = new Set(['table', 'table*', 'longtable']);
const FIGURE_ENVS = new Set(['figure', 'figure*']);
const THEOREM_PREFIX = {
  theorem: 'thm:',
  lemma: 'lem:',
  proposition: 'prop:',
  corollary: 'cor:',
  definition: 'def:',
  remark: 'rem:',
  example: 'ex:',
  assumption: 'assump:',
};

function writeClipboard(text, onDone, app, restorePos) {
  const fallback = () => {
    const prev = document.activeElement;
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.append(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    } catch { /* ignore */ }
    try {
      if (app && app.root && (prev === app.root || prev === document.body) && restorePos) {
        app.root.focus({ preventScroll: true });
        if (app.restoreCaret) app.restoreCaret(restorePos, true);
      } else if (prev && prev.focus) {
        prev.focus({ preventScroll: true });
      }
    } catch { /* ignore */ }
    if (onDone) onDone();
  };
  if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => { if (onDone) onDone(); }, fallback);
  } else {
    fallback();
  }
}

export function slugifyLabel(raw, fallback = 'item') {
  if (!raw || typeof raw !== 'string') return fallback;
  let s = raw
    .replace(/%[^\n]*/g, ' ')
    .replace(/\\label\s*\{[^{}]*\}/g, ' ')
    .replace(/\\(?:textbf|textit|emph|text|mathrm|textrm|texttt|underline|mbox)\s*\{([^{}]*)\}/g, '$1')
    .replace(/\\[A-Za-z]+\*?/g, ' ')
    .replace(/[{}^_$~]/g, ' ');
  if (s.normalize) s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  s = s.toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!s) return fallback;
  if (s.length > 32) {
    const cut = s.slice(0, 32);
    const lastDash = cut.lastIndexOf('-');
    s = (lastDash >= 12 ? cut.slice(0, lastDash) : cut).replace(/-+$/g, '');
  }
  return s || fallback;
}

export function collectProjectLabels(app) {
  const set = new Set();
  if (!app || !app.files) return set;
  for (const [name, content] of app.files) {
    if (typeof content !== 'string') continue;
    if (!/\.(?:tex|ltx|sty|cls)$/i.test(name) && name !== app.main) continue;
    const masked = maskCommentsAndVerbatim(content);
    const re = /\\label\s*\{\s*([^{}\s]+)\s*\}/g;
    let m;
    while ((m = re.exec(masked)) !== null) set.add(m[1]);
  }
  return set;
}

export function uniqueLabelKey(prefix, slug, existingSet) {
  const base = prefix + (slug || 'item');
  if (!existingSet || !existingSet.has(base)) return base;
  let n = 2;
  while (existingSet.has(base + '-' + n)) n++;
  return base + '-' + n;
}

// Read balanced {...} starting at openIdx
function readBraced(src, openIdx) {
  if (openIdx < 0 || src[openIdx] !== '{') return null;
  let depth = 0;
  for (let i = openIdx; i < src.length; i++) {
    const ch = src[i];
    if (ch === '\\') { i++; continue; }
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return { open: openIdx, close: i, start: openIdx + 1, end: i, text: src.slice(openIdx + 1, i) };
    }
  }
  return null;
}

// Read optional [...] starting at pos (after optional whitespace)
function readOptBracket(src, pos) {
  let i = pos;
  while (i < src.length && /[ \t]/.test(src[i])) i++;
  if (src[i] !== '[') return null;
  let depth = 0;
  for (let j = i; j < src.length; j++) {
    if (src[j] === '\\') { j++; continue; }
    if (src[j] === '[') depth++;
    else if (src[j] === ']') {
      depth--;
      if (depth === 0) return { open: i, close: j, start: i + 1, end: j, text: src.slice(i + 1, j) };
    }
  }
  return null;
}

// Find all balanced \begin{env}...\end{env} spans enclosing pos (innermost first)
function findEnclosingEnvs(src, masked, pos) {
  const stack = [];
  const enclosing = [];
  const re = /\\(begin|end)\s*\{([A-Za-z*]+)\}/g;
  let m;
  while ((m = re.exec(masked)) !== null) {
    const kind = m[1];
    const env = m[2];
    if (kind === 'begin') {
      stack.push({ env, openStart: m.index, openEnd: m.index + m[0].length });
    } else {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].env === env) {
          const item = stack.splice(i, 1)[0];
          const closeStart = m.index;
          const closeEnd = m.index + m[0].length;
          if (item.openStart <= pos && pos <= closeEnd) {
            enclosing.push({
              env,
              openStart: item.openStart,
              openEnd: item.openEnd,
              closeStart,
              closeEnd,
              body: src.slice(item.openEnd, closeStart),
              maskedBody: masked.slice(item.openEnd, closeStart),
            });
          }
          break;
        }
      }
    }
  }
  // Sort innermost first (smallest span first)
  enclosing.sort((a, b) => (a.closeEnd - a.openStart) - (b.closeEnd - b.openStart));
  return enclosing;
}

function findCaptionInSpan(src, masked, spanStart, spanEnd) {
  const slice = masked.slice(spanStart, spanEnd);
  const re = /\\caption\*?(?![A-Za-z@])/g;
  const m = re.exec(slice);
  if (!m) return null;
  let p = spanStart + m.index + m[0].length;
  const opt = readOptBracket(src, p);
  if (opt) p = opt.close + 1;
  while (p < spanEnd && /\s/.test(src[p])) p++;
  const br = readBraced(src, p);
  if (!br) return null;
  return { text: br.text, closeEnd: br.close + 1 };
}

function countPrecedingEnv(masked, beforePos, envRegex) {
  const slice = masked.slice(0, beforePos);
  const matches = slice.match(envRegex);
  return (matches ? matches.length : 0) + 1;
}

function findLabelInMasked(maskedSlice) {
  const m = /\\label\s*\{\s*([^{}\s]+)\s*\}/.exec(maskedSlice);
  return m ? m[1] : null;
}

// Find equation slug from math body
function equationSlug(body, eqNum) {
  // Prefer \text{...} words if present
  const textWords = [];
  const tRe = /\\(?:text|textrm|mathrm)\s*\{([^{}]+)\}/g;
  let tm;
  while ((tm = tRe.exec(body)) !== null) textWords.push(tm[1]);
  if (textWords.length) {
    const s = slugifyLabel(textWords.join(' '), '');
    if (s && s.length >= 2) return s;
  }
  // Extract readable math identifiers (e.g. V(k) = max... -> v-k-max, or alpha + beta -> alpha-beta)
  const cleaned = body
    .replace(/\\label\s*\{[^{}]*\}/g, ' ')
    .replace(/\\(?:left|right|bigl|bigr|Bigl|Bigr|quad|qquad|displaystyle|limits|nolimits|nonumber|notag)\b/g, ' ')
    .replace(/\\([A-Za-z]+)/g, ' $1 ')
    .replace(/[^A-Za-z0-9]+/g, ' ')
    .trim();
  const tokens = cleaned.split(/\s+/).filter(Boolean).slice(0, 4);
  if (tokens.length) {
    const s = slugifyLabel(tokens.join(' '), '');
    if (s && s.length >= 2) return s;
  }
  return 'equation-' + eqNum;
}

// For align/gather, narrow to the current \\-delimited row if multiple rows exist
function currentAlignRow(env, pos) {
  const relPos = Math.max(0, Math.min(env.body.length, pos - env.openEnd));
  const breaks = [];
  const re = /\\\\(?:\s*\[[^\]]*\])?/g;
  let m;
  while ((m = re.exec(env.maskedBody)) !== null) {
    breaks.push({ start: m.index, end: m.index + m[0].length });
  }
  if (!breaks.length) {
    return {
      rowBody: env.body,
      rowMasked: env.maskedBody,
      insertEnd: env.closeStart,
    };
  }
  let rowStart = 0;
  let rowEnd = env.body.length;
  for (const br of breaks) {
    if (relPos <= br.start) {
      rowEnd = br.start;
      break;
    }
    rowStart = br.end;
  }
  return {
    rowBody: env.body.slice(rowStart, rowEnd),
    rowMasked: env.maskedBody.slice(rowStart, rowEnd),
    insertEnd: env.openEnd + rowEnd,
  };
}

export function analyzeLabelTarget(src, pos) {
  if (typeof src !== 'string' || !src.length) return null;
  const clamped = Math.max(0, Math.min(src.length, pos || 0));
  const masked = maskCommentsAndVerbatim(src);
  const envs = findEnclosingEnvs(src, masked, clamped);

  // 1. Check enclosing environments (innermost first)
  for (const env of envs) {
    // Numbered display equation
    if (EQ_ENVS.has(env.env)) {
      const isMultiRow = env.env === 'align' || env.env === 'gather' || env.env === 'flalign' || env.env === 'alignat';
      const row = isMultiRow ? currentAlignRow(env, clamped) : {
        rowBody: env.body,
        rowMasked: env.maskedBody,
        insertEnd: env.closeStart,
      };
      const existingKey = findLabelInMasked(row.rowMasked);
      if (existingKey) return { kind: 'equation', existingKey, refCmd: '\\eqref' };
      const eqNum = countPrecedingEnv(masked, env.openStart, /\\begin\s*\{(?:equation|align|gather|multline|flalign|alignat)\}/g);
      const slug = equationSlug(row.rowBody, eqNum);
      // Insert just before trailing whitespace of the row/body so \label sits cleanly at end of equation line
      let insertPos = row.insertEnd;
      while (insertPos > env.openEnd && /[ \t\r\n]/.test(src[insertPos - 1])) insertPos--;
      const needSpace = insertPos > env.openEnd && !/[ \t\r\n]/.test(src[insertPos - 1]);
      return {
        kind: 'equation',
        prefix: 'eq:',
        slug,
        refCmd: '\\eqref',
        insertPos,
        leadSpace: needSpace,
      };
    }

    // Table / tabular
    if (TABLE_ENVS.has(env.env)) {
      // If inside tabular nested in a table/table*/longtable, hoist to outer table
      const target = OUTER_TABLE_ENVS.has(env.env)
        ? env
        : (envs.find((e) => OUTER_TABLE_ENVS.has(e.env)) || env);
      const existingKey = findLabelInMasked(target.maskedBody);
      if (existingKey) return { kind: 'table', existingKey, refCmd: '\\ref' };
      const cap = findCaptionInSpan(src, masked, target.openEnd, target.closeStart);
      const tabNum = countPrecedingEnv(masked, target.openStart, /\\begin\s*\{(?:table\*?|longtable|tabularx?|tabulary)\}/g);
      const slug = cap ? slugifyLabel(cap.text, 'table-' + tabNum) : ('table-' + tabNum);
      let insertPos;
      if (cap) {
        insertPos = cap.closeEnd;
      } else {
        insertPos = target.openEnd;
        const opt = readOptBracket(src, insertPos);
        if (opt) insertPos = opt.close + 1;
        if (!OUTER_TABLE_ENVS.has(target.env)) {
          let p = insertPos;
          while (p < target.closeStart && /[ \t]/.test(src[p])) p++;
          const colSpec = readBraced(src, p);
          if (colSpec) insertPos = colSpec.close + 1;
        }
      }
      return {
        kind: 'table',
        prefix: 'tab:',
        slug,
        refCmd: '\\ref',
        insertPos,
        leadSpace: false,
      };
    }

    // Figure
    if (FIGURE_ENVS.has(env.env)) {
      const existingKey = findLabelInMasked(env.maskedBody);
      if (existingKey) return { kind: 'figure', existingKey, refCmd: '\\ref' };
      const cap = findCaptionInSpan(src, masked, env.openEnd, env.closeStart);
      const figNum = countPrecedingEnv(masked, env.openStart, /\\begin\s*\{figure\*?\}/g);
      const slug = cap ? slugifyLabel(cap.text, 'figure-' + figNum) : ('figure-' + figNum);
      let insertPos;
      if (cap) {
        insertPos = cap.closeEnd;
      } else {
        insertPos = env.openEnd;
        const opt = readOptBracket(src, insertPos);
        if (opt) insertPos = opt.close + 1;
      }
      return {
        kind: 'figure',
        prefix: 'fig:',
        slug,
        refCmd: '\\ref',
        insertPos,
        leadSpace: false,
      };
    }

    // Theorem-like environments
    const thmPrefix = THEOREM_PREFIX[env.env];
    if (thmPrefix) {
      const existingKey = findLabelInMasked(env.maskedBody);
      if (existingKey) return { kind: env.env, existingKey, refCmd: '\\ref' };
      const opt = readOptBracket(src, env.openEnd);
      const thmNum = countPrecedingEnv(masked, env.openStart, new RegExp('\\\\begin\\s*\\{' + env.env + '\\}', 'g'));
      const insertPos = opt ? opt.close + 1 : env.openEnd;
      const bodyWords = (opt ? opt.text : env.body.slice(insertPos - env.openEnd).trim().split(/\s+/).slice(0, 5).join(' '));
      const slug = slugifyLabel(bodyWords, env.env + '-' + thmNum);
      return {
        kind: env.env,
        prefix: thmPrefix,
        slug,
        refCmd: '\\ref',
        insertPos,
        leadSpace: false,
      };
    }
  }

  // 2. Check section / heading (on or inside a \section, \subsection, \subsubsection, \chapter, \paragraph)
  const headingRe = /\\(chapter|section|subsection|subsubsection|paragraph)\*?(?![A-Za-z@])/g;
  let bestHeading = null;
  let hm;
  while ((hm = headingRe.exec(masked)) !== null) {
    let p = hm.index + hm[0].length;
    const opt = readOptBracket(src, p);
    if (opt) p = opt.close + 1;
    while (p < src.length && /[ \t]/.test(src[p])) p++;
    const br = readBraced(src, p);
    if (!br) continue;
    const cmdEnd = br.close + 1;
    if (hm.index <= clamped) {
      bestHeading = { cmd: hm[1], start: hm.index, end: cmdEnd, title: br.text };
    } else {
      break;
    }
  }

  if (bestHeading) {
    // Check if a \label{...} already immediately follows this heading (skipping whitespace/comments)
    const after = masked.slice(bestHeading.end, bestHeading.end + 160);
    const lm = /^\s*\\label\s*\{\s*([^{}\s]+)\s*\}/.exec(after);
    if (lm) {
      return { kind: 'section', existingKey: lm[1], refCmd: '\\ref' };
    }
    const slug = slugifyLabel(bestHeading.title, 'section');
    return {
      kind: 'section',
      prefix: 'sec:',
      slug,
      refCmd: '\\ref',
      insertPos: bestHeading.end,
      leadSpace: false,
    };
  }

  return null;
}

export function autoGenerateSemanticLabel(app, at) {
  if (!app || !app.files || !app.files.size) return null;

  let file = null;
  let pos = 0;
  if (app.cm && app.cm.hasFocus) {
    file = app.activeFile || app.main;
    pos = app.cm.state.selection.main.head;
  } else {
    const c = (at && at.c && at.c.f != null) ? at.c : (app.caretNow ? app.caretNow() : null) || app.lastCaret;
    if (c && c.f != null) {
      file = c.f;
      pos = c.a != null ? c.a : (c.p || 0);
    } else if (at && at.B) {
      file = at.B.f;
      pos = at.B.s;
    }
  }
  if (!file || !app.files.has(file)) {
    file = app.main || [...app.files.keys()][0];
    pos = 0;
  }

  const src = app.src ? app.src(file) : app.files.get(file);
  const target = analyzeLabelTarget(src, pos);
  if (!target) {
    if (app.toast) app.toast('Place the caret in a section, equation, table, figure, or theorem');
    return null;
  }

  if (target.existingKey) {
    const refStr = target.refCmd + '{' + target.existingKey + '}';
    app._lastAutoLabel = { key: target.existingKey, ref: refStr, existed: true, kind: target.kind };
    writeClipboard(refStr, () => {
      if (app.toast) app.toast('Copied existing ' + refStr);
    }, app, { f: file, p: pos, bias: 1 });
    return app._lastAutoLabel;
  }

  const existing = collectProjectLabels(app);
  const key = uniqueLabelKey(target.prefix, target.slug, existing);
  const labelText = (target.leadSpace ? ' ' : '') + '\\label{' + key + '}';
  const refStr = target.refCmd + '{' + key + '}';
  const newPos = pos >= target.insertPos ? pos + labelText.length : pos;

  if (app.closeGroup) app.closeGroup();
  app.commit([{ f: file, s: target.insertPos, e: target.insertPos, t: labelText }], { f: file, p: newPos, bias: 1 }, 'auto-label');
  if (app.closeGroup) app.closeGroup();

  app._lastAutoLabel = { key, ref: refStr, existed: false, kind: target.kind };
  writeClipboard(refStr, () => {
    if (app.toast) app.toast('Inserted \\label{' + key + '} \u00b7 Copied ' + refStr);
  }, app, { f: file, p: newPos, bias: 1 });
  return app._lastAutoLabel;
}
