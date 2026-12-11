import { drawCatchCaption } from './catch_caption.js';

// Record the final game canvas, after both the boat and underwater view render.
// Keep the most recent attempt only; replay never runs gameplay/reward events.
const ACTIVE = new Set(['charge', 'cast', 'float', 'bite', 'hookset', 'fight', 'land']);
export function createCatchRecorder({ canvas, getCatchInfo = () => null, now = () => performance.now() }) {
  let take = null, previous = 'idle';
  const supported = !!(canvas.captureStream && globalThis.MediaRecorder);
  function discard() {
    const old = take; take = null;
    if (!old) return;
    old.cancelled = true;
    clearTimeout(old.timer);
    if (old.recorder.state !== 'inactive') old.recorder.stop();
    old.stream.getTracks().forEach((track) => track.stop());
    if (old.url) URL.revokeObjectURL(old.url);
    old.resolve(null);
  }
  function start() {
    discard();
    if (!supported) return;
    let stream;
    try {
      const output = document.createElement('canvas');
      output.width = canvas.width; output.height = canvas.height;
      const context = output.getContext('2d', { alpha: false });
      if (!context) return;
      stream = output.captureStream(0);
      let track = stream.getVideoTracks()[0];
      // Older engines lack manual frame submission.
      if (!track.requestFrame) {
        stream.getTracks().forEach((x) => x.stop());
        stream = output.captureStream(30); track = stream.getVideoTracks()[0];
      }
      const mimeType = ['video/webm;codecs=vp8', 'video/mp4', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m));
      const recorder = new MediaRecorder(stream, { ...(mimeType ? { mimeType } : {}), videoBitsPerSecond: 5000000 });
      const current = { recorder, stream, track, output, context, start: now(), lastFrame: -Infinity, caughtAt: null, fish: null, info: null, chunks: [], url: null, cancelled: false };
      current.ready = new Promise((resolve) => { current.resolve = resolve; });
      take = current;
      recorder.ondataavailable = (ev) => { if (!current.cancelled && ev.data.size) current.chunks.push(ev.data); };
      recorder.onerror = () => { if (take === current) discard(); };
      recorder.onstop = () => {
        stream.getTracks().forEach((x) => x.stop());
        if (current.cancelled || current.caughtAt == null || !current.chunks.length) { current.resolve(null); return; }
        const blob = new Blob(current.chunks, { type: recorder.mimeType || mimeType });
        current.chunks = [];
        current.url = URL.createObjectURL(blob);
        current.resolve({ url: current.url, caughtAt: current.caughtAt, sourceDuration: current.sourceDuration, duration: current.caughtAt + 5 });
      };
      recorder.start(1000);
    } catch {
      stream?.getTracks().forEach((x) => x.stop());
      if (take) discard();
    }
  }
  function stop(current) {
    if (current.stopping || current.recorder.state === 'inactive') return;
    current.stopping = true;
    current.sourceDuration = (now() - current.start) / 1000;
    // Let the final submitted canvas frame reach the encoder before closing it.
    current.timer = setTimeout(() => {
      if (!current.cancelled && current.recorder.state !== 'inactive') current.recorder.stop();
    }, 60);
  }
  return {
    get supported() { return supported; },
    capture(player) {
      // The render loop starts before the async character loader completes.
      if (!player) return;
      const state = player.state;
      if ((state === 'charge' || state === 'cast') && !ACTIVE.has(previous)) start();
      previous = state;
      const current = take;
      if (!current || current.stopping || current.recorder.state === 'inactive') return;
      if (!ACTIVE.has(state) && state !== 'hold') { discard(); return; }
      const time = now();
      if (state === 'hold' && current.caughtAt == null) {
        current.caughtAt = (time - current.start) / 1000; current.fish = player.fish;
        current.info = getCatchInfo(player);
      }
      if (time - current.lastFrame >= 1000 / 30) {
        const { context, output } = current;
        // The original game canvas stays untouched; only the encoded video
        // receives the catch details during its final five seconds.
        context.drawImage(canvas, 0, 0, output.width, output.height);
        if (current.caughtAt != null) drawCatchCaption(context, output.width, output.height, current.info);
        current.track.requestFrame?.(); current.lastFrame = time;
      }
      // Include the real camera settling into the catch view and five seconds
      // of the actual held-fish animation, rather than freezing an early frame.
      if (current.caughtAt != null && time - current.start >= current.caughtAt * 1000 + 5000) stop(current);
    },
    async finish(player) {
      if (!take || player.state !== 'hold' || take.fish !== player.fish || take.caughtAt == null) return null;
      return take.ready;
    },
    dispose: discard,
  };
}

export async function createCatchReplay(clip) {
  const video = document.createElement('video');
  video.className = 'hl-media'; video.muted = true; video.playsInline = true; video.preload = 'auto';
  video.setAttribute('aria-hidden', 'true');
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => finish(new Error('回放加载失败')), 10000);
    function finish(error) {
      clearTimeout(timeout); video.onloadeddata = video.onerror = null;
      if (error) { video.removeAttribute('src'); video.load(); reject(error); } else resolve();
    }
    video.onloadeddata = () => finish(); video.onerror = () => finish(new Error('回放加载失败'));
    video.src = clip.url;
    video.load();
  });
  let last = -1;
  return {
    title: '鱼获回放', presentation: 'catch', duration: clip.duration, mediaElement: video,
    setPlayback(time, playing) {
      const sourceEnd = Math.max(0, Math.min(clip.sourceDuration, Number.isFinite(video.duration) ? video.duration : Infinity) - 0.04);
      const wanted = Math.min(time, sourceEnd);
      if (time < last || (!video.seeking && Math.abs(video.currentTime - wanted) > 0.3)) video.currentTime = wanted;
      if (playing && time < sourceEnd) { if (video.paused) video.play().catch(() => {}); }
      else video.pause();
      last = time;
    },
    render() { return {}; },
    dispose() { video.pause(); video.remove(); video.removeAttribute('src'); video.load(); },
  };
}
