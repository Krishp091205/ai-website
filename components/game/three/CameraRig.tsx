"use client";

/* eslint-disable react-hooks/immutability -- R3F per-frame camera control is the intended pattern */

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { COLLISION_MAP, PROPS, TERMINALS } from "../level";
import { boss, live, set as rhythm } from "../live";
import { MOTION_PREF, useGame } from "../store";

type Shot = "hero" | "follow" | "train" | "kiosk" | "boss";

const smooth = (t: number) => t * t * t * (t * (6 * t - 15) + 10);

/** Is this point inside a wall? Interior walls stop at 3.4 m. */
function blocked(x: number, y: number, z: number) {
  if (Math.abs(x) > 37.4 || Math.abs(z) > 31.4) return true;
  if (y > 3.6) return false;
  for (const r of COLLISION_MAP) if (x > r[0] - 0.2 && x < r[2] + 0.2 && z > r[1] - 0.2 && z < r[3] + 0.2) return true;
  return false;
}

/** Pull `to` back along the line from `from` until nothing is in the way. */
function clearShot(from: THREE.Vector3, to: THREE.Vector3) {
  const n = 14;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    if (blocked(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t, from.z + (to.z - from.z) * t)) {
      to.lerpVectors(from, to.clone(), Math.max(0.16, (i - 1.2) / n));
      return;
    }
  }
}

/**
 * Four shots, one camera. Every change of shot blends from wherever the camera
 * is right now, so nothing cuts and anything can interrupt anything.
 */
export default function CameraRig() {
  const { camera, size } = useThree();
  const par = useRef({ x: 0, y: 0, sx: 0, sy: 0 });
  const s = useRef({
    shot: "hero" as Shot,
    age: 99,
    dur: 1,
    fromP: new THREE.Vector3(),
    fromL: new THREE.Vector3(),
    pos: new THREE.Vector3(9, 2.4, 3),
    look: new THREE.Vector3(0, 1.3, 1),
    pivot: new THREE.Vector3(live.x, live.y + 1.5, live.z),
    dist: 3.6,
    p: new THREE.Vector3(),
    l: new THREE.Vector3(),
    trainAge: 0,
    seq: 0,
  });

  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      par.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      par.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, []);

  useFrame(({ clock }, raw) => {
    const dt = Math.min(raw, 0.05);
    const st = useGame.getState();
    const c = s.current;
    const time = MOTION_PREF ? 0 : clock.elapsedTime;
    const tall = size.width / size.height < 0.8;

    const shot: Shot = st.portalNext ? "kiosk" : st.screen !== "gym" ? "hero" : st.boss ? "boss" : st.workout ? "train" : "follow";
    if (shot !== c.shot) {
      const enter = c.shot === "hero" && shot === "follow";
      c.fromP.copy(c.pos);
      c.fromL.copy(c.look);
      c.dur = MOTION_PREF ? 0.01 : enter ? 2.1 : shot === "boss" ? 0.9 : shot === "kiosk" ? 0.55 : 0.85;
      c.age = 0;
      c.shot = shot;
      c.trainAge = 0;
    }
    if (st.teleportSeq !== c.seq) {
      c.seq = st.teleportSeq;
      c.pivot.set(live.x, live.y + 1.5, live.z);
      c.age = c.dur;
    }
    c.age += dt;

    // the point the follow camera swings around
    const kp = 1 - Math.exp(-dt * 15);
    c.pivot.x += (live.x - c.pivot.x) * kp;
    c.pivot.z += (live.z - c.pivot.z) * kp;
    c.pivot.y += (live.y + 1.5 - c.pivot.y) * (1 - Math.exp(-dt * 9));

    const P = c.p, L = c.l;
    if (shot === "hero") {
      par.current.sx += (par.current.x - par.current.sx) * (1 - Math.exp(-dt * 4));
      par.current.sy += (par.current.y - par.current.sy) * (1 - Math.exp(-dt * 4));
      const drift = Math.sin(time * 0.22);
      if (tall) {
        P.set(6.9, 1.7, 0.9 + drift * 0.35);
        L.set(0, -0.72, 0);
      } else {
        P.set(4.7, 1.12 - par.current.sy * 0.14, 0.2 + drift * 0.3 + par.current.sx * 0.4);
        L.set(0, 1.42, 1.62);
      }
    } else if (shot === "follow") {
      const sin = Math.sin(live.yaw), cos = Math.cos(live.yaw);
      const cp = Math.cos(live.pitch), sp = Math.sin(live.pitch);
      const f = new THREE.Vector3(-sin * cp, sp, -cos * cp);
      if (st.viewMode === "first") {
        P.copy(c.pivot).setY(c.pivot.y + 0.12);
        L.copy(P).addScaledVector(f, 5);
      } else {
        const pv = c.pivot.clone();
        if (!tall) pv.add(new THREE.Vector3(cos * 0.4, 0.1, -sin * 0.4));
        P.copy(pv).addScaledVector(f, -(tall ? 4.3 : 3.7));
        P.y = Math.max(0.35, P.y + 0.25);
        clearShot(pv, P);
        // come in fast when a wall is behind, ease back out
        const want = P.distanceTo(pv);
        c.dist += (want - c.dist) * (1 - Math.exp(-dt * (want < c.dist ? 22 : 4)));
        P.sub(pv).setLength(c.dist).add(pv);
        L.copy(pv).addScaledVector(f, 6);
      }
    } else if (shot === "boss") {
      const far = tall ? 1.32 : 1;
      if (boss.phase === "intro") {
        // crane down out of the lights
        const e = MOTION_PREF ? 1 : smooth(Math.min(1, boss.t / 3));
        P.set((8.4 - 3.7 * e) * far, 3.5 - 2.75 * e, 3.2 - 2 * e);
        L.set(0, 1.0 + (tall ? -0.35 : 0) + 0.1 * e, 0);
      } else if (boss.phase === "win") {
        // one lap of honour
        const a = 1.32 + (MOTION_PREF ? 0 : Math.max(0, boss.t - 0.25) * 0.42);
        const r2 = 3.2 + Math.min(tall ? 0.85 : 0.6, boss.t * 0.4); // stay inside the crowd
        P.set(Math.sin(a) * r2, 0.62 + Math.min(0.9, boss.t * 0.16), Math.cos(a) * r2);
        L.set(0, tall ? 0.95 : 1.72, 0);
      } else {
        const push = boss.shown;
        const rattle = MOTION_PREF ? 0 : 0.006 + push * push * 0.03;
        P.set((4.7 - push * 1.5) * far, 0.75 - push * 0.2, 1.2 - push * 0.5);
        P.x += Math.sin(clock.elapsedTime * 71) * rattle;
        P.y += Math.sin(clock.elapsedTime * 83) * rattle;
        P.z += Math.sin(clock.elapsedTime * 59) * rattle;
        L.set(0, 1.0 + push * 0.18 - (tall ? 0.3 : 0), 0);
      }
    } else if (shot === "train") {
      c.trainAge += dt;
      const p = PROPS[rhythm.index];
      const lying = p.kind === "benchpress" || p.kind === "mat";
      const low = p.kind === "rower" || p.kind === "plunge" || lying;
      const done = !!st.workout?.result;
      const boxed = p.kind === "sauna"; // walls on both sides: stay in front
      const a = p.rotY + (boxed ? 0.05 : done ? 0.5 : 0.78) + Math.sin(time * 0.32) * (boxed ? 0.14 : 0.34);
      const r = done ? (tall ? 6 : 5.2) : (tall ? 5.1 : 3.9) - rhythm.effort * 0.35;
      const o = new THREE.Vector3(p.position[0], 0, p.position[2]);
      const head = new THREE.Vector3(o.x, 1.2, o.z);
      P.set(o.x - Math.sin(a) * r, low ? 1.75 : p.kind === "sauna" ? 1.35 : 0.95, o.z - Math.cos(a) * r);
      clearShot(head, P);
      L.set(o.x, (low ? 0.6 : 1.12) - (tall ? 0.35 : done ? 0.5 : 0.08), o.z);
      // wide screens: athlete left of centre, beat plate on the right
      if (!tall && !done) L.add(new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(-0.62));
    } else {
      const t = TERMINALS.find((x) => x.id === st.portalNext)!;
      const near = Math.hypot(live.x - t.position[0], live.z - t.position[2]) < 6;
      if (near) {
        // whichever face of the kiosk the player is standing at
        const nx = Math.sin(t.rotY), nz = Math.cos(t.rotY);
        const side = (live.x - t.position[0]) * nx + (live.z - t.position[2]) * nz >= 0 ? 1 : -1;
        P.set(t.position[0] + nx * side * 1.15, 1.62, t.position[2] + nz * side * 1.15);
        L.set(t.position[0], 1.62, t.position[2]);
      } else {
        P.copy(c.fromP).lerp(c.fromL, 0.35);
        L.copy(c.fromL);
      }
    }

    const t = Math.min(1, c.age / c.dur);
    if (t < 1) {
      const e = smooth(t);
      const arc = Math.sin(Math.PI * e);
      c.pos.lerpVectors(c.fromP, P, e);
      c.look.lerpVectors(c.fromL, L, e);
      if (c.dur > 1.5) {
        // the entrance: swing wide around the stage instead of through it
        const mid = Math.hypot(c.pos.x, c.pos.z) || 1;
        const need = 4.4 * arc;
        if (mid < need) c.pos.z -= need - mid * 0.4;
        c.pos.y += arc * 0.9;
        c.look.lerp(new THREE.Vector3(live.x, live.y + 1.2, live.z), arc * 0.85);
      }
    } else {
      c.pos.copy(P);
      c.look.copy(L);
    }

    // hit feedback: a short push in, plus a small drop
    live.punch *= Math.exp(-dt * 7);
    const punch = MOTION_PREF ? 0 : live.punch;
    camera.position.copy(c.pos);
    camera.position.y -= punch * 0.035;
    camera.lookAt(c.look);

    const cam = camera as THREE.PerspectiveCamera;
    const sprint = shot === "follow" && live.speed > 6 && !MOTION_PREF ? 7 : 0;
    const base = shot === "hero" ? (tall ? 50 : 46) : shot === "boss" ? (tall ? 56 : 50) : shot === "train" ? (tall ? 54 : 48) : st.settings.fov + (tall ? 4 : 0);
    const fov = base + sprint - punch * 3.2;
    if (Math.abs(cam.fov - fov) > 0.01) {
      cam.fov += (fov - cam.fov) * (1 - Math.exp(-dt * 8));
      cam.updateProjectionMatrix();
    }
  });

  return null;
}
