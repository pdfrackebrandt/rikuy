// Placeholders: the words a template or Learn Rikuy asks to be typed over ("Title", "Your name",
// "Start writing here."), which Word selects whole at one click so that what is typed replaces
// them. They are named on one comment line of the document, the app's own mark as
// "% rikuy: words" is, so TeX and every other editor see nothing:
//
//   % rikuy: placeholders Title | Your name | Start writing here.
//
// A plain document has no such line and nothing changes for it. Typed over, a placeholder leaves
// the line, and the line goes with its last one (src/cmd/placeholders.js). Pure: strings in,
// offsets and edits out.

// (greedy, trimmed after: a lazy group before trailing blanks took a time growing as the square of
// a long line of blanks, and the line is a document's, anyone's)
const LINE = /^[ \t]*%[ \t]*rikuy:[ \t]*placeholders[ \t]+([^\r\n]*)$/m;
const SEP = ' | ';
const WORD = /[\p{L}\p{N}]/u;

// The mark line and its placeholders: { s, e (where its words end), end (the line's end, before
// its line break), nl (the break's length), items }, or null where the text has none
export function readPlaceholders(t) {
  if (typeof t !== 'string' || !t.includes('rikuy:')) return null;
  const m = LINE.exec(t);
  if (!m) return null;
  // (at most 50 of 200 characters: every caret move looks for each)
  const items = m[1].split(SEP).map((x) => x.trim()).filter((x) => x && x.length <= 200).slice(0, 50);
  if (!items.length) return null;
  const s = m.index, end = s + m[0].length;
  // (the line's blanks at its end left out by a loop: a pattern for them was as slow as the lazy group)
  let e = end;
  while (e > s && (t[e - 1] === ' ' || t[e - 1] === '\t' || t[e - 1] === '\r')) e--;
  const nl = t.startsWith('\r\n', end) ? 2 : t[end] === '\n' ? 1 : 0;
  return { s, e, end, nl, items };
}

// (a placeholder stands as words of its own: not part of a longer word, nor the mark line itself)
const alone = (t, s, e, P) => !(s > 0 && WORD.test(t[s - 1])) && !(e < t.length && WORD.test(t[e])) && !(s < P.end + P.nl && e > P.s);

// The placeholder the caret at p stands inside (strictly: at its edges the caret is beside it, so
// the arrows go past it), as { s, e, text }, or null
export function placeholderAt(t, p, P = readPlaceholders(t)) {
  if (!P) return null;
  for (const x of P.items) {
    // (looked for in the few characters round p alone: through the whole text, a placeholder not
    // there took a scan of it for every move of the caret)
    const from = Math.max(0, p - x.length + 1), win = t.slice(from, p + x.length);
    for (let j = win.indexOf(x); j >= 0 && from + j < p; j = win.indexOf(x, j + 1)) {
      const i = from + j;
      if (alone(t, i, i + x.length, P)) return { s: i, e: i + x.length, text: x };
    }
  }
  return null;
}

// Whether [s, e) is a whole placeholder: { s, e, text } or null
export function placeholderIs(t, s, e, P = readPlaceholders(t)) {
  if (!P || e <= s) return null;
  const x = t.slice(s, e);
  return P.items.includes(x) && alone(t, s, e, P) ? { s, e, text: x } : null;
}

// The edits that type tex over the placeholder ph and drop it from the mark line (the line itself
// with its last placeholder), in the text's order, and how far the placeholder moved with them
export function typeOverEdits(t, ph, tex, P = readPlaceholders(t)) {
  const rest = P.items.filter((x) => x !== ph.text);
  const head = t.slice(P.s, P.e).replace(/placeholders[ \t]+[^\r\n]*$/, 'placeholders ');
  const mark = rest.length ? { s: P.s, e: P.e, t: head + rest.join(SEP) } : { s: P.s, e: P.end + P.nl, t: '' };
  const over = { s: ph.s, e: ph.e, t: tex };
  const shift = mark.s < ph.s ? mark.t.length - (mark.e - mark.s) : 0;
  return { edits: mark.s < ph.s ? [mark, over] : [over, mark], shift };
}
