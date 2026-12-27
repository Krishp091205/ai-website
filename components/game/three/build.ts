import * as THREE from "three";
import { edgeOf, isReal, realBox, realCylinder, surfaceOf } from "./real";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export interface Built {
  toon: THREE.BufferGeometry | null;
  glow: THREE.BufferGeometry | null;
  ink: THREE.BufferGeometry | null;
}

interface Opt {
  /** position */
  p?: [number, number, number];
  /** rotation */
  r?: [number, number, number];
  s?: [number, number, number];
  glow?: boolean;
  /** outline; on by default for lit parts */
  ink?: boolean;
}

/**
 * Collects primitives and fuses them into three meshes, so a whole gym of
 * equipment costs three draw calls.
 */
export class Builder {
  private toon: THREE.BufferGeometry[] = [];
  private glow: THREE.BufferGeometry[] = [];
  private ink: THREE.BufferGeometry[] = [];
  private base = new THREE.Matrix4();
  private real = isReal();

  /** Everything added inside `fn` is placed relative to this spot. */
  at(p: [number, number, number], rotY: number, fn: () => void) {
    const keep = this.base.clone();
    this.base.multiply(new THREE.Matrix4().makeRotationY(rotY).setPosition(...p));
    fn();
    this.base.copy(keep);
  }

  add(geo: THREE.BufferGeometry, color: string, o: Opt = {}) {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(...(o.p ?? [0, 0, 0])),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r ?? [0, 0, 0]))),
      new THREE.Vector3(...(o.s ?? [1, 1, 1]))
    );
    m.premultiply(this.base);
    const g = geo.clone();
    g.deleteAttribute("uv");
    const n = g.attributes.position.count;
    const lit = this.real && !o.glow;
    const look = lit ? surfaceOf(color) : null;
    const c = new THREE.Color(look ? look[0] : color);
    // tinted lamps keep their colour instead of burning out to white
    if (this.real && o.glow) c.setRGB(c.r ** 1.5, c.g ** 1.5, c.b ** 1.5);
    if (look) {
      const surf = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) surf.set(look.slice(1) as number[], i * 4);
      g.setAttribute("surf", new THREE.BufferAttribute(surf, 4));
      g.setAttribute("edge", new THREE.BufferAttribute(edgeOf(geo), 1));
    }
    // fusing needs every part to be listed the same way
    if (this.real && !g.index) g.setIndex(Array.from({ length: n }, (_, i) => i));
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.applyMatrix4(m);
    if (look?.[4]) {
      // boards run along their longest side
      const size = new THREE.Box3().setFromBufferAttribute(g.attributes.position as THREE.BufferAttribute).getSize(new THREE.Vector3());
      const along = size.z > size.x * 1.05 ? 3 : size.x < size.y * 0.5 ? 2 : 1;
      for (let i = 0; i < n; i++) g.attributes.surf.setW(i, along);
    }
    (o.glow ? this.glow : this.toon).push(g);
    if (!this.real && (o.ink ?? !o.glow)) {
      let h = geo.clone();
      h.deleteAttribute("uv");
      h.deleteAttribute("normal");
      h = mergeVertices(h, 1e-4);
      h.computeVertexNormals();
      h.applyMatrix4(m);
      this.ink.push(h);
    }
    geo.dispose();
    return this;
  }

  box(w: number, h: number, d: number, color: string, o?: Opt) {
    return this.add(this.real ? realBox(w, h, d) : new THREE.BoxGeometry(w, h, d), color, o);
  }
  cyl(r1: number, r2: number, h: number, color: string, o?: Opt & { seg?: number }) {
    const seg = o?.seg ?? 14;
    return this.add(this.real ? realCylinder(r1, r2, h, seg) : new THREE.CylinderGeometry(r1, r2, h, seg), color, o);
  }
  ball(r: number, color: string, o?: Opt & { seg?: number }) {
    const s = (o?.seg ?? 14) * (this.real ? 2 : 1);
    return this.add(new THREE.SphereGeometry(r, s, Math.round(s * 0.7)), color, o);
  }
  pill(r: number, len: number, color: string, o?: Opt) {
    return this.add(new THREE.CapsuleGeometry(r, len, this.real ? 8 : 4, this.real ? 20 : 10), color, o);
  }
  ring(r: number, tube: number, color: string, o?: Opt) {
    return this.add(new THREE.TorusGeometry(r, tube, this.real ? 12 : 6, this.real ? 48 : 24), color, o);
  }

  done(): Built {
    const fuse = (l: THREE.BufferGeometry[]) => {
      if (!l.length) return null;
      const g = mergeGeometries(l, false);
      l.forEach((x) => x.dispose());
      return g;
    };
    return { toon: fuse(this.toon), glow: fuse(this.glow), ink: fuse(this.ink) };
  }
}
