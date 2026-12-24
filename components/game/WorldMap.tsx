"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { ARRIVE, CIRCUIT, WORLD_ZONES } from "./level";
import { live } from "./live";
import { ZONE_TOON } from "./three/toon";
import { useGame, type WorldZoneId } from "./store";
import { sound } from "./sound";

export default function WorldMap({ onClose }: { onClose: () => void }) {
  const currentZone = useGame((s) => s.currentZone);
  const stamps = useGame((s) => s.stamps);
  // the game is paused behind the map, so one reading is enough
  const [at] = useState(() => [live.x, live.z]);

  const xMin = -38;
  const xMax = 38;
  const zMin = -32;
  const zMax = 32;
  const mapX = (x: number) => ((x - xMin) / (xMax - xMin)) * 100;
  const mapY = (z: number) => ((z - zMin) / (zMax - zMin)) * 100;

  const travel = (id: WorldZoneId) => {
    sound.whoosh();
    useGame.getState().teleportTo(ARRIVE[id], id);
    useGame.getState().setObjective("EXPLORE THE TRAINING FLOOR");
    onClose();
  };

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Gym map"
      initial={{ opacity: 0, scale: 0.94, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96, y: 10 }}
      className="hud-panel map-panel rounded-sm p-4 sm:p-7"
    >
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-2xl tracking-[0.2em] text-white">GYM MAP</h2>
          <p className="mt-1 text-sm text-muted">
            Select a zone to travel there
          </p>
        </div>
        <button
          data-cursor="SELECT"
          className="no-pointer-lock text-muted transition-colors hover:text-white"
          onClick={() => {
            sound.click();
            onClose();
          }}
          aria-label="Close map"
        >
          Close
        </button>
      </div>

      <div className="relative mt-6 aspect-[70/62] w-full overflow-hidden rounded-sm border border-line bg-[#352d50]">
        {/* zone cells */}
        {WORLD_ZONES.filter((z) => z.id !== "entry").map((z) => {
          const active = currentZone === z.id;
          const left = mapX(z.x0);
          const top = mapY(z.z0);
          const w = mapX(z.x1) - left;
          const h = mapY(z.z1) - top;
          return (
            <button
              key={z.id}
              data-cursor="TRAVEL"
              onClick={() => travel(z.id)}
              className="map-zone"
              style={{
                left: `${left}%`,
                top: `${top}%`,
                width: `${w}%`,
                height: `${h}%`,
                background: ZONE_TOON[z.id],
                outline: active ? "3px solid #fff" : undefined,
              }}
            >
              <span className="font-display text-xs font-bold text-[#0b0908] sm:text-lg">
                {z.id === "exit" ? "ABOUT US" : z.name}
              </span>
              {CIRCUIT.includes(z.id) && (
                <span className="block text-[11px] font-medium text-[#0b0908] sm:text-xs">
                  {stamps.includes(z.id) ? "Cleared" : <span className="hidden sm:inline">Not cleared</span>}
                </span>
              )}
            </button>
          );
        })}

        <button
          data-cursor="TRAVEL"
          onClick={() => travel("entry")}
          className="map-zone"
          style={{
            left: `${mapX(-10)}%`,
            top: `${mapY(-10)}%`,
            width: `${mapX(10) - mapX(-10)}%`,
            height: `${mapY(10) - mapY(-10)}%`,
            background: "#fff4d6",
          }}
        >
          <span className="font-display text-xs font-bold text-[#0b0908] sm:text-lg">MAIN STAGE</span>
          <span className="block text-[11px] font-medium text-[#0b0908] sm:text-xs">
            {stamps.includes("entry") ? "Cleared" : <span className="hidden sm:inline">Not cleared</span>}
          </span>
        </button>

        {/* player marker */}
        <div
          className="pointer-events-none absolute z-20"
          style={{
            left: `${mapX(at[0])}%`,
            top: `${mapY(at[1])}%`,
            transform: "translate(-50%,-50%)",
          }}
        >
          <span className="relative flex h-4 w-4 items-center justify-center">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent/50" />
            <span className="relative h-3.5 w-3.5 rounded-full border-2 border-accent bg-accent/40" />
          </span>
        </div>

      </div>
    </motion.div>
  );
}
