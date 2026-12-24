"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CINEMATIC_LINES } from "./data";
import { MOTION_PREF, useGame, type PortalId } from "./store";
import { sound } from "./sound";
import IntroScreen from "./IntroScreen";
import ProfileScreen from "./ProfileScreen";
import Hud from "./Hud";
import PortalContent from "./PortalContent";
import TunnelFlash from "./TunnelFlash";
import CustomCursor from "./CustomCursor";
import WorkoutHud from "./WorkoutHud";
import BossHud from "./BossHud";
import TouchControls from "./TouchControls";
import GameScene from "./three/GameScene";
import { HAS_3D, IS_MOBILE } from "./store";
import { initPersistence } from "./persistence";

/** The gym's four lines, one at a time, under the opening camera move. */
function CutsceneLines() {
  const cinematics = useGame((s) => s.settings.cinematics);
  const busy = useGame((s) => !!s.workout || !!s.boss || !!s.portalNext);
  const first = useGame((s) => s.gymEntries === 1);
  const [idx, setIdx] = useState(-1);
  const on = first && cinematics && !MOTION_PREF;

  useEffect(() => {
    if (!on) return;
    const ids = [...CINEMATIC_LINES, ""].map((_, i) => window.setTimeout(() => setIdx(i), 150 + i * 580));
    return () => ids.forEach(window.clearTimeout);
  }, [on]);

  return (
    <div className="pointer-events-none fixed inset-x-0 top-[16%] z-[49] text-center">
      <AnimatePresence mode="wait">
        {on && !busy && CINEMATIC_LINES[idx] && (
          <motion.p
            key={idx}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8, transition: { duration: 0.1 } }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            className="text-glow font-display text-4xl font-bold text-white sm:text-6xl"
          >
            {CINEMATIC_LINES[idx]}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function GameRoot() {
  const screen = useGame((s) => s.screen);
  const busy = useGame((s) => !!s.workout || !!s.boss || !!s.portalNext);
  const mapOpen = useGame((s) => s.mapOpen);
  const [ready, setReady] = useState(!HAS_3D);
  const soundOn = useGame((s) => s.settings.sound);
  const profilePanel = useGame((s) => s.profilePanel);
  const setProfilePanel = useGame((s) => s.setProfilePanel);

  // never hold the title screen hostage to a slow or failed 3D start
  useEffect(() => {
    const id = window.setTimeout(() => setReady(true), 7000);
    return () => window.clearTimeout(id);
  }, []);

  // the button under the cursor is gone after a change of screen
  useEffect(() => {
    useGame.getState().setCursor({ label: null });
  }, [screen, busy, profilePanel, mapOpen]);

  useEffect(() => {
    sound.setEnabled(soundOn);
  }, [soundOn]);

  useEffect(() => {
    const stop = initPersistence();
    return stop;
  }, []);

  useEffect(() => {
    const cb = useGame.getState().settings.colorblind;
    document.documentElement.dataset.cb = String(cb);
    const un = useGame.subscribe((s) => {
      document.documentElement.dataset.cb = String(s.settings.colorblind);
    });
    return () => un();
  }, []);

  useEffect(() => {
    const m = window.location.hash.match(/^#zone\/([a-z-]+)$/);
    if (!m) return;
    const id = m[1] as PortalId;
    const valid = ["about", "programs", "trainers", "facility", "membership", "contact"].includes(id);
    if (!valid) return;
    const t1 = window.setTimeout(() => {
      if (HAS_3D) useGame.getState().setScreen("gym");
    }, 400);
    const t2 = window.setTimeout(() => {
      useGame.getState().openPortal(id);
    }, 450);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);

  useEffect(() => {
    const unlock = () => sound.ensure();
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-[#080807]">
      {HAS_3D && <GameScene onReady={() => setReady(true)} />}

      <div className="vignette" />

      {screen === "intro" && !busy && <IntroScreen ready={ready} />}
      {screen === "profile" && <ProfileScreen />}

      <TunnelFlash />
      <PortalContent />
      <WorkoutHud />
      <BossHud />

      {screen === "gym" && (
        <Hud onProfile={() => setProfilePanel(true)} />
      )}
      {screen === "gym" && IS_MOBILE && !busy && !profilePanel && (
        <TouchControls />
      )}

      {profilePanel && screen === "gym" && (
        <ProfileScreen onClose={() => setProfilePanel(false)} />
      )}

      {screen === "gym" && <CutsceneLines />}

      <CustomCursor />
    </div>
  );
}
