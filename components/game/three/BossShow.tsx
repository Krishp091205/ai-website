"use client";

/* eslint-disable react-hooks/immutability -- per-frame uniforms */

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { boss } from "../live";
import { IS_MOBILE, MOTION_PREF, useGame } from "../store";
import Athlete, { type Drive } from "./Athlete";
import { Blob, MEMBERS } from "./Crowd";
import { cheer, idle } from "./poses";
import { glowMaterial, toonMaterial } from "./toon";

const NIGHT = new THREE.Color("#07040f");
const GOLD = new THREE.Color("#ffc93c");
const INKED = new THREE.Color("#0b0908");
const PLAIN = new THREE.Color("#ffffff");

/** Everything solid turns to ink for the held frame at lockout. */
function silhouette(on: boolean) {
  toonMaterial().color.copy(on ? INKED : PLAIN);
  glowMaterial().color.copy(on ? INKED : PLAIN);
}

/** A black curtain around the stage hides the gym, whatever it is made of. */
function Curtain() {
  const wall = useRef<THREE.Mesh>(null);
  const floor = useRef<THREE.Mesh>(null);
  const beam = useRef<THREE.Mesh>(null);
  const [wallMat, floorMat, beamMat] = useMemo(() => {
    const vertexShader = `varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
    const base = { transparent: true, depthWrite: false, vertexShader };
    return [
      new THREE.ShaderMaterial({
        ...base, side: THREE.BackSide,
        uniforms: { uD: { value: 0 }, uC: { value: NIGHT.clone() } },
        fragmentShader: `varying vec3 vP; uniform float uD; uniform vec3 uC; void main(){ gl_FragColor=vec4(uC,uD*.985);\n#include <colorspace_fragment>\n}`,
      }),
      new THREE.ShaderMaterial({
        ...base,
        uniforms: { uD: { value: 0 }, uC: { value: NIGHT.clone() }, uF: { value: 0 } },
        fragmentShader: `varying vec3 vP; uniform float uD,uF; uniform vec3 uC; void main(){ float r=length(vP.xy); gl_FragColor=vec4(uC,max(uF,uD*smoothstep(2.2,6.4,r)*.97));\n#include <colorspace_fragment>\n}`,
      }),
      new THREE.ShaderMaterial({
        ...base, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        uniforms: { uD: { value: 0 } },
        vertexShader: `varying float vH; varying vec3 vN,vV; void main(){ vH=uv.y; vec4 m=modelViewMatrix*vec4(position,1.); vN=normalMatrix*normal; vV=-m.xyz; gl_Position=projectionMatrix*m; }`,
        fragmentShader: `varying float vH; varying vec3 vN,vV; uniform float uD; void main(){ float f=abs(dot(normalize(vN),normalize(vV))); gl_FragColor=vec4(vec3(1.,.86,.62)*f*f*(.05+.42*vH*vH)*uD,1.); }`,
      }),
    ];
  }, []);
  useFrame(() => {
    const d = boss.dark;
    const on = d > 0.01 && !!useGame.getState().boss;
    for (const m of [wall, floor, beam]) if (m.current) m.current.visible = on;
    const held = boss.phase === "freeze" && !MOTION_PREF;
    silhouette(held);
    wallMat.uniforms.uD.value = held ? 1.02 : d;
    wallMat.uniforms.uC.value.copy(held ? GOLD : NIGHT);
    floorMat.uniforms.uD.value = d;
    floorMat.uniforms.uF.value = held ? 1 : 0;
    floorMat.uniforms.uC.value.copy(held ? GOLD : NIGHT);
    beamMat.uniforms.uD.value = held || (boss.phase === "intro" && boss.t < 1) ? 0 : d;
  });
  // never leave the shared materials black
  useEffect(() => () => silhouette(false), []);
  return (
    <>
      <mesh ref={wall} material={wallMat} position={[0, 2.67, 0]} renderOrder={5}>
        <cylinderGeometry args={[13, 13, 6.36, 40]} />
      </mesh>
      <mesh ref={floor} material={floorMat} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.026, 0]} renderOrder={4}>
        <circleGeometry args={[13.2, 48]} />
      </mesh>
      <mesh ref={beam} material={beamMat} position={[0, 2, 0]} renderOrder={8}>
        <cylinderGeometry args={[0.7, 2.9, 3.9, 36, 1, true]} />
      </mesh>
    </>
  );
}

/** The members gather round, closer and louder as the bar rises. */
function Ring() {
  const people = useMemo(() => {
    const n = IS_MOBILE ? 6 : 11;
    return Array.from({ length: n }, (_, i) => {
      // an arc behind the lifter, open toward the camera
      const a = Math.PI + ((i + 0.5) / n - 0.5) * Math.PI * (IS_MOBILE ? 0.95 : 1.45);
      const r = 4.5 + (i % 2) * 0.75;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      return { x, z, rot: Math.atan2(x, z), look: MEMBERS[i % MEMBERS.length].look, scale: 0.94 + ((i * 7) % 5) * 0.03, i };
    });
  }, []);
  return (
    <>
      {people.map((m) => {
        const drive: Drive = (p, _dt, t) => {
          if (boss.phase === "win") {
            cheer(p, t + m.i * 0.37);
            return { kind: null, snap: 18 };
          }
          idle(p, t + m.i);
          const hype = boss.phase === "intro" ? 0 : 0.25 + boss.shown * 0.75;
          const w = (Math.sin(t * (5 + boss.shown * 6) + m.i * 1.7) + 1) / 2;
          p.shR = 0.3 + hype * (1.3 + w * 1.1);
          p.elR = 1.5 - w * 0.7;
          p.y = w * hype * 0.07;
          p.torso = -0.12 * hype;
          return { kind: null, snap: 20 };
        };
        return (
          <group key={m.i} position={[m.x, 0, m.z]} rotation={[0, m.rot, 0]}>
            <Blob />
            <Athlete look={m.look} drive={drive} scale={m.scale} ink={!IS_MOBILE} />
          </group>
        );
      })}
    </>
  );
}

/** Phone cameras going off in the dark. */
function Flashes() {
  const N = 26;
  const ref = useRef<THREE.InstancedMesh>(null);
  const spots = useMemo(
    () => Array.from({ length: N }, (_, i) => {
      const a = (i * 2.399) % (Math.PI * 2);
      const r = 6.4 + ((i * 13) % 10) * 0.45;
      return { x: Math.cos(a) * r, y: 1.1 + ((i * 7) % 10) * 0.09, z: Math.sin(a) * r, o: (i * 0.618) % 1 };
    }),
    []
  );
  const o = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ camera, clock }) => {
    const m = ref.current;
    if (!m) return;
    spots.forEach((s, i) => {
      // each light blinks slowly on its own clock; never the whole field at once
      const u = (clock.elapsedTime * 0.42 + s.o) % 1;
      const k = MOTION_PREF ? 0.25 : Math.max(0, 1 - u * 7) * boss.dark * (0.4 + boss.shown * 0.8);
      o.position.set(s.x, s.y, s.z);
      o.quaternion.copy(camera.quaternion);
      o.rotateZ(0.785);
      o.scale.setScalar(Math.max(0.0001, k * 0.34));
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, N]} frustumCulled={false} renderOrder={9}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial color="#fff6dd" transparent toneMapped={false} depthWrite={false} />
    </instancedMesh>
  );
}

export default function BossShow() {
  const on = useGame((s) => !!s.boss);
  if (!on) return null;
  return (
    <>
      <Curtain />
      <Ring />
      <Flashes />
    </>
  );
}
