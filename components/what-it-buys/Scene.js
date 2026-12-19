'use client';
// 3D backdrop for the "What would it buy?" story. Beats are stacked down the y axis, one every GAP units;
// the camera follows scroll progress (a ref from Story, so scrolling never re-renders React).
// Scale: one bundle = $100,000; one figure = one nurse-year. Nurses, bundles, the hospital and the skyline are Blender models; other shapes are still simple.
import { Suspense, useLayoutEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const GAP = 40;
const BRICK = 100_000;
const by = i => -i * GAP;
const clamp01 = v => Math.max(0, Math.min(1, v));
const smooth = t => t * t * (3 - 2 * t);
const span = (p, a, b) => smooth(clamp01((p - a) / (b - a)));

const C = {
  bill: '#6dbb74', bonus: '#f2b233', nurse: '#0a8a84', exec: '#0b2e2b', ceo: '#c5222b',
  gold: '#e8b730', building: '#ffffff', window: '#2ee6d6', skyline: '#b7dcd6', cloud: '#ffffff',
};
const SKIN = ['#f1c9a5', '#e0ac69', '#c68642', '#8d5524', '#5c3a1e', '#ffdbac'];

// Deterministic pseudo-random so layouts don't change between renders.
function rng(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; }

function useToon() {
  return useMemo(() => {
    const tex = new THREE.DataTexture(new Uint8Array([110, 190, 255]), 3, 1, THREE.RedFormat);
    tex.minFilter = tex.magFilter = THREE.NearestFilter;
    tex.needsUpdate = true;
    return tex;
  }, []);
}

const dummy = new THREE.Object3D();
function place(mesh, i, x, y, z, s = 1, ry = 0) {
  dummy.position.set(x, y, z);
  dummy.rotation.set(0, ry, 0);
  dummy.scale.setScalar(Math.max(s, 0.0001));
  dummy.updateMatrix();
  mesh.setMatrixAt(i, dummy.matrix);
}

function stackLayout(n, cols, rows, w = 1.6, h = 0.42, d = 0.9) {
  const per = cols * rows;
  return Array.from({ length: n }, (_, i) => {
    const r = i % per;
    return [((r % cols) - (cols - 1) / 2) * w, Math.floor(i / per) * h + h / 2, (Math.floor(r / cols) - (rows - 1) / 2) * d];
  });
}

function gridLayout(n, cols, spacing) {
  const rows = Math.ceil(n / cols);
  return Array.from({ length: n }, (_, i) => [((i % cols) - (cols - 1) / 2) * spacing, 0, (Math.floor(i / cols) - (rows - 1) / 2) * spacing]);
}

// ---------- pieces ----------

// $100,000 cash bundles, modelled in Blender (art/build_bundle.py -> public/models/bundle.glb). The bills carry
// only light and dark shading, so `color` (or a material passed back through `matRef`) decides green or gold.
function useBundleParts() {
  const gltf = useLoader(GLTFLoader, '/models/bundle.glb');
  return useMemo(() => ({
    bills: gltf.scene.getObjectByName('Bundle_bills').geometry,
    band: gltf.scene.getObjectByName('Bundle_band').geometry,
  }), [gltf]);
}

function Bricks({ positions, color, gradient, matRef }) {
  const parts = useBundleParts();
  const ink = useInk();
  const refs = useRef([]);
  useLayoutEffect(() => {
    refs.current.forEach(m => {
      if (!m) return;
      positions.forEach(([x, y, z], i) => place(m, i, x, y, z));
      m.instanceMatrix.needsUpdate = true;
      m.computeBoundingSphere();
    });
  }, [positions]);
  const set = k => el => { refs.current[k] = el; };
  return (
    <>
      <instancedMesh ref={set(0)} args={[parts.bills, null, positions.length]}>
        <meshToonMaterial ref={matRef} color={color} gradientMap={gradient} vertexColors />
      </instancedMesh>
      <instancedMesh ref={set(1)} args={[parts.band, null, positions.length]}>
        <meshToonMaterial color="#ffffff" gradientMap={gradient} vertexColors />
      </instancedMesh>
      <instancedMesh ref={set(2)} args={[parts.bills, ink, positions.length]} />
    </>
  );
}

const CEO_BURST = { box: [8, [1.2, 1.9], 2.8], speed: [2, 6], up: [4, 8], size: 1 };
const BIG_BURST = { box: [13, [0, 7], 5.6], speed: [5, 15], up: [6, 17], size: 1.4 };

// Last impact, for the camera to shake. Set by a BillBurst when it goes off.
const impact = { at: -10, amp: 0 };

// A burst of loose bills that sprays out of a pile, tumbles, flutters down and settles flat. It plays in real time
// once the reader scrolls past `trigger` (impacts land just as the card settles, when scrolling stops), and resets
// when they scroll back above it, so it can play again.
function BillBurst({ count, seed, color, progress, trigger, origin, box, speed, up, size = 1, shake = 0, gradient }) {
  const ref = useRef();
  const geo = useMemo(() => new THREE.PlaneGeometry(0.62 * size, 0.29 * size).rotateX(-Math.PI / 2), [size]);
  const seeds = useMemo(() => {
    const r = rng(seed);
    return Array.from({ length: count }, () => {
      const x = (r() - 0.5) * box[0], z = (r() - 0.5) * box[2];
      const a = Math.atan2(z / box[2], x / box[0]) + (r() - 0.5) * 0.9; // outwards from the middle, give or take
      const sp = speed[0] + r() * (speed[1] - speed[0]);
      return {
        p: [x, box[1][0] + r() * (box[1][1] - box[1][0]), z],
        v: [Math.cos(a) * sp, up[0] + r() * (up[1] - up[0]), Math.sin(a) * sp],
        spin: [(r() - 0.5) * 16, (r() - 0.5) * 8, (r() - 0.5) * 16],
        ph: r() * 6.3, shade: 0.78 + r() * 0.27, delay: r() * 0.12,
      };
    });
  }, [count, seed, box, speed, up]);
  const sim = useMemo(() => seeds.map(() => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), down: false })), [seeds]);
  const run = useRef({ fired: false, t0: 0, done: false });

  const hideAll = () => {
    const m = ref.current, z = new THREE.Matrix4().makeScale(1e-4, 1e-4, 1e-4);
    for (let i = 0; i < count; i++) m.setMatrixAt(i, z);
    m.instanceMatrix.needsUpdate = true;
  };
  useLayoutEffect(() => {
    const m = ref.current, c = new THREE.Color();
    seeds.forEach((s, i) => m.setColorAt(i, c.setScalar(s.shade)));
    m.instanceColor.needsUpdate = true;
    m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 4, 0), 40);
    hideAll();
  }, [seeds]); // eslint-disable-line react-hooks/exhaustive-deps

  useFrame(({ clock }, dt) => {
    const R = run.current, p = progress.current, now = clock.getElapsedTime();
    if (R.fired && p < trigger - 0.08) { R.fired = false; hideAll(); return; }
    if (!R.fired && p >= trigger && p < trigger + 0.9) {
      R.fired = true; R.done = false; R.t0 = now;
      if (shake) { impact.at = now; impact.amp = shake; }
      seeds.forEach((s, i) => { sim[i].p.fromArray(s.p); sim[i].v.fromArray(s.v); sim[i].r.set(0, s.ph, 0); sim[i].down = false; });
    }
    if (!R.fired || R.done) return;
    const h = Math.min(dt, 1 / 30), age = now - R.t0;
    let moving = 0;
    seeds.forEach((s, i) => {
      const b = sim[i];
      if (age > s.delay && !b.down) {
        moving++;
        b.v.y = Math.max(b.v.y - 16 * h, -2.6);           // paper: falls fast, then flutters at a capped speed
        const drag = Math.exp(-1.4 * h);
        b.v.x *= drag; b.v.z *= drag;
        b.p.addScaledVector(b.v, h);
        if (b.v.y < 0) b.p.x += Math.sin(age * 5 + s.ph) * 0.9 * h; // side-to-side flutter on the way down
        b.r.x += s.spin[0] * h; b.r.y += s.spin[1] * h; b.r.z += s.spin[2] * h;
        if (b.p.y <= 0.01 + i * 0.0004 && b.v.y < 0) {     // landed: lie flat where it fell
          b.down = true; b.p.y = 0.01 + i * 0.0004; b.r.x = 0; b.r.z = 0;
        }
      }
      dummy.position.copy(b.p);
      dummy.rotation.copy(b.r);
      dummy.scale.setScalar(age > s.delay ? 1 : 1e-4);
      dummy.updateMatrix();
      ref.current.setMatrixAt(i, dummy.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
    if (!moving && age > 0.5) R.done = true;
  });

  return (
    <instancedMesh ref={ref} args={[geo, null, count]} position={origin}>
      <meshToonMaterial color={color} gradientMap={gradient} side={THREE.DoubleSide} />
    </instancedMesh>
  );
}

// The CEO's pile: base salary and other pay in green, the bonus on top lifts away and turns gold.
function CeoPile({ total, bonus, progress, gradient }) {
  const n = Math.round(total / BRICK);
  const nb = Math.round(bonus / BRICK);
  const all = useMemo(() => stackLayout(n, 5, 3), [n]);
  const base = useMemo(() => all.slice(0, n - nb), [all, n, nb]);
  const top = useMemo(() => all.slice(n - nb), [all, n, nb]);
  const lift = useRef();
  const mat = useRef();
  const green = useMemo(() => new THREE.Color(C.bill), []);
  const gold = useMemo(() => new THREE.Color(C.bonus), []);
  useFrame(() => {
    const t = span(progress.current, 0.7, 1.1);
    lift.current.position.y = t * 1.6;
    mat.current.color.copy(green).lerp(gold, t);
  });
  return (
    <group position={[0, by(1), 0]}>
      <Bricks positions={base} color={C.bill} gradient={gradient} />
      <group ref={lift}>
        <Bricks positions={top} color={C.bill} matRef={mat} gradient={gradient} />
      </group>
      <BillBurst count={90} seed={11} color={C.bonus} progress={progress} trigger={0.9} origin={[0, 0, 0]}
        box={CEO_BURST.box} speed={CEO_BURST.speed} up={CEO_BURST.up} size={CEO_BURST.size} gradient={gradient} />
    </group>
  );
}

// Rows of nurse figures that pop up, from the middle outwards, as `progress` moves from `from` to `to`.
// Nurse figures, modelled in Blender (art/build_nurse.py -> public/models/nurse.glb). The model comes in parts so
// each copy can get its own scrubs, skin and hair colour and one of four hairstyles, all in a handful of draw calls.
const NURSE_GLB = '/models/nurse.glb';
const STYLES = ['bun', 'short', 'pony', 'puff'];
const SCRUBS = ['#0a8a84', '#0a8a84', '#0a8a84', '#12a399', '#2c4a8a', '#4a7fc1', '#7a2a4a', '#3d6b5a'];
const HAIR = ['#15100d', '#15100d', '#2a1a12', '#3b2416', '#6b4226', '#8a5a2b', '#c9a66b', '#9a9a9a'];
const INK = '#17302d';

function useNurseParts() {
  const gltf = useLoader(GLTFLoader, NURSE_GLB);
  return useMemo(() => {
    const geo = n => gltf.scene.getObjectByName(n).geometry;
    return { scrubs: geo('Nurse_scrubs'), skin: geo('Nurse_skin'), trim: geo('Nurse_trim'), hair: STYLES.map(s => geo('Nurse_hair_' + s)) };
  }, [gltf]);
}

// Cartoon outline: the same shape drawn again, pushed out along its normals, inside-out, in ink.
function useInk() {
  return useMemo(() => {
    const m = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
    m.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed += normalize( normal ) * 0.022;');
    };
    m.customProgramCacheKey = () => 'nurse-ink';
    return m;
  }, []);
}

function Nurses({ count, cols, spacing = 1.3, progress, from, to, gradient, y = 0 }) {
  const parts = useNurseParts();
  const ink = useInk();
  const mats = useMemo(() => ({
    tint: new THREE.MeshToonMaterial({ color: '#ffffff', gradientMap: gradient }),
    trim: new THREE.MeshToonMaterial({ color: '#ffffff', gradientMap: gradient, vertexColors: true }),
  }), [gradient]);
  const pos = useMemo(() => gridLayout(count, cols, spacing), [count, cols, spacing]);
  const delay = useMemo(() => {
    const d = pos.map(([x, , z]) => Math.hypot(x, z));
    const max = Math.max(...d, 1);
    return d.map(v => v / max);
  }, [pos]);
  const looks = useMemo(() => {
    const r = rng(count * 31 + 5);
    const pick = a => a[Math.floor(r() * a.length)];
    return pos.map(() => ({
      style: Math.floor(r() * STYLES.length), scrub: pick(SCRUBS), skin: pick(SKIN), hair: pick(HAIR),
      yaw: (r() - 0.5) * 0.7, h: 0.93 + r() * 0.13, phase: r() * Math.PI * 2,
    }));
  }, [pos, count]);

  // One instanced mesh per part; `ids` lists which figures it draws, `color` tints them.
  const layers = useMemo(() => {
    const all = looks.map((_, i) => i);
    const byStyle = STYLES.map((_, k) => all.filter(i => looks[i].style === k));
    const solid = [
      { geo: parts.scrubs, mat: mats.tint, ids: all, color: l => l.scrub },
      { geo: parts.skin, mat: mats.tint, ids: all, color: l => l.skin },
      { geo: parts.trim, mat: mats.trim, ids: all },
      ...parts.hair.map((geo, k) => ({ geo, mat: mats.tint, ids: byStyle[k], color: l => l.hair })),
    ];
    const outline = [parts.scrubs, parts.skin, ...parts.hair].map((geo, k) => ({ geo, mat: ink, ids: k < 2 ? all : byStyle[k - 2] }));
    return [...solid, ...outline].filter(l => l.ids.length);
  }, [looks, parts, mats, ink]);

  const refs = useRef([]);
  const figure = useMemo(() => looks.map(() => new THREE.Matrix4()), [looks]);
  const radius = useMemo(() => Math.hypot(cols * spacing, Math.ceil(count / cols) * spacing) / 2 + 2, [count, cols, spacing]);

  useLayoutEffect(() => {
    const c = new THREE.Color();
    layers.forEach((l, k) => {
      const m = refs.current[k];
      if (!m) return;
      // Instances move every frame, so give culling a fixed sphere around the whole crowd.
      m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), radius);
      const hidden = new THREE.Matrix4().makeScale(1e-4, 1e-4, 1e-4);
      for (let j = 0; j < l.ids.length; j++) m.setMatrixAt(j, hidden);
      m.instanceMatrix.needsUpdate = true;
      if (l.color) {
        l.ids.forEach((id, j) => m.setColorAt(j, c.set(l.color(looks[id]))));
        m.instanceColor.needsUpdate = true;
      }
    });
  }, [layers, looks, radius]);

  const obj = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ clock }) => {
    const p = progress.current;
    if (p < from - 1.2 || p > to + 1.6) return; // off screen: leave them be
    const t = clamp01((p - from) / (to - from));
    const time = clock.getElapsedTime();
    for (let i = 0; i < looks.length; i++) {
      const L = looks[i];
      const s = smooth(clamp01(t * 1.7 - delay[i] * 0.7));
      const pop = Math.max(1e-4, s + Math.sin(s * Math.PI) * 0.18); // a little overshoot as each one appears
      const [x, , z] = pos[i];
      obj.position.set(x, 0, z);
      obj.rotation.set(0, L.yaw + Math.sin(time * 1.3 + L.phase) * 0.05 * s, 0);
      obj.scale.set(pop, pop * L.h, pop);
      obj.updateMatrix();
      figure[i].copy(obj.matrix);
    }
    layers.forEach((l, k) => {
      const m = refs.current[k];
      if (!m) return;
      for (let j = 0; j < l.ids.length; j++) m.setMatrixAt(j, figure[l.ids[j]]);
      m.instanceMatrix.needsUpdate = true;
    });
  });

  return (
    <group position={[0, y, 0]}>
      {layers.map((l, k) => (
        <instancedMesh key={k} ref={el => { refs.current[k] = el; }} args={[l.geo, l.mat, l.ids.length]} />
      ))}
    </group>
  );
}

// One slab per executive, height proportional to pay, dropping into a tower. The CEO's slab is red.
function ExecTower({ pays, severanceCount, progress, gradient }) {
  const slabs = useMemo(() => {
    let y = 0;
    return pays.map((pay, i) => {
      const h = (pay / 1e6) * 0.42;
      const s = { y: y + h / 2, h, i };
      y += h + 0.06;
      return s;
    });
  }, [pays]);
  const refs = useRef([]);
  useFrame(() => {
    const t = clamp01((progress.current - 2.35) / 0.6);
    slabs.forEach((s, i) => {
      const k = smooth(clamp01(t * 1.8 - (i / slabs.length) * 0.8));
      const m = refs.current[i];
      if (m) { m.position.y = s.y + (1 - k) * 25; m.visible = k > 0.001; }
    });
  });
  return (
    <group position={[0, by(3), 0]}>
      {slabs.map((s, i) => (
        <mesh key={i} ref={el => { refs.current[i] = el; }} position={[0, s.y, 0]}>
          <boxGeometry args={[3.2, s.h, 3.2]} />
          <meshToonMaterial color={i === 0 ? C.ceo : C.exec} gradientMap={gradient} />
        </mesh>
      ))}
      <Parachutes count={severanceCount} top={slabs.length ? slabs[slabs.length - 1].y + 6 : 20} gradient={gradient} />
    </group>
  );
}

function Parachutes({ count, top, gradient }) {
  const refs = useRef([]);
  const seeds = useMemo(() => {
    const r = rng(42);
    return Array.from({ length: count }, (_, i) => ({ x: (i % 2 ? 1 : -1) * (4 + r() * 4), z: -2 + r() * 4, off: r() * 20, sway: r() * 6 }));
  }, [count]);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    seeds.forEach((s, i) => {
      const g = refs.current[i];
      if (!g) return;
      g.position.set(s.x + Math.sin(t * 0.7 + s.sway) * 0.8, top - ((t * 1.3 + s.off) % (top + 4)), s.z);
      g.rotation.z = Math.sin(t * 0.9 + s.sway) * 0.15;
    });
  });
  return seeds.map((_, i) => (
    <group key={i} ref={el => { refs.current[i] = el; }}>
      <mesh position={[0, 1.4, 0]}>
        <sphereGeometry args={[1.1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshToonMaterial color={C.gold} gradientMap={gradient} side={THREE.DoubleSide} />
      </mesh>
      <mesh>
        <boxGeometry args={[0.7, 0.5, 0.3]} />
        <meshToonMaterial color={C.bill} gradientMap={gradient} />
      </mesh>
    </group>
  ));
}

// A pile of bricks that lowers into view from above, with the CEO's pile beside it for scale.
function BigPile({ total, compare, progress, from, to, beat, gradient }) {
  const n = Math.round(total / BRICK);
  const positions = useMemo(() => stackLayout(n, 8, 6), [n]);
  const small = useMemo(() => stackLayout(Math.round(compare / BRICK), 5, 3), [compare]);
  const g = useRef();
  const ceo = useRef();
  const landed = useRef(-1);
  useFrame(({ clock }) => {
    const p = progress.current, now = clock.getElapsedTime();
    const t = span(p, from, to);
    g.current.position.y = by(beat) + (1 - t) * 30;
    g.current.visible = p > from;
    // Squash and wobble back when it hits the ground.
    if (p >= to && landed.current < 0) landed.current = now;
    if (p < to - 0.05) landed.current = -1;
    const age = landed.current < 0 ? 99 : now - landed.current;
    const sq = 0.13 * Math.exp(-5 * age) * Math.cos(13 * age);
    g.current.scale.set(1 + sq * 0.4, 1 - sq, 1 + sq * 0.4);
    // The CEO's pile grows in with the big one, so it can't be seen from the scene above.
    const k = span(p, from - 0.1, from + 0.3);
    ceo.current.scale.setScalar(Math.max(k, 1e-4));
    ceo.current.visible = k > 0.001;
  });
  return (
    <>
      <group ref={g} position={[-3, by(beat) + 30, -4]} visible={false}>
        <Bricks positions={positions} color={C.bill} gradient={gradient} />
      </group>
      <BillBurst count={420} seed={23} color={C.bill} progress={progress} trigger={to} origin={[-3, by(beat), -4]}
        box={BIG_BURST.box} speed={BIG_BURST.speed} up={BIG_BURST.up} size={BIG_BURST.size} shake={0.45} gradient={gradient} />
      <group ref={ceo} position={[9, by(beat), 2]} visible={false}>
        <Bricks positions={small} color={C.bonus} gradient={gradient} />
      </group>
    </>
  );
}

// The hospital, modelled in Blender (art/build_hospital.py -> public/models/hospital.glb). Its colours are baked
// into the model; the outline is a slightly larger inside-out copy, drawn in ink.
function Hospital({ position, scale = 1, gradient }) {
  const gltf = useLoader(GLTFLoader, '/models/hospital.glb');
  const geo = useMemo(() => ({
    body: gltf.scene.getObjectByName('Hospital').geometry,
    ink: gltf.scene.getObjectByName('Hospital_ink').geometry,
  }), [gltf]);
  return (
    <group position={position} scale={scale}>
      <mesh geometry={geo.body}>
        <meshToonMaterial color="#ffffff" vertexColors gradientMap={gradient} />
      </mesh>
      <mesh geometry={geo.ink}>
        <meshBasicMaterial color={INK} />
      </mesh>
    </group>
  );
}

// ---------- parallax layers ----------

// Far skyline: follows the camera at 88% speed, so it drifts slowly behind everything.
// The distant city, modelled in Blender (art/build_skyline.py -> public/models/skyline.glb): a near row with a
// domed capitol, a gold lift bridge and a pyramid-topped tower, and a paler row behind that drifts more slowly.
// Colours are baked in; the file carries no normals, so it is drawn flat-shaded.
function Skyline({ gradient }) {
  const gltf = useLoader(GLTFLoader, '/models/skyline.glb');
  const geo = useMemo(() => ({
    near: gltf.scene.getObjectByName('Skyline_near').geometry,
    far: gltf.scene.getObjectByName('Skyline_far').geometry,
  }), [gltf]);
  const g = useRef();
  const back = useRef();
  useFrame(({ camera }) => {
    g.current.position.set(camera.position.x * 0.9, camera.position.y * 0.88, -150);
    back.current.position.set(camera.position.x * 0.05, -24, -40);   // slower than the near row
  });
  return (
    <group ref={g}>
      <mesh geometry={geo.near} position={[0, -22, 0]} scale={0.8}>
        <meshToonMaterial color="#ffffff" vertexColors flatShading gradientMap={gradient} />
      </mesh>
      <mesh ref={back} geometry={geo.far} scale={[1.1, 0.85, 1]}>
        <meshToonMaterial color="#ffffff" vertexColors flatShading gradientMap={gradient} />
      </mesh>
    </group>
  );
}

// Clouds: middle layer, 60% of camera speed.
function Clouds({ gradient }) {
  const g = useRef();
  const puffs = useMemo(() => {
    const r = rng(3);
    return Array.from({ length: 16 }, () => ({ x: -70 + r() * 140, y: -60 + r() * 120, s: 2 + r() * 3 }));
  }, []);
  useFrame(({ camera }) => { g.current.position.set(camera.position.x * 0.7, camera.position.y * 0.6, -70); });
  return (
    <group ref={g}>
      {puffs.map((p, i) => (
        <mesh key={i} position={[p.x, p.y, 0]} scale={[p.s * 2.2, p.s, p.s]}>
          <sphereGeometry args={[1, 16, 10]} />
          <meshBasicMaterial color={C.cloud} transparent opacity={0.7} fog={false} />
        </mesh>
      ))}
    </group>
  );
}

// Loose bills near the camera: they move faster than the scroll, which sells the depth.
function FloatingBills() {
  const ref = useRef();
  const N = 34;
  const seeds = useMemo(() => {
    const r = rng(77);
    return Array.from({ length: N }, () => ({ x: -16 + r() * 32, z: 2 + r() * 9, off: r() * 50, spin: 0.3 + r() * 1.2, ph: r() * 6 }));
  }, []);
  useFrame(({ camera, clock }) => {
    const t = clock.getElapsedTime();
    seeds.forEach((s, i) => {
      const rel = (((s.off - camera.position.y * 0.6 + t * 0.6) % 50) + 50) % 50 - 25;
      dummy.position.set(camera.position.x + s.x, camera.position.y - rel, camera.position.z - 16 + s.z);
      dummy.rotation.set(Math.sin(t * s.spin + s.ph) * 1.2, t * s.spin, Math.cos(t * s.spin * 0.7 + s.ph) * 0.6);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      ref.current.setMatrixAt(i, dummy.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[null, null, N]}>
      <planeGeometry args={[0.9, 0.42]} />
      <meshBasicMaterial color={C.bill} side={THREE.DoubleSide} transparent opacity={0.8} />
    </instancedMesh>
  );
}

// ---------- camera ----------

// Where the camera sits for each beat: [x, y, z] relative to the beat, and what it looks at.
const SHOTS = [
  { pos: [0, 6, 34], look: [0, 8, 0] },     // 0 intro: the hospital
  { pos: [0, 3.5, 17], look: [0, 2, 0] },   // 1 CEO pile
  { pos: [0, 7, 17], look: [0, 0.5, 0] },   // 2 nurses
  { pos: [0, 14, 46], look: [0, 13, 0] },   // 3 exec tower
  { pos: [0, 27, 38], look: [0, 0, -3] },   // 4 staffing nurses (reached by the fly-through below)
  { pos: [0, 11, 46], look: [0, 9, 0] },    // 5 investment pile
  { pos: [0, 8, 44], look: [0, 6, 0] },     // 6 hospital
];

// Between the tower (3) and the staffing crowd (4) the camera doesn't just glide: it swoops down to eye level,
// flies along an aisle through the 624 nurses, then cranes up and back to show the whole field.
// Positions are relative to beat 4's ground. Columns sit every 1.15 units with one at x = 0, so x = 0.575 is an aisle.
const AISLE = 0.575;
const FLY = { drop: 0.28, through: 0.62 }; // fractions of the 3 -> 4 scroll
const lerp3 = (out, a, b, t) => out.set(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);

function flyThrough(u, pos, look) {
  const tower = SHOTS[3], end = SHOTS[4];
  const towerPos = [tower.pos[0], tower.pos[1] + GAP, tower.pos[2]], towerLook = [tower.look[0], tower.look[1] + GAP, tower.look[2]];
  const enter = [AISLE, 1.5, 20], exit = [AISLE, 1.45, -6];
  if (u < FLY.drop) {
    const t = smooth(u / FLY.drop);
    lerp3(pos, towerPos, enter, t);
    lerp3(look, towerLook, [AISLE, 1.3, 0], t);
  } else if (u < FLY.through) {
    const v = (u - FLY.drop) / (FLY.through - FLY.drop);
    lerp3(pos, enter, exit, v);
    pos.x += Math.sin(v * Math.PI * 2) * 0.1; // a slight weave down the aisle
    look.set(pos.x, 1.2, pos.z - 10);
  } else {
    const t = smooth((u - FLY.through) / (1 - FLY.through));
    // Crane: rise quickly, pull back more slowly, so the field opens up beneath.
    pos.set(exit[0] + (end.pos[0] - exit[0]) * t, exit[1] + (end.pos[1] - exit[1]) * Math.sqrt(t), exit[2] + (end.pos[2] - exit[2]) * t * t);
    lerp3(look, [AISLE, 1.2, exit[2] - 10], end.look, t);
  }
  pos.y += by(4); look.y += by(4);
}

function Rig({ progress }) {
  const { camera, size } = useThree();
  const want = useMemo(() => ({ pos: new THREE.Vector3(), look: new THREE.Vector3(), cur: new THREE.Vector3(), shake: new THREE.Vector3() }), []);
  useFrame(({ clock }, dt) => {
    camera.position.sub(want.shake); // undo last frame's shake before following
    const q = Math.max(0, Math.min(SHOTS.length - 1, progress.current));
    const k = Math.min(Math.floor(q), SHOTS.length - 2);
    if (k === 3) {
      flyThrough(q - 3, want.pos, want.look);
    } else {
      const t = smooth(clamp01(q - k));
      const a = SHOTS[k], b = SHOTS[k + 1];
      const lerp = (u, v) => u + (v - u) * t;
      const y0 = by(k), y1 = by(k + 1);
      want.pos.set(lerp(a.pos[0], b.pos[0]), lerp(y0 + a.pos[1], y1 + b.pos[1]), lerp(a.pos[2], b.pos[2]));
      want.look.set(lerp(a.look[0], b.look[0]), lerp(y0 + a.look[1], y1 + b.look[1]), lerp(a.look[2], b.look[2]));
    }
    // The framing tweaks below would steer the camera into the crowd, so they fade out while it is in there.
    const w = 1 - span(q, 3.12, 3.28) * (1 - span(q, 3.7, 3.95));
    // Tall, narrow screens: pull back so tall things (the tower, the big pile) still fit.
    if (camera.aspect < 1.2) {
      const m = 1 + (Math.pow(1.2 / camera.aspect, 0.85) - 1) * w;
      want.pos.sub(want.look).multiplyScalar(m).add(want.look);
    }
    // On phones the card sits low, so drop the camera and the objects land in the top third.
    if (size.width < 700) {
      const half = want.pos.distanceTo(want.look) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      // Not on the opening screen, where the site header covers the top of the page.
      const drop = half * 0.5 * w * span(q, 0.3, 0.9);
      want.pos.y -= drop; want.look.y -= drop;
    }
    // On wide screens the text sits on the left, so slide the view left and the objects land right of centre.
    if (size.width >= 700) {
      const dist = want.pos.distanceTo(want.look);
      const shift = dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect * 0.42 * w;
      want.pos.x -= shift; want.look.x -= shift;
    }
    // Follow a little more tightly inside the crowd so the camera doesn't cut corners through anyone.
    const f = 1 - Math.exp(-dt * (w < 0.5 ? 8 : 4));
    camera.position.lerp(want.pos, f);
    want.cur.lerp(want.look, f);
    // A short, fading shake after an impact.
    const since = clock.getElapsedTime() - impact.at;
    const amp = since < 0.5 ? impact.amp * (1 - since / 0.5) ** 2 : 0;
    want.shake.set(Math.sin(since * 61) * amp, Math.sin(since * 47 + 1) * amp, 0);
    camera.position.add(want.shake);
    camera.lookAt(want.cur);
  });
  return null;
}

// Keeps something hidden until the reader scrolls near it, so it can't be glimpsed from an earlier scene.
function ShowAfter({ progress, at, children }) {
  const g = useRef();
  useFrame(() => { g.current.visible = progress.current > at; });
  return <group ref={g} visible={false}>{children}</group>;
}

// ---------- scene ----------

export default function Scene({ progress, f }) {
  return (
    <div className="wib-canvas" aria-hidden="true">
      <Canvas dpr={[1, 1.5]} camera={{ fov: 50, position: [0, 6, 34], near: 0.1, far: 600 }} gl={{ antialias: true, alpha: true }}>
        <World progress={progress} f={f} />
      </Canvas>
    </div>
  );
}

function World({ progress, f }) {
  const gradient = useToon();
  return (
    <>
      <fog attach="fog" args={['#e6f3f1', 70, 260]} />
      <ambientLight intensity={0.9} />
      <directionalLight position={[8, 20, 12]} intensity={1.6} />
      <Rig progress={progress} />
      <Suspense fallback={null}>
        <Skyline gradient={gradient} />
      </Suspense>
      <Clouds gradient={gradient} />
      <FloatingBills />

      <Suspense fallback={null}>
        <Hospital position={[0, by(0), -6]} scale={0.8} gradient={gradient} />
      </Suspense>
      <Suspense fallback={null}>
        <CeoPile total={f.ceo.total} bonus={f.ceo.bonus} progress={progress} gradient={gradient} />
      </Suspense>
      <ExecTower pays={f.execs.pays} severanceCount={f.execs.severanceCount} progress={progress} gradient={gradient} />
      <Suspense fallback={null}>
        <Nurses count={f.ceo.nurses} cols={10} progress={progress} from={1.5} to={2.05} y={by(2)} gradient={gradient} />
        <Nurses count={f.staffing.nurses} cols={25} spacing={1.15} progress={progress} from={3.02} to={3.3} y={by(4)} gradient={gradient} />
      </Suspense>
      <Suspense fallback={null}>
        <BigPile total={f.investment.total} compare={f.ceo.total} progress={progress} from={4.3} to={4.86} beat={5} gradient={gradient} />
      </Suspense>
      <ShowAfter progress={progress} at={4.5}>
        <Suspense fallback={null}>
          <Hospital position={[0, by(6), -4]} gradient={gradient} />
        </Suspense>
      </ShowAfter>
    </>
  );
}
