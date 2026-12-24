import type * as THREE from "three";
import { LANES, PROPS, ROOMS, STAGE, TERMINALS } from "../level";
import { INK, TOON, ZONE_TOON, canvasTexture, displayFont } from "./toon";

type Ctx = CanvasRenderingContext2D;

function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

export const FLOOR_W = 76;
export const FLOOR_D = 64;

/** The entire floor in one image: rubber, zone colour, lanes, light pools, shadows. */
export function paintFloor(small: boolean): THREE.CanvasTexture {
  const W = small ? 2048 : 4096;
  const k = W / FLOOR_W;
  const H = Math.round(FLOOR_D * k);
  return canvasTexture(W, H, (c) => {
    const X = (x: number) => (x + FLOOR_W / 2) * k;
    const Z = (z: number) => (z + FLOOR_D / 2) * k;
    const rnd = rng(7);
    c.fillStyle = "#3a3547";
    c.fillRect(0, 0, W, H);

    // big rubber tiles, two close tones
    for (let x = -38; x < 38; x += 4)
      for (let z = -32; z < 32; z += 4) {
        c.fillStyle = (x + z) % 8 === 0 ? "#3e394c" : "#383344";
        c.fillRect(X(x), Z(z), 4 * k + 1, 4 * k + 1);
      }

    // rooms in full colour
    for (const r of ROOMS) {
      const col = ZONE_TOON[r.id];
      c.fillStyle = col;
      c.globalAlpha = 0.62;
      c.fillRect(X(r.x0), Z(r.z0), (r.x1 - r.x0) * k, (r.z1 - r.z0) * k);
      c.globalAlpha = 0.16;
      c.fillStyle = INK;
      const step = 1.6;
      c.save();
      c.beginPath();
      c.rect(X(r.x0), Z(r.z0), (r.x1 - r.x0) * k, (r.z1 - r.z0) * k);
      c.clip();
      for (let d = -20; d < 34; d += step * 2) {
        c.beginPath();
        c.moveTo(X(r.x0 + d), Z(r.z0));
        c.lineTo(X(r.x0 + d + step), Z(r.z0));
        c.lineTo(X(r.x0 + d + step - 16), Z(r.z1));
        c.lineTo(X(r.x0 + d - 16), Z(r.z1));
        c.fill();
      }
      c.restore();
      c.globalAlpha = 1;
    }

    // rubber speckle
    for (let i = 0; i < (small ? 9000 : 26000); i++) {
      c.fillStyle = ["#fff4d6", "#0b0908", "#ffc93c", "#8d86a8"][(rnd() * 4) | 0];
      c.globalAlpha = 0.1 + rnd() * 0.16;
      const s = 1 + rnd() * (small ? 1 : 2.4);
      c.fillRect(rnd() * W, rnd() * H, s, s);
    }
    c.globalAlpha = 1;

    // turf strip under each window wall
    for (const x of [-36.5, 30.5]) {
      c.fillStyle = "#2f8f6b";
      c.fillRect(X(x), Z(-14.5), 6 * k, 29 * k);
      c.strokeStyle = "#fff4d6";
      c.lineWidth = 0.1 * k;
      c.strokeRect(X(x + 0.25), Z(-14.2), 5.5 * k, 28.4 * k);
      for (let z = -10; z <= 10; z += 5) {
        c.beginPath();
        c.moveTo(X(x + 0.25), Z(z));
        c.lineTo(X(x + 5.75), Z(z));
        c.stroke();
      }
    }

    // metro-map lanes
    c.lineJoin = "round";
    for (const [w, ink] of [[0.62, true], [0.36, false]] as const)
      for (const l of LANES) {
        c.strokeStyle = ink ? INK : ZONE_TOON[l.zone];
        c.lineWidth = w * k;
        c.beginPath();
        l.pts.forEach(([x, z], i) => (i ? c.lineTo(X(x), Z(z)) : c.moveTo(X(x), Z(z))));
        c.stroke();
      }
    // lane names, painted where the lanes leave the stage
    c.font = `700 ${1.15 * k}px ${displayFont()}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    for (const l of LANES) {
      const a = l.pts[0], b = l.pts[1];
      const t = l.pts.length === 2 ? 0.36 : 0.33;
      const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
      c.save();
      c.translate(X(x), Z(z));
      let ang = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2;
      if (Math.abs(ang) > Math.PI) ang -= Math.PI * 2;
      c.rotate(ang);
      const name = { weights: "FREE WEIGHTS", exit: "ABOUT" }[l.zone as string] ?? l.zone.toUpperCase();
      const w = c.measureText(name).width + 0.9 * k;
      c.fillStyle = INK;
      c.fillRect(-w / 2 - 0.14 * k, -0.92 * k, w + 0.28 * k, 1.84 * k);
      c.fillStyle = ZONE_TOON[l.zone];
      c.fillRect(-w / 2, -0.78 * k, w, 1.56 * k);
      c.fillStyle = INK;
      c.fillText(name, 0, 0.06 * k);
      c.restore();
    }

    // soft shadow under everything that stands on the floor
    const blob = (x: number, z: number, r: number, a: number) => {
      const g = c.createRadialGradient(X(x), Z(z), 0, X(x), Z(z), r * k);
      g.addColorStop(0, `rgba(11,9,8,${a})`);
      g.addColorStop(0.55, `rgba(11,9,8,${a * 0.7})`);
      g.addColorStop(1, "rgba(11,9,8,0)");
      c.fillStyle = g;
      c.fillRect(X(x - r), Z(z - r), 2 * r * k, 2 * r * k);
    };
    for (const p of PROPS) blob(p.position[0], p.position[2], 2.1, 0.55);
    for (const t of TERMINALS) blob(t.position[0], t.position[2], 1.7, 0.55);

    // pools of light: stage, doorways, window spill
    c.globalCompositeOperation = "soft-light";
    const pool = (x: number, z: number, r: number, col: string) => {
      const g = c.createRadialGradient(X(x), Z(z), 0, X(x), Z(z), r * k);
      g.addColorStop(0, col);
      g.addColorStop(1, "rgba(255,240,200,0)");
      c.fillStyle = g;
      c.fillRect(X(x - r), Z(z - r), 2 * r * k, 2 * r * k);
    };
    pool(0, 0, 12, "rgba(255,240,200,.95)");
    for (const s of [-1, 1]) for (const z of [-9, 0, 9]) pool(s * 32, z, 11, "rgba(255,150,120,.9)");
    for (const r of ROOMS) pool((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, 9, "rgba(255,250,230,.8)");
    c.globalCompositeOperation = "source-over";

    // ring around the stage
    c.lineWidth = 0.22 * k;
    c.strokeStyle = TOON.gold;
    c.beginPath();
    c.arc(X(0), Z(0), (STAGE.r + 0.5) * k, 0, 7);
    c.stroke();
  });
}

/** Mumbai after sunset: the sea, the skyline and a cable-stayed sea bridge. */
export function paintSkyline(seed: number): THREE.CanvasTexture {
  const W = 2560, H = 440;
  return canvasTexture(W, H, (c) => {
    const rnd = rng(seed);
    const sea = 326;
    const sky = c.createLinearGradient(0, 0, 0, sea);
    sky.addColorStop(0, "#2a2163");
    sky.addColorStop(0.42, "#8a3a86");
    sky.addColorStop(0.74, "#f4694c");
    sky.addColorStop(1, "#ffc25a");
    c.fillStyle = sky;
    c.fillRect(0, 0, W, sea);
    // flat cartoon sun, half set
    c.fillStyle = "#ffe39a";
    c.beginPath();
    c.arc(1500, sea - 34, 92, 0, 7);
    c.fill();
    // striped clouds
    c.fillStyle = "rgba(255,176,120,.55)";
    for (let i = 0; i < 16; i++) {
      const y = 60 + rnd() * 190, w = 130 + rnd() * 330;
      c.beginPath();
      c.roundRect(rnd() * W, y, w, 9 + rnd() * 9, 9);
      c.fill();
    }
    // two rows of towers
    for (const [col, lo, hi, lit] of [["#6a3277", 40, 120, 0], ["#2c1c4d", 50, 210, 1]] as const) {
      let x = -20;
      while (x < W) {
        const w = 34 + rnd() * 66;
        const gap = lit && x > 720 && x < 1900;
        const h = (lo + rnd() * (hi - lo)) * (gap ? 0.3 : 1);
        c.fillStyle = col;
        c.fillRect(x, sea - h, w, h + 2);
        if (lit && !gap) {
          if (rnd() > 0.6) c.fillRect(x + w / 2 - 2, sea - h - 26, 4, 26);
          for (let yy = sea - h + 10; yy < sea - 8; yy += 13)
            for (let xx = x + 7; xx < x + w - 8; xx += 12)
              if (rnd() > 0.45) {
                c.fillStyle = rnd() > 0.25 ? "#ffd36b" : "#8ff0e6";
                c.fillRect(xx, yy, 6, 7);
              }
        }
        x += w + (lit ? 4 : 0);
      }
    }
    // the sea
    const g = c.createLinearGradient(0, sea, 0, H);
    g.addColorStop(0, "#c9506a");
    g.addColorStop(1, "#2b2063");
    c.fillStyle = g;
    c.fillRect(0, sea, W, H - sea);
    for (let i = 0; i < 190; i++) {
      const y = sea + 5 + rnd() * (H - sea);
      const near = rnd() > 0.5;
      c.fillStyle = near ? "rgba(255,226,150,.75)" : "rgba(255,255,255,.2)";
      const w = 14 + rnd() * 60;
      c.fillRect(near ? 1500 - 110 + rnd() * 220 - w / 2 : rnd() * W, y, w, 3);
    }
    // bridge deck, pylons, cables
    const deck = sea - 26;
    c.fillStyle = INK;
    c.fillRect(0, deck, W, 11);
    for (let x = 30; x < W; x += 74) c.fillRect(x, deck, 9, 52);
    for (const px of [1010, 1390]) {
      const top = 58;
      c.strokeStyle = INK;
      c.lineWidth = 15;
      c.beginPath();
      c.moveTo(px - 32, deck + 55);
      c.lineTo(px, top);
      c.lineTo(px + 32, deck + 55);
      c.stroke();
      c.strokeStyle = "#fff1c9";
      c.lineWidth = 2.6;
      for (let i = 1; i < 12; i++)
        for (const s of [-1, 1]) {
          c.beginPath();
          c.moveTo(px, top + i * 8);
          c.lineTo(px + s * i * 15.5, deck);
          c.stroke();
        }
      c.fillStyle = "#ff5d5d";
      c.beginPath();
      c.arc(px, top - 6, 7, 0, 7);
      c.fill();
    }
    for (let x = 0; x < W; x += 26 + rnd() * 34) {
      c.fillStyle = rnd() > 0.5 ? "#fff6cf" : "#ff5d5d";
      c.fillRect(x, deck - 5, 9, 5);
    }
  });
}

/** Big painted lettering on a wall. */
export function paintMural(text: string, fill: string, bg: string | null, w = 1536, h = 320) {
  return canvasTexture(w, h, (c: Ctx) => {
    if (bg) {
      c.fillStyle = bg;
      c.fillRect(0, 0, w, h);
    }
    c.textAlign = "center";
    c.textBaseline = "middle";
    let size = h * 0.86;
    c.font = `700 ${size}px ${displayFont()}`;
    size *= Math.min(1, (w * 0.93) / c.measureText(text).width);
    c.font = `700 ${size}px ${displayFont()}`;
    c.lineJoin = "round";
    c.fillStyle = INK;
    c.fillText(text, w / 2 + size * 0.035, h * 0.54 + size * 0.035);
    c.lineWidth = size * 0.07;
    c.strokeStyle = INK;
    c.strokeText(text, w / 2, h * 0.54);
    c.fillStyle = fill;
    c.fillText(text, w / 2, h * 0.54);
  });
}

export function paintKiosk(label: string, col: string, touch: boolean) {
  return canvasTexture(512, 512, (c) => {
    c.fillStyle = col;
    c.fillRect(0, 0, 512, 512);
    c.fillStyle = "rgba(11,9,8,.14)";
    for (let i = -512; i < 512; i += 64) {
      c.beginPath();
      c.moveTo(i, 512);
      c.lineTo(i + 32, 512);
      c.lineTo(i + 544, 0);
      c.lineTo(i + 512, 0);
      c.fill();
    }
    c.fillStyle = INK;
    c.textAlign = "center";
    c.textBaseline = "middle";
    let size = 130;
    c.font = `700 ${size}px ${displayFont()}`;
    size = Math.min(size, (size * 430) / c.measureText(label).width);
    c.font = `700 ${size}px ${displayFont()}`;
    c.fillText(label, 256, 200);
    c.beginPath();
    c.roundRect(116, 320, 280, 96, 14);
    c.fill();
    c.fillStyle = "#fff4d6";
    c.font = `600 48px ${displayFont()}`;
    c.fillText(touch ? "TAP USE" : "PRESS E", 256, 371);
  });
}
