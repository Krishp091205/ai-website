import type { EquipmentKind } from "./level";

/**
 * Per-frame values live here, outside React. Writing them to the store every
 * frame made every HUD component re-check itself 60 times a second.
 */
export const live = {
  x: 0,
  y: 0.16,
  z: 0,
  /** where the camera looks */
  yaw: -Math.PI / 2,
  pitch: -0.08,
  /** where the athlete's body faces */
  face: -Math.PI / 2,
  speed: 0,
  grounded: true,
  /** camera kick, decays to 0 */
  punch: 0,
  /** seconds since the last light ripple, and its strength */
  rippleAge: 99,
  ripplePower: 0,
};

export type Judge = "perfect" | "good" | "miss";

export const BEATS = 10;
export const PERFECT_WINDOW = 0.1;
export const GOOD_WINDOW = 0.23;

/** The rhythm engine for one set. The store only hears about events. */
export const set = {
  active: false,
  index: -1,
  kind: "deadlift" as EquipmentKind,
  t: 0,
  nextAt: 0,
  period: 1.05,
  beat: 0,
  judged: false,
  /** seconds since the current rep began; -1 when resting */
  repAge: -1,
  repDur: 0.8,
  /** 0..1, how hard the athlete is going */
  effort: 0,
  combo: 0,
  half: false,
};

export function ripple(power: number) {
  live.rippleAge = 0;
  live.ripplePower = power;
}

export type BossPhase = "intro" | "lift" | "freeze" | "win";

/** The final lift. Mash to raise the bar; `power` is how far up it is. */
export const boss = {
  phase: "intro" as BossPhase,
  /** seconds in this phase */
  t: 0,
  power: 0,
  /** smoothed, for posing */
  shown: 0,
  /** seconds spent lifting */
  time: 0,
  beat: 0,
  /** 0 lights on, 1 blackout */
  dark: 0,
};

export const BOSS_KG = 300;
