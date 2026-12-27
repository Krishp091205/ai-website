"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { EquipmentKind } from "../level";
import { live } from "../live";
import { IS_MOBILE } from "../store";
import Athlete, { Fused, type Drive, type Look } from "./Athlete";
import { Builder } from "./build";
import { gear } from "./gear";
import { LIFT_Y, exercise, idle, jack } from "./poses";
import { TOON } from "./toon";

const { coral, teal, gold, lilac, lime, orange, cream } = TOON;
const HAIR = ["#17120e", "#3a2214", "#241a3d"];

interface Member {
  p: [number, number, number];
  rot: number;
  do: EquipmentKind | "jack" | "idle";
  look: Look;
  /** seconds per rep, and a time offset so nobody moves in step by accident */
  pace?: number;
  off?: number;
  scale?: number;
  machine?: string;
  phone?: boolean;
}

const E = -Math.PI / 2;
export const MEMBERS: Member[] = [
  // a class working in unison under the west windows
  { p: [-31, 0, -3.6], rot: E, do: "jack", look: { body: "c", skin: "#a86a42", hair: HAIR[0], top: teal, shorts: "#2c2620", shoes: coral }, phone: true },
  { p: [-32, 0, 0], rot: E, do: "jack", look: { body: "b", skin: "#e0a878", hair: HAIR[1], top: coral, shorts: "#352d50", shoes: gold, band: gold }, scale: 0.94, phone: true },
  { p: [-31, 0, 3.6], rot: E, do: "jack", look: { body: "a", skin: "#7a4a2c", hair: HAIR[0], top: lime, shorts: "#2c2620", shoes: teal }, scale: 1.04 },
  { p: [-26, 0, 0], rot: Math.PI / 2, do: "jack", look: { body: "c", skin: "#c98a5c", hair: HAIR[2], top: orange, shorts: "#191510", shoes: cream, band: orange }, scale: 1.06, phone: true },
  // people getting on with it
  { p: [3.6, 0, -28], rot: Math.PI, do: "treadmill", machine: orange, look: { body: "b", skin: "#8a5534", hair: HAIR[0], top: lilac, shorts: "#2c2620", shoes: lime, band: cream }, phone: true },
  { p: [-28.4, 0, -29], rot: Math.PI, do: "deadlift", pace: 2.7, look: { body: "a", skin: "#d49a6a", hair: HAIR[1], top: gold, shorts: "#352d50", shoes: coral }, scale: 1.08 },
  { p: [-7.6, 0, 21.2], rot: E, do: "kettlebell", pace: 1.5, look: { body: "c", skin: "#6a3f26", hair: HAIR[0], top: coral, shorts: "#191510", shoes: teal, band: teal } },
  { p: [31, 0, -29.4], rot: Math.PI, do: "mat", pace: 3, machine: lilac, look: { body: "b", skin: "#e0a878", hair: HAIR[2], top: teal, shorts: "#4a3f6b", shoes: gold }, scale: 0.94 },
  { p: [25.6, 0, 15.2], rot: 0.9, do: "idle", look: { body: "a", skin: "#a86a42", hair: HAIR[0], top: lime, shorts: "#2c2620", shoes: orange }, scale: 1.05 },
];

let blobTex: THREE.Texture | null = null;
/** Cheap contact shadow; keeps feet on the floor even with shadows off. */
export function Blob({ r = 0.55 }: { r?: number }) {
  blobTex ??= (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const x = c.getContext("2d")!;
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(8,5,14,.75)");
    g.addColorStop(0.6, "rgba(8,5,14,.45)");
    g.addColorStop(1, "rgba(8,5,14,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.034, 0]} renderOrder={2}>
      <planeGeometry args={[r * 2, r * 2]} />
      <meshBasicMaterial map={blobTex} transparent depthWrite={false} />
    </mesh>
  );
}

function Person({ m, i }: { m: Member; i: number }) {
  const g = useRef<THREE.Group>(null);
  const machine = useMemo(() => {
    if (!m.machine) return null;
    const b = new Builder();
    gear(b, m.do as EquipmentKind, m.machine);
    return b.done();
  }, [m]);
  // too far to see: skip drawing and posing
  useFrame(() => {
    if (g.current) g.current.visible = Math.hypot(live.x - m.p[0], live.z - m.p[2]) < 40;
  });
  const drive: Drive = (p, _dt, t) => {
    if (m.do === "jack") {
      jack(p, t);
      return { kind: null, snap: 40 };
    }
    if (m.do === "idle") {
      idle(p, t + i);
      return { kind: null };
    }
    const u = m.pace ? ((t + i * 0.7) % m.pace) / (m.pace * 0.8) : 1;
    exercise(p, m.do, u, t + i, 0.35);
    return { kind: m.do, snap: 30 };
  };
  const lift = m.do === "treadmill" || m.do === "mat" ? (LIFT_Y[m.do] ?? 0) : 0;
  return (
    <group ref={g} position={m.p} rotation={[0, m.rot, 0]}>
      <Blob />
      {machine && <Fused geo={machine} />}
      <group position={[0, lift, 0]}>
        <Athlete look={m.look} drive={drive} scale={m.scale} ink={!IS_MOBILE} />
      </group>
    </group>
  );
}

export default function Crowd() {
  const list = useMemo(() => (IS_MOBILE ? MEMBERS.filter((m) => m.phone) : MEMBERS), []);
  return (
    <>
      {list.map((m, i) => (
        <Person key={i} m={m} i={i} />
      ))}
    </>
  );
}
