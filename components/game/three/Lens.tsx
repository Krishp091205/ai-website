"use client";

/* eslint-disable react-hooks/immutability -- per-frame uniforms */

import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { MOTION_PREF } from "../store";
import { gymSky } from "./real";

/** Film grade: a little contrast, cool shadows, warm lights, fine grain. */
const GRADE = {
  uniforms: { tDiffuse: { value: null }, uT: { value: 0 } },
  vertexShader: "varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
  fragmentShader: `varying vec2 u; uniform sampler2D tDiffuse; uniform float uT;
    void main(){
      vec3 c=clamp(texture2D(tDiffuse,u).rgb,0.,1.);
      float l=dot(c,vec3(.2126,.7152,.0722));
      c=mix(c,c*c*(3.-2.*c),.22);
      c+=mix(vec3(-.006,.004,.012),vec3(.012,.003,-.012),smoothstep(.1,.75,l));
      c*=1.-smoothstep(.4,.95,length(u-.5))*.2;
      c+=(fract(sin(dot(gl_FragCoord.xy+floor(uT*24.)*7.,vec2(12.9898,78.233)))*43758.5453)-.5)*.022;
      gl_FragColor=vec4(c,1.);
    }`,
};

/** Light for the realistic look: reflections of the gym's own lamps, and a film-like exposure. */
export function RealAir() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    const was = { map: gl.toneMapping, exp: gl.toneMappingExposure };
    const sky = gymSky(gl);
    scene.environment = sky.texture;
    scene.environmentIntensity = 0.62;
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 1.38;
    return () => {
      scene.environment = null;
      gl.toneMapping = was.map;
      gl.toneMappingExposure = was.exp;
      sky.dispose();
    };
  }, [gl, scene]);
  return null;
}

/** The camera itself: contact shadows in corners, glow around lamps, film colour. */
export default function Lens({ corners }: { corners: boolean }) {
  const { gl, scene, camera, size } = useThree();
  const dpr = useThree((s) => s.viewport.dpr);
  const parts = useMemo(() => {
    const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    const composer = new EffectComposer(gl, target);
    composer.addPass(new RenderPass(scene, camera));
    const ao = new GTAOPass(scene, camera, 4, 4);
    ao.updateGtaoMaterial({ radius: 0.42, distanceExponent: 1.4, thickness: 0.5, scale: 1.25, samples: 10 });
    ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 4, rings: 2, samples: 10 });
    // lamps, screens and glass have no corners to darken
    const draw = ao.render.bind(ao);
    ao.render = (...a: Parameters<GTAOPass["render"]>) => {
      const off: THREE.Object3D[] = [];
      scene.traverseVisible((o) => {
        const m = (o as THREE.Mesh).material as THREE.Material | undefined;
        if (m && !Array.isArray(m) && m.transparent) off.push(o);
      });
      for (const o of off) o.visible = false;
      draw(...a);
      for (const o of off) o.visible = true;
    };
    composer.addPass(ao);
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(4, 4), 0.2, 0.5, 1.1));
    composer.addPass(new OutputPass());
    const grade = new ShaderPass(GRADE);
    composer.addPass(grade);
    return { composer, ao, grade };
  }, [gl, scene, camera]);

  useEffect(() => () => {
    for (const p of parts.composer.passes) p.dispose();
    parts.composer.dispose();
  }, [parts]);
  useEffect(() => {
    parts.composer.setPixelRatio(dpr);
    parts.composer.setSize(size.width, size.height);
  }, [parts, dpr, size]);
  useEffect(() => { parts.ao.enabled = corners; }, [parts, corners]);

  useFrame(({ clock }, dt) => {
    parts.grade.uniforms.uT.value = MOTION_PREF ? 0 : clock.elapsedTime;
    parts.composer.render(dt);
  }, 1);
  return null;
}
