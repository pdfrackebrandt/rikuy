// Power-user UI/UX wave 17: Writing Target & Focus Sprint Tracker
// OFF by default for zero visual chrome impact. When a goal or sprint is active, renders a
// compact status bar pill next to #st-words, updates live with word count, and persists in localStorage.

const STORAGE_KEY = 'rikuy.writingSprint.v1';

const DEFAULT_STATE = () => ({
  mode: 'off',          // 'off' | 'session' | 'document'
  target: 500,          // positive integer word target
  baseline: 0,          // word count when session goal started
  sprintMin: 0,         // 0 | 15 | 25 | 50
  sprintRunning: false,
  sprintRemainingSec: 0,
  sprintEndAt: null,    // epoch ms when running
  goalNotified: false,
  sprintNotified: false,
});

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE();
    const parsed = JSON.parse(raw);
    const st = { ...DEFAULT_STATE(), ...parsed };
    if (!['off', 'session', 'document'].includes(st.mode)) st.mode = 'off';
    st.target = Math.max(1, Math.round(Number(st.target) || 500));
    st.baseline = Math.max(0, Math.round(Number(st.baseline) || 0));
    st.sprintMin = [0, 15, 25, 50].includes(Number(st.sprintMin)) ? Number(st.sprintMin) : 0;
    st.sprintRemainingSec = Math.max(0, Math.round(Number(st.sprintRemainingSec) || 0));
    if (st.sprintRunning && st.sprintEndAt) {
      const rem = Math.max(0, Math.ceil((st.sprintEndAt - Date.now()) / 1000));
      st.sprintRemainingSec = rem;
      if (rem <= 0) {
        st.sprintRunning = false;
        st.sprintEndAt = null;
      }
    }
    return st;
  } catch {
    return DEFAULT_STATE();
  }
}

function saveState(st) {
  try {
    if (!isActive(st)) {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(st));
    }
  } catch { /* ignore storage errors */ }
}

function isActive(st) {
  return !!(st && (st.mode !== 'off' || st.sprintMin > 0 || st.sprintRunning || st.sprintRemainingSec > 0));
}

function currentWords(app) {
  if (!app) return 0;
  if (typeof app.wcTotal === 'number') return app.wcTotal;
  if (typeof app.stWords === 'number') return app.stWords;
  return 0;
}

function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
}

function fmtNum(n) {
  try { return Number(n).toLocaleString('en-US'); } catch { return String(n); }
}

function getState(app) {
  if (!app._writingSprint) {
    app._writingSprint = loadState();
  }
  return app._writingSprint;
}

function ensureTimer(app) {
  const st = getState(app);
  if (st.sprintRunning && st.sprintEndAt) {
    if (!app._writingSprintTimer) {
      app._writingSprintTimer = setInterval(() => tickSprint(app), 1000);
    }
  } else if (app._writingSprintTimer) {
    clearInterval(app._writingSprintTimer);
    app._writingSprintTimer = 0;
  }
}

function tickSprint(app) {
  const st = getState(app);
  if (!st.sprintRunning || !st.sprintEndAt) {
    ensureTimer(app);
    return;
  }
  const rem = Math.max(0, Math.ceil((st.sprintEndAt - Date.now()) / 1000));
  st.sprintRemainingSec = rem;
  if (rem <= 0) {
    st.sprintRunning = false;
    st.sprintEndAt = null;
    ensureTimer(app);
    if (!st.sprintNotified) {
      st.sprintNotified = true;
      if (app.toast) app.toast('Focus sprint complete!');
    }
    saveState(st);
  }
  renderPill(app, currentWords(app));
  if (app._sprintPopSync) app._sprintPopSync();
}

export function renderPill(app, totalWords) {
  const st = getState(app);
  const existing = document.getElementById('st-sprint');
  if (!isActive(st)) {
    if (existing) existing.remove();
    return;
  }

  let pill = existing;
  if (!pill) {
    const wordsBtn = document.getElementById('st-words');
    const status = document.getElementById('status');
    if (!status) return;
    pill = document.createElement('button');
    pill.id = 'st-sprint';
    pill.type = 'button';
    pill.className = 'linkish st-sprint';
    pill.title = 'Writing Target & Focus Sprint — click to configure (Ctrl+Alt+Shift+Q)';
    pill.addEventListener('click', () => openWritingSprint(app));
    if (wordsBtn && wordsBtn.parentNode === status) {
      wordsBtn.insertAdjacentElement('afterend', pill);
    } else {
      status.prepend(pill);
    }
  }

  const w = typeof totalWords === 'number' ? totalWords : currentWords(app);
  const parts = [];
  let done = false;

  if (st.mode === 'session') {
    const delta = Math.max(0, w - st.baseline);
    parts.push('+' + fmtNum(delta) + ' / ' + fmtNum(st.target) + ' w');
    if (delta >= st.target) {
      done = true;
      if (!st.goalNotified) {
        st.goalNotified = true;
        saveState(st);
        if (app.toast) app.toast('Writing goal reached! (+' + fmtNum(st.target) + ' words)');
      }
    }
  } else if (st.mode === 'document') {
    parts.push(fmtNum(w) + ' / ' + fmtNum(st.target) + ' w');
    if (w >= st.target) {
      done = true;
      if (!st.goalNotified) {
        st.goalNotified = true;
        saveState(st);
        if (app.toast) app.toast('Document word target reached! (' + fmtNum(st.target) + ' words)');
      }
    }
  }

  if (st.sprintMin > 0 || st.sprintRunning || st.sprintRemainingSec > 0) {
    const rem = st.sprintRunning && st.sprintEndAt
      ? Math.max(0, Math.ceil((st.sprintEndAt - Date.now()) / 1000))
      : st.sprintRemainingSec;
    st.sprintRemainingSec = rem;
    if (rem <= 0 && st.sprintMin > 0) {
      parts.push('00:00');
      done = true;
    } else {
      parts.push((st.sprintRunning ? '' : '\u23f8 ') + fmtTime(rem));
    }
  }

  const text = parts.join(' \u00b7 ');
  if (pill.textContent !== text) pill.textContent = text;
  pill.classList.toggle('done', done);
}

export function syncWritingSprint(app, totalWords) {
  const st = getState(app);
  ensureTimer(app);
  renderPill(app, totalWords);
}

export function openWritingSprint(app) {
  if (!app) return false;
  const kept = app.caretNow ? app.caretNow() : null;
  const st = getState(app);
  const nowWords = currentWords(app);

  // Local draft values while popover is open
  let mode = st.mode;
  let target = st.target || (mode === 'document' ? 8000 : 500);

  const p = app.makePop(null, 'pop-sprint', 'Writing Target & Focus Sprint');
  if (app.pop) {
    const w = Math.min(420, window.innerWidth - 16);
    const l = Math.max(8, Math.round((window.innerWidth - w) / 2));
    app.pop.rect = { left: l, top: 82, right: l + w, bottom: 102 };
    app.pop.returnCaret = kept;
  }

  const head = document.createElement('div');
  head.className = 'ws-head';
  const title = document.createElement('div');
  title.className = 'ws-title';
  title.textContent = 'Writing Target & Focus Sprint';
  const curBadge = document.createElement('span');
  curBadge.className = 'ws-cur';
  curBadge.textContent = fmtNum(nowWords) + ' words now';
  head.append(title, curBadge);

  // --- Goal section ---
  const goalSec = document.createElement('div');
  goalSec.className = 'ws-sec';
  const goalLbl = document.createElement('div');
  goalLbl.className = 'ws-lbl';
  goalLbl.textContent = 'Word Target';

  const modeRow = document.createElement('div');
  modeRow.className = 'ws-pills';
  modeRow.setAttribute('role', 'group');
  modeRow.setAttribute('aria-label', 'Target mode');

  const modes = [
    { id: 'off', label: 'Off' },
    { id: 'session', label: 'Session Words' },
    { id: 'document', label: 'Document Target' },
  ];
  const modeBtns = new Map();

  const targetRow = document.createElement('div');
  targetRow.className = 'ws-target-row';
  const targetInp = document.createElement('input');
  targetInp.type = 'number';
  targetInp.min = '1';
  targetInp.step = '50';
  targetInp.className = 'ws-in';
  targetInp.setAttribute('aria-label', 'Target word count');
  targetInp.value = String(target);

  const presets = document.createElement('div');
  presets.className = 'ws-presets';

  const drawPresets = () => {
    presets.textContent = '';
    const list = mode === 'document' ? [1000, 3000, 8000] : [250, 500, 1000];
    for (const val of list) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ws-preset';
      b.textContent = (mode === 'session' ? '+' : '') + fmtNum(val);
      b.addEventListener('click', () => {
        target = val;
        targetInp.value = String(val);
      });
      presets.append(b);
    }
  };

  const syncModeUI = () => {
    for (const [id, b] of modeBtns) {
      b.classList.toggle('on', id === mode);
      b.setAttribute('aria-pressed', id === mode ? 'true' : 'false');
    }
    targetRow.hidden = mode === 'off';
    drawPresets();
  };

  for (const m of modes) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ws-pill';
    b.dataset.mode = m.id;
    b.textContent = m.label;
    b.addEventListener('click', () => {
      const prev = mode;
      mode = m.id;
      if (mode === 'document' && prev !== 'document' && target < 1000) {
        target = Math.max(1000, Math.ceil((nowWords + 500) / 500) * 500);
        targetInp.value = String(target);
      } else if (mode === 'session' && prev !== 'session' && target > 2000) {
        target = 500;
        targetInp.value = String(target);
      }
      syncModeUI();
      if (mode !== 'off') targetInp.focus();
    });
    modeBtns.set(m.id, b);
    modeRow.append(b);
  }

  targetInp.addEventListener('input', () => {
    const v = parseInt(targetInp.value, 10);
    if (Number.isFinite(v) && v > 0) target = v;
  });

  targetRow.append(targetInp, presets);
  goalSec.append(goalLbl, modeRow, targetRow);

  // --- Sprint section ---
  const sprintSec = document.createElement('div');
  sprintSec.className = 'ws-sec';
  const sprintLbl = document.createElement('div');
  sprintLbl.className = 'ws-lbl';
  sprintLbl.textContent = 'Focus Sprint Timer';

  const durRow = document.createElement('div');
  durRow.className = 'ws-pills';
  durRow.setAttribute('role', 'group');
  durRow.setAttribute('aria-label', 'Sprint duration');

  const durs = [0, 15, 25, 50];
  const durBtns = new Map();

  const timerRow = document.createElement('div');
  timerRow.className = 'ws-timer-row';
  const timerDisp = document.createElement('span');
  timerDisp.className = 'ws-timer-disp';

  const btnStartPause = document.createElement('button');
  btnStartPause.type = 'button';
  btnStartPause.className = 'ws-act primary';
  btnStartPause.dataset.role = 'start-pause';

  const btnReset = document.createElement('button');
  btnReset.type = 'button';
  btnReset.className = 'ws-act';
  btnReset.textContent = 'Reset';

  const syncSprintUI = () => {
    for (const [d, b] of durBtns) {
      b.classList.toggle('on', st.sprintMin === d);
      b.setAttribute('aria-pressed', st.sprintMin === d ? 'true' : 'false');
    }
    const rem = st.sprintRunning && st.sprintEndAt
      ? Math.max(0, Math.ceil((st.sprintEndAt - Date.now()) / 1000))
      : st.sprintRemainingSec;
    timerRow.hidden = st.sprintMin === 0 && !st.sprintRunning && rem === 0;
    timerDisp.textContent = fmtTime(rem);
    btnStartPause.textContent = st.sprintRunning ? 'Pause' : (rem > 0 && rem < st.sprintMin * 60 ? 'Resume' : 'Start');
  };

  for (const d of durs) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ws-pill';
    b.dataset.dur = String(d);
    b.textContent = d === 0 ? 'Off' : d + ' min';
    b.addEventListener('click', () => {
      st.sprintMin = d;
      st.sprintRunning = false;
      st.sprintEndAt = null;
      st.sprintRemainingSec = d * 60;
      st.sprintNotified = false;
      ensureTimer(app);
      saveState(st);
      renderPill(app, currentWords(app));
      syncSprintUI();
    });
    durBtns.set(d, b);
    durRow.append(b);
  }

  btnStartPause.addEventListener('click', () => {
    if (st.sprintMin === 0 && st.sprintRemainingSec === 0) return;
    if (st.sprintRunning) {
      const rem = st.sprintEndAt ? Math.max(0, Math.ceil((st.sprintEndAt - Date.now()) / 1000)) : st.sprintRemainingSec;
      st.sprintRunning = false;
      st.sprintEndAt = null;
      st.sprintRemainingSec = rem;
    } else {
      const sec = st.sprintRemainingSec > 0 ? st.sprintRemainingSec : st.sprintMin * 60;
      st.sprintRemainingSec = sec;
      st.sprintEndAt = Date.now() + sec * 1000;
      st.sprintRunning = true;
      st.sprintNotified = false;
    }
    ensureTimer(app);
    saveState(st);
    renderPill(app, currentWords(app));
    syncSprintUI();
  });

  btnReset.addEventListener('click', () => {
    st.sprintRunning = false;
    st.sprintEndAt = null;
    st.sprintRemainingSec = st.sprintMin * 60;
    st.sprintNotified = false;
    ensureTimer(app);
    saveState(st);
    renderPill(app, currentWords(app));
    syncSprintUI();
  });

  timerRow.append(timerDisp, btnStartPause, btnReset);
  sprintSec.append(sprintLbl, durRow, timerRow);

  // --- Footer ---
  const foot = document.createElement('div');
  foot.className = 'ws-foot';
  const btnClear = document.createElement('button');
  btnClear.type = 'button';
  btnClear.className = 'ws-act';
  btnClear.textContent = 'Clear';
  btnClear.addEventListener('click', () => {
    Object.assign(st, DEFAULT_STATE());
    ensureTimer(app);
    saveState(st);
    renderPill(app, currentWords(app));
    app.closePop(true);
    if (app.toast) app.toast('Writing target & sprint cleared');
  });

  const btnApply = document.createElement('button');
  btnApply.type = 'button';
  btnApply.className = 'ws-act primary';
  btnApply.setAttribute('data-default', '1');
  btnApply.textContent = 'Apply';
  btnApply.addEventListener('click', () => {
    const val = Math.max(1, parseInt(targetInp.value, 10) || target || 500);
    const prevMode = st.mode;
    st.mode = mode;
    st.target = val;
    if (mode === 'session' && prevMode !== 'session') {
      st.baseline = currentWords(app);
    }
    st.goalNotified = false;
    saveState(st);
    renderPill(app, currentWords(app));
    app.closePop(true);
    if (mode !== 'off' && app.toast) {
      app.toast(mode === 'session'
        ? 'Session goal set: +' + fmtNum(val) + ' words'
        : 'Document target set: ' + fmtNum(val) + ' words');
    }
  });

  foot.append(btnClear, btnApply);
  p.append(head, goalSec, sprintSec, foot);

  app._sprintPopSync = () => {
    if (!p.isConnected) { app._sprintPopSync = null; return; }
    syncSprintUI();
  };

  syncModeUI();
  syncSprintUI();
  app.positionPop();
  return true;
}
