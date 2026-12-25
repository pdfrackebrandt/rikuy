// A message (the toast) stays clear of an open dialog and of the phone's outline panel.
// The toast sits at the bottom centre; on a phone an open dialog moves it to the top, where a
// dialog that fills the screen has its title and tabs. Where the toast would cover a dialog
// (.pop) or the outline panel on a phone (body.nav-on #nav, which covers the page there), it
// moves to the first free place: the other end of the window, then the left or right side.
// With no dialog or panel in its way it keeps its usual place.

const GAP = 8;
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

const hits = (a, b) => a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;

function reset(t) {
  for (const k of ['left', 'right', 'top', 'bottom', 'transform', 'visibility']) t.style.removeProperty(k);
}

export function placeToast() {
  const t = document.getElementById('toast');
  if (!t) return;
  reset(t);
  if (t.hidden) return;
  const obs = obstacles();
  if (!obs.length) return;
  const r = t.getBoundingClientRect();
  if (!obs.some((o) => hits(r, o))) return;
  const w = r.width, h = r.height;
  const vw = window.innerWidth, vh = window.innerHeight;
  const ribbon = document.getElementById('ribbon');
  const status = document.getElementById('status');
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
    if (obs.some((o) => hits(c, o))) continue;
    t.style.setProperty('left', Math.round(x) + 'px');
    t.style.setProperty('top', Math.round(y) + 'px');
    t.style.setProperty('bottom', 'auto');
    t.style.setProperty('transform', 'none');
    return;
  }
  // nowhere free (a phone dialog that fills the screen): hide the message while the dialog is
  // open, and show it again in its usual place once the dialog closes, if it is still up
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
