import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { useGame } from "../store";

/**
 * The realistic look. The gym is still built from the same parts as the cartoon
 * one; here every part gets a real material, a rounded edge and real light.
 */
export const isReal = () => useGame.getState().settings.look === "real";

/** colour, roughness, metalness, grain depth, wood */
type Surface = [string, number, number, number, number];

const PAINT = (c: string): Surface => [c, 0.5, 0, 0.25, 0];
const REAL: Record<string, Surface> = {
  "#fff4d6": ["#cfcbc1", 0.6, 0, 0.3, 0], // trim
  "#ffc93c": ["#b98510", 0.62, 0, 0.5, 0], // bumper-plate yellow
  "#ff7a45": ["#b1430f", 0.62, 0, 0.5, 0],
  "#ff5d5d": ["#8f1414", 0.62, 0, 0.5, 0],
  "#4ecdc4": ["#0f4a68", 0.62, 0, 0.5, 0],
  "#a78bfa": ["#4d4470", 0.7, 0, 0.5, 0],
  "#9fe870": ["#4d6b2c", 0.66, 0, 0.5, 0],
  "#d8d2c4": ["#c3c6ca", 0.27, 1, 0.12, 0], // bare steel
  "#3b342b": ["#1a1a1c", 0.55, 0, 0.3, 0],
  "#191510": ["#121214", 0.42, 0.35, 0.3, 0], // powder coat
  "#26221d": ["#0f0f10", 0.92, 0, 1, 0], // rubber
  "#c98a4b": ["#9a6536", 0.5, 0, 0.35, 1], // boards
  "#a86f38": ["#744827", 0.55, 0, 0.35, 1],
  "#6f4a2c": ["#6b4526", 0.42, 0, 0.35, 1],
  "#c9b8ff": ["#6a6090", 0.85, 0, 0.9, 0],
  "#4a3f6b": ["#5b5a59", 0.92, 0, 0.9, 0], // concrete shell
  "#5a4d80": ["#6a6967", 0.92, 0, 0.9, 0],
  "#352d50": ["#5c5b59", 0.9, 0, 0.9, 0],
  "#0b0908": ["#101011", 0.7, 0, 0.3, 0],
  "#c8fbff": ["#1d5a66", 0.04, 0, 0, 0], // cold water
  "#ffffff": ["#cfe3ea", 0.12, 0, 0.2, 0], // ice
};

const known = new Map<string, Surface>();
export function surfaceOf(color: string): Surface {
  const k = color.toLowerCase();
  if (REAL[k]) return REAL[k];
  let s = known.get(k);
  if (!s) {
    const hsl = { h: 0, s: 0, l: 0 };
    const c = new THREE.Color(k);
    c.getHSL(hsl);
    known.set(k, (s = PAINT("#" + c.setHSL(hsl.h, hsl.s * 0.7, hsl.l * 0.72).getHexString())));
  }
  return s;
}
/** Same colour, but as a real pigment. */
export const pigment = (color: string) => surfaceOf(color)[0];

/** Rounded corners catch a thin line of light, which is what sells a solid object. */
export function realBox(w: number, h: number, d: number): THREE.BufferGeometry {
  const m = Math.min(w, h, d);
  if (m < 0.012 || Math.max(w, h, d) > 9) return new THREE.BoxGeometry(w, h, d);
  return new RoundedBoxGeometry(w, h, d, 1, Math.min(m * 0.22, 0.022));
}

export function realCylinder(a: number, b: number, h: number, seg: number): THREE.BufferGeometry {
  if (seg <= 8 && a > 0.03) return new THREE.CylinderGeometry(a, b, h, seg);
  const y = h / 2;
  const r = Math.min(a, b, h) * 0.16;
  const p = [
    [1e-4, -y], [b - r, -y], [b - r * 0.3, -y + r * 0.3], [b, -y + r],
    [a, y - r], [a - r * 0.3, y - r * 0.3], [a - r, y], [1e-4, y],
  ].map(([x, z]) => new THREE.Vector2(x, z));
  return new THREE.LatheGeometry(p, a > 0.03 ? Math.max(28, seg) : 12);
}

/** How close each point is to a worn corner. */
export function edgeOf(g: THREE.BufferGeometry): Float32Array {
  const n = g.attributes.normal;
  const out = new Float32Array(n.count);
  const box = g instanceof RoundedBoxGeometry;
  const turned = g.type === "LatheGeometry";
  if (!box && !turned) return out;
  for (let i = 0; i < n.count; i++) {
    const x = Math.abs(n.getX(i)), y = Math.abs(n.getY(i)), z = Math.abs(n.getZ(i));
    const flat = turned ? Math.max(y, Math.hypot(x, z)) : Math.max(x, y, z);
    out[i] = Math.min(1, (1 - flat) * 5);
  }
  return out;
}

/** One small tile of dust, scratches, blotches and rubber flecks for every surface. */
let grime: THREE.DataTexture | null = null;
export function grimeTile() {
  if (grime) return grime;
  const S = 256;
  const d = new Uint8Array(S * S * 4);
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const noise = (cells: number) => {
    const v = Float32Array.from({ length: cells * cells }, rnd);
    return (x: number, y: number) => {
      const fx = (x / S) * cells, fy = (y / S) * cells;
      const ix = Math.floor(fx), iy = Math.floor(fy);
      const s = (t: number) => t * t * (3 - 2 * t);
      const a = s(fx - ix), b = s(fy - iy);
      const at = (i: number, j: number) => v[(i % cells) + (j % cells) * cells];
      return (at(ix, iy) * (1 - a) + at(ix + 1, iy) * a) * (1 - b) + (at(ix, iy + 1) * (1 - a) + at(ix + 1, iy + 1) * a) * b;
    };
  };
  const oct = [4, 8, 16, 32].map(noise);
  const fine = [64, 128].map(noise);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4;
      d[i] = 255 * (fine[0](x, y) * 0.5 + fine[1](x, y) * 0.5); // grain
      d[i + 1] = 255 * oct.reduce((s, f, k) => s + f(x, y) / 2 ** (k + 1), 0.03); // blotches
      d[i + 2] = 0; // flecks
      d[i + 3] = 255 * oct[2](x, y);
    }
  for (let k = 0; k < 520; k++) {
    const cx = rnd() * S, cy = rnd() * S, r = 0.8 + rnd() * 1.5, v = 90 + rnd() * 165;
    for (let y = -3; y <= 3; y++)
      for (let x = -3; x <= 3; x++)
        if (Math.hypot(x, y * (0.7 + rnd() * 0.5)) < r) d[(((cy + y + S) | 0) % S) * S * 4 + (((cx + x + S) | 0) % S) * 4 + 2] = v;
  }
  grime = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
  grime.wrapS = grime.wrapT = THREE.RepeatWrapping;
  grime.minFilter = THREE.LinearMipmapLinearFilter;
  grime.magFilter = THREE.LinearFilter;
  grime.generateMipmaps = true;
  grime.anisotropy = 8;
  grime.needsUpdate = true;
  return grime;
}

/** Turns a height into a bump without needing a texture layout. */
const BUMP = `
vec3 bumped(vec3 n, float h, float face){
  vec3 px=dFdx(-vViewPosition), py=dFdy(-vViewPosition), a=cross(py,n), b=cross(n,px);
  float dt=dot(px,a)*face; vec3 r=abs(dt)*n-sign(dt)*(dFdx(h)*a+dFdy(h)*b);
  return dot(r,r)>1e-16&&dot(r,n)>0.?normalize(r):n;
}
`;

const solids = new Set<THREE.MeshStandardMaterial>();
const keep = <T extends THREE.MeshStandardMaterial>(m: T) => {
  solids.add(m);
  m.addEventListener("dispose", () => solids.delete(m));
  return m;
};

/** Everything solid turns to ink for the held frame at lockout. */
let inked = false;
export function inkSolids(on: boolean) {
  if (on === inked) return;
  inked = on;
  for (const m of solids) {
    m.userData.was ??= { c: m.color.clone(), e: m.envMapIntensity };
    if (on) m.color.set("#000000");
    else m.color.copy(m.userData.was.c);
    m.envMapIntensity = on ? 0 : m.userData.was.e;
  }
}

let still: THREE.MeshStandardMaterial | null = null;
let moving: THREE.MeshStandardMaterial | null = null;

/**
 * One material for the whole gym. Roughness, metal, grain and wood come from the
 * vertices, so painted steel, rubber, boards and concrete share a draw call.
 */
function solid(standing: boolean) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 });
  m.onBeforeCompile = (s) => {
    s.uniforms.tGrime = { value: grimeTile() };
    s.vertexShader =
      "attribute vec4 surf; attribute float edge; varying vec4 vSurf; varying float vEdge; varying vec3 vPos, vNor;\n" +
      s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvSurf=surf; vEdge=edge; vPos=position; vNor=normal;");
    s.fragmentShader =
      `uniform sampler2D tGrime; varying vec4 vSurf; varying float vEdge; varying vec3 vPos, vNor; vec4 gA, gB; float gChip;
      vec4 tri(vec3 p, vec3 w){ return texture2D(tGrime,p.zy)*w.x+texture2D(tGrime,p.xz)*w.y+texture2D(tGrime,p.xy)*w.z; }
      ` +
      s.fragmentShader
        .replace("#include <normal_pars_fragment>", "#include <normal_pars_fragment>" + BUMP)
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          vec3 w3=pow(abs(vNor),vec3(5.)); w3/=w3.x+w3.y+w3.z;
          gA=tri(vPos*.31,w3); gB=tri(vPos*2.3+gA.y*.02,w3);
          float grain=vSurf.z, wood=vSurf.w;
          if(wood>.5){
            vec2 q=wood<1.5?vec2(vPos.x*.22,(vPos.y+vPos.z)*2.2):wood<2.5?vec2(vPos.y*.22,(vPos.x+vPos.z)*2.2):vec2(vPos.z*.22,(vPos.x+vPos.y)*2.2);
            vec4 g=texture2D(tGrime,q); gB=mix(gB,g,.8);
            diffuseColor.rgb*=.62+.72*g.y+.22*(g.x-.5);
          }
          diffuseColor.rgb*=1.+(gA.y-.47)*(.25+.55*grain)+(gB.y-.47)*.3*grain;
          gChip=(1.-step(.75,grain))*(1.-step(.5,wood))*(1.-vSurf.y)*smoothstep(.62,.8,vEdge*.5+(gB.y-.47)*.9+(gB.x-.5)*.35+.18)*step(.05,vEdge);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.32,.31),gChip*.8);
          ${standing ? "diffuseColor.rgb*=mix(.5,1.,smoothstep(-.05,.55,vPos.y+(gA.y-.47)*.3));" : ""}`
        )
        .replace(
          "#include <roughnessmap_fragment>",
          "float roughnessFactor=clamp(vSurf.x+(gA.y-.47)*.35+(gB.x-.5)*.2-gChip*.2,.05,1.);"
        )
        .replace("#include <metalnessmap_fragment>", "float metalnessFactor=clamp(vSurf.y+gChip*.6,0.,1.);")
        .replace(
          "#include <normal_fragment_maps>",
          "#include <normal_fragment_maps>\nnormal=bumped(normal,(gB.x*.0011+gB.y*.004)*vSurf.z-gChip*.0009,faceDirection);"
        );
  };
  m.customProgramCacheKey = () => "gym-solid" + standing;
  return keep(m);
}
/** `standing` things sit on the floor and collect a little shadow near it. */
export const realMaterial = (standing = false) => (standing ? (still ??= solid(true)) : (moving ??= solid(false)));

let glow: THREE.MeshBasicMaterial | null = null;
/** Lamps are brighter than white, so only they bleed light in the lens. */
export function realGlow() {
  if (!glow) {
    glow = new THREE.MeshBasicMaterial({ vertexColors: true });
    glow.color.setScalar(1.6);
  }
  return glow;
}

/** Gym rubber up close, whatever is painted on it from afar. */
export function realFloor(map: THREE.Texture) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.62, metalness: 0 });
  m.onBeforeCompile = (s) => {
    s.uniforms.tGrime = { value: grimeTile() };
    s.vertexShader =
      "varying vec3 vPos;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvPos=(modelMatrix*vec4(position,1.)).xyz;");
    s.fragmentShader =
      "uniform sampler2D tGrime; varying vec3 vPos; vec4 gA,gB;\n" +
      s.fragmentShader
        .replace("#include <normal_pars_fragment>", "#include <normal_pars_fragment>" + BUMP)
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
          gA=texture2D(tGrime,vPos.xz*.09); gB=texture2D(tGrime,vPos.zx*1.35);
          vec4 gC=texture2D(tGrime,vPos.xz*.83+.37);
          diffuseColor.rgb*=.8+.42*gA.y;
          diffuseColor.rgb+=vec3(.10,.10,.105)*gB.z*.36+vec3(.02,.05,.09)*gC.z*.4;`
        )
        .replace(
          "#include <roughnessmap_fragment>",
          "float roughnessFactor=clamp(roughness+(gA.y-.47)*.5+(gB.x-.5)*.22,.2,1.);"
        )
        .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal=bumped(normal,gB.x*.0016+gC.x*.0012,faceDirection);");
  };
  m.customProgramCacheKey = () => "gym-floor";
  return keep(m);
}

/** Paint on a wall: takes the room's light instead of glowing. */
export const realPaint = (map: THREE.Texture) =>
  keep(new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.85, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1 }));

export interface Dress {
  top: string;
  shorts: string;
  skin: string;
}

/** Skin and clothes. The game picks the colours, the photo keeps the folds. */
export function personMaterial(t: { map: THREE.Texture; normalMap: THREE.Texture; data: THREE.Texture }, d: Dress) {
  const m = new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughness: 1, metalness: 0 });
  m.normalScale.set(0.9, 0.9);
  const u = {
    tData: { value: t.data },
    uTop: { value: new THREE.Color(d.top) },
    uShorts: { value: new THREE.Color(d.shorts) },
    uSkin: { value: new THREE.Color(d.skin) },
  };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.fragmentShader =
      "uniform sampler2D tData; uniform vec3 uTop,uShorts,uSkin; vec4 gData; float gSkin;\n" +
      s.fragmentShader
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
          gData=texture2D(tData,vMapUv);
          vec3 raw=diffuseColor.rgb;
          gSkin=smoothstep(.3,.5,(raw.r-raw.b)/(raw.r+.004))*smoothstep(.03,.12,raw.r)*(1.-max(gData.r,gData.g));
          vec3 rt=uSkin/vec3(.62,.32,.19); vec3 tone=raw*mix(vec3(dot(rt,vec3(.4,.4,.2))),rt,.3)*1.08;
          diffuseColor.rgb=mix(raw,min(tone,vec3(1.)),gSkin);
          diffuseColor.rgb=mix(diffuseColor.rgb,raw*uShorts*1.75,gData.g);
          diffuseColor.rgb=mix(diffuseColor.rgb,raw*uTop*1.75,gData.r);`
        )
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor=clamp(gData.b+.12*(1.-gSkin)*step(.2,gData.b),.1,1.);")
        .replace(
          "#include <lights_fragment_end>",
          // light bleeding through skin at the shadow line
          "#include <lights_fragment_end>\nreflectedLight.directDiffuse+=gSkin*diffuseColor.rgb*vec3(.05,.012,.006);"
        );
  };
  m.customProgramCacheKey = () => "gym-person";
  return keep(m);
}

export function hairMaterial(map: THREE.Texture) {
  return keep(new THREE.MeshStandardMaterial({ map, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.6, metalness: 0 }));
}

/** A tiny model of the gym's own lights, photographed once for the reflections. */
export function gymSky(gl: THREE.WebGLRenderer) {
  const s = new THREE.Scene();
  const box = new THREE.BoxGeometry(1, 1, 1);
  const add = (c: string, k: number, p: [number, number, number], size: [number, number, number], side: THREE.Side = THREE.FrontSide) => {
    const m = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side }));
    m.position.set(...p);
    m.scale.set(...size);
    s.add(m);
  };
  add("#5a5856", 0.55, [0, 0, 0], [40, 12, 34], THREE.BackSide);
  add("#1c1b1c", 1, [0, -5.9, 0], [40, 0.1, 34]);
  for (let x = -3; x <= 3; x++)
    for (let z = -2; z <= 2; z++) add("#fff6ea", 9, [x * 4.6 + (z & 1) * 2.3, 5.6, z * 4.6], [2.9, 0.1, 0.5]);
  add("#ff9d6b", 2, [-19.8, 1.4, 0], [0.1, 5, 26]);
  add("#ff9d6b", 2, [19.8, 1.4, 0], [0.1, 5, 26]);
  add("#5d4a8c", 1.6, [-19.7, 4.4, 0], [0.1, 1.6, 26]);
  add("#5d4a8c", 1.6, [19.7, 4.4, 0], [0.1, 1.6, 26]);
  const p = new THREE.PMREMGenerator(gl);
  const rt = p.fromScene(s, 0.02, 0.1, 100);
  p.dispose();
  s.traverse((o) => { if (o instanceof THREE.Mesh) (o.material as THREE.Material).dispose(); });
  box.dispose();
  return rt;
}
