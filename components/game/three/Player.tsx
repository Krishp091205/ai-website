"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { PROPS } from "../level";
import { boss, live, set as rhythm } from "../live";
import { MOTION_PREF, useGame } from "../store";
import Athlete, { type Drive, type Look } from "./Athlete";
import { Blob } from "./Crowd";
import { air, cheer, exercise, idle, run } from "./poses";
import { TOON } from "./toon";

const LOOK: Look = {
  body: "a",
  skin: "#b9774a", hair: "#17120e", top: TOON.orange, shorts: "#241c3d", shoes: TOON.gold, band: TOON.gold,
};

export default function Player() {
  const g = useRef<THREE.Group>(null);
  const shadow = useRef<THREE.Group>(null);
  const phase = useRef(0);
  const enteredAt = useRef(0);

  useFrame(({ camera }) => {
    if (!g.current) return;
    g.current.position.set(live.x, live.y, live.z);
    g.current.rotation.y = live.face;
    const d = Math.hypot(camera.position.x - live.x, camera.position.y - live.y - 1.4, camera.position.z - live.z);
    g.current.visible = d > 0.95;
    if (shadow.current) {
      shadow.current.position.y = Math.hypot(live.x, live.z) < 2.7 ? 0.15 - live.y : -live.y;
    }
  });

  const drive: Drive = useMemo(
    () => (p, dt, t) => {
      const st = useGame.getState();
      if (st.screen !== "gym") {
        // the title shot: slow, heavy deadlifts with a rest at the top
        enteredAt.current = t;
        const c = MOTION_PREF ? 0.5 : (t % 3.6) / 3.6;
        const rep = c < 0.28 ? (c / 0.28) * 0.5 : c < 0.62 ? 0.5 : c < 0.86 ? 0.5 + ((c - 0.62) / 0.24) * 0.5 : 1;
        exercise(p, "deadlift", rep, t, 0.4);
        return { kind: "deadlift", snap: 22 };
      }
      if (st.boss) {
        const up = boss.phase === "freeze" || boss.phase === "win" ? 1 : boss.shown;
        // dropped the bar a moment after lockout: celebrate
        if (boss.phase === "win" && boss.t > 1.5) {
          cheer(p, t);
          return { kind: null, snap: 10 };
        }
        exercise(p, "deadlift", Math.acos(1 - 2 * up) / (Math.PI * 2), t, 1);
        const shake = MOTION_PREF || boss.phase !== "lift" ? 0 : 0.012 + up * 0.03;
        p.shL += Math.sin(t * 61) * shake;
        p.shR += Math.sin(t * 67) * shake;
        p.torso += Math.sin(t * 53) * shake * 0.6;
        p.head += Math.sin(t * 47) * shake;
        return { kind: "deadlift", snap: 34, bend: boss.phase === "intro" ? 0 : 0.035 + up * 0.075 };
      }
      if (st.workout) {
        const kind = PROPS[rhythm.index].kind;
        if (st.workout.result) {
          if (st.workout.result.grade !== "C" && !["plunge", "sauna", "mat", "benchpress"].includes(kind)) cheer(p, t);
          else exercise(p, kind, 1, t, 0.2);
          return { kind: null, snap: 12 };
        }
        const rep = rhythm.repAge < 0 ? 1 : rhythm.repAge / rhythm.repDur;
        phase.current += dt * (0.5 + rhythm.effort);
        exercise(p, kind, rep, t, rhythm.effort);
        return { kind, snap: 26 };
      }
      if (!live.grounded) {
        air(p, 2);
        return { kind: null, snap: 14 };
      }
      if (live.speed > 0.35) {
        const amt = Math.min(1, Math.max(0, (live.speed - 1.5) / 7));
        phase.current += dt * (4.5 + live.speed * 1.15);
        run(p, phase.current, amt);
        return { kind: null, snap: 24 };
      }
      idle(p, t);
      return { kind: null, snap: 11 };
    },
    []
  );

  return (
    <group ref={g}>
      <group ref={shadow}><Blob r={0.6} /></group>
      <Athlete look={LOOK} drive={drive} scale={1.05} hero />
    </group>
  );
}
