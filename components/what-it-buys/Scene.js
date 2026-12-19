'use client';
// 3D backdrop for the "What would it buy?" story. Beats are stacked down the y axis, one every GAP units;
// the camera follows scroll progress (a ref from Story, so scrolling never re-renders React).
// Scale: one brick = $100,000; one figure = one nurse-year. Shapes are deliberately simple for this first pass.
import { useLayoutEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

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

function Bricks({ positions, color, gradient }) {
  const ref = useRef();
  useLayoutEffect(() => {
    positions.forEach(([x, y, z], i) => place(ref.current, i, x, y, z));
    ref.current.instanceMatrix.needsUpdate = true;
  }, [positions]);
  return (
    <instancedMesh ref={ref} args={[null, null, positions.length]}>
      <boxGeometry args={[1.5, 0.36, 0.8]} />
      <meshToonMaterial color={color} gradientMap={gradient} />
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
        <TopBricks positions={top} matRef={mat} gradient={gradient} />
      </group>
    </group>
  );
}

function TopBricks({ positions, matRef, gradient }) {
  const ref = useRef();
  useLayoutEffect(() => {
    positions.forEach(([x, y, z], i) => place(ref.current, i, x, y, z));
    ref.current.instanceMatrix.needsUpdate = true;
  }, [positions]);
  return (
    <instancedMesh ref={ref} args={[null, null, positions.length]}>
      <boxGeometry args={[1.5, 0.36, 0.8]} />
      <meshToonMaterial ref={matRef} color={C.bill} gradientMap={gradient} />
    </instancedMesh>
  );
}

// Rows of nurse figures that pop up, from the middle outwards, as `progress` moves from `from` to `to`.
function Nurses({ count, cols, spacing = 1.3, progress, from, to, gradient, y = 0 }) {
  const body = useRef();
  const head = useRef();
  const pos = useMemo(() => gridLayout(count, cols, spacing), [count, cols, spacing]);
  const delay = useMemo(() => {
    const d = pos.map(([x, , z]) => Math.hypot(x, z));
    const max = Math.max(...d, 1);
    return d.map(v => v / max);
  }, [pos]);
  useLayoutEffect(() => {
    const rand = rng(count + 7);
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) head.current.setColorAt(i, c.set(SKIN[Math.floor(rand() * SKIN.length)]));
    head.current.instanceColor.needsUpdate = true;
  }, [count]);
  useFrame(() => {
    const t = clamp01((progress.current - from) / (to - from));
    for (let i = 0; i < count; i++) {
      const s = smooth(clamp01(t * 1.7 - delay[i] * 0.7));
      const [x, , z] = pos[i];
      place(body.current, i, x, 0.62 * s, z, s);
      place(head.current, i, x, 1.38 * s, z, s);
    }
    body.current.instanceMatrix.needsUpdate = true;
    head.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <group position={[0, y, 0]}>
      <instancedMesh ref={body} args={[null, null, count]}>
        <capsuleGeometry args={[0.3, 0.55, 4, 10]} />
        <meshToonMaterial color={C.nurse} gradientMap={gradient} />
      </instancedMesh>
      <instancedMesh ref={head} args={[null, null, count]}>
        <sphereGeometry args={[0.25, 14, 10]} />
        <meshToonMaterial color="#ffffff" gradientMap={gradient} />
      </instancedMesh>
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
  useFrame(() => {
    const t = span(progress.current, from, to);
    g.current.position.y = by(beat) + (1 - t) * 30;
    g.current.visible = progress.current > from;
  });
  return (
    <>
      <group ref={g} position={[-3, by(beat) + 30, -4]} visible={false}>
        <Bricks positions={positions} color={C.bill} gradient={gradient} />
      </group>
      <group position={[9, by(beat), 2]}>
        <Bricks positions={small} color={C.bonus} gradient={gradient} />
      </group>
    </>
  );
}

function Hospital({ position, scale = 1, gradient }) {
  const W = 22, H = 13, D = 8;
  const windows = useMemo(() => {
    const out = [];
    for (let fy = 0; fy < 5; fy++) for (let fx = 0; fx < 9; fx++) out.push([-W / 2 + 1.6 + fx * 2.35, 1.6 + fy * 2.3, D / 2 + 0.02]);
    return out;
  }, []);
  const wref = useRef();
  useLayoutEffect(() => {
    windows.forEach(([x, y, z], i) => place(wref.current, i, x, y, z));
    wref.current.instanceMatrix.needsUpdate = true;
  }, [windows]);
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, H / 2, 0]}>
        <boxGeometry args={[W, H, D]} />
        <meshToonMaterial color={C.building} gradientMap={gradient} />
      </mesh>
      <instancedMesh ref={wref} args={[null, null, windows.length]}>
        <boxGeometry args={[1.3, 1.3, 0.1]} />
        <meshToonMaterial color={C.window} gradientMap={gradient} />
      </instancedMesh>
      <group position={[0, H + 1.6, 0]}>
        <mesh><boxGeometry args={[2.6, 0.8, 0.5]} /><meshToonMaterial color={C.ceo} gradientMap={gradient} /></mesh>
        <mesh><boxGeometry args={[0.8, 2.6, 0.5]} /><meshToonMaterial color={C.ceo} gradientMap={gradient} /></mesh>
      </group>
    </group>
  );
}

// ---------- parallax layers ----------

// Far skyline: follows the camera at 88% speed, so it drifts slowly behind everything.
function Skyline({ gradient }) {
  const ref = useRef();
  const g = useRef();
  const blocks = useMemo(() => {
    const r = rng(9);
    return Array.from({ length: 70 }, (_, i) => ({ x: -170 + i * 5 + r() * 2, w: 3 + r() * 4, h: 6 + r() * 26 }));
  }, []);
  useLayoutEffect(() => {
    blocks.forEach((b, i) => {
      dummy.position.set(b.x, b.h / 2 - 22, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(b.w, b.h, 3);
      dummy.updateMatrix();
      ref.current.setMatrixAt(i, dummy.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
  }, [blocks]);
  useFrame(({ camera }) => { g.current.position.set(camera.position.x * 0.9, camera.position.y * 0.88, -150); });
  return (
    <group ref={g}>
      <instancedMesh ref={ref} args={[null, null, blocks.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshToonMaterial color={C.skyline} gradientMap={gradient} />
      </instancedMesh>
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
  { pos: [0, 22, 40], look: [0, 0, 0] },    // 4 staffing nurses
  { pos: [0, 11, 46], look: [0, 9, 0] },    // 5 investment pile
  { pos: [0, 8, 44], look: [0, 6, 0] },     // 6 hospital
];

function Rig({ progress }) {
  const { camera, size } = useThree();
  const want = useMemo(() => ({ pos: new THREE.Vector3(), look: new THREE.Vector3(), cur: new THREE.Vector3() }), []);
  useFrame((_, dt) => {
    const q = Math.max(0, Math.min(SHOTS.length - 1, progress.current));
    const k = Math.min(Math.floor(q), SHOTS.length - 2);
    const t = smooth(clamp01(q - k));
    const a = SHOTS[k], b = SHOTS[k + 1];
    const lerp = (u, v) => u + (v - u) * t;
    const y0 = by(k), y1 = by(k + 1);
    want.pos.set(lerp(a.pos[0], b.pos[0]), lerp(y0 + a.pos[1], y1 + b.pos[1]), lerp(a.pos[2], b.pos[2]));
    want.look.set(lerp(a.look[0], b.look[0]), lerp(y0 + a.look[1], y1 + b.look[1]), lerp(a.look[2], b.look[2]));
    // Tall, narrow screens: pull back so tall things (the tower, the big pile) still fit.
    if (camera.aspect < 1.2) {
      const m = Math.pow(1.2 / camera.aspect, 0.85);
      want.pos.sub(want.look).multiplyScalar(m).add(want.look);
    }
    // On phones the card sits low, so drop the camera and the objects land in the top third.
    if (size.width < 700) {
      const half = want.pos.distanceTo(want.look) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      want.pos.y -= half * 0.5; want.look.y -= half * 0.5;
    }
    // On wide screens the text sits on the left, so slide the view left and the objects land right of centre.
    if (size.width >= 700) {
      const dist = want.pos.distanceTo(want.look);
      const shift = dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect * 0.42;
      want.pos.x -= shift; want.look.x -= shift;
    }
    const f = 1 - Math.exp(-dt * 4);
    camera.position.lerp(want.pos, f);
    want.cur.lerp(want.look, f);
    camera.lookAt(want.cur);
  });
  return null;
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
      <Skyline gradient={gradient} />
      <Clouds gradient={gradient} />
      <FloatingBills />

      <Hospital position={[0, by(0), -6]} scale={0.8} gradient={gradient} />
      <CeoPile total={f.ceo.total} bonus={f.ceo.bonus} progress={progress} gradient={gradient} />
      <Nurses count={f.ceo.nurses} cols={10} progress={progress} from={1.5} to={2.05} y={by(2)} gradient={gradient} />
      <ExecTower pays={f.execs.pays} severanceCount={f.execs.severanceCount} progress={progress} gradient={gradient} />
      <Nurses count={f.staffing.nurses} cols={25} spacing={1.15} progress={progress} from={3.45} to={4.05} y={by(4)} gradient={gradient} />
      <BigPile total={f.investment.total} compare={f.ceo.total} progress={progress} from={4.4} to={5.0} beat={5} gradient={gradient} />
      <Hospital position={[0, by(6), -4]} gradient={gradient} />
    </>
  );
}
