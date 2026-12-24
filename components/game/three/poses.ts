import type { EquipmentKind } from "../level";

/** Joint angles in radians. Positive hip/shoulder swings the limb forward. */
export const JOINTS = [
  "x", "y", "z", "hip", "lean", "torso", "twist", "head",
  "shL", "shR", "abL", "abR", "elL", "elR",
  "hL", "hR", "kL", "kR", "sL", "sR", "flat",
] as const;
export type Pose = Record<(typeof JOINTS)[number], number>;

export const LEG = 0.43;
export const STAND = 0.855;

export const newPose = (): Pose => Object.fromEntries(JOINTS.map((j) => [j, 0])) as Pose;

/** Two-bone leg solver: ankle sits `h` below and `f` in front of the hip. */
function leg(p: Pose, side: "L" | "R", h: number, f: number) {
  const d = Math.min(LEG * 2 - 0.002, Math.hypot(h, f));
  const a = Math.acos(d / (LEG * 2));
  const hip = Math.atan2(f, h) + a;
  if (side === "L") { p.hL = hip; p.kL = -2 * a; } else { p.hR = hip; p.kR = -2 * a; }
}
const legs = (p: Pose, h: number, f = 0) => { leg(p, "L", h, f); leg(p, "R", h, f); p.hip = h; p.z += f; };
const arms = (p: Pose, sh: number, el: number, ab = 0.1) => {
  p.shL = p.shR = sh; p.elL = p.elR = el; p.abL = p.abR = ab;
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const PI = Math.PI;

function base(p: Pose) {
  for (const j of JOINTS) p[j] = 0;
  p.hip = STAND;
  p.flat = 1;
  p.sL = p.sR = 0.09;
}

export function idle(p: Pose, t: number) {
  base(p);
  const b = Math.sin(t * 1.9);
  legs(p, STAND - 0.012 + b * 0.005);
  arms(p, 0.02 + b * 0.02, 0.32, 0.2);
  p.torso = 0.03 + b * 0.012;
  p.head = -0.03;
  p.twist = Math.sin(t * 0.6) * 0.05;
}

/** `amt` 0..1 blends a walk into a full sprint. */
export function run(p: Pose, ph: number, amt: number) {
  base(p);
  p.flat = 0.35;
  const s = Math.sin(ph), c = Math.cos(ph);
  const swing = mix(0.5, 1.05, amt);
  const fold = mix(0.75, 1.9, amt);
  p.hL = s * swing + amt * 0.22;
  p.hR = -s * swing + amt * 0.22;
  p.kL = -(0.18 + Math.max(0, c) * fold);
  p.kR = -(0.18 + Math.max(0, -c) * fold);
  p.shL = -s * swing * 0.95;
  p.shR = s * swing * 0.95;
  p.elL = p.elR = mix(0.5, 1.65, amt);
  p.abL = p.abR = 0.16;
  p.torso = -mix(0.05, 0.3, amt);
  p.head = mix(0.02, 0.2, amt);
  p.twist = s * mix(0.08, 0.2, amt);
  p.sL = p.sR = 0.03;
  p.hip = STAND - 0.05 + Math.abs(c) * mix(0.02, 0.09, amt);
}

export function air(p: Pose, vy: number) {
  base(p);
  p.flat = 0.2;
  const up = Math.max(-1, Math.min(1, vy / 5));
  p.hL = 1.0; p.kL = -1.5; p.hR = -0.15; p.kR = -0.7;
  p.shL = mix(0.6, 2.6, (up + 1) / 2); p.shR = mix(0.4, 2.3, (up + 1) / 2);
  p.abL = p.abR = 0.5; p.elL = p.elR = 0.5;
}

export function cheer(p: Pose, t: number) {
  base(p);
  const b = Math.abs(Math.sin(t * 5));
  legs(p, STAND - 0.1 * (1 - b));
  p.y = b * 0.12;
  arms(p, 2.9, 0.35 + b * 0.2, 0.45);
  p.head = 0.2;
}

export function jack(p: Pose, t: number) {
  base(p);
  const s = (1 - Math.cos(t * 6)) / 2;
  legs(p, STAND - 0.06 * (1 - s));
  p.y = Math.abs(Math.sin(t * 6)) * 0.1;
  p.abL = p.abR = mix(0.2, 2.75, s);
  p.elL = p.elR = 0.2;
  p.sL = p.sR = mix(0.03, 0.42, s);
}

/** How high the athlete stands at each station. */
export const LIFT_Y: Partial<Record<EquipmentKind, number>> = {
  deadlift: 0.16, treadmill: 0.21, squatrack: 0.055, benchpress: 0, mat: 0.05,
};

/**
 * One exercise. `rep` is 0..1 through the current rep (1 when resting),
 * `t` runs all the time for the machines that never stop.
 */
export function exercise(p: Pose, kind: EquipmentKind, rep: number, t: number, effort: number) {
  base(p);
  // 0 at rest, 1 at the hard point, back to 0
  const s = (1 - Math.cos(Math.min(1, rep) * PI * 2)) / 2;
  switch (kind) {
    case "deadlift": {
      const u = s; // 0 down at the floor, 1 locked out
      legs(p, mix(0.56, STAND, u), mix(0.2, 0, u));
      const lean = mix(1.02, -0.06, u);
      p.torso = -lean;
      arms(p, lean + mix(0.06, 0.12, u), 0.02, 0.12);
      p.head = mix(0.55, 0, u);
      p.sL = p.sR = 0.14;
      break;
    }
    case "squatrack": {
      legs(p, mix(STAND - 0.01, 0.42, s), mix(0, 0.24, s));
      p.torso = -mix(0.06, 0.72, s);
      p.head = mix(0, 0.45, s);
      arms(p, -0.55, 2.35, 0.62);
      p.sL = p.sR = 0.2;
      break;
    }
    case "benchpress": {
      p.lean = PI / 2;
      p.hip = 0.6; p.z = -0.1; p.flat = 0;
      p.hL = p.hR = -0.25; p.kL = p.kR = -1.25; p.sL = p.sR = 0.28;
      const sh = mix(1.52, 0.05, s);
      arms(p, sh, PI / 2 - sh, mix(0.12, 0.5, s));
      break;
    }
    case "treadmill":
      run(p, t * mix(8, 15, effort), mix(0.35, 1, effort));
      break;
    case "bike": {
      const w = t * mix(5, 13, effort);
      p.hip = 1.0; p.flat = 0.7; p.z = 0.1;
      leg(p, "L", 0.62 + Math.cos(w) * 0.16, 0.3 + Math.sin(w) * 0.16);
      leg(p, "R", 0.62 - Math.cos(w) * 0.16, 0.3 - Math.sin(w) * 0.16);
      p.torso = -0.38; p.head = 0.3;
      p.shL = 1.15 + Math.sin(w) * 0.28; p.shR = 1.15 - Math.sin(w) * 0.28;
      p.elL = 0.75 - Math.sin(w) * 0.5; p.elR = 0.75 + Math.sin(w) * 0.5;
      p.abL = p.abR = 0.02; p.twist = Math.sin(w) * 0.12; p.sL = p.sR = 0.03;
      break;
    }
    case "rower": {
      const w = t * mix(2.6, 5.4, effort);
      const u = (1 - Math.cos(w)) / 2;
      p.hip = 0.46; p.flat = 0;
      const f = mix(0.4, 0.8, u);
      leg(p, "L", 0.13, f); leg(p, "R", 0.13, f);
      p.z = f - 0.62;
      p.torso = mix(-0.5, 0.42, u); p.head = mix(0.3, -0.25, u);
      const pull = Math.max(0, (u - 0.55) / 0.45);
      arms(p, mix(1.62, 0.5, pull) - p.torso * 0.6, mix(0.05, 1.75, pull), 0.08);
      break;
    }
    case "dumbbells": {
      legs(p, STAND - 0.02);
      const a = (1 - Math.cos(t * mix(2, 4, effort))) / 2;
      const l = Math.max(s, 0);
      arms(p, 0.05, 0.2, 0.12);
      p.elL = 0.2 + 2.1 * l; p.elR = 0.2 + 2.1 * (rep < 1 ? l : a * 0.12);
      p.torso = 0.04 * l;
      break;
    }
    case "press": {
      legs(p, STAND - 0.05 * (1 - s));
      const sh = mix(0.75, 3.0, s);
      arms(p, sh, Math.max(0.05, PI - sh), mix(0.5, 0.12, s));
      p.head = 0.15 * s;
      break;
    }
    case "kettlebell": {
      // rest is the hinge, the rep swings up to shoulder height
      legs(p, mix(0.7, STAND, s), mix(0.22, 0, s));
      const lean = mix(0.95, -0.12, s);
      p.torso = -lean;
      arms(p, mix(-0.45, 1.55, s) + lean, 0.05, -0.12);
      p.head = mix(0.5, 0, s);
      p.sL = p.sR = 0.24;
      break;
    }
    case "plyobox": {
      if (rep >= 1) { legs(p, STAND - 0.12); arms(p, -0.4, 0.5, 0.2); p.torso = -0.3; break; }
      const j = rep < 0.5 ? rep / 0.5 : (1 - rep) / 0.5; // up on the box, then back
      const fly = Math.min(1, j * 1.35);
      const arc = Math.sin(fly * PI) * 0.42;
      const tuck = Math.sin(fly * PI);
      legs(p, STAND - 0.18 - tuck * 0.22, tuck * 0.2);
      p.z = -1.0 * fly; p.y = 0.6 * Math.min(1, fly * 1.5) + arc;
      p.torso = -0.3; p.flat = 0.7;
      arms(p, mix(-0.4, 2.2, tuck), 0.6, 0.25);
      break;
    }
    case "ropes": {
      legs(p, 0.7, 0.12);
      const w = t * mix(7, 17, effort);
      p.torso = -0.42; p.head = 0.25;
      p.shL = 1.15 + Math.sin(w) * 0.45; p.shR = 1.15 - Math.sin(w) * 0.45;
      p.elL = p.elR = 0.5; p.abL = p.abR = 0.12; p.sL = p.sR = 0.24;
      break;
    }
    case "medball": {
      const up = rep >= 1 ? 0 : rep < 0.45 ? rep / 0.45 : Math.max(0, 1 - (rep - 0.45) / 0.2);
      legs(p, mix(0.62, STAND, up), mix(0.22, 0, up));
      p.torso = -mix(0.85, -0.15, up);
      arms(p, mix(1.15, 2.95, up), mix(0.15, 0.35, up), -0.06);
      p.head = mix(0.35, 0.1, up); p.sL = p.sR = 0.22;
      break;
    }
    case "mat": {
      p.lean = PI / 2; p.hip = 0.2; p.z = -0.1; p.flat = 0;
      p.hL = p.hR = 0.62; p.kL = p.kR = -1.75;
      p.torso = -1.25 * s; p.head = -0.3 * s;
      arms(p, 2.3, 2.3, 0.75);
      break;
    }
    case "sauna":
    case "plunge": {
      const cold = kind === "plunge";
      p.hip = cold ? 0.34 : 0.66; p.z = cold ? 0.12 : 0.46; p.flat = 0.8;
      p.hL = p.hR = cold ? 1.75 : 1.45; p.kL = p.kR = cold ? -1.9 : -1.45;
      const breath = (Math.sin(t * 1.6) + 1) / 2;
      p.torso = 0.08 + breath * 0.05; p.sL = p.sR = 0.14;
      arms(p, mix(0.55, 2.7, s), mix(0.7, 0.3, s), mix(0.25, 0.5, s));
      if (cold) p.x = Math.sin(t * 34) * 0.006 * (1 - s); // shiver
      break;
    }
  }
}
