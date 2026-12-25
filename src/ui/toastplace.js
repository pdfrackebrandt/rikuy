// A message (the toast) stays clear of an open dialog and of the phone's outline panel.
// The toast sits at the bottom centre; on a phone an open dialog moves it to the top, where a
// dialog that fills the screen has its title and tabs. Where the toast would cover a dialog
// (.pop) or the outline panel on a phone (body.nav-on #nav, which covers the page there), it
// moves to the first free place: the other end of the window, then the left or right side.
// A moved message also stays off the document: where no free place at its own width is clear of
// the pages, it goes into the grey margin beside the page, narrower and wrapped, if that margin
// is wide enough to read. Where no such place exists (a phone, a narrow window, the outline
// panel open), the message hides while the dialog is open and shows again in its usual place
// once the dialog closes, if it is still up. With no dialog or panel in its way it keeps its
// usual place.

const GAP = 8;
const MIN_NARROW = 132;
let queued = false;

const visible = (el) => !!el && !el.hidden && el.getClientRects().length > 0;

function obstacles() {
  const out = [...document.body.querySelectorAll(':scope > .pop')].filter(visible);
  if (document.body.classList.contains('nav-on') && matchMedia('(max-width: 860px)').matches) {
    const nav = document.getElementById('nav');
    if (visible(nav)) out.push(nav);
  }
  return out.map((el) => el.getBoundingClientRect());
}

// what a moved message should not cover either: the pages, and the panels beside them
function documentRects() {
  const els = [...document.querySelectorAll('.page')];
  for (const id of ['nav', 'srcpane', 'pdfpane']) {
    const el = document.getElementById(id);
    if (visible(el) && el.getBoundingClientRect().width > 0) els.push(el);
  }
  return els.filter(visible).map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0 && r.bottom > 0 && r.top < window.innerHeight);
}

const hits = (a, b) => a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;

function reset(t) {
  for (const k of ['left', 'right', 'top', 'bottom', 'transform', 'visibility', 'width', 'max-width', 'box-sizing', 'flex-wrap']) t.style.removeProperty(k);
}

function put(t, x, y) {
  t.style.setProperty('left', Math.round(x) + 'px');
  t.style.setProperty('top', Math.round(y) + 'px');
  t.style.setProperty('bottom', 'auto');
  t.style.setProperty('transform', 'none');
}

export function placeToast() {
  const t = document.getElementById('toast');
  if (!t) return;
  reset(t);
  if (t.hidden) return;
  const obs = obstacles();
  if (!obs.length) return;
  const r = t.getBoundingClientRect();
  const docs = documentRects();
  // on a phone an open dialog moves the message to the top (app.css), where it can lie over the
  // top of the document without touching the dialog: that counts as in the way too
  const status = document.getElementById('status');
  const atBottom = r.bottom >= (status && visible(status) ? status.getBoundingClientRect().top : window.innerHeight) - 24;
  const movedOverDoc = !atBottom && docs.some((o) => hits(r, o));
  if (!obs.some((o) => hits(r, o)) && !movedOverDoc) return;
  const w = r.width, h = r.height;
  const vw = window.innerWidth, vh = window.innerHeight;
  const ribbon = document.getElementById('ribbon');
  const top0 = Math.max(GAP, ribbon && visible(ribbon) ? ribbon.getBoundingClientRect().bottom + GAP : GAP);
  const bot0 = Math.min(vh - GAP, status && visible(status) ? status.getBoundingClientRect().top - GAP : vh - GAP) - h;
  const cx = Math.round((vw - w) / 2);
  const spots = [
    [cx, bot0], [cx, top0],
    [GAP, bot0], [vw - GAP - w, bot0],
    [GAP, top0], [vw - GAP - w, top0],
  ];
  for (const [x, y] of spots) {
    if (x < GAP || y < GAP || x + w > vw - GAP || y + h > vh - GAP) continue;
    const c = { left: x, right: x + w, top: y, bottom: y + h };
    if (obs.some((o) => hits(c, o)) || docs.some((o) => hits(c, o))) continue;
    put(t, x, y);
    return;
  }
  // the margins beside the page, between the ribbon and the status bar
  const pages = [...document.querySelectorAll('.page')].filter(visible).map((el) => el.getBoundingClientRect()).filter((p) => p.width > 0 && p.bottom > top0 && p.top < bot0 + h);
  if (pages.length) {
    const panes = docs.filter((d) => !pages.includes(d));
    let leftEdge = GAP, rightEdge = vw - GAP;
    for (const d of panes) {
      if (d.right <= Math.min(...pages.map((p) => p.left)) + 1) leftEdge = Math.max(leftEdge, d.right + GAP);
      if (d.left >= Math.max(...pages.map((p) => p.right)) - 1) rightEdge = Math.min(rightEdge, d.left - GAP);
    }
    const gutters = [
      [leftEdge, Math.min(...pages.map((p) => p.left)) - GAP],
      [Math.max(...pages.map((p) => p.right)) + GAP, rightEdge],
    ];
    for (const [a, b] of gutters) {
      const gw = Math.floor(b - a);
      if (gw < MIN_NARROW) continue;
      const nw = Math.min(gw, Math.ceil(w));
      t.style.setProperty('box-sizing', 'border-box');
      t.style.setProperty('flex-wrap', 'wrap');
      t.style.setProperty('width', nw + 'px');
      t.style.setProperty('max-width', nw + 'px');
      const nh = t.getBoundingClientRect().height;
      const x = a, y = top0;
      const c = { left: x, right: x + nw, top: y, bottom: y + nh };
      if (y + nh <= bot0 + h && !obs.some((o) => hits(c, o)) && !docs.some((o) => hits(c, o))) {
        put(t, x, y);
        return;
      }
      t.style.removeProperty('width');
      t.style.removeProperty('max-width');
      t.style.removeProperty('box-sizing');
      t.style.removeProperty('flex-wrap');
    }
  }
  // nowhere free (a phone, a narrow window): hide the message while the dialog is open, and
  // show it again in its usual place once the dialog closes, if it is still up
  t.style.setProperty('visibility', 'hidden');
}

function queue() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; placeToast(); });
}

export function installToastPlace() {
  const t = document.getElementById('toast');
  if (!t) return;
  const mo = new MutationObserver(queue);
  mo.observe(t, { attributes: true, attributeFilter: ['hidden'], childList: true });
  mo.observe(document.body, { childList: true, attributes: true, attributeFilter: ['class'] });
  window.addEventListener('resize', queue);
}
