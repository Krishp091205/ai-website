"use client";

import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BOSS_KG, boss } from "./live";
import { pressBeat } from "./PlayerController";
import { IS_MOBILE, MOTION_PREF, useGame } from "./store";
import { sound } from "./sound";

const SLAM = { type: "spring", stiffness: 520, damping: 26 } as const;

export default function BossHud() {
  const b = useGame((s) => s.boss);
  const best = useGame((s) => s.bossBest);
  const close = useGame((s) => s.closeBoss);
  const start = useGame((s) => s.startBoss);
  const fill = useRef<HTMLSpanElement>(null);
  const lines = useRef<HTMLDivElement>(null);
  const done = useRef<HTMLButtonElement>(null);
  const open = !!b;
  const won = b?.phase === "win";

  useEffect(() => {
    if (!open) return;
    document.exitPointerLock?.();
    let id = 0;
    const tick = () => {
      if (fill.current) fill.current.style.transform = `scaleX(${boss.shown})`;
      if (lines.current) lines.current.style.opacity = String(Math.max(0, boss.shown - 0.25) * 1.2);
      id = requestAnimationFrame(tick);
    };
    tick();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        close();
      }
    };
    window.addEventListener("keydown", key, true);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("keydown", key, true);
    };
  }, [open, close]);

  // leftover mashing must not press a button on the card
  useEffect(() => {
    if (!won) return;
    const id = window.setTimeout(() => done.current?.focus({ preventScroll: true }), 3600);
    return () => window.clearTimeout(id);
  }, [won]);

  return (
    <AnimatePresence>
      {b && (
        <motion.div
          key="boss"
          exit={{ opacity: 0, transition: { duration: 0.2 } }}
          className="fixed inset-0 z-[62] select-none"
          style={{ touchAction: "none" }}
          onPointerDown={(e) => {
            if (!(e.target as HTMLElement).closest("button")) pressBeat();
          }}
        >
          {b.phase === "intro" && (
            <div className="boss-title">
              <motion.p
                initial={MOTION_PREF ? false : { opacity: 0, scale: 1.7 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ ...SLAM, delay: 1 }}
                className="boss-word"
              >
                FINAL LIFT
              </motion.p>
              <motion.p
                initial={MOTION_PREF ? false : { opacity: 0, scale: 1.7 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ ...SLAM, delay: 1.7 }}
                className="boss-kg"
              >
                {BOSS_KG} KG
              </motion.p>
            </div>
          )}

          {b.phase === "lift" && (
            <>
              {!MOTION_PREF && <div ref={lines} className="rush" style={{ opacity: 0 }} />}
              <motion.div
                initial={MOTION_PREF ? false : { opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={SLAM}
                className="boss-pull"
              >
                <p className="boss-cta">{IS_MOBILE ? "TAP FAST" : "MASH E"}</p>
                <div className="boss-bar"><span ref={fill} /></div>
              </motion.div>
            </>
          )}

          {won && (
            <>
              <motion.p
                initial={MOTION_PREF ? false : { opacity: 0, scale: 2.6 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={SLAM}
                className="boss-word boss-champ"
              >
                CHAMPION
              </motion.p>
              <motion.div
                role="dialog"
                aria-label="Final lift result"
                initial={MOTION_PREF ? false : { opacity: 0, y: 40 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ ...SLAM, delay: MOTION_PREF ? 0 : 3.1 }}
                className="result"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-display text-2xl font-bold text-white">{BOSS_KG} KG LOCKED OUT</p>
                  <p className="mt-1 text-base text-white/85">
                    {b.time} seconds{b.best ? ", your best yet" : best !== null ? `. Your best is ${best}` : ""}
                  </p>
                  <p className="mt-1 font-display text-3xl font-bold text-accent">+300 XP</p>
                </div>
                <div className="result-actions">
                  <button className="btn-ghost" data-cursor="AGAIN" onClick={() => { sound.click(); start(); }}>
                    Beat my time
                  </button>
                  <button ref={done} className="btn-primary" data-cursor="DONE" onClick={() => { sound.click(); close(); }}>
                    Done
                  </button>
                </div>
              </motion.div>
            </>
          )}

          {!won && b.phase !== "freeze" && (
            <button className="chip set-quit" data-cursor="LEAVE" onClick={close}>Leave</button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
