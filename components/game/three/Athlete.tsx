"use client";

/* eslint-disable react-hooks/immutability, react-hooks/refs -- posing bones every frame is the point */

import { useEffect, useMemo, useRef } from "react";
import { createPortal, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { EquipmentKind } from "../level";
import { Builder, type Built } from "./build";
import { barbell, bossHalf, dumbbell, kettlebell } from "./gear";
import { JOINTS, newPose, type Pose } from "./poses";
import { TOON, glowMaterial, inkMaterial, toonMaterial } from "./toon";
import { isReal } from "./real";
import { Human, fists, useBody, type Body, type BodyId, type Grip } from "./people";

export interface Look {
  skin: string;
  hair: string;
  top: string;
  shorts: string;
  shoes: string;
  band?: string;
  /** which real person wears this in the realistic look */
  body?: BodyId;
}

export function Fused({ geo, ink = true, shadow = true, baked, standing }: { geo: Built; ink?: boolean; shadow?: boolean; baked?: boolean; standing?: boolean }) {
  return (
    <>
      {geo.toon && <mesh geometry={geo.toon} material={baked ? glowMaterial() : toonMaterial(standing)} castShadow={shadow} receiveShadow />}
      {geo.glow && <mesh geometry={geo.glow} material={glowMaterial()} />}
      {ink && geo.ink && <mesh geometry={geo.ink} material={inkMaterial()} />}
    </>
  );
}

const make = (fn: (b: Builder) => void) => {
  const b = new Builder();
  fn(b);
  return b.done();
};

function body(l: Look) {
  const INKY = "#17120e";
  return {
    hips: make((b) => b.cyl(0.155, 0.17, 0.2, l.shorts, { s: [1.08, 1, 0.78] })),
    torso: make((b) => {
      b.cyl(0.245, 0.155, 0.42, l.top, { p: [0, 0.27, 0], s: [1, 1, 0.62] });
      b.cyl(0.13, 0.245, 0.09, l.top, { p: [0, 0.52, 0], s: [1, 1, 0.62] });
      b.cyl(0.066, 0.075, 0.12, l.skin, { p: [0, 0.59, 0], ink: false });
      b.box(0.24, 0.05, 0.01, TOON.cream, { p: [0, 0.38, -0.15], ink: false });
      b.box(0.3, 0.07, 0.01, TOON.cream, { p: [0, 0.4, 0.152], ink: false });
    }),
    head: make((b) => {
      b.ball(0.15, l.skin, { p: [0, 0.13, 0], s: [0.92, 1.08, 1] });
      b.ball(0.158, l.hair, { p: [0, 0.18, 0.025], s: [0.96, 0.92, 1] });
      if (l.band) b.cyl(0.157, 0.157, 0.045, l.band, { p: [0, 0.185, 0], s: [0.95, 1, 1.02], ink: false, seg: 18 });
      for (const x of [-0.052, 0.052]) {
        b.ball(0.02, INKY, { p: [x, 0.125, -0.143], s: [0.8, 1.3, 0.5], ink: false, seg: 8 });
        b.box(0.05, 0.014, 0.01, INKY, { p: [x, 0.163, -0.15], r: [0, 0, x > 0 ? 0.18 : -0.18], ink: false });
        b.ball(0.03, l.skin, { p: [x * 2.75, 0.12, 0.01], ink: false, seg: 8 });
      }
      b.box(0.05, 0.012, 0.01, INKY, { p: [0, 0.062, -0.138], ink: false });
    }),
    upper: make((b) => {
      b.ball(0.088, l.top, { p: [0, -0.015, 0], seg: 12 });
      b.pill(0.064, 0.17, l.skin, { p: [0, -0.15, 0] });
    }),
    fore: make((b) => {
      b.pill(0.052, 0.16, l.skin, { p: [0, -0.13, 0] });
      b.cyl(0.059, 0.057, 0.05, l.band ?? TOON.cream, { p: [0, -0.21, 0], seg: 12, ink: false });
      b.ball(0.066, l.skin, { p: [0, -0.285, 0], seg: 10 });
    }),
    thigh: make((b) => {
      b.cyl(0.118, 0.112, 0.27, l.shorts, { p: [0, -0.12, 0] });
      b.pill(0.078, 0.26, l.skin, { p: [0, -0.25, 0] });
    }),
    shin: make((b) => {
      b.pill(0.063, 0.29, l.skin, { p: [0, -0.2, 0], s: [1, 1, 1.12] });
      b.cyl(0.069, 0.067, 0.1, TOON.cream, { p: [0, -0.35, 0], seg: 12, ink: false });
    }),
    foot: make((b) => {
      b.box(0.125, 0.09, 0.27, l.shoes, { p: [0, -0.03, -0.05] });
      b.box(0.135, 0.035, 0.29, TOON.cream, { p: [0, -0.067, -0.05], ink: false });
    }),
  };
}

type Held = Record<"bar" | "bell" | "kettle" | "med" | "grip" | "bossL" | "bossR", Built>;
const held: { real?: Held; cartoon?: Held } = {};
function heldGear(): Held {
  return (held[isReal() ? "real" : "cartoon"] ??= {
    bar: make((b) => barbell(b)),
    bell: make((b) => dumbbell(b)),
    kettle: make((b) => kettlebell(b)),
    med: make((b) => {
      b.ball(0.17, TOON.coral);
      b.ring(0.171, 0.012, TOON.cream, { ink: false });
    }),
    bossL: make((b) => bossHalf(b, -1)),
    bossR: make((b) => bossHalf(b, 1)),
    grip: make((b) => b.cyl(0.022, 0.022, 0.5, TOON.steel, { r: [0, 0, Math.PI / 2], seg: 8 })),
  });
}

/** Writes the pose for this frame and returns what the hands are holding. */
export type Drive = (p: Pose, dt: number, t: number) => { kind: EquipmentKind | null; snap?: number; bend?: number };

const A = new THREE.Vector3();
const B = new THREE.Vector3();

const bodies = { real: new WeakMap<Look, ReturnType<typeof body>>(), cartoon: new WeakMap<Look, ReturnType<typeof body>>() };
function bodyOf(l: Look) {
  const seen = bodies[isReal() ? "real" : "cartoon"];
  if (!seen.has(l)) seen.set(l, body(l));
  return seen.get(l)!;
}

interface AthleteProps { look: Look; drive: Drive; ink?: boolean; scale?: number; hero?: boolean }

/** A real person when the look asks for one, the simple figure otherwise. */
export default function Athlete(p: AthleteProps) {
  const body = useBody(p.look.body ?? "a", isReal());
  if (body === undefined) return null;
  return body ? <Person {...p} body={body} /> : <Figure {...p} />;
}

const GRIP: Partial<Record<EquipmentKind, Grip>> = {
  deadlift: "bar", benchpress: "bar", squatrack: "bar", kettlebell: "bar", rower: "bar", bike: "press", ropes: "hug",
  dumbbells: "curl", press: "press", medball: "hug",
};

function Person({ look, drive, scale = 1, hero = false, body }: AthleteProps & { body: Body }) {
  const g = heldGear();
  const man = useMemo(() => new Human(body, look, look.body ?? "a"), [body, look]);
  useEffect(() => () => man.dispose(), [man]);
  const cur = useMemo(() => newPose(), []);
  const next = useMemo(() => newPose(), []);
  const first = useRef(true);
  const n = useRef<Record<string, THREE.Group | null>>({});
  const r = (k: string) => (o: THREE.Group | null) => {
    n.current[k] = o;
  };

  useFrame(({ clock }, raw) => {
    const dt = Math.min(raw, 0.05);
    const o = n.current;
    if (!o.hold) return;
    const { kind, snap = 16, bend } = drive(next, dt, clock.elapsedTime);
    const k = first.current ? 1 : 1 - Math.exp(-dt * snap);
    first.current = false;
    for (const j of JOINTS) cur[j] += (next[j] - cur[j]) * k;
    man.pose(cur, (kind && GRIP[kind]) || "open", dt);
    man.hold(kind, scale, dt);
    if (hero && kind === "ropes") {
      man.handL.getWorldPosition(fists.L);
      man.handR.getWorldPosition(fists.R);
    }

    const bar = kind === "deadlift" || kind === "benchpress";
    o.hold.visible = bar || kind === "kettlebell" || kind === "medball" || kind === "rower";
    o.back!.visible = kind === "squatrack";
    o.dL!.visible = o.dR!.visible = kind === "dumbbells" || kind === "press";
    if (!o.hold.visible) return;
    o.bar!.visible = bar && bend === undefined;
    if (o.bossL && o.bossR) {
      o.bossL.visible = o.bossR.visible = bar && bend !== undefined;
      o.bossL.rotation.z = bend ?? 0;
      o.bossR.rotation.z = -(bend ?? 0);
    }
    o.kettle!.visible = kind === "kettlebell";
    o.med!.visible = kind === "medball";
    o.grip!.visible = kind === "rower";
    man.between(o.hold.position);
    o.hold.rotation.x = kind === "kettlebell" ? cur.shL + cur.torso : 0;
  });

  return (
    <group scale={scale}>
      <primitive object={man.root} />
      {createPortal(<group ref={r("back")} visible={false}><Fused geo={g.bar} /></group>, man.back)}
      {createPortal(<group ref={r("dL")} visible={false}><Fused geo={g.bell} /></group>, man.handL)}
      {createPortal(<group ref={r("dR")} visible={false}><Fused geo={g.bell} /></group>, man.handR)}
      {createPortal(
        <group ref={r("hold")} visible={false}>
          <group ref={r("bar")}><Fused geo={g.bar} /></group>
          {hero && (
            <>
              <group ref={r("bossL")} visible={false}><Fused geo={g.bossL} /></group>
              <group ref={r("bossR")} visible={false}><Fused geo={g.bossR} /></group>
            </>
          )}
          <group ref={r("kettle")}><Fused geo={g.kettle} /></group>
          <group ref={r("med")} position={[0, -0.05, -0.03]}><Fused geo={g.med} /></group>
          <group ref={r("grip")}><Fused geo={g.grip} /></group>
        </group>,
        man.root
      )}
    </group>
  );
}

function Figure({ look, drive, ink = true, scale = 1, hero = false }: AthleteProps) {
  const geo = bodyOf(look);
  const g = heldGear();
  const cur = useMemo(() => newPose(), []);
  const next = useMemo(() => newPose(), []);
  const first = useRef(true);
  const n = useRef<Record<string, THREE.Group | null>>({});
  const r = (k: string) => (o: THREE.Group | null) => {
    n.current[k] = o;
  };

  useFrame(({ clock }, raw) => {
    const dt = Math.min(raw, 0.05);
    const o = n.current;
    if (!o.root) return;
    const { kind, snap = 16, bend } = drive(next, dt, clock.elapsedTime);
    // ease every joint toward its target so any move can interrupt any other
    const k = first.current ? 1 : 1 - Math.exp(-dt * snap);
    first.current = false;
    for (const j of JOINTS) cur[j] += (next[j] - cur[j]) * k;
    const p = cur;
    o.root.position.set(p.x, p.y, p.z);
    o.hips!.position.y = p.hip + 0.085;
    o.hips!.rotation.x = p.lean;
    o.torso!.rotation.set(p.torso, p.twist, 0);
    o.head!.rotation.set(p.head, -p.twist, 0);
    o.uL!.rotation.set(p.shL, 0, -p.abL);
    o.uR!.rotation.set(p.shR, 0, p.abR);
    o.fL!.rotation.x = p.elL;
    o.fR!.rotation.x = p.elR;
    o.tL!.rotation.set(p.hL, 0, -p.sL);
    o.tR!.rotation.set(p.hR, 0, p.sR);
    o.sL!.rotation.x = p.kL;
    o.sR!.rotation.x = p.kR;
    o.ftL!.rotation.x = -(p.hL + p.kL + p.lean) * p.flat;
    o.ftR!.rotation.x = -(p.hR + p.kR + p.lean) * p.flat;

    const bar = kind === "deadlift" || kind === "benchpress";
    const mid = bar || kind === "kettlebell" || kind === "medball" || kind === "rower";
    o.hold!.visible = mid;
    o.back!.visible = kind === "squatrack";
    o.dL!.visible = o.dR!.visible = kind === "dumbbells" || kind === "press";
    if (mid) {
      o.bar!.visible = bar && bend === undefined;
      if (o.bossL && o.bossR) {
        o.bossL.visible = o.bossR.visible = bar && bend !== undefined;
        o.bossL.rotation.z = bend ?? 0;
        o.bossR.rotation.z = -(bend ?? 0);
      }
      o.kettle!.visible = kind === "kettlebell";
      o.med!.visible = kind === "medball";
      o.grip!.visible = kind === "rower";
      o.root.updateWorldMatrix(true, true);
      o.hL!.getWorldPosition(A);
      o.hR!.getWorldPosition(B);
      A.add(B).multiplyScalar(0.5);
      o.root.worldToLocal(A);
      o.hold!.position.copy(A);
      if (kind === "kettlebell") o.hold!.rotation.x = p.shL + p.torso;
    }
  });

  const arm = (s: "L" | "R") => {
    const x = s === "L" ? -1 : 1;
    return (
      <group ref={r(`u${s}`)} position={[x * 0.275, 0.47, 0]}>
        <Fused geo={geo.upper} ink={ink} />
        <group ref={r(`f${s}`)} position={[0, -0.28, 0]}>
          <Fused geo={geo.fore} ink={ink} />
          <group ref={r(`h${s}`)} position={[0, -0.29, 0]}>
            <group ref={r(`d${s}`)} visible={false}>
              <Fused geo={g.bell} ink={ink} />
            </group>
          </group>
        </group>
      </group>
    );
  };
  const legOf = (s: "L" | "R") => (
    <group ref={r(`t${s}`)} position={[s === "L" ? -0.1 : 0.1, 0, 0]}>
      <Fused geo={geo.thigh} ink={ink} />
      <group ref={r(`s${s}`)} position={[0, -0.43, 0]}>
        <Fused geo={geo.shin} ink={ink} />
        <group ref={r(`ft${s}`)} position={[0, -0.43, 0]}>
          <Fused geo={geo.foot} ink={ink} />
        </group>
      </group>
    </group>
  );

  return (
    <group scale={scale}>
      <group ref={r("root")}>
        <group ref={r("hips")}>
          <Fused geo={geo.hips} ink={ink} />
          <group ref={r("torso")} position={[0, 0.05, 0]}>
            <Fused geo={geo.torso} ink={ink} />
            <group ref={r("head")} position={[0, 0.62, 0]}>
              <Fused geo={geo.head} ink={ink} />
            </group>
            {arm("L")}
            {arm("R")}
            <group ref={r("back")} position={[0, 0.54, 0.13]} visible={false}>
              <Fused geo={g.bar} ink={ink} />
            </group>
          </group>
          {legOf("L")}
          {legOf("R")}
        </group>
        <group ref={r("hold")} visible={false}>
          <group ref={r("bar")}><Fused geo={g.bar} ink={ink} /></group>
          {hero && (
            <>
              <group ref={r("bossL")} visible={false}><Fused geo={g.bossL} /></group>
              <group ref={r("bossR")} visible={false}><Fused geo={g.bossR} /></group>
            </>
          )}
          <group ref={r("kettle")}><Fused geo={g.kettle} ink={ink} /></group>
          <group ref={r("med")} position={[0, -0.05, -0.03]}><Fused geo={g.med} ink={ink} /></group>
          <group ref={r("grip")}><Fused geo={g.grip} ink={ink} /></group>
        </group>
      </group>
    </group>
  );
}
