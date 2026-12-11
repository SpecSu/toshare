import { CLIP_SECONDS, clipTime, publishProgress } from './highlight_timeline.js';

// One player for native aquarium rendering and the original recorded catch.
// Playback never runs reward events or writes to the player's inventory.
export function createHighlights({ app, toast, onEnter, onLeave }) {
  const el = document.createElement('section');
  el.id = 'highlightPlayer'; el.hidden = true;
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', '高光回放');
  el.innerHTML = `<div class="hl-top"><button class="hl-round" data-hl="close" aria-label="关闭高光回放">×</button><span>高光回放 <i data-hl="duration">10s</i></span><button class="hl-publish" data-hl="publish">发布作品</button></div>
    <div class="hl-caption"><span data-hl="chapter"></span><h2 data-hl="title"></h2><p data-hl="subtitle"></p></div>
    <div class="hl-bottom"><div class="hl-controls"><button data-hl="play" aria-label="暂停回放">暂停</button><span data-hl="time">00:00 / 00:10</span><button data-hl="restart">重播</button></div><div class="hl-track" role="progressbar" aria-label="回放进度" aria-valuemin="0" aria-valuemax="10"><i data-hl="progress"></i></div></div>
    <div class="hl-loading" hidden><div class="hl-loading-card" role="status" aria-live="polite"><div class="hl-spinner"></div><h3>正在发布作品</h3><p>把这一刻，好好保存</p><div class="hl-track"><i data-hl="upload"></i></div><b data-hl="percent">0%</b></div></div>`;
  app.append(el);
  const $ = (id) => el.querySelector(`[data-hl="${id}"]`);
  const progress = el.querySelector('[role="progressbar"]'), loading = el.querySelector('.hl-loading');
  let driver = null, t = 0, duration = CLIP_SECONDS, playing = false, publishing = false, publishStart = 0, last = 0, drawAt = -Infinity, focus, detailBefore;
  const formatTime = (seconds) => `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${Math.floor(seconds % 60).toString().padStart(2, '0')}`;
  function close() {
    if (!driver || publishing) return;
    const old = driver; driver = null;
    try { old.dispose(); } finally {
      old.mediaElement?.remove();
      if (old.detailElement) {
        if (detailBefore == null) old.detailElement.removeAttribute('data-hl-detail');
        else old.detailElement.setAttribute('data-hl-detail', detailBefore);
      }
      el.hidden = true; app.classList.remove('highlight-playing');
      for (const [node, inert] of inertBefore) node.inert = inert;
      inertBefore.length = 0; onLeave?.(); focus?.focus({ preventScroll: true });
    }
  }
  const inertBefore = [];
  function paint(now, force = false) {
    if (!driver || (!force && now - drawAt < 1000 / 30)) return;
    drawAt = now;
    el.classList.toggle('is-playing', playing && t < duration);
    driver.setPlayback?.(t, playing);
    const caption = driver.render(t) || {};
    driver.detailElement?.setAttribute('data-hl-detail', caption.showDetails ? 'visible' : 'hidden');
    $('chapter').textContent = caption.chapter || '';
    $('title').textContent = caption.title || driver.title;
    $('subtitle').textContent = caption.subtitle || '';
    $('time').textContent = `${formatTime(t)} / ${formatTime(duration)}`;
    $('progress').style.transform = `scaleX(${t / duration})`;
    progress.setAttribute('aria-valuenow', t.toFixed(1));
    $('play').textContent = t >= duration ? '再看一次' : playing ? '暂停' : '继续';
    $('play').setAttribute('aria-label', t >= duration ? '重新播放回放' : playing ? '暂停回放' : '继续回放');
  }
  function restart() { if (publishing) return; t = 0; playing = true; last = performance.now(); paint(last, true); }
  $('close').onclick = close; $('restart').onclick = restart;
  $('play').onclick = () => { if (t >= duration) restart(); else { playing = !playing; last = performance.now(); paint(last, true); } };
  $('publish').onclick = () => {
    if (!driver || publishing) return;
    playing = false; publishing = true; publishStart = performance.now(); loading.hidden = false;
    paint(publishStart, true);
    $('upload').style.transform = 'scaleX(0)'; $('percent').textContent = '0%';
    for (const b of el.querySelectorAll('button')) b.disabled = true;
  };
  document.addEventListener('visibilitychange', () => {
    last = performance.now();
    if (driver && document.hidden && !publishing) { playing = false; paint(last, true); }
  });
  window.addEventListener('resize', () => { if (driver && !publishing) paint(performance.now(), true); });
  // Capture before the game's Space / WASD handlers. Tab stays inside the player.
  window.addEventListener('keydown', (ev) => {
    if (!driver) return;
    ev.stopImmediatePropagation();
    if (ev.code === 'Escape') { ev.preventDefault(); close(); }
    if (ev.code === 'Space') { ev.preventDefault(); if (!publishing) $('play').click(); }
    if (ev.code === 'Tab') {
      const buttons = [...el.querySelectorAll('button:not(:disabled)')];
      if (!buttons.length) { ev.preventDefault(); return; }
      const index = buttons.indexOf(document.activeElement);
      if (ev.shiftKey && index <= 0) { ev.preventDefault(); buttons.at(-1).focus(); }
      else if (!ev.shiftKey && (index === buttons.length - 1 || index < 0)) { ev.preventDefault(); buttons[0].focus(); }
    }
  }, true);
  window.addEventListener('keyup', (ev) => { if (driver) ev.stopImmediatePropagation(); }, true);
  return {
    get active() { return !!driver; },
    get state() { return { time: t, playing, publishing, duration }; },
    open(createDriver) {
      if (driver) return false;
      focus = document.activeElement;
      driver = createDriver(); if (!driver) return false;
      duration = Number.isFinite(driver.duration) && driver.duration > 0 ? driver.duration : CLIP_SECONDS;
      detailBefore = driver.detailElement?.getAttribute('data-hl-detail');
      if (driver.mediaElement) app.insertBefore(driver.mediaElement, el);
      el.dataset.presentation = driver.presentation || 'story';
      $('duration').textContent = duration < 60 ? `${Math.ceil(duration)}s` : formatTime(duration); progress.setAttribute('aria-valuemax', String(duration));
      onEnter?.();
      // sheet/modal may already be app children. Save their original inert
      // state only once, otherwise a second entry remembers our own lock.
      for (const node of new Set([...app.children, document.getElementById('sheet'), document.getElementById('modal')])) {
        if (node && node !== el && node !== driver.mediaElement && node.id !== 'c') { inertBefore.push([node, node.inert]); node.inert = true; }
      }
      app.classList.add('highlight-playing'); el.hidden = false; loading.hidden = true;
      // The app is a fixed viewport. A focused/offscreen entry must not carry
      // its ancestor's scroll offset into the full-screen video player.
      app.scrollTop = 0; app.scrollLeft = 0;
      for (const b of el.querySelectorAll('button')) b.disabled = false;
      publishing = false; t = 0; playing = true; last = performance.now(); drawAt = -Infinity;
      paint(last, true); $('close').focus({ preventScroll: true }); return true;
    },
    tick() {
      if (!driver) return;
      const now = performance.now(), dt = Math.max(0, (now - last) / 1000); last = now;
      if (publishing) {
        const p = publishProgress(publishStart, now);
        $('upload').style.transform = `scaleX(${p})`; $('percent').textContent = `${Math.floor(p * 100)}%`;
        if (p >= 1) { publishing = false; close(); toast('作品发布成功'); }
        return;
      }
      if (playing && !document.hidden) {
        t = clipTime(t + dt, duration); if (t >= duration) playing = false;
        paint(now, t >= duration);
      }
    },
    close,
  };
}
