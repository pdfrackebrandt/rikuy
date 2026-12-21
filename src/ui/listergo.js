// Power-user UI/UX wave 27: Smart List Manipulation.
//   - Sort Items in Enclosing List (A->Z), preserving nested sublists & multi-line items
//   - Reverse Items in Enclosing List
//   - Flatten Enclosing List to Inline Prose: (i) ..., (ii) ..., and (iii) ...

import { maskIgnoredExtended } from './mathclean.js';

const ALL_LIST_ENVS = new Set(['itemize', 'enumerate', 'description']);
const FLATTEN_LIST_ENVS = new Set(['itemize', 'enumerate']);

function skipOptionalBracket(masked, pos) {
  let i = pos;
  while (i < masked.length && (masked[i] === ' ' || masked[i] === '\t')) i++;
  if (masked[i] !== '[') return pos;
  let depth = 0;
  let braceDepth = 0;
  for (let j = i; j < masked.length; j++) {
    const ch = masked[j];
    if (ch === '\\') { j++; continue; }
    if (ch === '{') braceDepth++;
    else if (ch === '}') braceDepth = Math.max(0, braceDepth - 1);
    else if (braceDepth === 0) {
      if (ch === '[') depth++;
      else if (ch === ']') {
        depth--;
        if (depth === 0) return j + 1;
      }
    }
  }
  return pos;
}

export function findEnclosingList(src, caret, allowedEnvs = ALL_LIST_ENVS) {
  if (!src || caret == null) return null;
  const masked = maskIgnoredExtended(src);
  const re = /\\(begin|end)\s*\{([^{}]+)\}/g;
  const stack = [];
  let best = null;

  for (let m; (m = re.exec(masked));) {
    const kind = m[1];
    const env = m[2].trim();
    const s = m.index;
    const e = s + m[0].length;
    if (kind === 'begin') {
      stack.push({ env, openS: s, openE: e });
    } else {
      for (let k = stack.length - 1; k >= 0; k--) {
        if (stack[k].env === env) {
          const open = stack.splice(k, 1)[0];
          if (allowedEnvs.has(env) && open.openS <= caret && caret <= e) {
            const span = e - open.openS;
            if (!best || span < best.span) {
              const bodyS = skipOptionalBracket(masked, open.openE);
              best = {
                env,
                openS: open.openS,
                openE: open.openE,
                bodyS,
                closeS: s,
                closeE: e,
                span,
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

export function parseTopLevelItems(body) {
  const masked = maskIgnoredExtended(body);
  const itemStarts = [];
  let envDepth = 0;
  let i = 0;

  while (i < masked.length) {
    if (masked[i] === '\\') {
      if (masked.startsWith('\\begin{', i)) {
        envDepth++;
        i += 7;
        continue;
      }
      if (masked.startsWith('\\end{', i)) {
        envDepth = Math.max(0, envDepth - 1);
        i += 5;
        continue;
      }
      if (envDepth === 0 && masked.startsWith('\\item', i) && !/[A-Za-z]/.test(masked[i + 5] || '')) {
        // Include leading whitespace on the same line as \item
        const lineStart = body.lastIndexOf('\n', i - 1) + 1;
        const beforeOnLine = body.slice(lineStart, i);
        const blockStart = /^[ \t]*$/.test(beforeOnLine) ? lineStart : i;
        itemStarts.push({ blockStart, cmdStart: i });
        i += 5;
        continue;
      }
      i += 2;
      continue;
    }
    i++;
  }

  if (!itemStarts.length) {
    return { prefix: body, items: [], suffix: '' };
  }

  const prefix = body.slice(0, itemStarts[0].blockStart);

  // Separate trailing indentation on the \end{...} line as suffix
  let endPos = body.length;
  const lastNl = body.lastIndexOf('\n');
  let suffix = '';
  if (lastNl >= itemStarts[itemStarts.length - 1].cmdStart) {
    const afterLastNl = body.slice(lastNl + 1);
    if (/^[ \t]*$/.test(afterLastNl)) {
      endPos = lastNl + 1;
      suffix = afterLastNl;
    }
  }

  const items = [];
  for (let k = 0; k < itemStarts.length; k++) {
    const s = itemStarts[k].blockStart;
    const e = k + 1 < itemStarts.length ? itemStarts[k + 1].blockStart : endPos;
    const cmdRel = itemStarts[k].cmdStart - s;
    items.push({
      raw: body.slice(s, e),
      cmdRel,
    });
  }

  return { prefix, items, suffix };
}

function stripLatexToPlain(text) {
  let s = maskIgnoredExtended(text);
  // Iteratively unwrap common formatting commands like \textbf{...}, \emph{...}, etc.
  for (let pass = 0; pass < 4; pass++) {
    const next = s.replace(/\\[A-Za-z]+\*?(?:\[[^\]]*\])?\{([^{}]*)\}/g, '$1');
    if (next === s) break;
    s = next;
  }
  s = s.replace(/\\[A-Za-z]+\*?/g, ' ');
  s = s.replace(/[{}~]/g, ' ');
  return s.replace(/\s+/g, ' ').trim();
}

function extractItemSortKey(item, env) {
  const afterCmd = item.raw.slice(item.cmdRel + 5);
  const maskedAfter = maskIgnoredExtended(afterCmd);
  const optEnd = skipOptionalBracket(maskedAfter, 0);
  let labelText = '';
  let rest = afterCmd;
  if (optEnd > 0) {
    const openB = afterCmd.indexOf('[');
    const closeB = optEnd - 1;
    if (openB >= 0 && closeB > openB) {
      labelText = stripLatexToPlain(afterCmd.slice(openB + 1, closeB));
    }
    rest = afterCmd.slice(optEnd);
  }
  const bodyPlain = stripLatexToPlain(rest);
  if (env === 'description' && labelText) {
    return labelText + ' ' + bodyPlain;
  }
  return bodyPlain || labelText;
}

function joinItemsCleanly(prefix, items, suffix, eol) {
  const isMultiline = items.some((it) => it.raw.includes('\n')) || prefix.includes('\n');
  if (isMultiline) {
    const normalized = items.map((it) => (it.raw.endsWith('\n') ? it.raw : it.raw + eol));
    return prefix + normalized.join('') + suffix;
  }
  return prefix + items.map((it) => it.raw.trim()).join(' ') + (suffix || ' ');
}

export function sortListItemsEdit(src, caret) {
  const list = findEnclosingList(src, caret, ALL_LIST_ENVS);
  if (!list) return { error: 'no-list' };

  const body = src.slice(list.bodyS, list.closeS);
  const { prefix, items, suffix } = parseTopLevelItems(body);
  if (items.length < 2) return { error: 'too-few', count: items.length };

  const keyed = items.map((item, idx) => ({
    item,
    idx,
    key: extractItemSortKey(item, list.env),
  }));
  keyed.sort((a, b) => {
    const cmp = a.key.localeCompare(b.key, undefined, { sensitivity: 'base', numeric: true });
    return cmp !== 0 ? cmp : a.idx - b.idx;
  });

  const eol = src.includes('\r\n') ? '\r\n' : '\n';
  const newBody = joinItemsCleanly(prefix, keyed.map((k) => k.item), suffix, eol);
  if (newBody === body) return { error: 'already-sorted', count: items.length };

  return {
    edit: { s: list.bodyS, e: list.closeS, t: newBody },
    env: list.env,
    count: items.length,
  };
}

export function reverseListItemsEdit(src, caret) {
  const list = findEnclosingList(src, caret, ALL_LIST_ENVS);
  if (!list) return { error: 'no-list' };

  const body = src.slice(list.bodyS, list.closeS);
  const { prefix, items, suffix } = parseTopLevelItems(body);
  if (items.length < 2) return { error: 'too-few', count: items.length };

  const eol = src.includes('\r\n') ? '\r\n' : '\n';
  const reversed = [...items].reverse();
  const newBody = joinItemsCleanly(prefix, reversed, suffix, eol);

  return {
    edit: { s: list.bodyS, e: list.closeS, t: newBody },
    env: list.env,
    count: items.length,
  };
}

export function toLowerRoman(num) {
  const table = [
    [1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'],
    [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'],
    [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i'],
  ];
  let n = num;
  let out = '';
  for (const [val, sym] of table) {
    while (n >= val) { out += sym; n -= val; }
  }
  return out || String(num);
}

export function flattenListToProseEdit(src, caret) {
  const list = findEnclosingList(src, caret, FLATTEN_LIST_ENVS);
  if (!list) return { error: 'no-list' };

  const body = src.slice(list.bodyS, list.closeS);
  const { items } = parseTopLevelItems(body);
  if (!items.length) return { error: 'empty' };

  const cleaned = items.map((it) => {
    const afterCmd = it.raw.slice(it.cmdRel + 5);
    const maskedAfter = maskIgnoredExtended(afterCmd);
    const optEnd = skipOptionalBracket(maskedAfter, 0);
    const content = afterCmd.slice(optEnd);
    return content.replace(/\s+/g, ' ').trim();
  }).filter(Boolean);

  if (!cleaned.length) return { error: 'empty' };

  const parts = cleaned.map((text, idx) => {
    const label = '(' + toLowerRoman(idx + 1) + ') ';
    const isLast = idx === cleaned.length - 1;
    if (!isLast) {
      const stripped = text.replace(/[.;,]+\s*$/, '');
      return label + stripped;
    }
    const stripped = text.replace(/[;,]+\s*$/, '');
    const withDot = /[.!?]$/.test(stripped) ? stripped : stripped + '.';
    return label + withDot;
  });

  let prose;
  if (parts.length === 1) {
    prose = parts[0];
  } else if (parts.length === 2) {
    prose = parts[0] + ' and ' + parts[1];
  } else {
    prose = parts.slice(0, -1).join(', ') + ', and ' + parts[parts.length - 1];
  }

  return {
    edit: { s: list.openS, e: list.closeE, t: prose },
    env: list.env,
    count: cleaned.length,
  };
}
