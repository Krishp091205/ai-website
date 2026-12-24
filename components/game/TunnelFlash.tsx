"use client";

import { AnimatePresence, motion } from "framer-motion";
import { MOTION_PREF, useGame, type PortalId } from "./store";

export const PORTAL_TINT: Record<PortalId, string> = {
  facility: "#ff7a45",
  programs: "#ff5d5d",
  membership: "#a78bfa",
  trainers: "#ffc93c",
  contact: "#4ecdc4",
  about: "#9fe870",
};

/** The kiosk's colour floods the screen, then the panel is already there. */
export default function TunnelFlash() {
  const id = useGame((s) => s.portalNext);
  if (MOTION_PREF) return null;
  return (
    <AnimatePresence>
      {id && (
        <motion.div
          key={id}
          className="pointer-events-none fixed inset-0 z-[51]"
          style={{ background: PORTAL_TINT[id] }}
          initial={{ clipPath: "circle(0% at 50% 50%)" }}
          animate={{ clipPath: "circle(75% at 50% 50%)" }}
          exit={{ clipPath: "circle(0% at 50% 50%)", transition: { duration: 0.38, delay: 0.12, ease: [0.23, 1, 0.32, 1] } }}
          transition={{ duration: 0.4, ease: [0.77, 0, 0.175, 1] }}
        />
      )}
    </AnimatePresence>
  );
}
