// Power-user UI/UX wave 26: Acronyms, Index & Hyperlinks.
//   - Define Acronym at Caret (compact modal: Key, Short form, Long form, replace-all checkbox;
//     \usepackage[acronym]{glossaries} + \makeglossaries, \newacronym before \begin{document},
//     \gls{key} for the term or every bare occurrence; one Undo step)
//   - Index Selected Term or Word at Caret (\index{term} right after it; makeidx + \makeindex)
//   - Wrap Selection in \href{url}{text} (compact modal: URL, Link text; hyperref if missing)

import { mk } from './dom.js';
import { hasPackage, usePackage, preambleEnd, eolOf } from '../preamble.js';
import { maskIgnoredExtended } from './mathclean.js';
import { activeCursor } from './tableio.js';

const DOC_BEGIN = '\\begin{document}';

// ---- shared helpers ----------------------------------------------------------------------------

export function bodyStartOf(src) {
  const pEnd = preambleEnd(src);
  if (pEnd < 0) return 0;
  return Math.min(src.length, pEnd + DOC_BEGIN.length);
}

// The file that holds the preamble: this one, or the project's main file.
export function preambleFileOf(app, f) {
  if (preambleEnd(app.src(f) || '') >= 0) return f;
  if (app.main && preambleEnd(app.src(app.main) || '') >= 0) return app.main;
  return null;
}

// Apply non-overlapping edits to a string.
export function applyEdits(src, edits) {
  const sorted = [...edits].sort((a, b) => b.s - a.s || b.e - a.e);
  let out = src;
  for (const ed of sorted) out = out.slice(0, ed.s) + ed.t + out.slice(ed.e);
  return out;
}

function escRe(s) { return s.replace(/[.*+?^\${}()|[\]\\]/g, '\\$&'); }
function isWordCh(ch) { return !!ch && /[A-Za-z0-9]/.test(ch); }

// The selection, or else the word (letters, digits, - and ' inside) the caret touches.
export function termAt(src, cur) {
  if (!cur) return null;
  if (cur.b > cur.a) {
    let s = cur.a, e = cur.b;
    while (s < e && /\s/.test(src[s])) s++;
    while (e > s && /\s/.test(src[e - 1])) e--;
    return { s, e, text: src.slice(s, e) };
  }
  const p = cur.a;
  const isW = (i) => i >= 0 && i < src.length && (/[A-Za-z0-9]/.test(src[i]) || ((src[i] === '-' || src[i] === "'") && isWordCh(src[i - 1]) && isWordCh(src[i + 1])));
  let s = p, e = p;
  while (isW(s - 1)) s--;
  while (isW(e)) e++;
  return { s, e, text: src.slice(s, e) };
}

function keptCaret(app) {
  const c = app.caretNow && app.caretNow();
  if (!c || c.ghost || c.f == null) return null;
  return c.collapsed ? { f: c.f, p: c.a, bias: 1 } : { f: c.f, selA: c.a, selB: c.b };
}

function centerPop(app, p, width) {
  if (!app.pop || app.pop.el !== p) return;
  const vw = typeof innerWidth !== 'undefined' ? innerWidth : 1024;
  const w = Math.min(width, vw - 24);
  const l = Math.max(12, Math.round((vw - w) / 2));
  app.pop.rect = { left: l, top: 64, right: l + w, bottom: 84 };
}

// Commit edits as one Undo step, keeping the caret sensible.
export function commitEdits(app, cur, edits, kind, caretPos) {
  if (!edits.length) return false;
  const pos = caretPos != null ? caretPos : (cur ? cur.a : null);
  const nextCaret = cur && !cur.fromSource && pos != null ? { f: cur.f, p: pos, bias: 1 } : null;
  app.closeGroup();
  app.commit(edits, nextCaret, kind);
  app.closeGroup();
  if (cur && cur.fromSource && app.cm && pos != null) {
    const doc = app.cm.getDoc();
    doc.setCursor(doc.posFromIndex(Math.min(pos, doc.getValue().length)));
    app.cm.focus();
  }
  return true;
}

export function activeFileAndCursor(app, at) {
  const cur = activeCursor(app, at);
  const f = cur ? cur.f : (app.cur || app.main);
  if (!f || typeof app.src(f) !== 'string') return null;
  return { f, cur, src: app.src(f) };
}

// Where a preamble command line (\makeglossaries, \makeindex) goes: after the last package line,
// else after \documentclass, else at the start.
function preambleLineSpot(src) {
  const end = preambleEnd(src);
  if (end < 0) return -1;
  const pre = src.slice(0, end);
  let at = -1;
  const re = /^[ \t]*\\(?:usepackage|RequirePackage)\b[^\n]*(?:\n|$)/gm;
  for (let m; (m = re.exec(pre));) { if (!m[0].length) break; at = m.index + m[0].length; }
  if (at < 0) {
    const dc = /^[^\n]*\\documentclass\b[^\n]*(?:\n|$)/m.exec(pre);
    if (dc) at = dc.index + dc[0].length;
  }
  if (at < 0) at = 0;
  return at;
}

function hasLineCommand(src, cmd) {
  const end = preambleEnd(src);
  const pre = end < 0 ? src : src.slice(0, end);
  return new RegExp('(^|[^\\\\])\\\\' + cmd + '(?![A-Za-z])').test(maskIgnoredExtended(pre));
}

function addPreambleLine(pre, line) {
  const at = preambleLineSpot(pre);
  if (at < 0) return pre;
  const nl = eolOf(pre);
  const lead = at > 0 && pre[at - 1] !== '\n' ? nl : '';
  return pre.slice(0, at) + lead + line + nl + pre.slice(at);
}

// ---- masking: comments, verbatim, and math -----------------------------------------------------

const MATH_ENVS = ['equation', 'equation*', 'align', 'align*', 'alignat', 'alignat*', 'gather', 'gather*', 'multline', 'multline*', 'flalign', 'flalign*', 'eqnarray', 'eqnarray*', 'displaymath', 'math', 'split'];

export function maskMathAndIgnored(src) {
  const chars = [...maskIgnoredExtended(src)];
  const blank = (from, to) => { for (let i = from; i < to; i++) if (chars[i] !== '\n' && chars[i] !== '\r') chars[i] = ' '; };
  const s0 = chars.join('');
  for (const env of MATH_ENVS) {
    const re = new RegExp('\\\\begin\\{' + escRe(env) + '\\}[\\s\\S]*?(?:\\\\end\\{' + escRe(env) + '\\}|$)', 'g');
    for (let m; (m = re.exec(s0));) blank(m.index, m.index + m[0].length);
  }
  const s = chars.join('');
  for (const re of [/\\\[[\s\S]*?\\\]/g, /\\\([\s\S]*?\\\)/g, /\$\$[\s\S]*?\$\$/g, /(?<!\$)\$(?!\$)(?:\\.|[^\$\\\n])*\$/g]) {
    for (let m; (m = re.exec(s));) blank(m.index, m.index + m[0].length);
  }
  return chars.join('');
}

// ---- 1. Define Acronym -------------------------------------------------------------------------

export function acronymKeyOf(short) {
  return String(short || '').trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9:_.-]/g, '');
}

export function acronymDefined(src, key) {
  const re = /\\(?:newacronym|longnewglossaryentry|newglossaryentry)\s*(?:\[[^\]]*\]\s*)?\{([^{}]*)\}/g;
  const m0 = maskIgnoredExtended(src);
  for (let m; (m = re.exec(m0));) if (m[1].trim() === key) return true;
  return false;
}

// Bare whole-word occurrences of term in the body, outside comments, math and verbatim.
export function bareOccurrences(src, term) {
  if (!term) return [];
  const masked = maskMathAndIgnored(src);
  const start = bodyStartOf(src);
  const re = new RegExp(escRe(term), 'g');
  const out = [];
  re.lastIndex = start;
  for (let m; (m = re.exec(masked));) {
    const s = m.index, e = s + term.length;
    if (s < start) continue;
    const before = src[s - 1], after = src[e];
    if (isWordCh(term[0]) && (isWordCh(before) || before === '\\')) continue;
    if (isWordCh(term[term.length - 1]) && isWordCh(after)) continue;
    const open = src.lastIndexOf('{', s);
    if (open > 0 && /\\(?:gls|Gls|GLS|acrshort|acrlong|acrfull)[a-z]*\s*$/.test(src.slice(Math.max(0, open - 20), open))) continue;
    out.push({ s, e });
  }
  return out;
}

// Edits for defining an acronym, all for one commit (one Undo step).
export function defineAcronymEdits(app, f, term, opts) {
  const src = app.src(f) || '';
  const key = (opts.key || '').trim();
  const short = (opts.short || '').trim();
  const long = (opts.long || '').trim();

  const body = [];
  const gls = '\\gls{' + key + '}';
  if (opts.replaceAll) {
    for (const o of bareOccurrences(src, term.text || short)) body.push({ s: o.s, e: o.e, t: gls });
    if (term.e > term.s && term.text && !body.some((b) => b.s <= term.s && term.e <= b.e)) body.push({ s: term.s, e: term.e, t: gls });
  } else if (term.e > term.s && term.text) {
    body.push({ s: term.s, e: term.e, t: gls });
  }
  body.sort((a, b) => a.s - b.s);

  const pf = preambleFileOf(app, f);
  let preNew = null;
  if (pf) {
    const orig = app.src(pf) || '';
    let pre = orig;
    const nl = eolOf(pre);
    if (!hasPackage(pre, 'glossaries')) pre = applyEdits(pre, usePackage(pre, 'glossaries', 'acronym'));
    if (!hasLineCommand(pre, 'makeglossaries') && !hasLineCommand(pre, 'makenoidxglossaries')) pre = addPreambleLine(pre, '\\makeglossaries');
    const definedThere = acronymDefined(pre, key) || (pf !== f && acronymDefined(src, key));
    if (!definedThere) {
      const end = preambleEnd(pre);
      const lead = end > 0 && pre[end - 1] !== '\n' ? nl : '';
      pre = pre.slice(0, end) + lead + '\\newacronym{' + key + '}{' + short + '}{' + long + '}' + nl + pre.slice(end);
    }
    if (pre !== orig) preNew = pre;
  }

  const edits = [];
  const anchor = term.e;
  let d = 0;
  for (const b of body) if (b.e <= anchor) d += b.t.length - (b.e - b.s);
  let caret;
  if (pf === f && preNew != null) {
    const shift = preNew.length - src.length;
    const shifted = body.map((b) => ({ s: b.s + shift, e: b.e + shift, t: b.t }));
    edits.push({ f, s: 0, e: src.length, t: applyEdits(preNew, shifted) });
    caret = anchor + shift + d;
  } else {
    if (preNew != null) edits.push({ f: pf, s: 0, e: (app.src(pf) || '').length, t: preNew });
    for (const b of body) edits.push({ f, ...b });
    caret = anchor + d;
  }
  return { edits, count: body.length, caret };
}

function field(labelText, id, value, mono) {
  const l = mk('label', 'tio-block-lab', labelText);
  const i = mk('input', 'tio-text' + (mono ? ' mono' : ''));
  i.type = 'text';
  i.id = id;
  i.value = value || '';
  i.setAttribute('aria-label', labelText);
  l.append(i);
  return { l, i };
}

function focusLater(p, el) {
  requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => { if (p.isConnected) el.focus({ preventScroll: true }); }, 0)));
}

export function openDefineAcronymModal(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx) { app.toast('Open a document first.'); return false; }
  const { f, cur, src } = ctx;
  const term = termAt(src, cur) || { s: 0, e: 0, text: '' };
  const kept = keptCaret(app);
  const p = app.makePop(null, 'pop-tableio pop-acronym', 'Define Acronym');
  if (!p) return false;
  centerPop(app, p, 420);
  if (app.pop) app.pop.returnCaret = kept;

  const short0 = term.text.replace(/\s+/g, ' ');
  const kF = field('Key', 'acr-key', acronymKeyOf(short0), true);
  const sF = field('Short form', 'acr-short', short0, true);
  const lF = field('Long form', 'acr-long', '', false);
  lF.i.placeholder = 'e.g. gross domestic product';
  const ckL = mk('label', 'tio-ck');
  const ck = mk('input');
  ck.type = 'checkbox';
  ck.id = 'acr-replace-all';
  ckL.append(ck, document.createTextNode(' Replace all bare occurrences in body'));
  const wrap = mk('div', 'tio-controls');
  wrap.append(kF.l, sF.l, lF.l, ckL);
  p.append(wrap);

  const acts = mk('div', 'tio-acts');
  const ok = mk('button', 'bc-btn bc-pri primary', 'Define');
  ok.type = 'button';
  ok.id = 'acr-define';
  ok.setAttribute('data-default', '1');
  const cancel = mk('button', 'bc-btn', 'Cancel');
  cancel.type = 'button';
  cancel.id = 'acr-cancel';
  cancel.addEventListener('click', () => app.closePop());
  acts.append(ok, cancel);
  p.append(acts);

  let keyTouched = false;
  kF.i.addEventListener('input', () => { keyTouched = true; });
  sF.i.addEventListener('input', () => { if (!keyTouched) kF.i.value = acronymKeyOf(sF.i.value); });

  let done = false;
  const submit = () => {
    if (done) return;
    const key = kF.i.value.trim();
    const short = sF.i.value.trim();
    const long = lF.i.value.trim();
    if (!key || !short || !long) { app.toast('Give the acronym a key, a short form and a long form.'); return; }
    if (/[{}\\,\s]/.test(key)) { app.toast('The key cannot contain spaces, commas, braces or backslashes.'); return; }
    done = true;
    if (app.pop) app.pop.returnCaret = null;
    app.closePop();
    const res = defineAcronymEdits(app, f, term, { key, short, long, replaceAll: ck.checked });
    if (!res.edits.length) { app.toast('Nothing to change.'); return; }
    commitEdits(app, cur, res.edits, 'define-acronym', res.caret);
    app.toast('Defined acronym ' + short + ' (\\gls{' + key + '})' + (res.count ? '; ' + res.count + ' occurrence' + (res.count === 1 ? '' : 's') + ' replaced.' : '.'));
  };
  ok.addEventListener('click', submit);

  app.positionPop();
  focusLater(p, lF.i);
  return true;
}

// ---- 2. Index term -----------------------------------------------------------------------------

export function runIndexTerm(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx || !ctx.cur) { app.toast('Open a document first.'); return false; }
  const { f, cur, src } = ctx;
  const term = termAt(src, cur);
  if (!term || !term.text) { app.toast('Select a term or put the caret in a word to index.'); return false; }
  if (/[{}\\]/.test(term.text)) { app.toast('The term to index cannot contain braces or backslashes.'); return false; }
  const edits = [];
  const follows = /^[ \t]*\\index\s*(?:\[[^\]]*\])?\s*\{/.test(src.slice(term.e));
  const ins = '\\index{' + term.text + '}';
  if (!follows) edits.push({ f, s: term.e, e: term.e, t: ins });

  const pf = preambleFileOf(app, f);
  let folded = false;
  if (pf) {
    const orig = app.src(pf) || '';
    let pre = orig;
    if (!hasPackage(pre, 'makeidx') && !hasPackage(pre, 'imakeidx')) pre = applyEdits(pre, usePackage(pre, 'makeidx'));
    if (!hasLineCommand(pre, 'makeindex')) pre = addPreambleLine(pre, '\\makeindex');
    if (pre !== orig) {
      if (pf === f && edits.length) {
        const shift = pre.length - orig.length;
        edits.length = 0;
        edits.push({ f, s: 0, e: src.length, t: pre.slice(0, term.e + shift) + ins + pre.slice(term.e + shift) });
        folded = true;
      } else {
        edits.push({ f: pf, s: 0, e: orig.length, t: pre });
      }
    }
  }
  if (!edits.length) { app.toast('"' + term.text + '" is already indexed here.'); return false; }
  let caret = term.e + (follows ? 0 : ins.length);
  if (folded) {
    const whole = edits[0];
    caret = term.e + (whole.t.length - src.length);
  }
  commitEdits(app, cur, edits, 'index-term-at-caret', caret);
  app.toast(follows ? 'Added the \\makeindex setup for the index.' : 'Indexed "' + term.text + '".');
  return true;
}

// ---- 3. Wrap in \href --------------------------------------------------------------------------

const looksLikeUrl = (t) => /^(?:https?:\/\/|www\.|ftp:\/\/|mailto:)\S+$/i.test(String(t || '').trim());

export function openHrefModal(app, at) {
  const ctx = activeFileAndCursor(app, at);
  if (!ctx) { app.toast('Open a document first.'); return false; }
  const { f, cur, src } = ctx;
  const term = termAt(src, cur) || { s: cur ? cur.a : 0, e: cur ? cur.a : 0, text: '' };
  const kept = keptCaret(app);
  const isUrl = looksLikeUrl(term.text);
  const p = app.makePop(null, 'pop-tableio pop-href', 'Wrap in \\href Link');
  if (!p) return false;
  centerPop(app, p, 440);
  if (app.pop) app.pop.returnCaret = kept;

  const uF = field('URL', 'href-url', isUrl ? term.text : '');
  uF.i.placeholder = 'https://example.org';
  const tF = field('Link text', 'href-text', term.text);
  const wrap = mk('div', 'tio-controls');
  wrap.append(uF.l, tF.l);
  p.append(wrap);

  const acts = mk('div', 'tio-acts');
  const ok = mk('button', 'bc-btn bc-pri primary', 'Insert');
  ok.type = 'button';
  ok.id = 'href-insert';
  ok.setAttribute('data-default', '1');
  const cancel = mk('button', 'bc-btn', 'Cancel');
  cancel.type = 'button';
  cancel.addEventListener('click', () => app.closePop());
  acts.append(ok, cancel);
  p.append(acts);

  let done = false;
  ok.addEventListener('click', () => {
    if (done) return;
    const url = uF.i.value.trim();
    const text = tF.i.value.trim() || url;
    if (!url) { app.toast('Give the link a URL.'); return; }
    if (/[{}]/.test(url)) { app.toast('The URL cannot contain braces.'); return; }
    done = true;
    if (app.pop) app.pop.returnCaret = null;
    app.closePop();
    const t = '\\href{' + url + '}{' + text + '}';
    const edits = [];
    let caret = term.s + t.length;
    const pf = preambleFileOf(app, f);
    let folded = false;
    if (pf && !hasPackage(app.src(pf) || '', 'hyperref')) {
      const pre = app.src(pf) || '';
      const next = applyEdits(pre, usePackage(pre, 'hyperref'));
      if (next !== pre) {
        if (pf === f) {
          const shift = next.length - pre.length;
          edits.push({ f, s: 0, e: src.length, t: next.slice(0, term.s + shift) + t + next.slice(term.e + shift) });
          caret = term.s + shift + t.length;
          folded = true;
        } else {
          edits.push({ f: pf, s: 0, e: pre.length, t: next });
        }
      }
    }
    if (!folded) edits.push({ f, s: term.s, e: term.e, t });
    commitEdits(app, cur, edits, 'wrap-selection-href', caret);
    app.toast('Inserted \\href link.');
  });

  app.positionPop();
  focusLater(p, isUrl ? tF.i : uF.i);
  return true;
}
