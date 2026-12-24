"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, animate, motion } from "framer-motion";
import { BEATS, live, set as rhythm } from "./live";
import { pressBeat } from "./PlayerController";
import { CLEAR_REPS, IS_MOBILE, MOTION_PREF, useGame, type WorkoutView } from "./store";
import { sound } from "./sound";

const WORD = { perfect: "PERFECT", good: "GOOD", miss: "MISS" } as const;
const TINT = { perfect: "var(--accent)", good: "var(--pop-2)", miss: "#8f86a8" } as const;

/** Ring closes on the beat; press as it meets the plate. */
function Ring() {
  const ring = useRef<HTMLDivElement>(null);
  const plate = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let id = 0;
    const tick = () => {
      const left = rhythm.nextAt - rhythm.t;
      const u = Math.max(0, Math.min(1, left / rhythm.period));
      if (ring.current) {
        ring.current.style.transform = `scale(${1 + u * 1.25})`;
        ring.current.style.opacity = rhythm.judged || left < -0.1 ? "0" : String(1 - u * 0.75);
      }
      if (plate.current) plate.current.style.transform = `scale(${1 + live.punch * 0.13})`;
      id = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <div className="beat">
      <div ref={ring} className="beat-ring" />
      <div ref={plate} className="beat-plate">
        <span>{IS_MOBILE ? "TAP" : "E"}</span>
      </div>
    </div>
  );
}

function Count({ to }: { to: number }) {
  const [n, setN] = useState(MOTION_PREF ? to : 0);
  useEffect(() => {
    if (MOTION_PREF) return;
    const c = animate(0, to, { duration: 0.8, delay: 0.25, ease: "easeOut", onUpdate: (v) => setN(Math.round(v)) });
    return () => c.stop();
  }, [to]);
  return <>{n}</>;
}

function Result({ w }: { w: WorkoutView }) {
  const again = useRef<HTMLButtonElement>(null);
  const close = useGame((s) => s.closeWorkout);
  const stamps = useGame((s) => s.stamps.length);
  const r = w.result!;
  const perfect = w.marks.filter((m) => m === "perfect").length;
  const reps = w.marks.filter((m) => m !== "miss").length;
  useEffect(() => {
    // a beat of grace, so a late tap on the last rep does not dismiss the card
    const id = window.setTimeout(() => again.current?.focus({ preventScroll: true }), 450);
    return () => window.clearTimeout(id);
  }, []);
  return (
    <motion.div
      role="dialog"
      aria-label="Workout result"
      initial={MOTION_PREF ? false : { opacity: 0, y: 40 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 24, transition: { duration: 0.16 } }}
      transition={{ type: "spring", stiffness: 300, damping: 28 }}
      className="result"
    >
      <motion.div
        initial={MOTION_PREF ? false : { scale: 2.4, opacity: 0, rotate: 14 }}
        animate={{ scale: 1, opacity: 1, rotate: -7 }}
        transition={{ delay: 0.12, type: "spring", stiffness: 420, damping: 22 }}
        className="result-grade"
        aria-label={`Grade ${r.grade}`}
      >
        {r.grade}
      </motion.div>
      <div className="min-w-0 flex-1">
        <p className="font-display text-2xl font-bold text-white">
          {r.circuitDone ? "ARENA CIRCUIT COMPLETE" : w.label}
        </p>
        <p className="mt-1 text-sm text-white/80">
          {reps} of {BEATS} reps, {perfect} perfect, best combo {w.bestCombo}
        </p>
        <p className="mt-2 font-display text-3xl font-bold text-accent" aria-label={`${r.xp} XP earned`}>
          +<Count to={r.xp} /> XP
        </p>
        {reps < CLEAR_REPS && <p className="mt-1 text-sm text-white/85">Hit {CLEAR_REPS} reps to clear the zone</p>}
        {r.stamped && !r.circuitDone && (
          <p className="mt-1 text-sm font-medium" style={{ color: "var(--pop-2)" }}>
            Zone cleared. Circuit {stamps}/6
          </p>
        )}
      </div>
      <div className="result-actions">
        <button
          className="btn-ghost"
          data-cursor="AGAIN"
          onClick={() => {
            sound.click();
            useGame.getState().beginWorkout(w.index, { label: w.label, sub: w.sub, xp: w.xp, kind: rhythm.kind });
          }}
        >
          Go again
        </button>
        <button ref={again} className="btn-primary" data-cursor="DONE" onClick={() => { sound.click(); if (r.circuitDone) useGame.getState().startBoss(); else close(); }}>
          {r.circuitDone ? "Take the final lift" : "Rack it"}
        </button>
      </div>
    </motion.div>
  );
}

export default function WorkoutHud() {
  const w = useGame((s) => s.workout);
  const close = useGame((s) => s.closeWorkout);
  const open = !!w;

  useEffect(() => {
    if (!open) return;
    document.exitPointerLock?.();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        close();
      }
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [open, close]);

  const last = w?.marks[w.marks.length - 1];
  return (
    <AnimatePresence>
      {w && (
        <motion.div
          key="workout"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.18 } }}
          className="fixed inset-0 z-[62]"
          onPointerDown={(e) => {
            if (!w.result && !(e.target as HTMLElement).closest("button")) pressBeat();
          }}
          style={{ touchAction: "none" }}
        >
          {!w.result && w.combo >= 4 && <div className="rush" style={{ opacity: Math.min(1, (w.combo - 3) * 0.3) }} />}
          {!w.result && (
            <>
              <div className="set-top">
                <p className="font-display text-3xl font-bold leading-none text-white sm:text-5xl">{w.label}</p>
                <div className="mt-3 flex gap-1.5" aria-label={`Beat ${w.marks.length} of ${BEATS}`}>
                  {Array.from({ length: BEATS }, (_, i) => (
                    <span
                      key={i}
                      className="pip"
                      style={w.marks[i] ? { background: TINT[w.marks[i]], transform: w.marks[i] === "miss" ? "scaleY(.4)" : "none" } : undefined}
                    />
                  ))}
                </div>
              </div>
              <button className="chip set-quit" data-cursor="STOP" onClick={close}>Stop set</button>

              <div className="set-bottom">
                <div className="h-14">
                  {last && (
                    <motion.p
                      key={w.marks.length}
                      initial={MOTION_PREF ? false : { scale: last === "miss" ? 1 : 1.5, y: 6 }}
                      animate={{ scale: 1, y: 0 }}
                      transition={{ type: "spring", stiffness: 600, damping: 24 }}
                      className="hit-word"
                      style={{ color: TINT[last] }}
                    >
                      {WORD[last]}
                      {w.combo > 1 && <span className="ml-3 text-white">{w.combo}×</span>}
                    </motion.p>
                  )}
                </div>
                <Ring />
                <p className="hint" style={{ visibility: w.marks.length < 2 ? "visible" : "hidden" }}>
                  {IS_MOBILE ? "Tap" : "Press E, Space or click"} when the ring meets the plate
                </p>
              </div>
            </>
          )}
          <AnimatePresence>{w.result && <Result key="r" w={w} />}</AnimatePresence>
          <span className="sr-only" aria-live="polite">
            {last ? WORD[last] : ""}
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
