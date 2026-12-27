import type * as THREE from "three";
import { LANES, PROPS, ROOMS, STAGE, TERMINALS } from "../level";
import { FLOOR_D, FLOOR_W } from "./paint";
import { pigment } from "./real";
import { ZONE_TOON, canvasTexture, displayFont } from "./toon";

type Ctx = CanvasRenderingContext2D;
function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

/** What each room is floored with. */
const GROUND: Record<string, "rubber" | "oak" | "turf" | "carpet" | "stone"> = {
  cardio: "carpet", strength: "rubber", weights: "rubber", functional: "turf", recovery: "oak", exit: "stone",
};

export function paintRealFloor(small: boolean): THREE.CanvasTexture {
  const W = small ? 2048 : 4096;
  const k = W / FLOOR_W;
  const H = Math.round(FLOOR_D * k);
  return canvasTexture(W, H, (c) => {
    const X = (x: number) => (x + FLOOR_W / 2) * k;
    const Z = (z: number) => (z + FLOOR_D / 2) * k;
    const rnd = rng(7);
    const tiles = (x0: number, z0: number, x1: number, z1: number, step: number, tone: (i: number) => string, seam: string) => {
      for (let x = x0; x < x1; x += step)
        for (let z = z0; z < z1; z += step) {
          c.fillStyle = tone(rnd());
          c.fillRect(X(x), Z(z), Math.min(step, x1 - x) * k + 1, Math.min(step, z1 - z) * k + 1);
        }
      c.strokeStyle = seam;
      c.lineWidth = Math.max(1, 0.012 * k);
      c.beginPath();
      for (let x = x0; x <= x1; x += step) { c.moveTo(X(x), Z(z0)); c.lineTo(X(x), Z(z1)); }
      for (let z = z0; z <= z1; z += step) { c.moveTo(X(x0), Z(z)); c.lineTo(X(x1), Z(z)); }
      c.stroke();
    };
    const grey = (l: number, s: number) => (r: number) => { const v = Math.round(l + r * s); return `rgb(${v},${v},${v + 2})`; };
    tiles(-38, -32, 38, 32, 1, grey(41, 6), "rgba(0,0,0,.5)");

    for (const r of ROOMS) {
      const kind = GROUND[r.id];
      if (kind === "rubber") tiles(r.x0, r.z0, r.x1, r.z1, 1, grey(31, 5), "rgba(0,0,0,.55)");
      if (kind === "carpet") tiles(r.x0, r.z0, r.x1, r.z1, 0.5, grey(56, 9), "rgba(0,0,0,.18)");
      if (kind === "stone") tiles(r.x0, r.z0, r.x1, r.z1, 2, grey(104, 10), "rgba(0,0,0,.35)");
      if (kind === "turf") {
        c.fillStyle = "#2f4a24";
        c.fillRect(X(r.x0), Z(r.z0), (r.x1 - r.x0) * k, (r.z1 - r.z0) * k);
        for (let i = 0; i < (small ? 14000 : 60000); i++) {
          c.strokeStyle = ["#3f5f2d", "#253c1d", "#4c6d36", "#2b4522"][(rnd() * 4) | 0];
          c.lineWidth = 1;
          const x = X(r.x0 + rnd() * (r.x1 - r.x0)), z = Z(r.z0 + rnd() * (r.z1 - r.z0));
          c.beginPath(); c.moveTo(x, z); c.lineTo(x + (rnd() - 0.5) * 4, z - rnd() * 5); c.stroke();
        }
        c.strokeStyle = "rgba(230,230,222,.8)";
        c.lineWidth = 0.08 * k;
        for (let x = r.x0 + 4; x < r.x1; x += 4) { c.beginPath(); c.moveTo(X(x), Z(r.z0 + 6)); c.lineTo(X(x), Z(r.z1 - 1)); c.stroke(); }
      }
      if (kind === "oak") {
        const w = 0.19;
        for (let x = r.x0, row = 0; x < r.x1; x += w, row++)
          for (let z = r.z0 - (row % 3) * 0.6; z < r.z1; z += 1.8) {
            const a = Math.max(z, r.z0), b = Math.min(z + 1.8, r.z1);
            const v = rnd();
            c.fillStyle = `hsl(${27 + v * 5},${34 + rnd() * 8}%,${31 + v * 9}%)`;
            c.fillRect(X(x), Z(a), Math.min(w, r.x1 - x) * k, (b - a) * k);
            c.fillStyle = "rgba(40,22,10,.55)";
            c.fillRect(X(x), Z(a), Math.max(1, 0.006 * k), (b - a) * k);
            c.fillRect(X(x), Z(a), w * k, Math.max(1, 0.006 * k));
            c.fillStyle = "rgba(60,34,16,.16)";
            for (let g = 0; g < 3; g++) c.fillRect(X(x + rnd() * w), Z(a), 1, (b - a) * k);
          }
      }
    }

    // sled track under each window wall
    for (const x of [-36.5, 30.5]) {
      c.fillStyle = "#33502a";
      c.fillRect(X(x), Z(-14.5), 6 * k, 29 * k);
      for (let i = 0; i < (small ? 8000 : 34000); i++) {
        c.fillStyle = ["#3f5f2d", "#28401f", "#4c6d36"][(rnd() * 3) | 0];
        c.fillRect(X(x + rnd() * 6), Z(-14.5 + rnd() * 29), 1, 2 + rnd() * 3);
      }
      c.strokeStyle = "rgba(232,230,220,.85)";
      c.lineWidth = 0.07 * k;
      c.strokeRect(X(x + 0.25), Z(-14.2), 5.5 * k, 28.4 * k);
      for (let z = -10; z <= 10; z += 5) { c.beginPath(); c.moveTo(X(x + 0.25), Z(z)); c.lineTo(X(x + 5.75), Z(z)); c.stroke(); }
    }

    // walking lines, taped down: one colour per zone
    c.lineJoin = "round";
    for (const l of LANES) {
      c.strokeStyle = pigment(ZONE_TOON[l.zone]);
      c.globalAlpha = 0.92;
      c.lineWidth = 0.13 * k;
      c.beginPath();
      l.pts.forEach(([x, z], i) => (i ? c.lineTo(X(x), Z(z)) : c.moveTo(X(x), Z(z))));
      c.stroke();
    }
    c.font = `700 ${0.95 * k}px ${displayFont()}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    for (const l of LANES) {
      const a = l.pts[0], b = l.pts[1];
      const t = l.pts.length === 2 ? 0.36 : 0.33;
      c.save();
      c.translate(X(a[0] + (b[0] - a[0]) * t), Z(a[1] + (b[1] - a[1]) * t));
      let ang = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2;
      if (Math.abs(ang) > Math.PI) ang -= Math.PI * 2;
      c.rotate(ang);
      const name = { weights: "FREE WEIGHTS", exit: "ABOUT" }[l.zone as string] ?? l.zone.toUpperCase();
      const w = c.measureText(name).width + 0.7 * k;
      c.fillStyle = "#29292b";
      c.fillRect(-w / 2, -0.62 * k, w, 1.24 * k);
      c.fillStyle = "#c9c6bd";
      c.fillText(name, 0, 0.06 * k);
      c.restore();
    }
    c.globalAlpha = 1;

    // chalk, scuffs and shoe marks where people train
    for (const p of [...PROPS.map((q) => q.position), [0, 0, 0] as const])
      for (let i = 0; i < 26; i++) {
        const a = rnd() * 6.28, d = 0.6 + rnd() * 2.6;
        c.strokeStyle = rnd() > 0.45 ? `rgba(225,222,214,${0.03 + rnd() * 0.07})` : `rgba(0,0,0,${0.08 + rnd() * 0.14})`;
        c.lineWidth = (0.02 + rnd() * 0.07) * k;
        c.lineCap = "round";
        const x = X(p[0] + Math.cos(a) * d), z = Z(p[2] + Math.sin(a) * d);
        c.beginPath(); c.moveTo(x, z);
        c.quadraticCurveTo(x + (rnd() - 0.5) * 0.7 * k, z + (rnd() - 0.5) * 0.7 * k, x + (rnd() - 0.5) * 0.9 * k, z + (rnd() - 0.5) * 0.9 * k);
        c.stroke();
      }

    // contact shadow under everything that stands on the floor
    const blob = (x: number, z: number, r: number, col: string, col0: string) => {
      const g = c.createRadialGradient(X(x), Z(z), 0, X(x), Z(z), r * k);
      g.addColorStop(0, col);
      g.addColorStop(1, col0);
      c.fillStyle = g;
      c.fillRect(X(x - r), Z(z - r), 2 * r * k, 2 * r * k);
    };
    for (const p of PROPS) blob(p.position[0], p.position[2], 1.9, "rgba(0,0,0,.5)", "rgba(0,0,0,0)");
    for (const t of TERMINALS) blob(t.position[0], t.position[2], 1.4, "rgba(0,0,0,.55)", "rgba(0,0,0,0)");
    // dirt collects along the walls
    c.strokeStyle = "rgba(0,0,0,.2)";
    for (const w of [1.6, 0.9, 0.4]) {
      c.lineWidth = w * k;
      for (const r of ROOMS) c.strokeRect(X(r.x0), Z(r.z0), (r.x1 - r.x0) * k, (r.z1 - r.z0) * k);
    }

    c.lineWidth = 0.1 * k;
    c.strokeStyle = pigment("#ffc93c");
    c.beginPath();
    c.arc(X(0), Z(0), (STAGE.r + 0.5) * k, 0, 7);
    c.stroke();
  });
}

/** Mumbai at last light: haze between the rows of towers, the sea link, wet light on the sea. */
export function paintRealSkyline(seed: number): THREE.CanvasTexture {
  const W = 2048, H = 352;
  const sharp = document.createElement("canvas");
  sharp.width = W;
  sharp.height = H;
  const c = sharp.getContext("2d")!;
  const rnd = rng(seed);
  const sea = 262, sun = 1240;
  const sky = c.createLinearGradient(0, 0, 0, sea);
  for (const [t, col] of [[0, "#28304f"], [0.35, "#59506f"], [0.62, "#a86a63"], [0.83, "#dd8e58"], [1, "#f0b676"]] as const) sky.addColorStop(t, col);
  c.fillStyle = sky;
  c.fillRect(0, 0, W, sea);
  const halo = c.createRadialGradient(sun, sea - 16, 0, sun, sea - 16, 560);
  halo.addColorStop(0, "rgba(255,226,160,.95)");
  halo.addColorStop(0.09, "rgba(255,196,120,.6)");
  halo.addColorStop(1, "rgba(255,150,90,0)");
  c.fillStyle = halo;
  c.fillRect(0, 0, W, sea);
  // long soft clouds, lit from below
  for (let i = 0; i < 90; i++) {
    const y = 16 + rnd() * 190, w = 90 + rnd() * 380, h = 2 + rnd() * 9, x = rnd() * W;
    const low = y / 200;
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    const col = rnd() > 0.45 ? `255,${150 + low * 50},${110 + low * 20}` : "62,52,82";
    g.addColorStop(0, `rgba(${col},${0.1 + rnd() * 0.16})`);
    g.addColorStop(1, `rgba(${col},0)`);
    c.save();
    c.translate(x, y);
    c.scale(w, h);
    c.fillStyle = g;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }
  c.fillStyle = "#ffe9b8";
  c.beginPath();
  c.arc(sun, sea - 13, 15, 0, 7);
  c.fill();
  // three rows of towers, each further one paler
  for (const [col, lo, hi, lit, wide] of [["#a3706c", 14, 62, 0, 26], ["#6a5063", 20, 112, 0.18, 34], ["#2f2a3b", 24, 158, 0.4, 44]] as const) {
    let x = -20;
    while (x < W) {
      const w = wide * (0.5 + rnd());
      const open = lit > 0.3 && x > 560 && x < 1560;
      const h = (lo + rnd() ** 1.7 * (hi - lo)) * (open ? 0.22 : 1);
      const g = c.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(0, col);
      g.addColorStop(1, x < sun ? "rgba(150,96,84,1)" : col);
      c.fillStyle = col;
      c.fillRect(x, sea - h, w, h);
      if (lit) { c.globalAlpha = 0.22; c.fillStyle = g; c.fillRect(x, sea - h, w, h); c.globalAlpha = 1; }
      if (rnd() > 0.6) { c.fillStyle = col; c.fillRect(x + w * 0.3, sea - h - 5, w * 0.4, 5); }
      if (lit && rnd() > 0.7) c.fillRect(x + w / 2, sea - h - 14, 1.2, 14);
      if (lit)
        for (let yy = sea - h + 4; yy < sea - 3; yy += 4.6)
          for (let xx = x + 3; xx < x + w - 3; xx += 4.4)
            if (rnd() < lit * 0.62) {
              c.fillStyle = rnd() > 0.22 ? `rgba(255,${190 + rnd() * 40},${120 + rnd() * 50},${0.35 + rnd() * 0.6})` : "rgba(205,225,255,.65)";
              c.fillRect(xx, yy, 2, 2.2);
            }
      x += w + (lit > 0.3 ? rnd() * 5 : 0);
    }
    c.fillStyle = "rgba(232,150,100,.13)";
    c.fillRect(0, sea - 120, W, 120);
  }
  const g = c.createLinearGradient(0, sea, 0, H);
  g.addColorStop(0, "#c98a68");
  g.addColorStop(0.25, "#7d6069");
  g.addColorStop(1, "#262b40");
  c.fillStyle = g;
  c.fillRect(0, sea, W, H - sea);
  for (let i = 0; i < 1500; i++) {
    const v = rnd(), y = sea + 1 + v * v * (H - sea);
    const near = rnd() > 0.5, spread = 26 + (y - sea) * 1.5;
    const w = 3 + v * 26;
    c.fillStyle = near ? `rgba(255,214,150,${0.5 - v * 0.3})` : `rgba(${rnd() > 0.5 ? "210,160,150" : "30,30,50"},.16)`;
    c.fillRect((near ? sun + (rnd() + rnd() - 1) * spread : rnd() * W) - w / 2, y, w, 0.8 + v * 1.4);
  }
  // the sea link: two towers, a fan of thin cables
  const deck = sea - 17;
  c.fillStyle = "#242231";
  c.fillRect(0, deck, W, 4.5);
  for (let x = 20; x < W; x += 52) c.fillRect(x, deck, 5, 32);
  for (const px of [800, 1090]) {
    const top = 78;
    c.strokeStyle = "#242231";
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(px - 15, deck + 32); c.lineTo(px, top); c.lineTo(px + 15, deck + 32);
    c.stroke();
    c.strokeStyle = "rgba(240,215,190,.42)";
    c.lineWidth = 0.9;
    for (let i = 1; i < 22; i++)
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(px, top + i * 3.6); c.lineTo(px + s * i * 6.4, deck); c.stroke(); }
    c.fillStyle = "#ff6a5a";
    c.fillRect(px - 1.5, top - 4, 3, 3);
  }
  for (let x = 0; x < W; x += 9 + rnd() * 22) {
    c.fillStyle = rnd() > 0.5 ? "#fff0c8" : "#ff7f6a";
    c.fillRect(x, deck - 2.4, 2.4, 1.8);
  }
  // distance softens everything a little: shrink, then grow back
  return canvasTexture(W, H, (o) => {
    const t = document.createElement("canvas");
    t.width = W / 2;
    t.height = H / 2;
    const m = t.getContext("2d")!;
    m.drawImage(sharp, 0, 0, W / 2, H / 2);
    o.drawImage(sharp, 0, 0);
    o.globalAlpha = 0.5;
    o.imageSmoothingQuality = "high";
    o.drawImage(t, 0, 0, W, H);
  });
}

/** Lettering without cartoon outlines: painted on a wall, or lit from behind on a dark board. */
export function paintLetters(text: string, fill: string, bg: string | null, w = 1536, h = 320) {
  return canvasTexture(w, h, (c: Ctx) => {
    if (bg) {
      c.fillStyle = bg;
      c.fillRect(0, 0, w, h);
    }
    c.textAlign = "center";
    c.textBaseline = "middle";
    let size = h * 0.8;
    c.font = `700 ${size}px ${displayFont()}`;
    size *= Math.min(1, (w * 0.9) / c.measureText(text).width);
    c.font = `700 ${size}px ${displayFont()}`;
    if (bg) {
      c.shadowColor = fill;
      c.shadowBlur = size * 0.16;
    }
    c.fillStyle = fill;
    c.fillText(text, w / 2, h * 0.54);
    if (bg) return;
    // paint wears thin
    c.globalCompositeOperation = "destination-out";
    const rnd = rng(text.length * 97 + 5);
    for (let i = 0; i < 700; i++) {
      c.fillStyle = `rgba(0,0,0,${rnd() * 0.35})`;
      const s = 1 + rnd() ** 3 * 9;
      c.fillRect(rnd() * w, rnd() * h, s * (1 + rnd() * 2), s);
    }
    c.globalCompositeOperation = "source-over";
  });
}

/** A lit touch screen, not a comic-book panel. */
export function paintScreen(label: string, col: string, touch: boolean) {
  return canvasTexture(512, 512, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, "#1b1d22");
    g.addColorStop(1, "#0c0d10");
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 512);
    c.fillStyle = col;
    c.fillRect(0, 0, 512, 10);
    c.textAlign = "center";
    c.textBaseline = "middle";
    let size = 116;
    c.font = `700 ${size}px ${displayFont()}`;
    size = Math.min(size, (size * 420) / c.measureText(label).width);
    c.font = `700 ${size}px ${displayFont()}`;
    c.fillStyle = "#f1eee6";
    c.fillText(label, 256, 206);
    c.fillStyle = col;
    c.beginPath();
    c.roundRect(126, 326, 260, 82, 41);
    c.fill();
    c.fillStyle = "#0c0d10";
    c.font = `600 42px ${displayFont()}`;
    c.fillText(touch ? "TAP USE" : "PRESS E", 256, 370);
  });
}
