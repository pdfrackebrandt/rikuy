// The page's marks drawn as CSS highlights (spelling, grammar, Find's hits), limited to what is
// near the view.
//
// While a highlight holds ranges, Chromium works its marks out again after every change of the
// page (a keystroke, a class on a ribbon button) and paints again each text node a range is in,
// wherever it is: with dev/bench/long's 158 misspelt words spread over its 41 pages, a one letter
// change cost 4 to 5 ms of paint preparation and 3 ms of paint per frame against under 1 ms with
// no highlight. A mark nobody sees draws nothing, so a highlight holds only the ranges in the
// page's items (its paragraphs, headings, floats, and the footnotes) within a screen of the view,
// an IntersectionObserver with a screen's margin on every side, and takes the others as they come
// near. The observer watches the pages where the document is in pages (an item is near when its
// page is), and the items themselves where a page is as tall as its text (Web Layout, a phone's
// Mobile View: one long sheet). Chromium works out every target's intersection again on each frame after a change of the
// page: watching each of the 1,920 items of a 1,500 paragraph paper cost 3.2 ms a keystroke, 7.0 ms at
// 3,000; its 431 pages (861): 0.7 and 1.5 ms (dev/bench_selsync.py). An item or page the
// observer has not answered for yet (one just drawn) counts as near. A set whose ranges are those
// already shown is not written again (writing one starts the same work over).
//
// The whole list stays the app's (S.bad, fs.hits, G.bad): only what the page draws is limited.

const sets = new Map(); // name -> the ranges asked for, all of them
let near = new WeakMap(); // a page or an item -> whether it is within a screen of the view, as last said
let io = null, root = null, watched = new Set(), paged = false;

const ITEMS = '.it, .fn';
const itemOf = (n) => { const el = n && (n.nodeType === 1 ? n : n.parentElement); return el ? el.closest(ITEMS) : null; };
// what the observer watches for an item: its page in a paged document, else the item
const spotOf = (el) => (paged && el.closest('.page')) || el;
const isNear = (el) => { if (!el || !el.isConnected) return false; const s = spotOf(el); return near.get(s) !== false; };

function watch(app) {
  if (typeof IntersectionObserver !== 'function' || !app.desk || !app.root) return null;
  if (!io || root !== app.desk) {
    if (io) io.disconnect();
    near = new WeakMap(); watched = new Set();
    root = app.desk;
    io = new IntersectionObserver((es) => {
      let moved = false;
      for (const e of es) if (near.get(e.target) !== e.isIntersecting) { near.set(e.target, e.isIntersecting); moved = true; }
      if (moved) for (const n of sets.keys()) draw(n);
    }, { root: app.desk, rootMargin: '100% 100% 100% 100%' });
  }
  // (in pages or one long sheet, as the view is now: on a change, what was watched is let go)
  // (Web Layout and Mobile View, body.pg-web: a page as tall as its text, one long sheet)
  const p = !document.body.classList.contains('pg-web') && app.root.querySelectorAll('.page').length > 1;
  if (p !== paged) { paged = p; for (const el of watched) io.unobserve(el); watched.clear(); near = new WeakMap(); }
  // (the pages or items drawn since watched; those gone from the page let go)
  for (const el of watched) if (!el.isConnected) { io.unobserve(el); watched.delete(el); }
  for (const el of app.root.querySelectorAll(ITEMS)) { const s = spotOf(el); if (!watched.has(s)) { watched.add(s); io.observe(s); } }
  // (what is watched, for test/spell.py)
  app.marksWatch = { paged, watched: watched.size };
  return io;
}

// whether the ranges a highlight holds are these, in this order
function same(h, rs) {
  if (!h || h.size !== rs.length) return false;
  let k = 0;
  for (const r of h) {
    const x = rs[k++];
    if (r !== x && (r.startContainer !== x.startContainer || r.startOffset !== x.startOffset || r.endContainer !== x.endContainer || r.endOffset !== x.endOffset)) return false;
  }
  return true;
}

function draw(name) {
  const HL = window.CSS && CSS.highlights;
  if (!HL || !window.Highlight) return;
  const all = sets.get(name);
  if (!all) { if (HL.has(name)) HL.delete(name); return; }
  let rs;
  if (typeof all === 'function') {
    // Lazy range builder: creates DOM Ranges only for spans inside near-view items/pages,
    // avoiding building thousands of offscreen Ranges on long documents.
    let lastParent = null, lastOk = false;
    const nearFn = io ? (el) => {
      const par = el && el.parentElement;
      if (par && par === lastParent) return lastOk;
      lastParent = par;
      return (lastOk = isNear(itemOf(el)));
    } : null;
    rs = all(nearFn);
  } else {
    if (!all.length) { if (HL.has(name)) HL.delete(name); return; }
    // (where there is no observer, every range: as before)
    rs = io ? all.filter((r) => isNear(itemOf(r.startContainer)) || isNear(itemOf(r.endContainer))) : all;
  }
  if (!rs || !rs.length) { if (HL.has(name)) HL.delete(name); return; }
  if (same(HL.get(name), rs)) return;
  HL.set(name, new window.Highlight(...rs));
}

// The highlight name shows these ranges where they are near the view (none: it goes).
// ranges may be an array of Range objects or a lazy builder (nearFn) => Range[].
export function setMarks(app, name, ranges) {
  const has = typeof ranges === 'function' || (ranges && ranges.length);
  if (has) sets.set(name, ranges); else sets.delete(name);
  watch(app);
  draw(name);
  if (!has) { const HL = window.CSS && CSS.highlights; if (HL && HL.has(name)) HL.delete(name); }
}
