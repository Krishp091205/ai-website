"use client";

/* eslint-disable react-hooks/immutability -- per-frame animation */

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { PROPS } from "../level";
import { boss, live, set as rhythm } from "../live";
import { MOTION_PREF, nextStation, useGame } from "../store";
import { fists } from "./people";
import { isReal, pigment } from "./real";
import { INK, TOON, ZONE_TOON } from "./toon";

const N = 90;
const COLS = [TOON.gold, TOON.orange, TOON.coral, TOON.teal, TOON.lilac, TOON.cream];

/** One pool of paper chips: a pinch on a perfect rep, a storm at the end. */
function Chips() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const bits = useMemo(
    () => Array.from({ length: N }, () => ({ p: new THREE.Vector3(0, -9, 0), v: new THREE.Vector3(), r: new THREE.Euler(), life: 0, s: 1 })),
    []
  );
  const seen = useRef({ marks: 0, done: false, head: 0 });
  const o = useMemo(() => new THREE.Object3D(), []);
  useFrame((_, raw) => {
    const m = ref.current;
    if (!m) return;
    const dt = Math.min(raw, 0.05);
    if (!m.instanceColor) {
      const c = new THREE.Color();
      bits.forEach((_b, i) => m.setColorAt(i, c.set(COLS[i % COLS.length])));
    }
    const w = useGame.getState().workout;
    const s = seen.current;
    const burst = (n: number, up: number, wide: number) => {
      if (MOTION_PREF) return;
      for (let i = 0; i < n; i++) {
        const b = bits[s.head++ % N];
        const a = Math.random() * 6.28;
        const q = Math.random();
        b.p.set(live.x + Math.cos(a) * 0.3, live.y + 0.5 + q, live.z + Math.sin(a) * 0.3);
        b.v.set(Math.cos(a) * wide * (0.4 + q), up * (0.5 + Math.random()), Math.sin(a) * wide * (0.4 + q));
        b.life = 1.3 + Math.random() * 0.9;
        b.s = 0.7 + Math.random() * 0.9;
      }
    };
    const marks = w?.marks.length ?? 0;
    if (marks > s.marks && w!.marks[marks - 1] === "perfect") burst(9, 3.2, 2.2);
    s.marks = marks;
    const show = useGame.getState().boss;
    const done = (!!w?.result && w.result.grade !== "C") || (!!show && boss.phase === "win");
    if (done && !s.done) burst(N, 6.5, 3.4);
    // keep it raining for the champion
    if (show && boss.phase === "win" && boss.t < 7) burst(2, 7.5, 4.5);
    s.done = done;
    bits.forEach((b, i) => {
      if (b.life > 0) {
        b.life -= dt;
        b.v.y -= 7.5 * dt;
        b.v.multiplyScalar(Math.exp(-dt * 1.3));
        b.p.addScaledVector(b.v, dt);
        b.r.x += dt * 9;
        b.r.z += dt * 6;
        if (b.p.y < 0.05) { b.p.y = 0.05; b.v.set(0, 0, 0); }
      }
      const k = Math.max(0, Math.min(1, b.life * 3)) * b.s;
      o.position.copy(b.p);
      o.rotation.copy(b.r);
      o.scale.setScalar(k || 0.0001);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, N]} frustumCulled={false}>
      <boxGeometry args={[0.075, 0.012, 0.05]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}

/** Ink-and-gold shockwave on the floor for every good rep. */
function Shock() {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const m = ref.current;
    if (!m) return;
    const t = live.rippleAge / 0.5;
    m.visible = t < 1 && !MOTION_PREF && (!!useGame.getState().workout || !!useGame.getState().boss);
    if (!m.visible) return;
    m.position.set(live.x, live.y + 0.03, live.z);
    m.scale.setScalar(0.7 + (1 - Math.pow(1 - t, 3)) * 2.3 * Math.min(1.2, live.ripplePower));
    (m.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.9;
  });
  return (
    <mesh ref={ref} rotation={[-Math.PI / 2, 0, 0]} visible={false} renderOrder={3}>
      <ringGeometry args={[0.88, 1, 40]} />
      <meshBasicMaterial color={TOON.gold} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

/** Points at the next station on the circuit. */
function Waypoint() {
  const g = useRef<THREE.Group>(null);
  const gem = useRef<THREE.Mesh>(null);
  const ring = useRef<THREE.Mesh>(null);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ toneMapped: false }), []);
  useFrame(({ clock }) => {
    const st = useGame.getState();
    const next = nextStation(st.stamps);
    // circuit done: point at the stage until the final lift is won
    const i = next < 0 && st.bossBest === null ? 0 : next;
    const o = g.current;
    if (!o) return;
    o.visible = i >= 0 && st.screen === "gym" && !st.workout && !st.boss;
    if (!o.visible) return;
    const p = PROPS[i];
    const t = MOTION_PREF ? 0 : clock.elapsedTime;
    mat.color.set(ZONE_TOON[p.zone]);
    o.position.set(p.position[0], 0, p.position[2]);
    gem.current!.position.y = 2.95 + Math.sin(t * 2.4) * 0.12;
    gem.current!.rotation.y = t * 1.8;
    const s = (t * 0.55) % 1;
    ring.current!.scale.setScalar(1.1 + s * 0.9);
    (ring.current!.material as THREE.MeshBasicMaterial).opacity = MOTION_PREF ? 0.7 : (1 - s) * 0.85;
    (ring.current!.material as THREE.MeshBasicMaterial).color.copy(mat.color);
  });
  return (
    <group ref={g} visible={false}>
      <mesh ref={gem} material={mat} scale={[1, 1.5, 1]}>
        <octahedronGeometry args={[0.2, 0]} />
        {!isReal() && (
          <mesh scale={1.22}>
            <octahedronGeometry args={[0.2, 0]} />
            <meshBasicMaterial color={INK} side={THREE.BackSide} />
          </mesh>
        )}
      </mesh>
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.2, 0]} renderOrder={3}>
        <ringGeometry args={[0.86, 1, 36]} />
        <meshBasicMaterial transparent depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

/** Links are stretched along z, so the round one has to lie down first. */
const layDown = (g: THREE.BufferGeometry) => {
  if (g.userData.flat) return;
  g.userData.flat = true;
  g.rotateX(Math.PI / 2);
};

/** Two heavy ropes, 18 links each, that only whip while someone is on them. */
function Ropes() {
  const i = PROPS.findIndex((p) => p.kind === "ropes");
  const p = PROPS[i];
  const ref = useRef<THREE.InstancedMesh>(null);
  const o = useMemo(() => new THREE.Object3D(), []);
  const amp = useRef(0);
  const L = 18;
  const real = isReal();
  useFrame(({ clock }, dt) => {
    const m = ref.current;
    if (!m || Math.hypot(live.x - p.position[0], live.z - p.position[2]) > 30) return;
    const on = useGame.getState().workout && rhythm.index === i && rhythm.active;
    amp.current += ((on ? 0.12 + rhythm.effort * 0.36 : 0) - amp.current) * (1 - Math.exp(-dt * 6));
    const pt = (s: number, k: number, out: THREE.Vector3) => {
      const u = k / L;
      const w = clock.elapsedTime * (7 + rhythm.effort * 10) - u * 9 + (s > 0 ? Math.PI : 0);
      const hold = amp.current > 0.02 ? 1 - u : 0;
      out.set(s * (0.3 - 0.22 * u), 0.05 + hold * hold * 0.75 + (u * 0.33) * u + Math.max(0, Math.sin(w)) * amp.current * Math.sin(Math.PI * Math.min(1, u + 0.12)), -0.45 - u * 2.95);
      // in the realistic look the ropes really start in the player's fists
      if (real && amp.current > 0.02) {
        const f = s > 0 ? fists.R : fists.L;
        const dx = f.x - p.position[0], dz = f.z - p.position[2], c = Math.cos(p.rotY), q = Math.sin(p.rotY);
        const y0 = 0.8 + Math.max(0, Math.sin(clock.elapsedTime * (7 + rhythm.effort * 10) + (s > 0 ? Math.PI : 0))) * amp.current * 0.37;
        const pull = (1 - u) ** 3 * Math.min(1, amp.current * 8);
        out.x += (dx * c - dz * q - s * 0.3) * pull;
        out.y += (f.y - y0) * pull;
        out.z += (dx * q + dz * c + 0.45) * pull;
      }
      return out;
    };
    const a = new THREE.Vector3(), b = new THREE.Vector3();
    let n = 0;
    for (const s of [-1, 1])
      for (let k = 0; k < L; k++) {
        pt(s, k, a);
        pt(s, k + 1, b);
        o.position.copy(a).add(b).multiplyScalar(0.5);
        o.lookAt(b);
        o.scale.set(1, 1, a.distanceTo(b) * 1.15);
        o.updateMatrix();
        m.setMatrixAt(n++, o.matrix);
      }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <group position={p.position} rotation={[0, p.rotY, 0]}>
      <instancedMesh ref={ref} args={[undefined, undefined, L * 2]} frustumCulled={false}>
        {isReal() ? (
          <>
            <capsuleGeometry args={[0.03, 1, 4, 10]} onUpdate={layDown} />
            <meshStandardMaterial color={pigment(TOON.gold)} roughness={0.95} />
          </>
        ) : (
          <>
            <boxGeometry args={[0.06, 0.06, 1]} />
            <meshToonMaterial color={TOON.gold} />
          </>
        )}
      </instancedMesh>
    </group>
  );
}

export default function Fx() {
  return (
    <>
      <Chips />
      <Shock />
      <Waypoint />
      <Ropes />
    </>
  );
}
