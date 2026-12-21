// Power-user UI/UX wave 24: Modern Math Delimiter & Inline Math Helpers.
//   - Convert $$...$$ to \[...\] (Document)
//   - Convert $...$ to \(...\) (Document)
//   - Convert \(...\) to $...$ (Document)
//   - Toggle \displaystyle in Enclosing Inline Math

const VERB_ENVS = ['verbatim', 'verbatim*', 'Verbatim', 'Verbatim*', 'lstlisting', 'minted', 'comment', 'alltt'];

// Replace comments (%...), verbatim-like environments, and \verb|...| with spaces,
// preserving exact string length and newline positions.
export function maskIgnoredExtended(src) {
  if (!src) return '';
  const chars = [...src];
  const blank = (from, to) => {
    for (let i = from; i < to; i++) {
      if (chars[i] !== '\n' && chars[i] !== '\r') chars[i] = ' ';
    }
  };

  for (const env of VERB_ENVS) {
    const esc = env.replace('*', '\\*');
    const re = new RegExp('\\\\begin\\{' + esc + '\\}[\\s\\S]*?(?:\\\\end\\{' + esc + '\\}|$)', 'g');
    for (let m; (m = re.exec(src));) blank(m.index, m.index + m[0].length);
  }

  const verbRe = /\\verb\*?([^A-Za-z\s\n])/g;
  for (let m; (m = verbRe.exec(src));) {
    const delim = m[1];
    const start = m.index;
    const end = src.indexOf(delim, start + m[0].length);
    if (end > start) {
      blank(start, end + 1);
      verbRe.lastIndex = end + 1;
    }
  }

  let i = 0;
  while (i < chars.length) {
    if (chars[i] === '\\') { i += 2; continue; }
    if (chars[i] === '%') {
      const start = i;
      while (i < chars.length && chars[i] !== '\n') i++;
      blank(start, i);
      continue;
    }
    i++;
  }
  return chars.join('');
}

function isEscaped(s, idx) {
  let bs = 0;
  for (let k = idx - 1; k >= 0 && s[k] === '\\'; k--) bs++;
  return (bs & 1) === 1;
}

// Find all unescaped $$...$$ display math spans in masked source.
export function findDoubleDollarSpans(src) {
  const masked = maskIgnoredExtended(src);
  const spans = [];
  let i = 0;
  while (i < masked.length) {
    if (masked[i] === '$' && masked[i + 1] === '$' && !isEscaped(masked, i)) {
      const openS = i;
      let j = i + 2;
      let closeS = -1;
      while (j < masked.length) {
        if (masked[j] === '$' && masked[j + 1] === '$' && !isEscaped(masked, j)) {
          closeS = j;
          break;
        }
        j++;
      }
      if (closeS >= 0) {
        spans.push({ openS, openE: openS + 2, closeS, closeE: closeS + 2 });
        i = closeS + 2;
        continue;
      }
      break;
    }
    i++;
  }
  return spans;
}

export function doubleDollarToBracketEdits(src) {
  const spans = findDoubleDollarSpans(src);
  const edits = [];
  for (const sp of spans) {
    edits.push({ s: sp.openS, e: sp.openE, t: '\\[' });
    edits.push({ s: sp.closeS, e: sp.closeE, t: '\\]' });
  }
  return { edits, count: spans.length };
}

// Find all inline $...$ spans (strictly skipping $$...$$, \$, comments, verbatim, and paragraph breaks).
export function findInlineDollarSpans(src) {
  const masked = maskIgnoredExtended(src);
  const spans = [];
  let i = 0;
  while (i < masked.length) {
    if (masked[i] === '$' && !isEscaped(masked, i)) {
      if (masked[i + 1] === '$') {
        // Skip entire $$...$$ block
        let j = i + 2;
        while (j < masked.length) {
          if (masked[j] === '$' && masked[j + 1] === '$' && !isEscaped(masked, j)) {
            j += 2;
            break;
          }
          j++;
        }
        i = j;
        continue;
      }
      const openS = i;
      let j = i + 1;
      let closeS = -1;
      while (j < masked.length) {
        // Stop at paragraph break (blank line)
        if (masked[j] === '\n') {
          let k = j + 1;
          while (k < masked.length && (masked[k] === ' ' || masked[k] === '\t' || masked[k] === '\r')) k++;
          if (masked[k] === '\n') break;
        }
        if (masked[j] === '$' && !isEscaped(masked, j)) {
          if (masked[j + 1] === '$') break; // Don't consume half of $$
          closeS = j;
          break;
        }
        j++;
      }
      if (closeS > openS + 1) {
        spans.push({ openS, openE: openS + 1, closeS, closeE: closeS + 1, kind: 'dollar' });
        i = closeS + 1;
        continue;
      }
    }
    i++;
  }
  return spans;
}

export function dollarToParenEdits(src) {
  const spans = findInlineDollarSpans(src);
  const edits = [];
  for (const sp of spans) {
    edits.push({ s: sp.openS, e: sp.openE, t: '\\(' });
    edits.push({ s: sp.closeS, e: sp.closeE, t: '\\)' });
  }
  return { edits, count: spans.length };
}

// Find all inline \(...\) spans in masked source.
export function findInlineParenSpans(src) {
  const masked = maskIgnoredExtended(src);
  const spans = [];
  let i = 0;
  while (i < masked.length - 1) {
    if (masked[i] === '\\' && masked[i + 1] === '(' && !isEscaped(masked, i)) {
      const openS = i;
      let j = i + 2;
      let closeS = -1;
      while (j < masked.length - 1) {
        if (masked[j] === '\\' && masked[j + 1] === ')' && !isEscaped(masked, j)) {
          closeS = j;
          break;
        }
        j++;
      }
      if (closeS >= openS + 2) {
        spans.push({ openS, openE: openS + 2, closeS, closeE: closeS + 2, kind: 'paren' });
        i = closeS + 2;
        continue;
      }
    }
    i++;
  }
  return spans;
}

export function parenToDollarEdits(src) {
  const spans = findInlineParenSpans(src);
  const edits = [];
  for (const sp of spans) {
    edits.push({ s: sp.openS, e: sp.openE, t: '$' });
    edits.push({ s: sp.closeS, e: sp.closeE, t: '$' });
  }
  return { edits, count: spans.length };
}

export function findEnclosingInlineMath(src, pos) {
  const all = [...findInlineDollarSpans(src), ...findInlineParenSpans(src)];
  for (const sp of all) {
    if (pos >= sp.openS && pos <= sp.closeE) return sp;
  }
  return null;
}

export function toggleDisplaystyleEdit(src, pos) {
  const sp = findEnclosingInlineMath(src, pos);
  if (!sp) return null;
  const inner = src.slice(sp.openE, sp.closeS);
  const m = /^([ \t]*)\\displaystyle(?![A-Za-z@])(?:\{\}|[ \t]+)?/.exec(inner);
  if (m) {
    const start = sp.openE + m[1].length;
    const end = sp.openE + m[0].length;
    return { added: false, edit: { s: start, e: end, t: '' } };
  }
  return { added: true, edit: { s: sp.openE, e: sp.openE, t: '\\displaystyle ' } };
}
