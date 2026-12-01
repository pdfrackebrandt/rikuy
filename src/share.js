// Sharing without a server or an account. A project travels inside a link (deflated JSON in the
// fragment, which browsers never send to a server), comments live in the .tex itself as LaTeX
// comments, so Overleaf, Git and every TeX keep them and print nothing, and a coauthor's copy
// comes back as a three way merge against the version that was shared.

import { hunks, diffSeq } from './diff.js';

// ---- links --------------------------------------------------------------------------------

const V = '1.';  // format of the payload, so a later format can still read old links
const enc = new TextEncoder();
const dec = new TextDecoder();

function b64url(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unb64url(s) {
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
async function through(bytes, stream) {
  const r = new Blob([bytes]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(r).arrayBuffer());
}

// Anyone can make a link, so what it holds is checked before it is opened. A link of half a
// megabyte can inflate to gigabytes; text this long is no document anyone shares.
const MAX_JSON = 32e6, MAX_FILES = 2000, MAX_LABEL = 200, MAX_GRAPHS = 50;

async function inflateCapped(bytes, cap) {
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const parts = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.length;
    if (n > cap) { reader.cancel().catch(() => {}); throw new Error('The document in this link is too large to open.'); }
    parts.push(value);
  }
  const out = new Uint8Array(n);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

// A file name from outside (a link, a .zip, a folder) as the project keeps it: forward slashes,
// no leading slash, no empty, . or .. parts, no .git folder, no control characters. null when it
// cannot be made safe, so no file lands outside the project's folder in TeX's file system or
// in git, whatever name a stranger gave it.
export function cleanPath(name) {
  if (typeof name !== 'string' || name.length > 1024) return null;
  const parts = name.replace(/\\/g, '/').split('/').filter((p) => p && p !== '.');
  if (!parts.length || parts.some((p) => p === '..' || p.toLowerCase() === '.git' || /[\u0000-\u001f\u007f]/.test(p))) return null;
  return parts.join('/');
}

const label = (x, dflt) => (typeof x === 'string' && x.trim() ? x.trim().slice(0, MAX_LABEL) : dflt);

// { v, name, main, files: [[name, text]], base, by, role, rid, t } -> the text after "#share="
// role: 'coauthor' (edits and comments), 'comments' (comments only) or 'back' (a copy sent back);
// rid: the link's own random name, which a copy sent back carries, so the sender's browser knows
// which link it answers and what that link allowed (src/collab.js takeBack)
//
// short: a file the reader's own Rikuy writes again need not travel whole. An interactive graph's
// file as Rikuy writes it is its description (half a kilobyte) and the drawing code every graph
// carries (60 kB): short(text) gives the description for such a file, null for any other, and the
// link carries [name, description, 'g']; unpackShare's whole(description) writes the file again
// (src/graph.js graphShort and graphWhole, given by the page: the Word worker reads this module
// too and has no use for the graph's code). Its picture travels in no link either way: the page
// draws it again as the graph is shown and before a compile (src/cmd/insert.js graphRefresh).
export async function packShare(o, short = null) {
  if (short) o = { ...o, files: o.files.map(([n, t]) => { const d = /\.html?$/i.test(n) && typeof t === 'string' ? short(t) : null; return typeof d === 'string' ? [n, d, 'g'] : [n, t]; }) };
  const z = await through(enc.encode(JSON.stringify(o)), new CompressionStream('deflate-raw'));
  return V + b64url(z);
}

export async function unpackShare(s, whole = null) {
  let o;
  try {
    s = decodeURIComponent(String(s).trim());
  } catch (e) { throw new Error('The link is damaged or cut short.'); }
  if (!s.startsWith(V)) throw new Error('This link was made by another version of the editor.');
  try {
    o = JSON.parse(dec.decode(await inflateCapped(unb64url(s.slice(V.length)), MAX_JSON)));
  } catch (e) {
    if (/too large/.test(e.message)) throw e;
    throw new Error('The link is damaged or cut short.');
  }
  if (!o || typeof o !== 'object' || !Array.isArray(o.files) || !o.files.length) throw new Error('The link does not hold a document.');
  if (o.files.length > MAX_FILES) throw new Error('The link holds too many files.');
  // every field is the sender's to choose: keep only well formed files with safe names
  const files = [];
  const refuse = () => new Error('The link holds a file with a name or content the editor cannot accept.');
  // (each graph written again is 85 kB from a few bytes of the link: no more than a document has)
  if (o.files.filter((f) => Array.isArray(f) && f[2] === 'g').length > MAX_GRAPHS) throw new Error('The link holds too many graphs.');
  for (const f of o.files) {
    const n = Array.isArray(f) && typeof f[1] === 'string' ? cleanPath(f[0]) : null;
    if (n === null) throw refuse();
    let t = f[1];
    // a graph's file as its description alone (packShare's short): written again by the reader's
    // own Rikuy, from the description only, or the link is refused
    if (f[2] === 'g') {
      if (!whole || !/\.html?$/i.test(n) || t.length > 1e6) throw refuse();
      // (a writer that can say why, another version of Rikuy, says it; anything else is refused alike)
      try { t = whole(t); } catch (e) { throw e && typeof e.linkMessage === 'string' ? new Error(e.linkMessage) : refuse(); }
      if (typeof t !== 'string') throw refuse();
    }
    files.push([n, t]);
  }
  const main = cleanPath(o.main);
  if (!main || !files.some(([n]) => n === main)) throw new Error('The link does not hold a document.');
  const out = {
    v: 1, name: label(o.name, main), main, files,
    base: typeof o.base === 'string' && o.base.length <= 100 ? o.base : null,
    by: label(o.by, 'A coauthor'), role: o.role === 'back' ? 'back' : o.role === 'comments' ? 'comments' : 'coauthor',
    rid: typeof o.rid === 'string' && /^[A-Za-z0-9_-]{8,40}$/.test(o.rid) ? o.rid : null
  };
  if (typeof o.t === 'number') out.t = o.t;
  // no sender named (Share always names one; a link built by hand may not): the reader's own
  // document, with nobody to mark edits for or send them back to
  if (out.role !== 'back' && !label(o.by, '')) out.own = true;
  return out;
}

// A link anyone can build with no compression code: "#tex=" and the base64url of one LaTeX
// file in UTF-8 (plain base64 with + / and = is read too, as most tools write that). What
// comes out has the shape unpackShare gives, and is opened by the same steps.
const MAX_TEX = 1e6; // characters: 750 kB of source, about the longest address every browser takes

// the payload of such a link, or null (in the fragment only: ?tex= is other sites' to use)
export function texParam(text) {
  const m = /#(?:[^#\s]*&)?tex=([A-Za-z0-9._%+/=-]*)/.exec(String(text || ''));
  return m ? m[1] : null;
}

export function unpackTex(s) {
  s = String(s).trim();
  if (s.length > MAX_TEX) throw new Error('The document in this link is too large to open: a #tex= link holds up to 750 kB of LaTeX. A #share= link is compressed and holds more, and Open takes a .tex file of any size.');
  let text;
  try {
    s = decodeURIComponent(s).replace(/=+$/, '');
    if (!/^[A-Za-z0-9_+/-]*$/.test(s) || s.length % 4 === 1) throw new Error('not base64');
    text = new TextDecoder('utf-8', { fatal: true }).decode(unb64url(s));
  } catch (e) { throw new Error('The link is damaged or cut short.'); }
  if (!text.trim()) throw new Error('The link does not hold a document.');
  // base64 cut at a multiple of four still decodes: a link shortened on its way (chat and mail
  // programs do that) would open as the first part of the document. A whole one ends itself.
  if (!/\\end\s*\{document\}/.test(text)) throw new Error('The link is cut short, or what it holds is not a whole LaTeX document: it has no \\end{document}.');
  return { v: 1, name: 'main.tex', main: 'main.tex', files: [['main.tex', text]], base: null, by: '', role: 'coauthor', own: true };
}

// the payload of a link or of a pasted URL, or null
export function shareParam(text) {
  const m = /[#&?]share=([A-Za-z0-9._%-]+)/.exec(String(text || ''));
  return m ? m[1] : null;
}

// ---- comments in the source ---------------------------------------------------------------
//   % comment (Ana) on "the source map": Is this the right term?
//   % reply (Pedro): Yes, as in the literature.
// A comment refers to the nearest line above it that is not a comment line. On its own line, a
// comment changes nothing TeX typesets: TeX drops it with its line end, and the line above
// already ended in a space.
//
// A comment from someone a link allowed to comment only is written instead with each of its parts
// (name, words quoted, text) in base32 (RFC 4648's letters A to Z and digits 2 to 7, no padding;
// 0 for a part left empty):
//   % comment32 IFXGC ORUGKIDTN52XEY3FEBWWC4A JFZSA5DINFZSA5DIMUQHE2LHNB2CA5DFOJWT6
//   % reply32 KBSWI4TP LFSXGLBAMFZSA2LOEB2GQZJANRUXIZLSMF2HK4TFFY
// The page shows and edits it as typed (parseCommentLine decodes it). Such a line holds letters,
// digits and spaces after its %, so it runs no TeX of the commenter's even where the document
// has made % something other than a comment, which no reading of the source can rule out
// (\csname, \scantokens and Lua can all change it without saying "catcode"): there TeX prints
// the line's letters, and nothing more. The comment lines of a copy a comments only link brings
// back are written so whatever form they came in (commentsOf); lines in the first form stay as
// they are, and Rikuy reads both.

// (a line is TeX's: it ends at a line feed or a carriage return, so neither is in a comment line;
// a CRLF file's lines keep their \r at the end: review H1)
const LINE = /^[ \t]*%[ \t]*(comment|reply)[ \t]*\(([^)\n\r\u0085\u2028\u2029]*)\)(?:[ \t]+on[ \t]+"([^"\n\r\u0085\u2028\u2029]*)")?[ \t]*:[ \t]?([^\n\r\u0085\u2028\u2029]*)\r?$/i;

const LINE32 = /^[ \t]*%[ \t]*(comment|reply)32((?:[ \t]+(?:[A-Z2-7]+|0)){2,3})[ \t]*\r?$/i;
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function base32(s) {
  const b = new TextEncoder().encode(String(s));
  let out = '', acc = 0, n = 0;
  for (const x of b) { acc = (acc << 8) | x; n += 8; while (n >= 5) { out += B32[(acc >>> (n - 5)) & 31]; n -= 5; } acc &= (1 << n) - 1; }
  if (n) out += B32[(acc << (5 - n)) & 31];
  return out || '0';
}
export function unbase32(s) {
  if (s === '0') return '';
  const b = [];
  let acc = 0, n = 0;
  for (const ch of String(s).toUpperCase()) {
    const v = B32.indexOf(ch);
    if (v < 0) return '';
    acc = (acc << 5) | v; n += 5;
    if (n >= 8) { b.push((acc >>> (n - 8)) & 255); n -= 8; acc &= (1 << n) - 1; }
  }
  return new TextDecoder().decode(new Uint8Array(b));
}

// where a comment line's own words start (after its head and the colon that ends it), -1 for a
// line that is no comment in the plain form: the colon is the head's, not one in the quoted words
const HEAD = /^[ \t]*%[ \t]*(?:comment|reply)[ \t]*\([^)\n\r\u0085\u2028\u2029]*\)(?:[ \t]+on[ \t]+"[^"\n\r\u0085\u2028\u2029]*")?[ \t]*:[ \t]?/i;
export function commentBodyAt(line) {
  const m = LINE.test(line) && HEAD.exec(line);
  return m ? m[0].length : -1;
}

export function parseCommentLine(line) {
  const m = LINE.exec(line);
  if (m) return { kind: m[1].toLowerCase(), who: m[2].trim(), quote: m[3] || '', body: m[4].trim() };
  // (the base32 form: three parts for a comment, two for a reply)
  const e = LINE32.exec(line);
  if (!e) return null;
  const kind = e[1].toLowerCase(), parts = e[2].trim().split(/[ \t]+/).map(unbase32);
  if (parts.length !== (kind === 'comment' ? 3 : 2)) return null;
  const [who, quote, body] = kind === 'comment' ? parts : [parts[0], '', parts[1]];
  return { kind, who: whoOf(who), quote: quote ? quoteOf(quote) : '', body: clean(body), safe: true };
}
// a comment as a line in the base32 form, without its line end
export function safeCommentLine(c) {
  const who = base32(whoOf(c.who)), body = base32(clean(c.body));
  return c.kind === 'reply' ? '% reply32 ' + who + ' ' + body : '% comment32 ' + who + ' ' + base32(c.quote && clean(c.quote) ? quoteOf(c.quote) : '') + ' ' + body;
}

// every comment thread of a file: { f, s, e, who, quote, body, replies: [{who, body}], as, ae }
// [s, e) are the comment lines with their line ends, [as, ae) the line they refer to
export function findComments(text, f) {
  const out = [];
  let pos = 0, prevS = 0, prevE = 0, thread = null;
  while (pos < text.length) {
    let end = text.indexOf('\n', pos);
    const next = end < 0 ? text.length : end + 1;
    if (end < 0) end = text.length;
    const c = parseCommentLine(text.slice(pos, end));
    if (c && c.kind === 'comment') {
      thread = { f, s: pos, e: next, who: c.who, quote: c.quote, body: c.body, replies: [], as: prevS, ae: prevE, safe: !!c.safe };
      out.push(thread);
    } else if (c && c.kind === 'reply' && thread && thread.e === pos) {
      thread.replies.push({ who: c.who, body: c.body });
      thread.e = next;
    } else if (!c) {
      thread = null;
      if (text.slice(pos, end).trim()) { prevS = pos; prevE = end; }
    }
    pos = next;
  }
  return out;
}

// (control characters and the marks that turn text's direction go: a name or a text from someone
// else could otherwise hide or reorder what the panes show, e.g. U+202E reversing a name)
const clean = (t) => String(t || '').replace(/[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim();
const quoteOf = (t) => { t = clean(t).replace(/"/g, "'"); return t.length > 60 ? t.slice(0, 57).trimEnd() + '…' : t; };
const whoOf = (t) => clean(t).replace(/[()]/g, '') || 'Anonymous';

// environments whose lines TeX reads as they are: a % there would be printed
// (any environment whose name says code, verbatim, a listing, a file written or a program run:
// tcblisting, VerbatimOut, luacode*, pycode, sagesilent, asy, gnuplot, scontents, verbatimwrite
// and their like; a % line there is printed, written or run, not dropped: review M2)
const VERBATIM = /\\(begin|end)\s*\{([A-Za-z@]{0,40}(?:verb|Verb|listing|minted|code|lua|py|sage|asy|gnuplot|contents|Out|write|tcb|comment|alltt|Sinput|Soutput|Schunk|tikz|pgf|forest|lily|only|dot|ipe|mp)[A-Za-z@]{0,40}\*?)\}/g;
function inVerbatim(text, p) {
  let depth = 0;
  VERBATIM.lastIndex = 0;
  let m;
  while ((m = VERBATIM.exec(text)) && m.index < p) depth += m[1] === 'begin' ? 1 : -1;
  return depth > 0;
}

// the edit {s, e, t} that adds a comment (or a reply) under the line holding offset p, after
// the comments already there; null where a comment would change the document. safe: in the
// base32 form (a reader of a comments only link writes so, as the author's copy will take it in)
export function commentEdit(text, p, { who, quote, body, reply, safe }) {
  body = clean(body);
  if (!body) return null;
  const begin = text.search(/\\begin\s*\{document\}/);
  if (begin >= 0 && p < begin) return null;
  if (inVerbatim(text, p)) return null;
  let at = text.indexOf('\n', p);
  let pre = '';
  if (at < 0) { at = text.length; pre = '\n'; } else at += 1;
  // a new thread goes after the comment lines already under this line; a reply right under its own
  while (!reply && at < text.length) {
    let end = text.indexOf('\n', at);
    if (end < 0) end = text.length;
    if (!parseCommentLine(text.slice(at, end))) break;
    at = Math.min(text.length, end + 1);
    if (end === text.length) { pre = '\n'; break; }
  }
  if (safe) return { s: at, e: at, t: pre + safeCommentLine({ kind: reply ? 'reply' : 'comment', who, quote, body }) + '\n' };
  const head = reply ? '% reply (' + whoOf(who) + ')' : '% comment (' + whoOf(who) + ')' + (quote && clean(quote) ? ' on "' + quoteOf(quote) + '"' : '');
  return { s: at, e: at, t: pre + head + ': ' + body + '\n' };
}

// the source without the comment threads (for an export without them)
export function stripComments(text) {
  let out = '', pos = 0;
  for (const c of findComments(text, '')) { out += text.slice(pos, c.s); pos = c.e; }
  return out + text.slice(pos);
}

// ---- bringing a coauthor's copy back ------------------------------------------------------

// two edits of the same base clash when their ranges overlap, or when both insert at one point
// (which goes first is anyone's guess)
const clash = (a, c) => (a.s < c.e && c.s < a.e) || (a.s === a.e && c.s === c.e && a.s === c.s);
// Two edits that meet inside a word clash too: what each put there joins the other's into one word
// neither side wrote ("the user's' data"; 他不很喜欢; ข้าวต้มผัด, where the script's words, found
// from the text around them, glue a word put in on one side to its neighbour and not on the
// other). l ends where r starts; between them in the result stand the last character l leaves and
// the first r leaves: inside a word only when both are letters, marks, digits or apostrophes. A
// comma, a period, \footnote, ~\cite, ^2 or \emph{ put beside a word the other side changed is
// no conflict, nor a text's start or end.
const WORDCH = /[\p{L}\p{M}\p{N}'’]/u;
const inWord = (ch) => ch !== undefined && WORDCH.test(ch);
// (sides: each side's hunks, A and C: an apostrophe closes a quote, ``test'' or `test', where
// that side's line has a ` open before it; only a lone ' after a word may be part of it, as in
// "users'", review V4-A)
function glued(base, x, y, sides) {
  const [l, r] = x.e === y.s ? [x, y] : y.e === x.s ? [y, x] : [null, null];
  if (!l) return false;
  const left = l.t ? l.t[l.t.length - 1] : base[l.s - 1], right = r.t ? r.t[0] : base[r.e];
  if (!inWord(left) || !inWord(right)) return false;
  // the text of h's side on its line before p, with own after it
  const before = (h, p, own) => {
    const ls = base.lastIndexOf('\n', p - 1) + 1;
    return applied(base, sides(h).filter((k) => k.s >= ls && k.s < p && k.e <= p), ls, p) + own;
  };
  const quote = (t) => (t.match(/`/g) || []).length > (t.match(/'/g) || []).length;
  const p = l.e;
  if (/^'/.test(right) && quote(before(r, p, ''))) return false;
  if (/^'/.test(left) && quote(before(l, l.s, l.t.slice(0, -1)))) return false;
  return true;
}

// one side's edits of a text as hunks of it, {s, e, t}: by lines, or by words inside lines
const lineEdits = (a, b) => hunks(a, b).map((h) => ({ s: h.as, e: h.as + h.a.length, t: h.b }));
// The words a merge compares. A line end is a word of its own, so lines added stay whole lines;
// and each space, so two words deleted side by side, one on each side, do not both take the space
// between them; and a LaTeX command. The rest goes in words as its script has them: Intl.Segmenter
// never cuts a letter from its marks (Hindi's vowel signs, Arabic's harakat: cut there, one word
// edited on both sides merged into a word neither wrote) and finds Chinese and Japanese words;
// without it, letters with their marks.
const PARTS = /\r?\n|[^\S\n]|\\[A-Za-z@]+|\\[^\n]?|[^\s\\]+/gu;
const RUN = /[\p{L}\p{M}\p{N}]+|\P{M}\p{M}*/gu;
const SEG = typeof Intl === 'object' && typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, { granularity: 'word' }) : null;
function words(t) {
  const out = [];
  for (const [p] of t.matchAll(PARTS)) {
    if (/^[\s\\]/.test(p)) out.push(p);
    else if (SEG) for (const x of SEG.segment(p)) out.push(x.segment);
    else for (const [x] of p.matchAll(RUN)) out.push(x);
  }
  return out;
}
function wordEdits(a, b) {
  const out = [];
  let p = 0, cur = null;
  for (const [op, v] of diffSeq(words(a), words(b))) {
    if (op === ' ') { if (cur) { out.push(cur); cur = null; } p += v.length; continue; }
    if (!cur) cur = { s: p, e: p, t: '' };
    if (op === '-') { p += v.length; cur.e = p; } else cur.t += v;
  }
  if (cur) out.push(cur);
  // a line added after a line's last word reads as "\nline" before that line's end: the same
  // edit as "line\n" after it, which is where the other side's added line is looked for
  for (const h of out) {
    const nl = h.s === h.e && /^\r?\n/.exec(a.slice(h.s, h.s + 2));
    if (nl && h.t.startsWith(nl[0])) { h.s = h.e = h.s + nl[0].length; h.t = h.t.slice(nl[0].length) + nl[0]; }
  }
  return out;
}
// the text of base from s to e with these hunks (all inside it) applied
function applied(base, hs, s, e) {
  let out = '', p = s;
  for (const h of hs) { out += base.slice(p, h.s) + h.t; p = h.e; }
  return out + base.slice(p, e);
}

// base -> mine and base -> theirs: both kept where they touch different lines, and where they
// touch the same lines but different words of them, as Word combines two copies of a document (a
// paragraph is often one line of the source: two typos fixed in it, one each, are no conflict).
// Where both change the same words, or put different things at one place, theirs win there, and
// the result is flagged as not clean, so the author is told and keeps the text from before the
// merge under Versions. Two things put at one place are a conflict (two \newcommand of one name,
// two files made under one name): only comment lines, a comment each under one line, are both kept.
// words: false merges by whole lines alone, so every line of the result is one of mine or one of
// theirs (a copy from a link for comments only: its comment lines must not mix into text lines).
// The words of at most WORDS_MAX characters of clashing lines are compared in one merge, of one
// file or of a whole project; past it, by lines (where they clash, a conflict: theirs shown, the
// author's text kept under Versions): a copy that rewrote the document as long lines, or thirty
// files each at the limit, would cost the page seconds and hundreds of megabytes, inside the
// save's transaction where two windows merge.
const WORDS_MAX = 200000;
// budget: one mergeBudget() shared by every file of one merge (mergeProjects, a git pull), so
// thirty files at the limit cost what one does; each merge3 call has its own when none is given.
export const mergeBudget = () => ({ left: WORDS_MAX });
// report: an object told, where a conflict was taken wider than its lines, how wide: 'lines'
// (from it to the other half of the pair), 'paragraph', 'environment' or 'file'
export function merge3(base, mine, theirs, { words: byWords = true, budget = null, report = null } = {}) {
  if (theirs === base || theirs === mine) return { text: mine, clean: true };
  if (mine === base) return { text: theirs, clean: true };
  const A = lineEdits(base, mine), C = lineEdits(base, theirs), B = byWords ? budget || mergeBudget() : null;
  const r = combine(base, A, C, B);
  // A conflict takes theirs for its clashing lines alone, which can keep half of a pair whose other
  // half stands on lines of mine that did not clash: a \begin{quote} line mine put above a
  // paragraph whose words both changed went, its \end{quote} stayed, and TeX stopped (review
  // V3-B). Where the result's pairs are not as balanced as theirs, each conflict takes theirs from
  // it to the other halves (the edits of its paragraph that open or close a pair), then for its
  // whole paragraph, then for the whole environment of base it is in, and failing that the file
  // is theirs (the author's text kept under Versions, the changes shown). Each step keeps more of
  // the author's other edits: a no blank line document's paragraph is the whole file (V4-B).
  if (r.clean || balance(r.text) === balance(theirs)) return { text: r.text, clean: r.clean };
  const halves = (b, s, e) => {
    const [ps, pe] = paragraphOf(b, s, e);
    let x = s, y = e;
    for (const h of [...A, ...C]) if (h.s >= ps && h.e <= pe && balance(h.t) !== balance(b.slice(h.s, h.e))) { x = Math.min(x, h.s); y = Math.max(y, h.e); }
    return [x, y];
  };
  for (const [how, widen] of [['lines', halves], ['paragraph', paragraphOf], ['environment', environmentOf]]) {
    const w = combine(base, A, C, B, r.spans.map(([s, e]) => widen(base, s, e)));
    if (balance(w.text) === balance(theirs)) { if (report) report.wide = how; return { text: w.text, clean: false }; }
  }
  if (report) report.wide = 'file';
  return { text: theirs, clean: false };
}
// how unbalanced a text's pairs are: braces, \begin and \end of each environment by its name,
// \( \), \[ \], and whether its unescaped $ are odd. (By name: a list renamed itemize to
// enumerate on one side, its first item changed on the other, kept theirs' \begin{itemize} and
// mine's \end{enumerate}, as many of each, and pdfLaTeX stopped: review V5-A.)
function balance(t) {
  const n = (re) => (t.match(re) || []).length;
  const env = {};
  for (const [, k, x] of t.matchAll(/\\(begin|end)\s*\{([^{}\n]*)\}/g)) env[x.trim()] = (env[x.trim()] || 0) + (k === 'begin' ? 1 : -1);
  const envs = Object.entries(env).filter(([, v]) => v).map(([k, v]) => k + ':' + v).sort().join(';');
  return [n(/(?<!\\)\{/g) - n(/(?<!\\)\}/g), n(/\\begin\b/g) - n(/\\end\b/g), envs, n(/\\\(/g) - n(/\\\)/g), n(/\\\[/g) - n(/\\\]/g), n(/(?<!\\)\$/g) % 2].join(',');
}
// the paragraph of base holding s to e: from the blank line before it to the one after it
function paragraphOf(base, s, e) {
  const BLANK = /\n[ \t]*\r?\n/g;
  let ps = 0, pe = base.length, m;
  while ((m = BLANK.exec(base)) && m.index + m[0].length <= s) ps = m.index + m[0].length;
  BLANK.lastIndex = e;
  if ((m = BLANK.exec(base))) pe = m.index + 1;
  return [ps, Math.max(pe, e)];
}
// the innermost environment of base around s to e, \begin to \end, whole lines (the paragraph
// where there is none)
function environmentOf(base, s, e) {
  const stack = [];
  let best = null;
  for (const m of base.matchAll(/\\(begin|end)\s*\{([^{}\n]{1,60})\}/g)) {
    if (m[1] === 'begin') { stack.push(m.index); continue; }
    const b = stack.pop();
    if (b !== undefined && b <= s && m.index + m[0].length >= e && (!best || b > best[0])) best = [b, m.index + m[0].length];
  }
  if (!best) return paragraphOf(base, s, e);
  const ls = base.lastIndexOf('\n', best[0] - 1) + 1, le = base.indexOf('\n', best[1]);
  return [ls, le < 0 ? base.length : le + 1];
}
// what a merge may not leave half of: braces, math ($, \( \), \[ \]), brackets, opening quotes,
// environments (\( and \[ counted apart from ( and [: a lone \( stops TeX, review V3-A)
const PAIRS = /\\[()[\]]|(?<!\\)[{}$()[\]`]|\\begin\b|\\end\b/g;
const pairsOf = (t) => { const n = {}; for (const [x] of t.matchAll(PAIRS)) n[x] = (n[x] || 0) + 1; return JSON.stringify(Object.entries(n).sort()); };
// (lines that are all comment lines, each ended)
const commentLines = (t) => /\n$/.test(t) && t.slice(0, -1).split('\n').every((l) => isComment(l));
// budget: the characters of clashing lines left to merge word by word (null: by lines alone, and
// inside a line's words)
// wide: spans of base each taken as one conflict where both sides edited in it (theirs, whole)
function combine(base, A, C, budget, wide = null) {
  // the hunks in the order of base (an insertion at a point before a replacement that starts
  // there), gathered into runs of hunks that clash with one another
  const all = [...A.map((h) => ({ ...h, mine: true })), ...C].sort((x, y) => x.s - y.s || x.e - y.e);
  const within = (h) => (wide ? wide.findIndex(([ws, we]) => h.s <= we && h.e >= ws) : -1);
  const runs = [];
  for (const h of all) {
    const r = runs[runs.length - 1];
    const k = within(h);
    if (r && ((k >= 0 && r.k === k) || r.some((x) => x.mine !== h.mine && (clash(x, h) || glued(base, x, h, (g) => (g.mine ? A : C)))))) r.push(h);
    else { const n = [h]; n.k = k; runs.push(n); }
  }
  let clean = true, out = '', p = 0;
  const spans = [];
  for (const r of runs) {
    const s = Math.min(...r.map((h) => h.s)), e = Math.max(...r.map((h) => h.e));
    const ours = r.filter((h) => h.mine), theirs = r.filter((h) => !h.mine);
    // (this run's own conflict, apart from the runs before it: its span is noted)
    const before = clean;
    clean = true;
    let t;
    if (!ours.length || !theirs.length) t = applied(base, r, s, e);
    else {
      const m = applied(base, ours, s, e), c = applied(base, theirs, s, e);
      const cost = (e - s) + m.length + c.length;
      if (m === c) t = c;
      else if (r.k >= 0) { t = c; clean = false; }
      // (two things put at one place: comment lines at a line's start both kept, mine first)
      else if (s === e) {
        if ((s === 0 || base[s - 1] === '\n') && commentLines(m) && commentLines(c)) t = m + c;
        else { t = c; clean = false; }
      } else if (budget && budget.left >= cost) {
        budget.left -= cost;
        // (word by word: theirs only at the words both changed, every other edit of mine kept;
        // but where that would keep half of a pair, an \emph{ whose } went with the words both
        // changed, a $ without its other, a \begin without its \end, theirs whole, which left
        // half of one my edit put in, \emph{a b C here, and the document no longer compiled)
        const w = combine(base.slice(s, e), wordEdits(base.slice(s, e), m), wordEdits(base.slice(s, e), c), null);
        t = w.text;
        if (!w.clean) { clean = false; if (pairsOf(t) !== pairsOf(c)) t = c; }
      } else { t = c; clean = false; }
    }
    if (!clean) spans.push([s, e]);
    clean = clean && before;
    out += base.slice(p, s) + t; p = e;
  }
  return { text: out + base.slice(p), clean, spans };
}

// Which copies of a project a copy has seen, as a version vector: for each tab that wrote one, the
// time of the last of its copies this one comes from. A tab merges another's copy only where it
// has seen this tab's last copy (vvHas), so a copy written over that one without merging it is
// never read as this tab's words deleted. One entry per tab, the newest VV_MAX kept: a list of
// the last copies, 32 of them, filled up in one window's 32 saves, and the other window, saving
// unfocused, merged no more (review V2-C).
const VV_MAX = 64;
export function vvJoin(...vs) {
  const o = {};
  for (const v of vs) if (v && typeof v === 'object') for (const [k, t] of Object.entries(v)) if (typeof t === 'number' && !(o[k] >= t)) o[k] = t;
  const e = Object.entries(o);
  return e.length > VV_MAX ? Object.fromEntries(e.sort((x, y) => y[1] - x[1]).slice(0, VV_MAX)) : o;
}
// whether cur has seen every copy base has (an entry older than all cur keeps, when cur is full,
// was dropped from it as old, and counts as seen)
export function vvHas(cur, base) {
  if (!cur || typeof cur !== 'object') return false;
  const kept = Object.values(cur), floor = kept.length >= VV_MAX ? Math.min(...kept) : -Infinity;
  return Object.entries(base && typeof base === 'object' ? base : {}).every(([k, t]) => (cur[k] || 0) >= t || t < floor);
}

// whole projects as Maps name -> text; a file one side removed and the other left alone goes
// The words that say how far conflicts were taken, for a toast: '' where none was wider than the
// words both changed (mergeProjects' wide)
const WIDE = { lines: 'and the lines up to the other half of a \\begin, brace or $ beside them', paragraph: 'for the whole paragraph', environment: 'for the whole environment', file: 'for the whole file' };
export function wideSaid(wide) {
  const w = wide instanceof Map ? [...wide] : Array.isArray(wide) ? wide : [];
  return w.length ? ' (' + w.map(([f, how]) => f + ': ' + (WIDE[how] || how)).join('; ') + ', so that nothing is left half open)' : '';
}
// wide: for the files whose conflict was taken wider than its lines, how wide (merge3's report)
export function mergeProjects(base, mine, theirs, opts = {}) {
  const files = new Map(), conflicts = [], wide = new Map();
  // (one budget for the words of every file)
  opts = { budget: mergeBudget(), ...opts };
  for (const n of new Set([...base.keys(), ...mine.keys(), ...theirs.keys()])) {
    const b = base.get(n), m = mine.get(n), t = theirs.get(n);
    if (t === undefined) { if (m !== undefined && b === undefined) files.set(n, m); else if (m !== undefined && m !== b) files.set(n, m); continue; }
    if (m === undefined) { if (b === undefined || t !== b) files.set(n, t); continue; }
    const report = {};
    const r = merge3(b ?? '', m, t, { ...opts, report });
    if (!r.clean) conflicts.push(n);
    if (report.wide) wide.set(n, report.wide);
    files.set(n, r.text);
  }
  return { files, conflicts, wide };
}

// a tracked change that only adds or removes comment lines: the Review tab shows those as
// comments, not as changes to the text
// (a line is a comment only as parseCommentLine reads it: one that looks like one and is not,
// "% comment32 AB \\input{x}", is text, and a change that adds it is a change to the text)
const withoutComments = (t) => String(t).split('\n').filter((l) => !isComment(l)).join('\n');
const bare = (t) => withoutComments(t).replace(/\s+/g, ' ').trim();
const HAS = /%[ \t]*(?:comment|reply)(?:[ \t]*\(|32[ \t])/i;
export const commentOnly = (c) => (HAS.test(c.a) || HAS.test(c.b)) && bare(c.a) === bare(c.b);

// whether after differs from before only in its comment lines (added, removed, changed): what a
// comments only link lets through (src/collab.js); bounded, one pass over each text
const isComment = (line) => !!parseCommentLine(line.replace(/\r?\n$/, ''));
// a comment line as what it says (its base32 form), so the same comment in either form is one line
const said = (line) => { const c = parseCommentLine(line.replace(/\r?\n$/, '')); return c ? safeCommentLine(c) : null; };
export function onlyComments(before, after) {
  // (a line end added at the very end, as a comment under the last line brings, is no change)
  const strip = (t) => withoutComments(t).replace(/\n$/, '');
  return strip(before) === strip(after);
}

// What of theirs a comments only link lets in: base with their comment lines, and without the
// comment lines they took out, and nothing else. Their comment lines come in in the base32 form
// whatever form they had (a comment line runs nothing even where % stopped being a comment);
// a line of the base is the same comment as one of theirs when the two say the same. Line by line in each hunk: a comment line of
// theirs goes after the line of the base it stands under in their copy (that line's own comments
// first); one under a line they changed, under the line before that; at the hunk's start if none. { text, dropped: hunks whose
// text they changed, left out }
// (where TeX reads lines as they are, verbatim, listings, filecontents and the like, a % line is
// printed or written to a file, so no comment line goes there: security review)
function verbatimRanges(text) {
  const out = [];
  let depth = 0, from = 0;
  VERBATIM.lastIndex = 0;
  for (let m, k = 0; (m = VERBATIM.exec(text)) && k < 100000; k++) {
    if (m[1] === 'begin') { if (depth++ === 0) from = m.index; } else if (depth > 0 && --depth === 0) out.push([from, m.index + m[0].length]);
  }
  if (depth > 0) out.push([from, text.length]);
  return out;
}
const inRanges = (R, p) => { let lo = 0, hi = R.length - 1; while (lo <= hi) { const m = (lo + hi) >> 1; if (R[m][1] <= p) lo = m + 1; else if (R[m][0] >= p) hi = m - 1; else return true; } return false; };
// A document where % may not end a line as a comment: a file of the project that names a catcode
// at all, in any syntax (\catcode`\%, \catcode`\^^25, \catcode\numexpr36+1\relax, expl3's
// \char_set_catcode:nn {37}, a catcode table, \makeother, \@sanitize, \dospecials, a ^^ code):
// no comment line comes in (the words alone: syntax has too many forms, review V1)
export const PERCENT_CATCODE = /catcode|cctab|makeother|@sanitize|dospecials|\^\^/;
// (and the line ends some engines read beside it: NEL, U+2028, U+2029)
const LONE_CR = /\r(?!\n)|[\u0085\u2028\u2029]/;
// o.at(p): whether a line may go in at offset p of base (the caller's knowledge of the document:
// body text, not code); o.none: no comment line at all (a catcode of % changed)
export function commentsOf(base, theirs, o = {}) {
  if (base === theirs) return { text: base, dropped: 0 };
  // (a lone \r ends TeX's line where Rikuy reads on: nothing of such a copy is taken, review H1)
  if (o.none || LONE_CR.test(theirs) || PERCENT_CATCODE.test(base)) return { text: base, dropped: 1 };
  let out = '', p = 0, dropped = 0;
  const lines = (t) => t.match(/[^\n]*\n|[^\n]+$/g) || [];
  const verb = verbatimRanges(base);
  const begin = base.search(/\\begin\s*\{document\}/);
  // (where a comment line may go in or come out: in the body, out of code, as the caller allows)
  const ok = (q) => !(begin >= 0 && q <= begin) && !inRanges(verb, q) && (!o.at || o.at(q));
  for (const h of hunks(base, theirs)) {
    out += base.slice(p, h.as);
    p = h.as + h.a.length;
    const A = lines(h.a), B = lines(h.b);
    // each line of the base's hunk with where it starts and ends
    const pos = [];
    let q = h.as;
    for (const l of A) { pos.push([q, q + l.length]); q += l.length; }
    let lost = false;
    const saidA = new Set(A.map(said).filter(Boolean)), saidB = new Set(B.map(said).filter(Boolean));
    const inB = (l) => saidB.has(said(l));
    // their comment lines taken out: only where a comment line may stand
    const keepIdx = [];
    A.forEach((l, i) => { if (!isComment(l) || inB(l) || !ok(pos[i][0])) { keepIdx.push(i); if (isComment(l) && !inB(l)) lost = true; } });
    const keep = keepIdx.map((i) => A[i]);
    const res = keep.map((l) => [l]);
    let anchor = -1;
    const head = [];
    for (const l of B) {
      // (a line they changed keeps the anchor before it: its comments go under the line above)
      if (!isComment(l)) { const k = keep.findIndex((x) => x.replace(/\r?\n$/, '') === l.replace(/\r?\n$/, '')); if (k >= 0) anchor = k; else lost = true; continue; }
      if (saidA.has(said(l))) continue;
      const at = anchor < 0 ? h.as : pos[keepIdx[anchor]][1];
      if (!ok(at)) { lost = true; continue; }
      const line = said(l) + (l.endsWith('\r\n') ? '\r\n' : '\n');
      if (anchor < 0) { head.push(line); continue; }
      // (under a last line with no line end: the line ends first, which TeX reads as it did)
      const g = res[anchor];
      if (!g[g.length - 1].endsWith('\n')) g[g.length - 1] += '\n';
      g.push(line);
    }
    // (lines of the base they removed that are no comment: kept, and counted)
    if (A.some((l, i) => !isComment(l) && !keepIdx.includes(i))) lost = true;
    if (lost || B.length - B.filter(isComment).length !== A.length - A.filter(isComment).length) dropped++;
    out += head.join('') + res.map((g) => g.join('')).join('');
  }
  return { text: out + base.slice(p), dropped };
}

// Where in file f the model reads body text: in its blocks of paragraphs, headings, lists,
// displays, floats and tables, out of any brace group (an argument a command may read as it
// stands, \url{...}'s), and in what is only white space beside such a block. blocks:
// buildModel(...).blocks of the base; text: that file's base text. An environment the model does
// not know, raw TeX, pictures, a file the document never reads: none of these.
const LITERAL_ARG = new Set(['url', 'href', 'nolinkurl', 'path', 'urldef']);
const VERB_CMDS = new Set(['verb', 'Verb', 'EscVerb', 'lstinline', 'spverb', 'mintinline']);
const BODY_ITEMS = new Set(['p', 'h', 'math', 'float', 'title', 'space', 'rule', 'pagebreak', 'pagemark', 'toc', 'caption', 'tabular', 'idx', 'refs']);
export function bodyAt(blocks, f, text) {
  const body = (b) => b.plain || (Array.isArray(b.items) && b.items.length > 0 && b.items.every((i) => i && BODY_ITEMS.has(i.type) && !i.envTag && !/\bunk\b/.test(i.cls || '')));
  const B = blocks.filter((b) => b.f === f && Number.isInteger(b.s) && Number.isInteger(b.e)).sort((a, b) => a.s - b.s);
  const R = [];
  B.forEach((b, i) => {
    const ok = body(b);
    if (ok) R.push([b.s, b.e, true]);
    const n = B[i + 1];
    if (n && (ok || body(n)) && n.s > b.e && /^\s*$/.test(text.slice(b.e, n.s))) R.push([b.e, n.s, false]);
  });
  // (brace depth from the block's start: a % line inside a group is out. An argument read as it
  // stands, \url's or \href's address, is skipped whole, its % a letter (review V4); \verb and its
  // like to their delimiter (V3); a line inside either is out)
  const flat = (s, q) => {
    let d = 0;
    for (let i = s; i < q; i++) {
      const c = text[i];
      if (c === '\\') {
        const m = /^[A-Za-z@]+\*?/.exec(text.slice(i + 1, i + 42));
        if (!m) { i++; continue; }
        const name = m[0].replace(/\*$/, '');
        let j = i + 1 + m[0].length;
        if (LITERAL_ARG.has(name)) {
          while (text[j] === ' ' || text[j] === '\t') j++;
          if (text[j] === '{') {
            let k = j + 1;
            for (let n = 1; k < text.length && n; k++) { if (text[k] === '{') n++; else if (text[k] === '}') n--; }
            if (k > q) return false;
            i = k - 1;
            continue;
          }
          // (url's \url|...| and \path+...+: read to the same character, as \verb is; a % in it
          // is a letter, not a comment hiding the rest of the line's braces)
          const dl = text[j];
          if (dl && /[^\sA-Za-z0-9\\{}%]/.test(dl)) {
            const end = text.indexOf(dl, j + 1), nl = text.indexOf('\n', j + 1);
            if (end < 0 || (nl >= 0 && nl < end) || end >= q) return false;
            i = end;
            continue;
          }
        } else if (VERB_CMDS.has(name)) {
          if (name === 'mintinline' && text[j] === '{') { const e = text.indexOf('}', j); if (e < 0) return false; j = e + 1; }
          if (text[j] === '[') { const e = text.indexOf(']', j); if (e < 0) return false; j = e + 1; }
          const dl = text[j];
          if (!dl || /\s/.test(dl)) return false;
          const end = text.indexOf(dl === '{' ? '}' : dl, j + 1), nl = text.indexOf('\n', j + 1);
          if (end < 0 || (nl >= 0 && nl < end) || end >= q) return false;
          i = end;
          continue;
        }
        i = j - 1;
        continue;
      }
      if (c === '%') { while (i < q && text[i] !== '\n') i++; continue; }
      if (c === '{') d++;
      else if (c === '}') d--;
    }
    return d === 0;
  };
  return (q) => R.some(([s, e, blk]) => q >= s && q <= e && (!blk || flat(s, q)));
}

// A copy back from a link for comments only, file by file: comment lines come in only in .tex and
// .ltx files, where at(f) (bodyAt) says the model reads body text, and in none where a file of the
// project changes what % is; every other file stays byte for byte as the base had it, and a file
// they added or removed is not taken (review H2, M2)
// the files a document prints as they stand (\lstinputlisting, \verbatiminput, \inputminted,
// tcolorbox's listing file=...): a comment line in one would be printed (review V3)
const LISTED = /\\([A-Za-z]*(?:listing|[Vv]erbatim|minted|[Ii]nput[Cc]ode)[A-Za-z]*)\*?((?:\s*(?:\[[^\]]*\]|\{[^{}]*\}))+)/g;
export function listedFiles(files) {
  const out = new Set();
  // (a name as TeX finds it: quotes off, ./ and dir/.. resolved, review of cfb9711)
  const norm = (x) => { const st = []; for (const seg of x.trim().replace(/^"(.*)"$/, '$1').split('/')) { if (seg === '..') st.pop(); else if (seg && seg !== '.') st.push(seg); } return st.join('/'); };
  const add = (x) => { x = norm(x); if (x) { out.add(x); out.add(x + '.tex'); } };
  for (const [n, t] of files) {
    if (!/\.(tex|ltx|sty|cls|def|cfg)$/i.test(n)) continue;
    for (const m of t.matchAll(LISTED)) {
      for (const g of m[2].matchAll(/\{([^{}]*)\}/g)) add(g[1]);
      for (const f of m[2].matchAll(/file\s*=\s*\{?([^,{}\]]+)/g)) add(f[1]);
    }
  }
  return out;
}
export function commentsBack(baseFiles, theirs, at) {
  // (any text file of the project: \input reads a .txt, .tikz or .inc as well as a .tex, review of
  // a3925f7)
  const none = [...baseFiles].some(([n, t]) => typeof t === 'string' && PERCENT_CATCODE.test(t));
  const listed = listedFiles(baseFiles);
  const files = new Map();
  let dropped = 0;
  for (const [n, b] of baseFiles) {
    const t = theirs.get(n);
    if (t === b) { files.set(n, b); continue; }
    if (t == null || !/\.(tex|ltx)$/i.test(n) || listed.has(n)) { files.set(n, b); dropped++; continue; }
    const r = commentsOf(b, t, { none, at: at ? at(n) : () => false });
    files.set(n, r.text);
    dropped += r.dropped;
  }
  for (const n of theirs.keys()) if (!baseFiles.has(n)) dropped++;
  return { files, dropped };
}

// What a copy sent back may bring in, from the versions this browser shared ({sig, share: {rid,
// role}}): the link it names by rid, else, where any link of that version was for comments only,
// comments only (a copy cannot lift its own limit by dropping or changing its link's name)
export function linkRole(snaps, sig, rid) {
  const same = (snaps || []).filter((v) => v && v.sig === sig && v.share);
  const link = rid && same.find((v) => v.share.rid === rid);
  return link ? (link.share.role === 'comments' ? 'comments' : 'coauthor') : same.some((v) => v.share.role === 'comments') ? 'comments' : 'coauthor';
}
