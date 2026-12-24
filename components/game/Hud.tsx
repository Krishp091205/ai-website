"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CIRCUIT, ROOM_BY_ID } from "./level";
import { IS_MOBILE, MOTION_PREF, useGame, xpForLevel } from "./store";
import { sound } from "./sound";
import Radar from "./Radar";
import { ZONE_TOON } from "./three/toon";
import WorldMap from "./WorldMap";
import SettingsPanel from "./SettingsPanel";

export default function Hud({ onProfile }: { onProfile: () => void }) {
  const objective = useGame((s) => s.objective);
  const hudBrightness = useGame((s) => s.settings.hudBrightness);
  const level = useGame((s) => s.level);
  const fitnessScore = useGame((s) => s.fitnessScore);
  const xp = useGame((s) => s.xp);
  const currentZone = useGame((s) => s.currentZone);
  const interaction = useGame((s) => s.interaction);
  const feedback = useGame((s) => s.feedback);
  const pointerLocked = useGame((s) => s.pointerLocked);
  const stamps = useGame((s) => s.stamps);
  const bossBest = useGame((s) => s.bossBest);
  const busy = useGame((s) => !!s.workout || !!s.boss || !!s.portalNext || s.profilePanel);
  const soundOn = useGame((s) => s.settings.sound);
  const setSettings = useGame((s) => s.setSettings);
  const mapOpen = useGame((s) => s.mapOpen);
  const setMapOpen = useGame((s) => s.setMapOpen);

  const [menuOpen, setMenuOpen] = useState(false);
  // let the opening camera move play clean, once
  const [arriving, setArriving] = useState(!MOTION_PREF);
  useEffect(() => {
    const id = window.setTimeout(() => setArriving(false), 2600);
    return () => window.clearTimeout(id);
  }, []);

  const zoneName = (ROOM_BY_ID[currentZone] ?? ROOM_BY_ID.entry).name;

  const toggleSound = () => {
    const next = !soundOn;
    sound.setEnabled(next);
    setSettings({ sound: next, sfx: next });
    if (next) sound.click();
  };

  // M key opens map, ESC closes overlays / opens menu
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (busy) return;
      if (e.target instanceof HTMLElement && e.target.closest("input, textarea, select")) return;
      if (e.key.toLowerCase() === "m") {
        e.preventDefault();
        if (!menuOpen) {
          sound.click();
          document.exitPointerLock?.();
          setMapOpen(!mapOpen);
        }
      }
      if (e.key === "Escape") {
        if (menuOpen) setMenuOpen(false);
        if (mapOpen) setMapOpen(false);
        if (!menuOpen && !mapOpen) {
          setMenuOpen(true);
          document.exitPointerLock?.();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, menuOpen, mapOpen, setMapOpen]);

  const openMenu = () => {
    sound.click();
    document.exitPointerLock?.();
    setMenuOpen(true);
  };

  return (
    <>
      <AnimatePresence>
        {!mapOpen && !menuOpen && !busy && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
            transition={{ duration: 0.4, delay: arriving ? 2.1 : 0 }}
            className="hud"
            style={{ opacity: hudBrightness < 1 ? 0.5 + hudBrightness * 0.5 : 1 }}
          >
            <div className="hud-left">
              <Radar
                onOpen={() => {
                  sound.click();
                  setMapOpen(true);
                }}
              />
              <div className="hud-zone">
                <motion.p
                  key={currentZone}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.25, ease: "easeOut" }}
                  className="text-glow font-display text-2xl font-bold leading-none sm:text-3xl"
                  style={{ color: ZONE_TOON[currentZone] }}
                >
                  {currentZone === "entry" ? "MAIN FLOOR" : currentZone === "exit" ? "ABOUT US" : zoneName}
                </motion.p>
                <p className="mt-2 text-sm font-medium text-white">
                  {stamps.length < CIRCUIT.length ? "Train once in every zone" : bossBest === null ? "Take the final lift on the main stage" : objective}
                </p>
                <div className="mt-1.5 flex gap-1" aria-label={`Circuit ${stamps.length} of ${CIRCUIT.length}`}>
                  {CIRCUIT.map((z) => (
                    <span key={z} className="stamp" style={stamps.includes(z) ? { background: ZONE_TOON[z] } : undefined} />
                  ))}
                </div>
              </div>
            </div>

            <div className="hud-right">
              <div className="hud-level">
                <div className="flex items-baseline justify-between gap-4">
                  <span className="font-display text-lg font-bold text-white">LEVEL {level}</span>
                  <span className="hidden text-sm text-white/85 sm:inline">Fitness {fitnessScore}</span>
                </div>
                <div className="xp">
                  <span style={{ transform: `scaleX(${Math.min(1, xp / xpForLevel(level))})` }} />
                </div>
                <p className="mt-1 hidden text-right text-xs tabular-nums text-white/85 sm:block">
                  {xp.toLocaleString()} / {xpForLevel(level).toLocaleString()} XP
                </p>
              </div>
              <div className="hud-buttons">
                <button data-cursor="SELECT" onClick={onProfile} aria-label="Open player profile" className="chip">
                  Profile
                </button>
                <button data-cursor="SELECT" onClick={openMenu} aria-label="Open menu and settings" className="chip">
                  Menu
                </button>
                <button
                  data-cursor="SELECT"
                  onClick={toggleSound}
                  aria-pressed={soundOn}
                  aria-label={soundOn ? "Mute sound" : "Turn sound on"}
                  className="chip"
                >
                  {soundOn ? "Mute" : "Sound"}
                </button>
              </div>
            </div>

            <div className="hud-toasts">
              <AnimatePresence>
                {feedback.map((f) => (
                  <motion.p
                    key={f.id}
                    initial={{ opacity: 0, scale: 0.85, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, y: -12 }}
                    className="text-glow font-display text-3xl font-bold"
                    style={{ color: f.accent ?? "#ffffff" }}
                  >
                    {f.text}
                  </motion.p>
                ))}
              </AnimatePresence>
            </div>

            <div className="hud-prompt">
              <AnimatePresence mode="popLayout">
                {interaction ? (
                  <motion.p
                    key={interaction}
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, transition: { duration: 0.1 } }}
                    transition={{ type: "spring", stiffness: 500, damping: 32 }}
                    className="prompt"
                  >
                    <kbd>{IS_MOBILE ? "USE" : "E"}</kbd> {interaction}
                  </motion.p>
                ) : (
                  !IS_MOBILE &&
                  !pointerLocked && (
                    <motion.p
                      key="hint"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="hint"
                    >
                      Click to look around, WASD to move, Shift to sprint, M for map
                    </motion.p>
                  )
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {(mapOpen || menuOpen) && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70"
          >
            {mapOpen && <WorldMap onClose={() => setMapOpen(false)} />}
            {menuOpen && (
              <SettingsPanel
                onClose={() => setMenuOpen(false)}
                onMap={() => setMapOpen(true)}
                onProfile={onProfile}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
