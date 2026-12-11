import * as THREE from 'three';
import { displayName, RARITY_ORDER, SPECIES_BY_ID } from './fishes.js';
import { fitDistance, cinematicEase, FISH_CLIP_SECONDS } from './highlight_timeline.js';
import { drawCatchCaption } from './catch_caption.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const pose = (o) => ({ o, p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone(), visible: o.visible });
function restore(p) { p.o.position.copy(p.p); p.o.quaternion.copy(p.q); p.o.scale.copy(p.s); p.o.visible = p.visible; }
function saveTree(root) { const poses = []; root.traverse((o) => poses.push(pose(o))); return () => poses.forEach(restore); }
function saveCamera(camera) {
  const p = pose(camera), fov = camera.fov, near = camera.near, far = camera.far, aspect = camera.aspect;
  return () => { restore(p); camera.fov = fov; camera.near = near; camera.far = far; camera.aspect = aspect; camera.updateProjectionMatrix(); };
}
function saveFish(f) {
  const fields = ['t', 'ft', 'burst', 'burstCd', '_lp', '_ly', '_as', '_at', '_burstByUpdate'];
  const saved = fields.map((k) => ({ k, present: Object.hasOwn(f, k), value: f[k]?.clone ? f[k].clone() : f[k] })), undo = saveTree(f.root);
  const swim = Object.entries(f.swim || {}).filter(([, v]) => typeof v === 'number');
  const uniforms = Object.entries(f.swim?.U || {}).map(([k, u]) => [k, u.value?.clone ? u.value.clone() : u.value]);
  const reset = () => saved.forEach(({ k, present, value }) => { if (!present) delete f[k]; else if (value?.clone && f[k]?.copy) f[k].copy(value); else f[k] = value; });
  return () => {
    reset(); f.setSwimTime(f.t || 0, { mode: 'swim', burst: f.burst || 0 }); undo(); reset();
    for (const [k, v] of swim) f.swim[k] = v;
    for (const [k, v] of uniforms) { const u = f.swim.U[k]; if (v?.clone && u.value?.copy) u.value.copy(v); else u.value = v; }
  };
}

export function chooseFeaturedFish(entries) {
  const rank = (e) => {
    const rarity = e.v.rarity || SPECIES_BY_ID[e.v.sp]?.rarity || 'common';
    return (rarity === 'mythic' ? 5 : Math.max(0, RARITY_ORDER.indexOf(rarity))) * 100 + (e.v.geneTier === 'rare' ? 8 : e.v.mut ? 4 : 0);
  };
  return entries.filter((e) => e.kind === 'fish').map((e, i) => ({ e, i, rank: rank(e) }))
    .sort((a, b) => b.rank - a.rank || a.i - b.i).slice(0, 5).map(({ e }) => e);
}

// Follow the native aquarium simulation. Fish never get staged in front of
// the camera; recorded presentation frames make replay/pause deterministic.
export function tankDirector({ aq, kind, v, ownerName, canvas, infoForFish }) {
  const single = kind !== 'tank', fish = [...aq.ents.values()].filter((e) => e.kind === 'fish');
  const target = single ? fish.find((e) => e.uid === v?.uid) : null;
  if (single && !target) return null;
  const mediaElement = canvas ? document.createElement('canvas') : null;
  const mediaContext = mediaElement?.getContext('2d', { alpha: false });
  if (mediaElement) { mediaElement.className = 'hl-media'; mediaElement.setAttribute('aria-hidden', 'true'); }
  const info = single ? infoForFish?.(v) : null;
  const camera = aq.camera, savedCam = saveCamera(camera);
  const originals = fish.map((e) => ({ e, undo: saveFish(e.f) }));
  const featured = single ? [target] : chooseFeaturedFish(fish);
  const sizes = new Map(fish.map((e) => {
    const box = new THREE.Box3().setFromObject(e.f.root), sz = box.getSize(V());
    return [e, { w: Math.max(sz.x, sz.z, e.L || 0, 0.4), h: Math.max(sz.y, e.H || 0, 0.3), d: Math.max(Math.min(sz.x, sz.z), 0.25) }];
  }));
  const visibility = new Map(), excluded = new Set();
  fish.forEach((e) => e.f.root.traverse((o) => excluded.add(o)));
  for (const e of aq.ents.values()) if (e.halo) { visibility.set(e.halo, e.halo.visible); e.halo.visible = false; }
  const scenery = [];
  aq.scene?.updateMatrixWorld(true);
  aq.scene?.traverse((o) => {
    if (!o.isMesh || excluded.has(o) || !o.visible || o.material?.transparent) return;
    scenery.push({ o, box: new THREE.Box3().setFromObject(o) });
  });
  const entry = { p: camera.position.clone(), look: camera.position.clone().add(camera.getWorldDirection(V()).multiplyScalar(single ? Math.max(1, camera.position.distanceTo(target.f.root.getWorldPosition(V()))) : 9)), fov: camera.fov };
  const endEnvironment = aq.beginHighlight({ preserveView: false }), frames = [];
  const snapshot = () => fish.map((e) => ({ p: e.f.root.position.clone(), q: e.f.root.quaternion.clone(), s: e.f.root.scale.clone(), visible: e.f.root.visible, ft: e.f.t || 0 }));
  const apply = (frame) => frame.forEach((x, i) => {
    const f = fish[i].f; f.root.position.copy(x.p); f.root.quaternion.copy(x.q); f.root.scale.copy(x.s); f.root.visible = x.visible;
    f.setSwimTime(x.ft, { mode: 'swim' });
  });
  frames.push(snapshot());
  const stepTo = (time) => {
    const frame = Math.round(Math.max(0, time) * 30);
    while (frames.length <= frame) { apply(frames.at(-1)); endEnvironment.step?.(1 / 30); frames.push(snapshot()); }
    apply(frames[frame]);
  };
  const overview = { p: V(0, 0.3, 9.3), look: V(0, 0.05, -0.2), fov: 50 };
  const follow = (e, progress, direction = 1) => {
    const sz = sizes.get(e), center = e.f.root.getWorldPosition(V());
    const u = cinematicEase(progress), arc = Math.sin(Math.PI * u);
    if (single) {
      // Fish face local +X. Orbit their front hemisphere, so swimming turns
      // cannot leave the camera chasing a tail in world-space coordinates.
      const rotation = e.f.root.getWorldQuaternion(new THREE.Quaternion());
      const forward = V(1, 0, 0).applyQuaternion(rotation).setY(0).normalize();
      const side = V(-forward.z, 0, forward.x);
      const angle = Math.PI * (0.5 - u);
      const distance = fitDistance(sz.w + 0.2, sz.h + 0.2, sz.d, camera.aspect, 44, 0.82) * (1.04 - 0.12 * arc);
      const offset = forward.multiplyScalar(Math.cos(angle)).addScaledVector(side, Math.sin(angle));
      return { p: center.clone().addScaledVector(offset, distance).add(V(0, distance * (0.07 + 0.08 * arc), 0)),
        look: center.clone().add(V(0, -distance * 0.12, 0)), fov: 44 };
    }
    const distance = fitDistance(sz.w + 0.2, sz.h + 0.2, sz.d, camera.aspect, 44, single ? 0.64 : 0.72) * (1.14 - 0.14 * arc);
    const angle = direction * (-0.32 + 0.68 * u);
    return { p: center.clone().add(V(Math.sin(angle) * distance, distance * (0.07 + 0.08 * arc), Math.cos(angle) * distance)),
      look: center.clone().add(V(0, -distance * (single ? 0.12 : 0.025), 0)), fov: 44 };
  };
  const frameCamera = (a, b = a, k = 1) => {
    const travel = b.p.clone().sub(a.p), bend = Math.sin(Math.PI * k) * Math.min(0.65, travel.length() * 0.12);
    const side = V(travel.z, 0, -travel.x).normalize();
    camera.position.lerpVectors(a.p, b.p, k).addScaledVector(side, bend); camera.position.y += bend * 0.4;
    camera.lookAt(a.look.clone().lerp(b.look, k));
    camera.fov = a.fov + (b.fov - a.fov) * k; camera.near = 0.05; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  };
  const ray = new THREE.Ray(), hit = V();
  function clearSight(e) {
    if (!e) return;
    const center = e.f.root.getWorldPosition(V()), r = sizes.get(e).w * 0.25;
    for (const offset of [V(), V(-r, 0, 0), V(r, 0, 0)]) {
      const point = center.clone().add(offset), distance = point.distanceTo(camera.position);
      ray.set(camera.position, point.sub(camera.position).normalize());
      for (const { o, box } of scenery) {
        if (ray.intersectBox(box, hit) && hit.distanceTo(camera.position) < distance - Math.max(0.15, r * 0.5)) {
          if (!visibility.has(o)) visibility.set(o, o.visible);
          o.visible = false;
        }
      }
    }
  }
  const span = featured.length ? 8.4 / featured.length : 8.4;
  let closing = null;
  return {
    duration: single ? FISH_CLIP_SECONDS : 10, presentation: 'fish-video', mediaElement,
    title: single ? displayName(v) : `${ownerName}的珍藏`, featuredIds: featured.map((e) => e.uid),
    render(time) {
      const t = Math.min(single ? 5 : 10, Math.max(0, time));
      stepTo(t); aq.scene?.updateMatrixWorld(true);
      for (const [o, visible] of visibility) if (!o.isSprite) o.visible = visible;
      let subject = target;
      if (single) {
        // Side profile → front portrait → opposite profile, following the
        // fish's heading with a closer dolly and a gently rising/falling arc.
        frameCamera(entry, follow(target, t / FISH_CLIP_SECONDS), cinematicEase(t / 0.8));
      } else if (!featured.length) frameCamera(overview);
      else if (t < 8.4) {
        const i = Math.min(featured.length - 1, Math.floor(t / span)), local = t - i * span;
        subject = featured[i];
        const from = i ? follow(featured[i - 1], 1, i % 2 ? 1 : -1) : overview;
        frameCamera(from, follow(subject, local / span, i % 2 ? -1 : 1), cinematicEase(local / Math.min(0.8, span * 0.45)));
      } else {
        subject = null;
        if (!closing) {
          const current = frames[Math.round(t * 30)]; apply(frames[252]); aq.scene?.updateMatrixWorld(true);
          closing = follow(featured.at(-1), 1, (featured.length - 1) % 2 ? -1 : 1); apply(current); aq.scene?.updateMatrixWorld(true);
        }
        frameCamera(closing, overview, cinematicEase((t - 8.4) / 1.6));
      }
      clearSight(subject); if (endEnvironment.environment) endEnvironment.environment(t); else aq.highlightEnvironment(t); aq.render();
      const shown = subject?.v;
      const captionInfo = single ? info : shown
        ? { ...infoForFish?.(shown), name: displayName(shown), byline: `${ownerName}的珍藏` }
        : { name: '水族箱', details: `${fish.length} 条珍藏`, byline: `${ownerName}的珍藏` };
      if (mediaContext) {
        if (mediaElement.width !== canvas.width || mediaElement.height !== canvas.height) { mediaElement.width = canvas.width; mediaElement.height = canvas.height; }
        mediaContext.drawImage(canvas, 0, 0);
        drawCatchCaption(mediaContext, mediaElement.width, mediaElement.height, captionInfo, { bottomInset: 0.14 });
      }
      if (single) return {};
      return { chapter: captionInfo.rarity || '', title: captionInfo.name, subtitle: captionInfo.byline };
    },
    dispose() {
      endEnvironment(); originals.forEach((o) => o.undo()); visibility.forEach((visible, o) => { o.visible = visible; });
      savedCam();
      mediaElement?.remove();
    },
  };
}
