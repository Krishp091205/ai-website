"use client";

import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { CIRCUIT, COLLISION_MAP, PROPS, ROOM_BY_ID, STAGE, TERMINALS } from "./level";
import { IS_MOBILE, useGame, type WorldZoneId } from "./store";
import { useInput } from "./input";
import { sound } from "./sound";
import { BEATS, BOSS_KG, GOOD_WINDOW, PERFECT_WINDOW, boss, live, ripple, set as rhythm } from "./live";
import { LIFT_Y } from "./three/poses";

const RADIUS = 0.45;
const MAX_SPEED = 5.2;
const SPRINT_MULT = 1.75;
const JUMP_VELOCITY = 6.4;
const GRAVITY = 17;
const ZONES: WorldZoneId[] = ["cardio", "strength", "recovery", "weights", "functional", "exit"];

const SOLIDS: [number, number, number][] = [
  ...PROPS.filter((p) => p.solid).map((p): [number, number, number] => [p.position[0], p.position[2], p.solid]),
  ...TERMINALS.map((t): [number, number, number] => [t.position[0], t.position[2], 0.75]),
  ...[-14, 14].flatMap((x) => [-10, 10].map((z): [number, number, number] => [x, z, 0.55])),
  [3.9, 3.4, 0.45],
  [-3.9, -3.4, 0.45],
];

function zoneAt(x: number, z: number): WorldZoneId {
  for (const id of ZONES) {
    const m = ROOM_BY_ID[id];
    if (x >= m.x0 && x <= m.x1 && z >= m.z0 && z <= m.z1) return id;
  }
  return "entry";
}

const groundAt = (x: number, z: number) => (Math.hypot(x, z) < STAGE.r ? STAGE.h : 0);

/** Nearest thing to use. Index into PROPS, or PROPS.length + n for a kiosk. */
function findTarget(): number {
  let best = -1;
  let bestD = Infinity;
  PROPS.forEach((p, i) => {
    const d = Math.hypot(live.x - p.position[0], live.z - p.position[2]);
    if (d <= p.radius && d < bestD) [best, bestD] = [i, d];
  });
  TERMINALS.forEach((t, i) => {
    const d = Math.hypot(live.x - t.position[0], live.z - t.position[2]);
    if (d <= t.radius && d < bestD) [best, bestD] = [PROPS.length + i, d];
  });
  return best;
}

const typing = (e: KeyboardEvent) =>
  e.target instanceof HTMLElement && !!e.target.closest("input, textarea, select, [contenteditable]");

/** Advance the beat, and count a beat nobody pressed as a miss. */
function tickWorkout(dt: number) {
  const st = useGame.getState();
  rhythm.t += dt;
  if (rhythm.repAge >= 0) {
    rhythm.repAge += dt;
    if (rhythm.repAge > rhythm.repDur) rhythm.repAge = -1;
  }
  if (!rhythm.half && rhythm.t > rhythm.nextAt - rhythm.period / 2) {
    rhythm.half = true;
    sound.hat();
  }
  if (rhythm.t >= rhythm.nextAt && rhythm.t - dt < rhythm.nextAt) sound.kick(rhythm.combo, rhythm.beat);
  if (rhythm.t > rhythm.nextAt + GOOD_WINDOW) {
    if (!rhythm.judged) st.judgeRep("miss");
    rhythm.judged = false;
    rhythm.half = false;
    rhythm.beat += 1;
    // the pace climbs while the combo holds
    rhythm.period = Math.max(0.72, 1.05 - rhythm.combo * 0.035);
    rhythm.nextAt += rhythm.period;
    if (rhythm.beat >= BEATS) st.finishWorkout(PROPS[rhythm.index].zone);
  }
}

function toPhase(phase: typeof boss.phase) {
  boss.phase = phase;
  boss.t = 0;
  const b = useGame.getState().boss;
  if (b) useGame.setState({ boss: { ...b, phase } });
}

/** One heave on the bar. Harder near the top. */
function heave() {
  if (boss.phase !== "lift") return;
  boss.power = Math.min(1, boss.power + 0.076 * (1 - 0.35 * boss.power));
  live.punch = Math.max(live.punch, 0.25 + boss.power * 0.3);
  sound.strain(boss.power);
  if (boss.power >= 0.985) {
    boss.power = 1;
    toPhase("freeze");
  }
}

function tickBoss(dt: number) {
  boss.t += dt;
  const before = boss.t - dt;
  if (boss.phase === "intro") {
    if (before < 1 && boss.t >= 1) {
      sound.spotlight();
      live.punch = 0.8;
    }
    if (boss.t > 3.1) toPhase("lift");
  } else if (boss.phase === "lift") {
    if (boss.power > 0) boss.time += dt;
    // gravity eases off over time, so slower tappers still get there
    const ease = Math.max(0.15, 1 - Math.max(0, boss.time - 6) * 0.1);
    boss.power = Math.max(0, boss.power - (0.09 + 0.11 * boss.power) * ease * dt);
    boss.beat += dt * (1.3 + boss.power * 2);
    if (boss.beat > 1) {
      boss.beat -= 1;
      sound.heart(boss.power);
    }
  } else if (boss.phase === "freeze" && boss.t > 0.34) {
    toPhase("win");
    useGame.getState().winBoss();
    live.punch = 2.4;
    ripple(2.2);
    sound.lockout();
    try {
      navigator.vibrate?.([60, 40, 160]);
    } catch {
      /* unsupported */
    }
  } else if (boss.phase === "win" && before < 1.5 && boss.t >= 1.5) {
    // the bar comes down
    live.punch = 1.6;
    ripple(1.4);
    sound.blackout();
  }
  boss.shown += (boss.power - boss.shown) * (1 - Math.exp(-dt * 12));
}

export function pressBeat() {
  if (useGame.getState().boss) return heave();
  if (!rhythm.active || rhythm.judged) return;
  const off = Math.abs(rhythm.t - rhythm.nextAt);
  if (off > rhythm.period * 0.55) return; // far too early: ignore, do not punish
  rhythm.judged = true;
  useGame.getState().judgeRep(off <= PERFECT_WINDOW ? "perfect" : off <= GOOD_WINDOW ? "good" : "miss");
}

export default function PlayerController() {
  const vel = useRef(new THREE.Vector3());
  const stride = useRef(0);
  const target = useRef(-2);

  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    const st = useGame.getState();
    const input = useInput.getState();

    if (st.screen !== "gym") {
      input.drain();
      return;
    }
    if (st.portalNext) {
      live.speed = 0;
      vel.current.set(0, 0, 0);
      input.drain();
      return;
    }

    boss.dark += ((st.boss && boss.phase !== "win" ? 1 : 0) - boss.dark) * (1 - Math.exp(-dt * (st.boss && boss.phase !== "win" ? 14 : 5)));
    if (st.boss) {
      tickBoss(dt);
      live.y = STAGE.h;
      live.speed = 0;
      vel.current.set(0, 0, 0);
      input.drain();
      return;
    }

    // ---- training: the station holds the player ----
    if (st.workout) {
      if (rhythm.active) tickWorkout(dt);
      const p = PROPS[rhythm.index];
      const k = 1 - Math.exp(-dt * 9);
      live.x += (p.position[0] - live.x) * k;
      live.z += (p.position[2] - live.z) * k;
      live.y += ((LIFT_Y[p.kind] ?? 0) - live.y) * k;
      live.face += Math.atan2(Math.sin(p.rotY - live.face), Math.cos(p.rotY - live.face)) * k;
      live.speed = 0;
      vel.current.set(0, 0, 0);
      input.drain();
      return;
    }

    // ---- look ----
    const sens = st.settings.mouseSensitivity * (IS_MOBILE ? 0.0052 : 0.0022);
    live.yaw -= input.lookX * sens;
    live.pitch = THREE.MathUtils.clamp(live.pitch - input.lookY * sens, -0.95, 0.6);

    // ---- move ----
    let fwd = input.fwd + input.joy.y;
    let side = input.strafe + input.joy.x;
    const len = Math.hypot(fwd, side);
    if (len > 1) { fwd /= len; side /= len; }
    const sprint = (input.sprint || (input.joyActive && len > 0.98 && input.sprint)) && len > 0.1;
    const max = MAX_SPEED * (sprint ? SPRINT_MULT : 1);
    const sin = Math.sin(live.yaw), cos = Math.cos(live.yaw);
    const wx = (-sin * fwd + cos * side) * max;
    const wz = (-cos * fwd - sin * side) * max;
    // frame-rate independent: quick to start, a touch of slide to stop
    const k = 1 - Math.exp(-dt * (len > 0.05 ? 11 : 9) * (live.grounded ? 1 : 0.35));
    vel.current.x += (wx - vel.current.x) * k;
    vel.current.z += (wz - vel.current.z) * k;

    if (input.jump && live.grounded) {
      vel.current.y = JUMP_VELOCITY;
      live.grounded = false;
      useInput.setState({ jump: false });
      sound.hover();
    }

    // ---- collide ----
    let x = live.x + vel.current.x * dt;
    let z = live.z + vel.current.z * dt;
    for (let pass = 0; pass < 3; pass++) {
      let hit = false;
      for (const r of COLLISION_MAP) {
        const cx = THREE.MathUtils.clamp(x, r[0], r[2]);
        const cz = THREE.MathUtils.clamp(z, r[1], r[3]);
        const dx = x - cx, dz = z - cz;
        const d = Math.hypot(dx, dz);
        if (d >= RADIUS) continue;
        hit = true;
        if (d > 1e-4) {
          x = cx + (dx / d) * RADIUS;
          z = cz + (dz / d) * RADIUS;
        } else {
          const e = [x - r[0], r[2] - x, z - r[1], r[3] - z];
          const m = e.indexOf(Math.min(...e));
          if (m === 0) x = r[0] - RADIUS;
          else if (m === 1) x = r[2] + RADIUS;
          else if (m === 2) z = r[1] - RADIUS;
          else z = r[3] + RADIUS;
        }
      }
      for (const [sx, sz, sr] of SOLIDS) {
        const dx = x - sx, dz = z - sz;
        const d = Math.hypot(dx, dz);
        if (d >= sr + RADIUS) continue;
        hit = true;
        const n = d || 1;
        x = sx + ((d ? dx : 1) / n) * (sr + RADIUS);
        z = sz + (dz / n) * (sr + RADIUS);
      }
      if (!hit) break;
    }
    const moved = dt > 0 ? Math.hypot(x - live.x, z - live.z) / dt : 0;
    live.x = x;
    live.z = z;

    const ground = groundAt(x, z);
    if (live.grounded) {
      live.y += (ground - live.y) * (1 - Math.exp(-dt * 18));
      vel.current.y = 0;
    } else {
      vel.current.y -= GRAVITY * dt;
      live.y += vel.current.y * dt;
      if (live.y <= ground && vel.current.y <= 0) {
        live.y = ground;
        live.grounded = true;
        sound.step(true);
      }
    }
    live.speed = Math.min(moved, max);
    if (live.speed > 0.35) {
      const want = Math.atan2(-vel.current.x, -vel.current.z);
      live.face += Math.atan2(Math.sin(want - live.face), Math.cos(want - live.face)) * (1 - Math.exp(-dt * 12));
      stride.current += live.speed * dt;
      if (stride.current > (sprint ? 2.1 : 1.4) && live.grounded) {
        stride.current = 0;
        sound.step(sprint);
      }
    }

    const zone = zoneAt(x, z);
    if (zone !== st.currentZone) st.setCurrentZone(zone);

    // ---- use ----
    const t = findTarget();
    const id = t < 0 ? null : String(t);
    if (t !== target.current || id !== st.interactingId) {
      target.current = t;
      const label = t < 0 ? null : t === 0 && st.stamps.length >= CIRCUIT.length ? `FINAL LIFT, ${BOSS_KG} KG` : t < PROPS.length ? PROPS[t].label : `OPEN ${TERMINALS[t - PROPS.length].label}`;
      st.setInteraction(id, label);
    }
    if (input.interact && t >= 0) {
      sound.whoosh();
      if (t >= PROPS.length) st.openPortal(TERMINALS[t - PROPS.length].id);
      else if (t === 0 && st.stamps.length >= CIRCUIT.length) st.startBoss();
      else st.beginWorkout(t, PROPS[t]);
    }
    input.drain();
  });

  // ---- keyboard ----
  useEffect(() => {
    const key = (down: boolean) => (e: KeyboardEvent) => {
      if (typing(e)) return;
      const st = useGame.getState();
      if (st.screen !== "gym" || st.portalNext || st.mapOpen) return;
      const k = e.key.toLowerCase();
      const input = useInput.getState();
      if (st.workout || st.boss) {
        if (!down || e.repeat) return;
        if (k === "e" || k === " ") {
          e.preventDefault();
          pressBeat();
        }
        return;
      }
      const v = down ? 1 : 0;
      const release = (axis: "fwd" | "strafe", val: number) => {
        if (down) input.setKeys({ [axis]: val });
        else if (input[axis] === val) input.setKeys({ [axis]: 0 });
      };
      if (k === "w" || k === "arrowup") release("fwd", 1);
      else if (k === "s" || k === "arrowdown") release("fwd", -1);
      else if (k === "d" || k === "arrowright") release("strafe", 1);
      else if (k === "a" || k === "arrowleft") release("strafe", -1);
      else if (k === "shift") input.setKeys({ sprint: !!v });
      else if (k === " ") {
        // space still presses a focused button
        if (e.target instanceof HTMLElement && e.target.closest("button")) return;
        e.preventDefault();
        if (!e.repeat) input.setKeys({ jump: down });
      } else if (k === "e" && down && !e.repeat) input.press();
    };
    const down = key(true);
    const up = key(false);
    const blur = () => useInput.getState().resetAll();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, []);

  // ---- mouse: click the world to look freely, or drag where locking is blocked ----
  useEffect(() => {
    if (IS_MOBILE) return;
    let drag = false;
    const down = (e: MouseEvent) => {
      const st = useGame.getState();
      if (st.screen !== "gym" || st.portalNext || st.mapOpen || st.workout || st.boss || st.profilePanel) return;
      if ((e.target as HTMLElement).closest?.("button, a, input, [role=dialog]")) return;
      drag = true;
      try {
        const r = document.body.requestPointerLock?.() as unknown as Promise<void> | undefined;
        r?.catch?.(() => {});
      } catch {
        /* dragging still works */
      }
    };
    const up = () => { drag = false; };
    const move = (e: MouseEvent) => {
      if (document.pointerLockElement || drag) useInput.getState().applyLook(e.movementX, e.movementY);
    };
    const change = () => {
      const on = document.pointerLockElement != null;
      if (!on) useInput.getState().resetAll();
      useGame.setState({ pointerLocked: on });
    };
    document.addEventListener("mousedown", down);
    document.addEventListener("mouseup", up);
    document.addEventListener("mousemove", move);
    document.addEventListener("pointerlockchange", change);
    return () => {
      document.removeEventListener("mousedown", down);
      document.removeEventListener("mouseup", up);
      document.removeEventListener("mousemove", move);
      document.removeEventListener("pointerlockchange", change);
    };
  }, []);

  return null;
}
