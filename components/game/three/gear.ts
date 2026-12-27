import type { EquipmentKind } from "../level";
import type { Builder } from "./build";
import { isReal } from "./real";
import { TOON } from "./toon";

/** Every station is modelled around an athlete at the origin, facing -Z. */
const { steel, dark, char, gold, orange, coral, teal, lilac, lime, cream } = TOON;
const RUBBER = "#26221d";
const WOOD = "#c98a4b";
const WOOD2 = "#a86f38";
const X: [number, number, number] = [0, 0, Math.PI / 2];

export function plates(b: Builder, x: number, y: number, z: number, big = true) {
  const set: [number, number, string][] = big
    ? [[0.225, 0.07, coral], [0.225, 0.06, gold], [0.16, 0.045, teal]]
    : [[0.18, 0.05, gold], [0.12, 0.04, teal]];
  for (const side of [-1, 1]) {
    let at = x;
    for (const [r, w, c] of set) {
      b.cyl(r, r, w, c, { p: [side * at, y, z], r: X, seg: 20 });
      at += w + 0.012;
    }
  }
}

export function barbell(b: Builder, y = 0, z = 0, big = true) {
  b.cyl(0.019, 0.019, 2.1, steel, { p: [0, y, z], r: X, seg: 8 });
  plates(b, 0.72, y, z, big);
}

/** One end of the 300 kg bar; two of these bend against each other. */
export function bossHalf(b: Builder, side: 1 | -1) {
  b.cyl(0.022, 0.022, 1.32, steel, { p: [side * 0.66, 0, 0], r: X, seg: 8 });
  let at = 0.62;
  for (const [r, w, c] of [[0.3, 0.1, coral], [0.3, 0.1, coral], [0.3, 0.09, gold], [0.3, 0.09, gold], [0.22, 0.07, teal], [0.17, 0.05, cream]] as const) {
    b.cyl(r, r, w, c, { p: [side * at, 0, 0], r: X, seg: 24 });
    b.cyl(r * 0.45, r * 0.45, w + 0.006, dark, { p: [side * at, 0, 0], r: X, seg: 18, ink: false });
    at += w + 0.008;
  }
}

export function dumbbell(b: Builder, color: string = coral) {
  b.cyl(0.018, 0.018, 0.2, steel, { r: X, seg: 6 });
  for (const s of [-1, 1]) b.cyl(0.07, 0.07, 0.09, color, { p: [s * 0.12, 0, 0], r: X, seg: 6 });
}

export function kettlebell(b: Builder, color: string = orange, s = 1) {
  b.ball(0.13 * s, color, { p: [0, -0.2 * s, 0], seg: 12 });
  b.ring(0.075 * s, 0.02 * s, steel, { p: [0, -0.06 * s, 0] });
}

function rack(b: Builder, c: string) {
  b.box(2.5, 0.05, 2.5, RUBBER, { p: [0, 0.025, 0] });
  b.box(1.0, 0.012, 2.3, c, { p: [0, 0.052, 0], ink: false });
  for (const x of [-0.62, 0.62])
    for (const z of [0.42, 1.12]) b.box(0.09, 2.45, 0.09, c, { p: [x, 1.25, z] });
  for (const x of [-0.62, 0.62]) {
    b.box(0.07, 0.07, 0.7, dark, { p: [x, 2.4, 0.77] });
    b.box(0.07, 0.07, 0.7, dark, { p: [x, 0.35, 0.77] });
    b.box(0.06, 0.14, 0.16, steel, { p: [x, 1.36, 0.31] });
  }
  for (const z of [0.42, 1.12]) b.box(1.3, 0.09, 0.07, dark, { p: [0, 2.4, z] });
  b.cyl(0.2, 0.2, 0.06, teal, { p: [-0.72, 0.8, 1.12], r: X, seg: 18 });
  b.cyl(0.2, 0.2, 0.06, gold, { p: [0.72, 0.8, 1.12], r: X, seg: 18 });
}

function dumbbellWall(b: Builder, c: string) {
  for (const x of [-1.15, 1.15]) b.box(0.1, 1.25, 0.6, dark, { p: [x, 0.62, 0.95] });
  const cols = [c, teal, orange];
  [0.32, 0.68, 1.04].forEach((y, row) => {
    b.box(2.3, 0.05, 0.42, steel, { p: [0, y, 0.92], r: [-0.25, 0, 0] });
    for (let i = 0; i < 5; i++) {
      const x = -0.88 + i * 0.44;
      for (const d of [-0.1, 0.1])
        b.cyl(0.075, 0.075, 0.13, cols[row], { p: [x + d, y + 0.11, 0.9], r: X, seg: 6 });
    }
  });
}

export function gear(b: Builder, kind: EquipmentKind, c: string) {
  switch (kind) {
    case "treadmill":
      b.box(0.86, 0.16, 2.0, char, { p: [0, 0.1, 0] });
      b.box(0.6, 0.03, 1.86, RUBBER, { p: [0, 0.195, 0], ink: false });
      for (const x of [-0.37, 0.37]) {
        b.box(0.08, 0.05, 1.9, c, { p: [x, 0.2, 0] });
        b.box(0.07, 1.1, 0.1, steel, { p: [x, 0.72, -0.78], r: [0.12, 0, 0] });
        b.box(0.05, 0.05, 0.7, dark, { p: [x, 1.02, -0.5] });
      }
      b.box(0.86, 0.46, 0.09, dark, { p: [0, 1.38, -0.86], r: [-0.3, 0, 0] });
      b.box(0.72, 0.32, 0.02, c, { p: [0, 1.385, -0.805], r: [-0.3, 0, 0], glow: true });
      break;
    case "bike":
      b.box(0.6, 0.07, 0.1, dark, { p: [0, 0.05, 0.55] }).box(0.6, 0.07, 0.1, dark, { p: [0, 0.05, -0.75] });
      b.box(0.1, 0.1, 1.35, c, { p: [0, 0.16, -0.1] });
      b.box(0.09, 0.7, 0.1, c, { p: [0, 0.5, 0.24] });
      b.box(0.26, 0.08, 0.32, dark, { p: [0, 0.89, 0.12] });
      b.cyl(0.4, 0.4, 0.16, char, { p: [0, 0.6, -0.68], r: X, seg: 24 });
      b.ring(0.33, 0.025, c, { p: [0.09, 0.6, -0.68], r: [0, Math.PI / 2, 0], glow: true });
      b.ring(0.33, 0.025, c, { p: [-0.09, 0.6, -0.68], r: [0, Math.PI / 2, 0], glow: true });
      for (const x of [-0.26, 0.26]) b.box(0.05, 0.95, 0.05, steel, { p: [x, 0.86, -0.5], r: [-0.1, 0, 0] });
      b.box(0.34, 0.2, 0.05, dark, { p: [0, 1.16, -0.68] });
      break;
    case "rower":
      b.box(0.12, 0.08, 2.1, steel, { p: [0, 0.3, 0.1] });
      b.box(0.5, 0.06, 0.1, dark, { p: [0, 0.05, 1.05] }).box(0.08, 0.28, 0.08, dark, { p: [0, 0.18, 1.05] });
      b.box(0.6, 0.06, 0.12, dark, { p: [0, 0.05, -1.0] });
      b.cyl(0.34, 0.34, 0.16, char, { p: [0, 0.42, -1.1], r: X, seg: 24 });
      b.ring(0.27, 0.025, c, { p: [0.09, 0.42, -1.1], r: [0, Math.PI / 2, 0], glow: true });
      b.ring(0.27, 0.025, c, { p: [-0.09, 0.42, -1.1], r: [0, Math.PI / 2, 0], glow: true });
      for (const x of [-0.13, 0.13]) b.box(0.13, 0.3, 0.04, c, { p: [x, 0.3, -0.68], r: [-0.7, 0, 0] });
      b.box(0.05, 0.5, 0.05, steel, { p: [0, 0.85, -1.05] }).box(0.3, 0.2, 0.04, dark, { p: [0, 1.12, -1.02] });
      break;
    case "squatrack":
      rack(b, c);
      break;
    case "benchpress":
      b.box(2.5, 0.05, 2.6, RUBBER, { p: [0, 0.025, 0.2] });
      b.box(0.34, 0.1, 1.25, c, { p: [0, 0.43, 0.42] });
      b.box(0.1, 0.36, 0.1, steel, { p: [0, 0.2, 0.0] }).box(0.5, 0.06, 0.1, steel, { p: [0, 0.08, 0.95] });
      b.box(0.1, 0.36, 0.1, steel, { p: [0, 0.2, 0.92] });
      for (const x of [-0.52, 0.52]) {
        b.box(0.08, 1.05, 0.08, dark, { p: [x, 0.55, 0.92] });
        b.box(0.07, 0.12, 0.14, steel, { p: [x, 1.07, 0.88] });
      }
      break;
    case "dumbbells":
    case "press":
      dumbbellWall(b, c);
      break;
    case "kettlebell":
      b.box(2.4, 0.1, 0.5, dark, { p: [0, 0.3, 0.9] });
      for (const x of [-1.05, 1.05]) b.box(0.1, 0.3, 0.46, steel, { p: [x, 0.15, 0.9] });
      [coral, gold, teal, lilac, lime].forEach((k, i) => {
        const s = 0.8 + i * 0.13;
        b.at([-0.88 + i * 0.44, 0.35 + 0.33 * s, 0.9], 0, () => kettlebell(b, k, s));
      });
      break;
    case "plyobox":
      b.box(0.8, 0.6, 0.8, c, { p: [0, 0.3, -1.0] });
      b.box(0.4, 0.09, 0.02, dark, { p: [0, 0.42, -0.595], ink: false });
      b.box(0.8, 0.95, 0.8, orange, { p: [1.05, 0.475, -1.25] });
      b.box(0.8, 0.35, 0.8, coral, { p: [-1.0, 0.175, -1.1] });
      break;
    case "ropes":
      b.box(0.5, 0.5, 0.3, dark, { p: [0, 0.25, -3.6] });
      b.ring(0.13, 0.035, c, { p: [0, 0.4, -3.42] });
      b.box(2.2, 0.03, 4.4, RUBBER, { p: [0, 0.015, -1.6] });
      break;
    case "medball":
      for (const x of [-0.5, 0.5]) b.box(0.07, 1.3, 0.4, dark, { p: [x, 0.65, 0.95] });
      [[0.25, coral], [0.65, gold], [1.05, c]].forEach(([y, k]) => {
        b.box(1.0, 0.05, 0.36, steel, { p: [0, y as number, 0.95] });
        for (const x of [-0.24, 0.24]) b.ball(0.16, k as string, { p: [x, (y as number) + 0.18, 0.95] });
      });
      break;
    case "mat":
      b.box(1.0, 0.05, 2.3, c, { p: [0, 0.025, 0.15] });
      b.box(0.8, 0.012, 2.1, "#c9b8ff", { p: [0, 0.052, 0.15], ink: false });
      b.cyl(0.11, 0.11, 0.6, teal, { p: [0.95, 0.11, 0.5], r: [Math.PI / 2, 0, 0] });
      b.ball(0.34, coral, { p: [-1.05, 0.34, 0.9], seg: 18 });
      break;
    case "sauna":
      b.box(2.3, 0.1, 2.0, WOOD2, { p: [0, 0.05, 0.1] });
      b.box(2.3, 2.3, 0.1, WOOD, { p: [0, 1.2, 1.05] });
      for (const x of [-1.1, 1.1]) b.box(0.1, 2.3, 2.0, WOOD, { p: [x, 1.2, 0.1] });
      for (let i = 0; i < 5; i++) b.box(2.1, 0.03, 0.02, WOOD2, { p: [0, 0.5 + i * 0.42, 0.985], ink: false });
      b.box(2.4, 0.12, 2.1, WOOD2, { p: [0, 2.4, 0.1] });
      b.box(2.0, 0.1, 0.65, WOOD2, { p: [0, 0.5, 0.62] });
      b.box(0.4, 0.5, 0.4, dark, { p: [0.8, 0.35, -0.5] });
      for (let i = 0; i < 4; i++) b.ball(0.09, isReal() ? "#e0631c" : orange, { p: [0.68 + (i % 2) * 0.22, 0.64, -0.6 + (i >> 1) * 0.2], glow: true, seg: 7 });
      b.box(2.0, 0.04, 0.04, orange, { p: [0, 2.28, -0.85], glow: true });
      break;
    case "plunge":
      b.cyl(1.0, 0.9, 0.78, teal, { p: [0, 0.39, 0], seg: 22 });
      b.cyl(0.88, 0.88, 0.02, "#c8fbff", { p: [0, 0.78, 0], glow: !isReal(), seg: 22 });
      b.ring(0.96, 0.06, cream, { p: [0, 0.79, 0], r: [Math.PI / 2, 0, 0] });
      b.box(0.8, 0.25, 0.4, WOOD, { p: [0, 0.12, -1.2] });
      b.box(0.3, 0.2, 0.22, "#ffffff", { p: [0.4, 0.82, 0.35], r: [0.3, 0.5, 0], glow: !isReal() });
      b.box(0.24, 0.18, 0.24, "#ffffff", { p: [-0.45, 0.82, 0.4], r: [0.1, 0.9, 0.2], glow: !isReal() });
      break;
    case "deadlift":
      break;
  }
}

/** Bars that lift off the station when someone trains there. */
export const LOOSE: Partial<Record<EquipmentKind, { y: number; z: number }>> = {
  deadlift: { y: 0.39, z: -0.2 },
  squatrack: { y: 1.46, z: 0.3 },
  benchpress: { y: 1.17, z: 0.88 },
};
