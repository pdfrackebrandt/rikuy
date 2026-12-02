// Placeholders: the words a template or Learn Rikuy asks to be typed over ("Title", "Your name",
// "Start writing here."), which Word selects whole at one click so that what is typed replaces
// them. Each is marked where it stands, by a comment at the end of its line, the app's own mark as
// picfx's "% rikuy: from {...}" is, so TeX and every other editor see nothing:
//
//   \author{Your name}% rikuy: placeholder {Your name}
//
// The placeholder is those words on that line, the last time before the mark: a range of the text, which
// edits move as they move the text, never words looked for anywhere (a person's own "Report" in a
// sentence was taken for the Report template's title). Any edit that touches it, typed, pasted,
// deleted, composed or merged, takes the mark off in the same step (src/cmd/placeholders.js); a
// plain document has no mark and nothing changes for it. Pure: strings in, offsets and edits out.

const MARK = 'rikuy: placeholder';
const RE = /%[ \t]*rikuy:[ \t]*placeholder[ \t]*\{([^{}\r\n]{1,200})\}[ \t]*$/;

// where a line's comment starts: its first % not escaped by a backslash (an odd run of them)
function commentAt(line) {
  for (let j = line.indexOf('%'); j >= 0; j = line.indexOf('%', j + 1)) {
    let k = j;
    while (k > 0 && line[k - 1] === '\\') k--;
    if ((j - k) % 2 === 0) return j;
  }
  return -1;
}

// The marked placeholders of a text, in its order: { s, e (its words), ms, me (the mark, from its
// % to the line's end), text }. At most 100; a mark whose words are no longer on its line before
// it, or that is inside a comment of the line, marks nothing.
export function readPlaceholders(t) {
  const out = [];
  if (typeof t !== 'string' || !t.includes(MARK)) return out;
  for (let k = t.indexOf(MARK); k >= 0 && out.length < 100; k = t.indexOf(MARK, k + MARK.length)) {
    const ls = t.lastIndexOf('\n', k) + 1;
    let le = t.indexOf('\n', k);
    if (le < 0) le = t.length;
    if (t[le - 1] === '\r') le--;
    // (a line of 2000 characters at most: the pattern reads it once)
    if (le - ls > 2000) continue;
    const line = t.slice(ls, le), m = RE.exec(line);
    if (!m || commentAt(line) !== m.index) continue;
    const x = m[1], i = m.index >= x.length ? line.lastIndexOf(x, m.index - x.length) : -1;
    if (i < 0) continue;
    out.push({ s: ls + i, e: ls + i + x.length, ms: ls + m.index, me: le, text: x });
  }
  return out;
}

// The placeholder the caret at p stands inside (strictly: at its edges the caret is beside it, so
// the arrows go past it), or null
export function placeholderAt(t, p, P = readPlaceholders(t)) {
  return P.find((x) => p > x.s && p < x.e) || null;
}

// The placeholders some edits ([{ s, e, t }] of one text, as it stands before them) touch, over,
// into or at an edge of the words, and for each the edit that takes its mark off and where the mark
// then stands among the edits' result ({ edit, at, len }); none where an edit takes or cuts the
// mark itself
export function touched(P, edits) {
  const out = [];
  for (const x of P) {
    if (!edits.some((d) => d.s <= x.e && d.e >= x.s)) continue;
    if (edits.some((d) => d.s < x.me && d.e > x.ms)) continue;
    const at = x.ms + edits.filter((d) => d.e <= x.ms).reduce((n, d) => n + d.t.length - (d.e - d.s), 0);
    out.push({ edit: { s: x.ms, e: x.me, t: '' }, at, len: x.me - x.ms });
  }
  return out;
}

// a position among the edits' result, once the marks are taken off too
export function pastMarks(p, gone) {
  let q = p;
  for (const g of gone) if (p >= g.at + g.len) q -= g.len; else if (p > g.at) q -= p - g.at;
  return q;
}
