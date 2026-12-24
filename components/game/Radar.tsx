"use client";

import { useEffect, useRef } from "react";
import { COLLISION_MAP, LANES, PROPS, ROOMS } from "./level";
import { live } from "./live";
import { nextStation, useGame } from "./store";
import { ZONE_TOON } from "./three/toon";

const S = 132;
const K = 2.7; // pixels per metre

/** Heading-up radar. Drawn straight to canvas so React never re-renders for it. */
export default function Radar({ onOpen }: { onOpen: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const dist = useRef<HTMLSpanElement>(null);
  const stamps = useGame((s) => s.stamps);
  const next = nextStation(stamps);

  useEffect(() => {
    const cv = ref.current!;
    const px = Math.min(2, window.devicePixelRatio || 1);
    cv.width = cv.height = S * px;
    const c = cv.getContext("2d")!;
    let id = 0;
    let n = 0;
    const draw = () => {
      id = requestAnimationFrame(draw);
      if (n++ % 2) return;
      c.setTransform(px, 0, 0, px, 0, 0);
      c.fillStyle = "#241c3d";
      c.fillRect(0, 0, S, S);
      c.translate(S / 2, S / 2 + 12);
      c.rotate(live.yaw);
      c.scale(K, K);
      c.translate(-live.x, -live.z);
      for (const r of ROOMS) {
        c.fillStyle = ZONE_TOON[r.id];
        c.globalAlpha = 0.75;
        c.fillRect(r.x0, r.z0, r.x1 - r.x0, r.z1 - r.z0);
      }
      c.globalAlpha = 0.9;
      c.lineWidth = 0.7;
      for (const l of LANES) {
        c.strokeStyle = ZONE_TOON[l.zone];
        c.beginPath();
        l.pts.forEach(([x, z], i) => (i ? c.lineTo(x, z) : c.moveTo(x, z)));
        c.stroke();
      }
      c.globalAlpha = 1;
      c.fillStyle = "#0b0908";
      for (const w of COLLISION_MAP) c.fillRect(w[0] - 0.15, w[1] - 0.15, w[2] - w[0] + 0.3, w[3] - w[1] + 0.3);
      c.fillStyle = "#fff4d6";
      c.beginPath();
      c.arc(0, 0, 2, 0, 7);
      c.fill();
      if (next >= 0) {
        const [x, , z] = PROPS[next].position;
        const d = Math.hypot(x - live.x, z - live.z);
        // keep the marker on the rim when the station is off the radar
        const k = Math.min(1, 19 / (d || 1));
        c.fillStyle = "#0b0908";
        c.beginPath();
        c.arc(live.x + (x - live.x) * k, live.z + (z - live.z) * k, 2.5, 0, 7);
        c.fill();
        c.fillStyle = "#fff";
        c.beginPath();
        c.arc(live.x + (x - live.x) * k, live.z + (z - live.z) * k, 1.6, 0, 7);
        c.fill();
        if (dist.current) dist.current.textContent = `${Math.round(d)} m`;
      }
      c.setTransform(px, 0, 0, px, 0, 0);
      c.translate(S / 2, S / 2 + 12);
      c.fillStyle = "#ff7a45";
      c.strokeStyle = "#0b0908";
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(0, -10);
      c.lineTo(7.5, 7);
      c.lineTo(0, 3);
      c.lineTo(-7.5, 7);
      c.closePath();
      c.stroke();
      c.fill();
    };
    draw();
    return () => cancelAnimationFrame(id);
  }, [next]);

  return (
    <button data-cursor="MAP" aria-label="Open gym map" onClick={onOpen} className="radar">
      <canvas ref={ref} style={{ width: S, height: S }} />
      {next >= 0 && (
        <span className="radar-next">
          <b>{PROPS[next].label}</b> <span ref={dist} />
        </span>
      )}
    </button>
  );
}
