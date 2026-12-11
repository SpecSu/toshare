// Pure timing/framing rules, shared by the player and its regression checks.
export const CLIP_SECONDS = 10;
export const FISH_CLIP_SECONDS = 5;
export const PUBLISH_MS = 10000;
export const smooth = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
// Zero velocity and acceleration at each end, for eased camera travel.
export const cinematicEase = k => { k = Math.max(0, Math.min(1, k)); return k * k * k * (10 + k * (-15 + 6 * k)); };
export function fitDistance(width, height, depth, aspect, fov = 42, fill = 0.68) {
  const tan = Math.tan(fov * Math.PI / 360);
  return Math.max(width / (2 * tan * Math.max(0.1, aspect) * fill), height / (2 * tan * fill), 0.8) + depth / 2 + 0.2;
}
export function clipTime(time, duration = CLIP_SECONDS) { return Math.max(0, Math.min(duration, time)); }
export function publishProgress(start, now) { return Math.max(0, Math.min(1, (now - start) / PUBLISH_MS)); }
