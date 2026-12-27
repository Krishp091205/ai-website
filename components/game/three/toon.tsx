"use client";

import * as THREE from "three";
import { inkSolids, isReal, realGlow, realMaterial } from "./real";

/** Four hard light bands — the core of the cel-shaded look. One shared texture. */
let gradient: THREE.DataTexture | null = null;
export function toonGradient() {
  if (!gradient) {
    const steps = new Uint8Array(BANDS);
    gradient = new THREE.DataTexture(steps, steps.length, 1, THREE.RedFormat);
    gradient.minFilter = THREE.NearestFilter;
    gradient.magFilter = THREE.NearestFilter;
    gradient.generateMipmaps = false;
    gradient.needsUpdate = true;
  }
  return gradient;
}

/** Cartoon ink. Used for every silhouette outline and UI border. */
export const INK = "#0b0908";

/** Flat, saturated pop palette. Information colours stay untouched in data.ts. */
export const TOON = {
  cream: "#fff4d6",
  gold: "#ffc93c",
  orange: "#ff7a45",
  coral: "#ff5d5d",
  teal: "#4ecdc4",
  lilac: "#a78bfa",
  lime: "#9fe870",
  steel: "#d8d2c4",
  char: "#3b342b",
  dark: "#191510",
} as const;

/** Per-zone pop colour, keyed by zone id so navigation stays unambiguous. */
export const ZONE_TOON: Record<string, string> = {
  entry: TOON.gold,
  cardio: TOON.orange,
  strength: TOON.coral,
  weights: TOON.gold,
  functional: TOON.teal,
  recovery: TOON.lilac,
  exit: TOON.lime,
};

let toonMat: THREE.MeshToonMaterial | null = null;
let glowMat: THREE.MeshBasicMaterial | null = null;
let inkMat: THREE.MeshBasicMaterial | null = null;

const BANDS = [70, 140, 212, 255];

/** The scene's lights. Kept here because the baked path must match them. */
export const LIGHT = {
  key: { pos: [16, 26, 14] as [number, number, number], color: "#fff0d4", power: 2.3 },
  fill: { color: "#d9ccff", power: 0.95 },
  /** the realistic look: ceiling light, almost straight down */
  real: { pos: [7, 30, 9] as [number, number, number], color: "#fff4e6", power: 2.3 },
  sky: { top: "#ffe9c4", bottom: "#5a3f7a", power: 1 },
};

/** What the toon shader would output for a surface facing this way. */
function litFactor(n: THREE.Vector3, out: THREE.Color) {
  const dir = new THREE.Vector3(...LIGHT.key.pos).normalize();
  const band = BANDS[Math.min(3, Math.floor((n.dot(dir) * 0.5 + 0.5) * 4))] / 255;
  const key = new THREE.Color(LIGHT.key.color).multiplyScalar(LIGHT.key.power * band);
  const fill = new THREE.Color(LIGHT.fill.color).multiplyScalar(LIGHT.fill.power);
  const sky = new THREE.Color(LIGHT.sky.bottom)
    .lerp(new THREE.Color(LIGHT.sky.top), n.y * 0.5 + 0.5)
    .multiplyScalar(LIGHT.sky.power);
  return out.copy(key).add(fill).add(sky).multiplyScalar(1 / Math.PI);
}

/** Burn the light into vertex colours, for scenery that never moves. */
export function bakeLight(g: THREE.BufferGeometry) {
  const n = g.attributes.normal;
  const c = g.attributes.color;
  const v = new THREE.Vector3();
  const f = new THREE.Color();
  for (let i = 0; i < c.count; i++) {
    litFactor(v.fromBufferAttribute(n, i), f);
    c.setXYZ(i, c.getX(i) * f.r, c.getY(i) * f.g, c.getZ(i) * f.b);
  }
  return g;
}

export const floorLight = () => litFactor(new THREE.Vector3(0, 1, 0), new THREE.Color());

/** Three materials draw almost the whole gym: lit colour, unlit glow, ink. */
export function toonMaterial(standing = false): THREE.Material {
  if (isReal()) return realMaterial(standing);
  return (toonMat ??= new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGradient() }));
}
export function glowMaterial() {
  if (isReal()) return realGlow();
  return (glowMat ??= new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
}
/** Everything solid turns to ink for the held frame at lockout. */
export function silhouette(on: boolean) {
  inkSolids(on && isReal());
  toonMat?.color.set(on ? INK : "#ffffff");
  glowMat?.color.set(on ? INK : "#ffffff");
  if (isReal()) realGlow().color.setScalar(on ? 0 : 1.6);
}
/** Inside-out hull. Lines thicken with distance so silhouettes stay readable. */
export function inkMaterial() {
  if (!inkMat) {
    inkMat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
    inkMat.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace(
        "#include <begin_vertex>",
        `float inkDist = -(modelViewMatrix * vec4(position, 1.0)).z;
         vec3 transformed = position + normalize(normal) * 0.016 * clamp(inkDist * 0.17, 0.55, 2.6);`
      );
    };
  }
  return inkMat;
}

/** Draw into a canvas once and use it as a texture. */
export function canvasTexture(
  w: number,
  h: number,
  draw: (c: CanvasRenderingContext2D) => void
): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** The self-hosted display face, by its real (generated) family name. */
export function displayFont() {
  const f = getComputedStyle(document.documentElement).getPropertyValue("--font-tungsten").trim();
  return f || "'Arial Narrow', sans-serif";
}
