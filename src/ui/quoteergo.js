// Power-user UI/UX wave 49: Quotations, Footnote Citations & TeX Spacing (Tell Me only).
//   - Wrap Selection in Block Quote (quote / quotation)
//   - Toggle Inline Citation vs. Footnote Citation
//   - Audit Latin Abbreviations & Inter-Word Spacing (read-only modal)

import { eolOf, groupEnd } from '../preamble.js';
import { maskIgnoredExtended } from './mathclean.js';
import { bodyRange, maskMath } from './secflow.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';

// ---- 1. Wrap Selection in Block Quote (quote / quotation) ---------------------------------------

function findEnclosingQuoteEnv(masked, pos) {
  const stack = [];
  const matches = [];
  const re = /\\(begin|end)\s*\{(quote|quotation)\}/g;
  for (let m; (m = re.exec(masked));) {
    const kind = m[1];
    const env = m[2];
    if (kind === 'begin') {
      stack.push({ env, openS: m.index, openE: m.index + m[0].length });
    } else {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].env === env) {
          const open = stack.splice(i, 1)[0];
          matches.push({
            env,
            openS: open.openS,
            openE: open.openE,
            closeS: m.index,
            closeE: m.index + m[0].length,
          });
          break;
        }
      }
    }
  }
  let best = null;
  for (const q of matches) {
    if (q.openS <= pos && pos <= q.closeE) {
      if (!best || (q.closeE - q.openS) < (best.closeE - best.openS)) best = q;
    }
  }
  return best;
}

export function insertBlockQuoteEdits(src, a, b) {
  const eol = eolOf(src);
  if (b > a) {
    const inner = src.slice(a, b);
    const pre = a > 0 && src[a - 1] !== '\n' ? eol : '';
    const post = b < src.length && src[b] !== '\n' ? eol : '';
    const block = '\\begin{quote}' + eol + inner + eol + '\\end{quote}';
    return {
      edits: [{ s: a, e: b, t: pre + block + post }],
      mode: 'wrapped',
      pos: a + pre.length + '\\begin{quote}'.length + eol.length + inner.length,
    };
  }

  const masked = maskIgnoredExtended(src);
  const enc = findEnclosingQuoteEnv(masked, a);
  if (enc) {
    const nextEnv = enc.env === 'quote' ? 'quotation' : 'quote';
    return {
      edits: [
        { s: enc.openS, e: enc.openE, t: '\\begin{' + nextEnv + '}' },
        { s: enc.closeS, e: enc.closeE, t: '\\end{' + nextEnv + '}' },
      ],
      mode: 'toggled',
      from: enc.env,
      to: nextEnv,
    };
  }

  const pre = a > 0 && src[a - 1] !== '\n' ? eol : '';
  const post = a < src.length && src[a] !== '\n' ? eol : '';
  const indent = '  ';
  const block = '\\begin{quote}' + eol + indent + eol + '\\end{quote}';
  return {
    edits: [{ s: a, e: a, t: pre + block + post }],
    mode: 'inserted',
    pos: a + pre.length + '\\begin{quote}'.length + eol.length + indent.length,
  };
}

// ---- 2. Toggle Inline Citation vs. Footnote Citation --------------------------------------------

const CITE_RE = /\\(?:[Cc]ite(?:p|t|alp|alt|author|year|yearpar)?|[Aa]utocite|[Tt]extcite|[Pp]arencite|[Ff]ootcite|[Ss]martcite|[Ff]ullcite|[Nn]ocite)\*?(?:\s*\[[^\]]*\]){0,2}\s*\{[^{}]+\}/g;

function findEnclosingFootnote(src, masked, pos) {
  const re = /\\footnote(?:\s*\[[^\]]*\])?\s*\{/g;
  let best = null;
  for (let m; (m = re.exec(masked));) {
    const openBrace = m.index + m[0].length - 1;
    const end = groupEnd(masked, openBrace);
    if (end < 0) continue;
    if (m.index <= pos && pos <= end) {
      if (!best || (end - m.index) < (best.end - best.start)) {
        best = { start: m.index, end, openBrace, body: src.slice(openBrace + 1, end - 1) };
      }
    }
  }
  return best;
}

export function toggleInlineFootnoteCiteEdits(src, a, b) {
  const masked = maskIgnoredExtended(src);
  const pos = Math.min(a, b);

  // 1. Check if caret is inside a \footnote{...} containing a single citation (with optional trailing period)
  const fn = findEnclosingFootnote(src, masked, pos);
  if (fn) {
    const trimmed = fn.body.trim();
    const singleCiteRe = new RegExp('^(' + CITE_RE.source + ')\\.?$');
    const cm = singleCiteRe.exec(trimmed);
    if (cm) {
      return {
        edits: [{ s: fn.start, e: fn.end, t: cm[1] }],
        mode: 'unwrapped',
        cite: cm[1],
        pos: fn.start + cm[1].length,
      };
    }
  }

  // 2. Otherwise check if caret (or selection) is on/within a citation command
  CITE_RE.lastIndex = 0;
  let hit = null;
  for (let m; (m = CITE_RE.exec(masked));) {
    const s = m.index;
    const e = s + m[0].length;
    if ((s <= pos && pos <= e) || (b > a && s < b && e > a)) {
      hit = { s, e, raw: src.slice(s, e) };
      break;
    }
  }
  if (!hit) return { error: 'no-cite' };

  const wrapped = '\\footnote{' + hit.raw + '.}';
  return {
    edits: [{ s: hit.s, e: hit.e, t: wrapped }],
    mode: 'wrapped',
    cite: hit.raw,
    pos: hit.s + wrapped.length,
  };
}

// ---- 3. Audit Latin Abbreviations & Inter-Word Spacing (read-only) ------------------------------

function maskTabularEnvs(masked) {
  const chars = masked.split('');
  const blank = (from, to) => {
    for (let i = from; i < to && i < chars.length; i++) {
      if (chars[i] !== '\n' && chars[i] !== '\r') chars[i] = ' ';
    }
  };
  for (const env of ['tabular', 'tabular*', 'tabularx', 'longtable', 'array']) {
    const esc = env.replace('*', '\\*');
    const re = new RegExp('\\\\begin\\{' + esc + '\\}[\\s\\S]*?(?:\\\\end\\{' + esc + '\\}|$)', 'g');
    for (let m; (m = re.exec(masked));) blank(m.index, m.index + m[0].length);
  }
  return chars.join('');
}

function maskUrlAndKeyArgs(masked) {
  const chars = masked.split('');
  const blank = (from, to) => {
    for (let i = from; i < to && i < chars.length; i++) {
      if (chars[i] !== '\n' && chars[i] !== '\r') chars[i] = ' ';
    }
  };
  const re = /\\(?:label|ref|eqref|pageref|autoref|cref|Cref|cite[a-z]*|url|href|includegraphics|input|include|bibliography|bibliographystyle|texttt|path)\*?(?:\s*\[[^\]]*\])?\s*\{/g;
  for (let m; (m = re.exec(masked));) {
    const open = m.index + m[0].length - 1;
    const end = groupEnd(masked, open);
    if (end > open) blank(open, end);
  }
  return chars.join('');
}

export function auditAbbreviationsAndSpacing(src) {
  const masked0 = maskIgnoredExtended(src);
  const [bs, be] = bodyRange(src, masked0);
  const maskedMath = maskMath(src, masked0);
  const prose = maskUrlAndKeyArgs(maskedMath);
  const proseNoTab = maskTabularEnvs(prose);

  const findings = [];
  let abbrevCount = 0;
  let doubleSpaceCount = 0;

  // 1. Latin abbreviations followed by plain space + lowercase word (missing \@ / \  / ~ / ,)
  const abbrevRe = /\b(?:[Ee]\.[Gg]|[Ii]\.[Ee]|[Ee][Tt][ \t]+[Aa][Ll]|[Cc][Ff]|[Vv][Ss]|[Ee][Tt][Cc])\.(?=[ \t]+[a-z])/g;
  abbrevRe.lastIndex = bs;
  for (let m; (m = abbrevRe.exec(prose)) && m.index < be;) {
    const s = m.index;
    const line = lineOf(src, s);
    const snippet = src.slice(s, Math.min(be, s + m[0].length + 12)).replace(/\s+/g, ' ').trim();
    abbrevCount++;
    findings.push({
      kind: 'abbrev',
      pos: s,
      line,
      title: 'Abbreviation "' + src.slice(s, s + m[0].length) + '" · ABBREV SPACING',
      detail: 'line ' + line + ' · "' + snippet + '" — TeX adds wide sentence space; use "\\ ", "~", or ","',
    });
  }

  // 2. Accidental double spaces in prose (skipping leading indentation, trailing spaces, and tabular envs)
  let lineStart = bs;
  while (lineStart < be) {
    let lineEnd = proseNoTab.indexOf('\n', lineStart);
    if (lineEnd < 0 || lineEnd > be) lineEnd = be;
    const lineText = proseNoTab.slice(lineStart, lineEnd);
    const rawLine = src.slice(lineStart, lineEnd);
    const firstNonSpace = lineText.search(/\S/);
    if (firstNonSpace >= 0) {
      const lastNonSpace = lineText.search(/\S\s*$/);
      const innerStart = firstNonSpace;
      const innerEnd = lastNonSpace >= 0 ? lastNonSpace + 1 : lineText.length;
      const inner = lineText.slice(innerStart, innerEnd);
      const rawInner = rawLine.slice(innerStart, innerEnd);
      const dblRe = /  +/g;
      for (let dm; (dm = dblRe.exec(inner));) {
        // Confirm the raw source actually has multiple spaces here (not blanked by maskMath/maskIgnored)
        const rawSeg = rawInner.slice(dm.index, dm.index + dm[0].length);
        if (!/^  +$/.test(rawSeg)) continue;
        const absPos = lineStart + innerStart + dm.index;
        const line = lineOf(src, absPos);
        const ctxS = Math.max(0, innerStart + dm.index - 14);
        const ctxE = Math.min(rawLine.length, innerStart + dm.index + dm[0].length + 14);
        const excerpt = rawLine.slice(ctxS, ctxE).trim();
        doubleSpaceCount++;
        findings.push({
          kind: 'double-space',
          pos: absPos,
          line,
          title: 'Double space in prose · DOUBLE SPACE',
          detail: 'line ' + line + ' · "' + excerpt + '"',
        });
      }
    }
    lineStart = lineEnd + 1;
  }

  findings.sort((x, y) => x.pos - y.pos);
  return { rows: findings, total: findings.length, abbrevCount, doubleSpaceCount };
}

export function openAbbrevSpacingAudit(app, f) {
  if (!app || !app.files || !app.files.size) return false;
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditAbbreviationsAndSpacing(src);
  if (!r.total) { app.toast('No Latin abbreviation or double-space issues found.'); return true; }
  const parts = [];
  if (r.abbrevCount) parts.push(r.abbrevCount + ' abbreviation');
  if (r.doubleSpaceCount) parts.push(r.doubleSpaceCount + ' double-space');
  const summary = 'Spacing audit: ' + r.total + (r.total === 1 ? ' issue' : ' issues') + ' (' + parts.join(', ') + ')';
  const popRows = r.rows.map((it) => ({ title: it.title, detail: it.detail, pos: it.pos, line: it.line, f }));
  return openAuditPop(app, f, 'pop-abbrev-audit49', 'Latin Abbreviations & Spacing', summary, popRows, 'No Latin abbreviation or double-space issues found.');
}
