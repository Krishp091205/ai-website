import { useEffect, useState } from "react";
import * as THREE from "three";
import { hairMaterial, personMaterial, pigment } from "./real";
import type { Pose } from "./poses";

/** Three real people, prepared from the MIT-licensed Microsoft Rocketbox library. */
export type BodyId = "a" | "b" | "c";
type V3 = [number, number, number];

interface Rig {
  ankle: number; hipX: number; upper: number; fore: number; thigh: number; shin: number;
  s0: V3; s1: V3; chest: V3; neck: V3; head: V3; clL: V3; clR: V3; uL: V3; uR: V3;
  pL: V3; dL: V3; kL: V3; pR: V3; dR: V3; kR: V3; knuckleL: V3; knuckleR: V3;
}
export interface Body {
  solid: THREE.BufferGeometry;
  hair: THREE.BufferGeometry | null;
  bones: string[];
  inv: THREE.Matrix4[];
  rig: Rig;
  map: THREE.Texture;
  normalMap: THREE.Texture;
  data: THREE.Texture;
  hairMat: THREE.Material | null;
}

const DIR = "/ai-website/people/";
const loading = new Map<BodyId, Promise<Body>>();
const ready = new Map<BodyId, Body>();

async function fetchBody(id: BodyId): Promise<Body> {
  const tex = async (name: string, color: boolean) => {
    const t = await new THREE.TextureLoader().loadAsync(`${DIR}${id}_${name}.webp`);
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  const file = async () => {
    const r = await fetch(`${DIR}${id}.bin`);
    if (!r.ok) throw new Error(`people ${id}: ${r.status}`);
    return r.arrayBuffer();
  };
  const [buf, map, normalMap, data, hairMap] = await Promise.all([
    file(), tex("color", true), tex("normal", false), tex("data", false), id === "a" ? null : tex("hair", true),
  ]);
  const n = new DataView(buf).getUint32(0, true);
  const h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as {
    verts: number; solid: number; hair: number; bones: string[]; inv: number[][]; rig: Rig;
  };
  let at = 4 + n;
  const take = <T,>(make: (b: ArrayBuffer) => T, bytes: number) => {
    const part = make(buf.slice(at, at + bytes));
    at += bytes;
    return part;
  };
  const pos = Float32Array.from(take((b) => new Int16Array(b), h.verts * 6), (v) => (v / 32767) * 1.6);
  const uv = take((b) => new Uint16Array(b), h.verts * 4);
  const idx = take((b) => new Uint16Array(b), (h.solid + h.hair) * 2);
  const nor = take((b) => new Int8Array(b), h.verts * 3);
  const si = take((b) => new Uint8Array(b), h.verts * 4);
  const sw = take((b) => new Uint8Array(b), h.verts * 4);
  const shared = {
    position: new THREE.BufferAttribute(pos, 3),
    uv: new THREE.BufferAttribute(uv, 2, true),
    normal: new THREE.BufferAttribute(nor, 3, true),
    skinIndex: new THREE.BufferAttribute(si, 4),
    skinWeight: new THREE.BufferAttribute(sw, 4, true),
  };
  const geo = (from: number, to: number) => {
    const g = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(shared)) g.setAttribute(k, a);
    g.setIndex(new THREE.BufferAttribute(idx.slice(from, to), 1));
    return g;
  };
  return {
    solid: geo(0, h.solid),
    hair: h.hair ? geo(h.solid, h.solid + h.hair) : null,
    bones: h.bones,
    inv: h.inv.map((m) => new THREE.Matrix4().fromArray(m)),
    rig: h.rig,
    map, normalMap, data,
    hairMat: hairMap ? hairMaterial(hairMap) : null,
  };
}

/** Undefined while the person is on the way; null if they cannot come, so the simple figure steps in. */
export function useBody(id: BodyId, want: boolean): Body | null | undefined {
  const [body, setBody] = useState<Body | null | undefined>(() => ready.get(id));
  useEffect(() => {
    if (!want || body !== undefined) return;
    let on = true;
    let p = loading.get(id);
    if (!p) {
      p = fetchBody(id);
      loading.set(id, p);
      p.then((b) => ready.set(id, b)).catch(() => loading.delete(id));
    }
    p.then((b) => on && setBody(b)).catch(() => on && setBody(null));
    return () => { on = false; };
  }, [id, want, body]);
  return want ? body : null;
}

export type Grip = "open" | "bar" | "curl" | "press" | "hug";
const DOWN = { open: 0, bar: 1, curl: -1, press: 1, hug: 0 };
/** Where the player's fists are in the gym, so the battle ropes can start there. */
export const fists = { L: new THREE.Vector3(), R: new THREE.Vector3() };

const Q = new THREE.Quaternion();
const M = new THREE.Matrix4();
const X = new THREE.Vector3();
const Y = new THREE.Vector3();
const Z = new THREE.Vector3();
const A = new THREE.Vector3();
const B = new THREE.Vector3();
const NONE = new THREE.Quaternion();

const outfits = new WeakMap<object, Map<BodyId, THREE.Material>>();

/** A person whose bones are driven by the same joint angles as the simple figure. */
export class Human {
  root = new THREE.Group();
  handL = new THREE.Group();
  handR = new THREE.Group();
  back = new THREE.Group();
  private bone: Record<string, THREE.Bone> = {};
  private hips = new THREE.Group();
  private torso = new THREE.Group();
  private twist = { L: 0, R: 0 };
  private grip = 0.3;
  private skeleton: THREE.Skeleton;
  private rest: Record<string, THREE.Vector3> = {};
  private axis: Record<string, THREE.Vector3> = {};

  constructor(private body: Body, look: { top: string; shorts: string; skin: string }, id: BodyId) {
    const { rig } = body;
    const base = new THREE.Vector3(0, 0.05, 0);
    for (const n of body.bones) this.bone[n] = new THREE.Bone();
    const b = this.bone;
    const put = (n: string, parent: THREE.Object3D, p: V3 | THREE.Vector3) => {
      const v = p instanceof THREE.Vector3 ? p : new THREE.Vector3(...p);
      b[n].position.copy(v);
      this.rest[n] = v.clone();
      parent.add(b[n]);
    };
    const above = (p: V3) => new THREE.Vector3(...p).sub(base);
    this.root.add(this.hips);
    this.hips.add(this.torso);
    this.torso.position.copy(base);
    put("hips", this.hips, [0, 0, 0]);
    put("s0", this.hips, rig.s0);
    put("s1", this.hips, rig.s1);
    put("chest", this.torso, above(rig.chest));
    put("neck", this.torso, above(rig.neck));
    put("head", b.neck, new THREE.Vector3(...rig.head).sub(new THREE.Vector3(...rig.neck)));
    for (const s of ["L", "R"] as const) {
      const cl = rig[`cl${s}`], p = rig[`p${s}`];
      put("cl" + s, this.torso, above(cl));
      put("u" + s, b["cl" + s], new THREE.Vector3(...rig[`u${s}`]).sub(new THREE.Vector3(...cl)));
      const elbow = new THREE.Group();
      elbow.position.y = -rig.upper;
      b["u" + s].add(elbow);
      put("f" + s, elbow, [0, 0, 0]);
      put("h" + s, elbow, [0, -rig.fore, 0]);
      put("p" + s, b["h" + s], p);
      put("d" + s, b["p" + s], new THREE.Vector3(...rig[`d${s}`]).sub(new THREE.Vector3(...p)));
      put("k" + s, b["h" + s], rig[`k${s}`]);
      this.axis[s] = new THREE.Vector3(...rig[`knuckle${s}`]).normalize();
      // the middle of a closed fist
      const hand = s === "L" ? this.handL : this.handR;
      hand.position.set(0, -rig.fore - 0.088, 0);
      elbow.add(hand);
      put("t" + s, this.hips, [s === "L" ? -rig.hipX : rig.hipX, 0, 0]);
      put("s" + s, b["t" + s], [0, -rig.thigh, 0]);
      put("ft" + s, b["s" + s], [0, -rig.shin, 0]);
    }
    this.back.position.set(0, above(rig.neck).y - 0.075, 0.125);
    this.torso.add(this.back);

    let mine = outfits.get(look);
    if (!mine) outfits.set(look, (mine = new Map()));
    let mat = mine.get(id);
    if (!mat) mine.set(id, (mat = personMaterial(body, { top: pigment(look.top), shorts: pigment(look.shorts), skin: look.skin })));
    this.skeleton = new THREE.Skeleton(body.bones.map((n) => b[n]), body.inv);
    const skin = (g: THREE.BufferGeometry, m: THREE.Material) => {
      const mesh = new THREE.SkinnedMesh(g, m);
      mesh.bind(this.skeleton, new THREE.Matrix4());
      mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 2);
      mesh.castShadow = mesh.receiveShadow = true;
      this.root.add(mesh);
    };
    skin(body.solid, mat);
    if (body.hair && body.hairMat) skin(body.hair, body.hairMat);
  }

  /** Turn a direction and an elbow hint into a rotation. */
  private frame(dir: THREE.Vector3, hint: THREE.Vector3, out: THREE.Quaternion) {
    Y.copy(dir).normalize();
    Z.copy(hint).addScaledVector(Y, -hint.dot(Y)).normalize();
    X.crossVectors(Y, Z);
    return out.setFromRotationMatrix(M.makeBasis(X, Y, Z));
  }

  /** Bend one arm so the fist lands on `at` (chest space). `k` 0..1 fades it in. */
  private reach(s: "L" | "R", at: THREE.Vector3, hint: THREE.Vector3, k: number) {
    const b = this.bone;
    const a = this.body.rig.upper, f = this.body.rig.fore + 0.088;
    A.copy(b["u" + s].position).applyQuaternion(b["cl" + s].quaternion).add(b["cl" + s].position);
    B.copy(at).sub(A);
    const d = Math.min(a + f - 0.01, B.length());
    const el = Math.PI - Math.acos(Math.max(-1, Math.min(1, (a * a + f * f - d * d) / (2 * a * f))));
    const have = this.frame(A.set(0, -a - f * Math.cos(el), -f * Math.sin(el)), new THREE.Vector3(0, -1, 0), new THREE.Quaternion());
    const want = this.frame(B, hint, new THREE.Quaternion()).multiply(have.invert());
    want.premultiply(Q.copy(b["cl" + s].quaternion).invert());
    b["u" + s].quaternion.slerp(want, k);
    const elbow = b["f" + s].parent!;
    elbow.rotation.x += (el - elbow.rotation.x) * k;
  }

  /** Hands that must hold something fixed: the bar on the back, the bike's handles. */
  hold(kind: string | null, scale: number, dt: number) {
    const on = kind === "squatrack" || kind === "bike" ? 1 : 0;
    if (on) this.last = kind!;
    this.reached += (on - this.reached) * (1 - Math.exp(-dt * 9));
    if (this.reached < 0.01) return;
    for (const s of ["L", "R"] as const) {
      const k = s === "L" ? -1 : 1;
      const at = new THREE.Vector3();
      if (this.last === "squatrack") at.copy(this.back.position).setX(k * 0.44);
      else {
        at.set(k * 0.26, 1.3, -0.53).divideScalar(scale).sub(this.root.position);
        at.sub(this.hips.position).applyQuaternion(Q.copy(this.hips.quaternion).invert());
        at.sub(this.torso.position).applyQuaternion(Q.copy(this.torso.quaternion).invert());
      }
      this.reach(s, at, new THREE.Vector3(k * 0.35, -1, 0.35), this.reached);
    }
  }
  private reached = 0;
  private last = "";

  pose(p: Pose, grip: Grip, dt: number) {
    const { bone: b, rest } = this;
    const { rig } = this.body;
    const ease = 1 - Math.exp(-dt * 12);
    // a real spine: the low back bends a little, the chest does the rest
    const bent = grip === "bar" && p.torso < -0.3 ? 0.075 * Math.min(1, -p.torso) : 0;
    this.root.position.set(p.x, p.y, p.z);
    this.hips.position.y = p.hip + rig.ankle;
    this.hips.rotation.x = p.lean;
    this.torso.rotation.set(p.torso + bent, p.twist, 0);
    this.torso.updateMatrix();
    for (const [n, t] of [["s0", 0.28], ["s1", 0.7]] as const) {
      b[n].quaternion.slerpQuaternions(NONE, this.torso.quaternion, t);
      A.copy(rest[n]);
      A.y -= 0.05;
      b[n].position.lerpVectors(rest[n], A.applyMatrix4(this.torso.matrix), t);
    }
    b.neck.rotation.set(p.head * 0.45, -p.twist * 0.45, 0);
    b.head.rotation.set(p.head * 0.55, -p.twist * 0.55, 0);
    const closed = grip === "open" ? 0.3 : grip === "hug" ? 0.42 : 1;
    this.grip += (closed - this.grip) * ease;
    for (const s of ["L", "R"] as const) {
      const k = s === "L" ? 1 : -1;
      const sh = p[`sh${s}`] - bent, ab = grip === "open" && p[`ab${s}`] < 0.3 ? p[`ab${s}`] * 0.4 : p[`ab${s}`];
      // shoulder blades rise with the arm
      const up = Math.acos(Math.max(-1, Math.min(1, Math.cos(sh) * Math.cos(ab))));
      const lift = Math.max(0, up - 0.9) * 0.24;
      b["cl" + s].rotation.set(0, 0, -k * lift);
      Q.copy(b["cl" + s].quaternion).invert();
      b["u" + s].rotation.set(sh, 0, -k * ab);
      b["u" + s].quaternion.premultiply(Q);
      const elbow = b["f" + s].parent!;
      elbow.rotation.x = p[`el${s}`];
      const want = -k * DOWN[grip] * 1.4;
      this.twist[s] += (want - this.twist[s]) * ease;
      b["f" + s].rotation.y = this.twist[s] * 0.45;
      b["h" + s].rotation.y = this.twist[s];
      b["p" + s].quaternion.setFromAxisAngle(this.axis[s], k * this.grip * 1.35);
      b["d" + s].quaternion.setFromAxisAngle(this.axis[s], k * this.grip * 1.7);
      b["k" + s].quaternion.setFromAxisAngle(this.axis[s], k * this.grip * 0.55);
      b["t" + s].rotation.set(p[`h${s}`], 0, -k * p[`s${s}`]);
      b["s" + s].rotation.x = p[`k${s}`];
      b["ft" + s].rotation.x = -(p[`h${s}`] + p[`k${s}`] + p.lean) * p.flat;
    }
  }

  /** Halfway between the two fists, in the person's own space. */
  between(out: THREE.Vector3) {
    this.root.updateWorldMatrix(true, true);
    this.handL.getWorldPosition(A);
    this.handR.getWorldPosition(B);
    return this.root.worldToLocal(out.copy(A).add(B).multiplyScalar(0.5));
  }
  dispose() {
    this.skeleton.dispose();
  }
}
