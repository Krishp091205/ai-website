import * as THREE from "three";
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
    const c = new THREE.Color(color);
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.applyMatrix4(m);
    (o.glow ? this.glow : this.toon).push(g);
    if (o.ink ?? !o.glow) {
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
    return this.add(new THREE.BoxGeometry(w, h, d), color, o);
  }
  cyl(r1: number, r2: number, h: number, color: string, o?: Opt & { seg?: number }) {
    return this.add(new THREE.CylinderGeometry(r1, r2, h, o?.seg ?? 14), color, o);
  }
  ball(r: number, color: string, o?: Opt & { seg?: number }) {
    const s = o?.seg ?? 14;
    return this.add(new THREE.SphereGeometry(r, s, Math.round(s * 0.7)), color, o);
  }
  pill(r: number, len: number, color: string, o?: Opt) {
    return this.add(new THREE.CapsuleGeometry(r, len, 4, 10), color, o);
  }
  ring(r: number, tube: number, color: string, o?: Opt) {
    return this.add(new THREE.TorusGeometry(r, tube, 6, 24), color, o);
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
