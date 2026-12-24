"use client";

import { useEffect, useRef, useState } from "react";
import { useInput } from "./input";
import { IS_MOBILE, useGame } from "./store";

export default function TouchControls() {
  const [active] = useState(IS_MOBILE);
  const stickRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const origin = useRef({ x: 0, y: 0 });
  const touchId = useRef<number | null>(null);
  const lookTouchId = useRef<number | null>(null);
  const lastLook = useRef({ x: 0, y: 0 });

  useEffect(() => {
    if (!active) return;

    const onTouchStart = (e: TouchEvent) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if ((t.target as HTMLElement).closest?.("button, a, input, [role=dialog]")) continue;
        // left half of screen = joystick zone
        if (t.clientX < window.innerWidth * 0.45 && touchId.current === null) {
          touchId.current = t.identifier;
          origin.current = { x: t.clientX, y: t.clientY };
          if (stickRef.current)
            stickRef.current.style.left = `${t.clientX}px`;
          if (stickRef.current)
            stickRef.current.style.top = `${t.clientY}px`;
          if (stickRef.current) stickRef.current.style.opacity = "1";
          if (knobRef.current) {
            knobRef.current.style.transform = "translate(-50%,-50%)";
          }
        } else if (lookTouchId.current === null) {
          lookTouchId.current = t.identifier;
          lastLook.current = { x: t.clientX, y: t.clientY };
        }
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === touchId.current) {
          const dx = t.clientX - origin.current.x;
          const dy = t.clientY - origin.current.y;
          const mag = Math.hypot(dx, dy);
          const max = 52;
          const cl = mag > max ? max / mag : 1;
          const nx = dx * cl;
          const ny = dy * cl;
          if (knobRef.current)
            knobRef.current.style.transform = `translate(calc(-50% + ${nx}px), calc(-50% + ${ny}px))`;
          const norm = (Math.abs(mag) > 6 ? Math.min(max, mag) / max : 0);
          const ax = (dx / max) * norm;
          const ay = (dy / max) * norm;
          useInput.getState().setJoy(ax, -ay, true);
        } else if (t.identifier === lookTouchId.current) {
          const dx = t.clientX - lastLook.current.x;
          const dy = t.clientY - lastLook.current.y;
          lastLook.current = { x: t.clientX, y: t.clientY };
          if (dx || dy) {
            useInput.getState().applyLook(dx, dy);
          }
        }
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === touchId.current) {
          touchId.current = null;
          useInput.getState().setJoy(0, 0, false);
          if (stickRef.current) stickRef.current.style.opacity = "0";
        } else if (t.identifier === lookTouchId.current) {
          lookTouchId.current = null;
        }
      }
    };

    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("touchend", onTouchEnd);
    window.addEventListener("touchcancel", onTouchEnd);
    return () => {
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
      useInput.getState().resetAll();
    };
  }, [active]);

  if (!active) return null;

  return <TouchButtons stickRef={stickRef} knobRef={knobRef} />;
}

function TouchButtons({
  stickRef,
  knobRef,
}: {
  stickRef: React.RefObject<HTMLDivElement | null>;
  knobRef: React.RefObject<HTMLDivElement | null>;
}) {
  const target = useGame((s) => s.interaction);
  const [run, setRun] = useState(false);
  const keys = useInput.getState().setKeys;

  return (
    <div className="pointer-events-none fixed inset-0 z-[60] select-none">
      <div ref={stickRef} className="stick" style={{ opacity: 0 }}>
        <div ref={knobRef} className="stick-knob" />
      </div>
      <div className="touch-actions">
        <button
          aria-pressed={run}
          className="touch-btn"
          data-on={run}
          onClick={() => {
            setRun(!run);
            keys({ sprint: !run });
          }}
        >
          RUN
        </button>
        <button className="touch-btn" onPointerDown={() => keys({ jump: true })}>
          JUMP
        </button>
        <button
          className="touch-btn touch-use"
          data-ready={!!target}
          disabled={!target}
          onClick={() => useInput.getState().press()}
        >
          USE
        </button>
      </div>
    </div>
  );
}
