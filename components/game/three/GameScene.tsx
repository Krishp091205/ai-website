"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import * as THREE from "three";
import { IS_MOBILE, useGame, type Quality } from "../store";
import CameraRig from "./CameraRig";
import BossShow from "./BossShow";
import Crowd from "./Crowd";
import Fx from "./Fx";
import GymWorld from "./GymWorld";
import Lens, { RealAir } from "./Lens";
import Player from "./Player";
import { LIGHT } from "./toon";
import PlayerController from "../PlayerController";

/** Sharpness range per setting. The game moves inside it to hold the frame rate. */
function resolveQuality(q: Quality) {
  const px = typeof window === "undefined" ? 1 : window.devicePixelRatio;
  if (IS_MOBILE) return { min: 1, max: Math.min(px, q === "low" ? 1 : 1.75), shadows: false, lens: false, corners: false };
  switch (q) {
    case "low": return { min: 0.7, max: 1, shadows: false, lens: false, corners: false };
    case "medium": return { min: 0.85, max: Math.min(px, 1.25), shadows: true, lens: true, corners: false };
    case "ultra": return { min: 1.25, max: 2, shadows: true, lens: true, corners: true };
    default: return { min: 0.9, max: Math.min(px, 1.75), shadows: true, lens: true, corners: true };
  }
}

export default function GameScene({ onReady }: { onReady: () => void }) {
  const quality = useGame((s) => s.settings.quality);
  const look = useGame((s) => s.settings.look);
  const real = look === "real";
  const covered = useGame((s) => s.portalOpen !== null);
  const q = useMemo(() => resolveQuality(quality), [quality]);
  const [factor, setFactor] = useState(0.8);
  // panels are opaque, so stop drawing the gym behind them once the wipe is done
  const [rest, setRest] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setRest(covered), covered ? 700 : 0);
    return () => window.clearTimeout(id);
  }, [covered]);

  return (
    <Canvas
      shadows={q.shadows ? { type: THREE.PCFShadowMap } : false}
      dpr={q.min + (q.max - q.min) * factor}
      frameloop={rest ? "demand" : "always"}
      camera={{ fov: 46, near: 0.08, far: 110, position: [9, 2.4, 3] }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.NoToneMapping;
        onReady();
      }}
      className="!fixed inset-0"
      aria-label="3D view of the GYMVERSE training floor"
      role="img"
    >
      <color key={"sky" + look} attach="background" args={[real ? "#0d0c0e" : "#1b1629"]} />
      <PerformanceMonitor onChange={({ factor: f }) => setFactor(Math.round(f * 4) / 4)} />

      <PlayerController />
      <Fragment key={look}>
        <Player />
        <Crowd />
        <GymWorld key={String(q.shadows)} baked={!real && !q.shadows} />
        <Fx />
        <BossShow />
      </Fragment>
      <CameraRig />

      {real ? (
        <>
          <RealAir />
          {q.lens && <Lens corners={q.corners && factor > 0.2} />}
          <hemisphereLight args={["#fff3e2", "#3b3430", 0.35]} />
        </>
      ) : (
        <>
          <ambientLight intensity={LIGHT.fill.power} color={LIGHT.fill.color} />
          <hemisphereLight args={[LIGHT.sky.top, LIGHT.sky.bottom, LIGHT.sky.power]} />
        </>
      )}
      <directionalLight
        position={real ? LIGHT.real.pos : LIGHT.key.pos}
        intensity={real ? LIGHT.real.power : LIGHT.key.power}
        color={real ? LIGHT.real.color : LIGHT.key.color}
        castShadow={q.shadows}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-40}
        shadow-camera-right={40}
        shadow-camera-top={36}
        shadow-camera-bottom={-36}
        shadow-camera-far={80}
        shadow-bias={-0.0006}
        shadow-normalBias={0.04}
      />
    </Canvas>
  );
}
