"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { HAS_3D, MOTION_PREF, useGame, type PortalId } from "./store";
import { sound } from "./sound";

const OUT = [0.23, 1, 0.32, 1] as const;

export default function IntroScreen({ ready }: { ready: boolean }) {
  const cinematics = useGame((s) => s.settings.cinematics);
  const replayIntro = useGame((s) => s.replayIntro);
  const setReplayIntro = useGame((s) => s.setReplayIntro);
  const [logo, setLogo] = useState(replayIntro);

  useEffect(() => {
    if (!logo || !ready) return;
    const done = () => {
      setLogo(false);
      setReplayIntro(false);
    };
    const id = window.setTimeout(done, MOTION_PREF || !cinematics ? 0 : 1500);
    window.addEventListener("keydown", done);
    window.addEventListener("pointerdown", done);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("keydown", done);
      window.removeEventListener("pointerdown", done);
    };
  }, [cinematics, logo, ready, setReplayIntro]);

  return (
    <div className="fixed inset-0 z-[55]">
      <AnimatePresence>
        {logo && (
          <motion.div
            key="logo"
            exit={{ clipPath: "inset(0 0 100% 0)" }}
            initial={{ clipPath: "inset(0 0 0% 0)" }}
            transition={{ duration: MOTION_PREF ? 0 : 0.75, ease: [0.77, 0, 0.175, 1] }}
            className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-accent"
          >
            <div className="flex overflow-hidden font-display text-[clamp(4rem,17vw,13rem)] font-bold leading-none text-[#0b0908]">
              {"GYMVERSE".split("").map((c, i) => (
                <motion.span
                  key={i}
                  initial={{ y: "105%" }}
                  animate={{ y: 0 }}
                  transition={{ delay: 0.05 + i * 0.045, duration: 0.6, ease: OUT }}
                >
                  {c}
                </motion.span>
              ))}
            </div>
            <p className="mt-4 text-sm font-medium text-[#0b0908]">The floor is waiting</p>
          </motion.div>
        )}
      </AnimatePresence>
      {!logo && <StartScreen />}
    </div>
  );
}

function StartScreen() {
  const setScreen = useGame((s) => s.setScreen);
  const openPortal = useGame((s) => s.openPortal);
  const soundOn = useGame((s) => s.settings.sound);
  const setSettings = useGame((s) => s.setSettings);

  const pick = (id: "profile" | "gym" | "programs" | "membership" | "final") => {
    sound.whoosh();
    if (id === "profile") return setScreen("profile");
    setScreen("gym");
    if (id === "final") useGame.getState().startBoss();
    else if (id !== "gym") openPortal(id);
  };

  return (
    <div className="start-screen absolute inset-0">
      <div className="hero-scrim" />
      <div className="relative z-10 flex h-full flex-col justify-between">
        <div className="flex items-start justify-between gap-6">
          <p className="whitespace-nowrap pt-2 font-display text-base font-bold tracking-wide text-white">
            GYMVERSE <span className="ml-2 font-medium text-white/85">Mumbai, est. 2019</span>
          </p>
          <button
            data-cursor="SOUND"
            aria-pressed={soundOn}
            onClick={() => {
              const next = !soundOn;
              sound.setEnabled(next);
              setSettings({ sound: next, sfx: next });
              if (next) sound.clank(4, true);
            }}
            className="chip"
          >
            Sound {soundOn ? "on" : "off"}
          </button>
        </div>

        <div className="start-main">
          <h1 className="font-display font-bold uppercase text-white">
            {["TRAIN", "WITHOUT", "APOLOGY"].map((w, i) => (
              <span key={w} className="block overflow-hidden">
                <motion.span
                  initial={MOTION_PREF ? false : { y: "102%" }}
                  animate={{ y: 0 }}
                  transition={{ delay: 0.12 + i * 0.07, duration: 0.75, ease: OUT }}
                  className={`block ${i === 1 ? "text-accent" : ""}`}
                >
                  {w}
                </motion.span>
              </span>
            ))}
          </h1>
          <motion.div
            initial={MOTION_PREF ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.45, duration: 0.5, ease: OUT }}
          >
            <p className="start-lede">
              A 14,000 sq ft strength and conditioning arena. Choose a mission, enter the floor,
              and track every rep.
            </p>
            {!HAS_3D && <NoArena />}
            <div className="start-actions" hidden={!HAS_3D}>
              <button data-cursor="ENTER" onClick={() => pick("gym")} className="btn-primary">
                Enter the arena
              </button>
              <button data-cursor="SELECT" onClick={() => pick("profile")} className="btn-ghost">
                Build your profile
              </button>
            </div>
            <div className="start-links" hidden={!HAS_3D}>
              <button data-cursor="LIFT" onClick={() => pick("final")}>Final lift</button>
              <button data-cursor="VIEW" onClick={() => pick("programs")}>Programs</button>
              <button data-cursor="VIEW" onClick={() => pick("membership")}>Membership</button>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}

const PAGES: [PortalId, string][] = [
  ["programs", "Programs"],
  ["membership", "Membership"],
  ["trainers", "Trainers"],
  ["facility", "Facility"],
  ["about", "About"],
  ["contact", "Contact"],
];

/** Without 3D the arena cannot open, but everything about the gym still can. */
function NoArena() {
  const openPortal = useGame((s) => s.openPortal);
  return (
    <div className="mt-6 max-w-lg">
      <p className="text-base text-white">
        This browser can&apos;t show the 3D arena. Try Chrome, Edge or Safari with graphics
        acceleration on. Everything else is here:
      </p>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {PAGES.map(([id, name]) => (
          <button key={id} className="chip" onClick={() => openPortal(id)}>
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}
