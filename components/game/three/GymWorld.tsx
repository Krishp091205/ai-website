"use client";

/* eslint-disable react-hooks/immutability -- per-frame uniforms and textures */

import { memo, useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { CINEMATIC_LINES } from "../data";
import { COLLISION_MAP, PROPS, ROOMS, STAGE, TERMINALS, type Rect } from "../level";
import { BOSS_KG, boss, live, set as rhythm } from "../live";
import { IS_MOBILE, MOTION_PREF, useGame, xpForLevel } from "../store";
import { Builder, type Built } from "./build";
import { Fused } from "./Athlete";
import { LOOSE, barbell, gear, plates } from "./gear";
import { FLOOR_D, FLOOR_W, paintFloor, paintKiosk, paintMural, paintSkyline } from "./paint";
import { paintLetters, paintRealFloor, paintRealSkyline, paintScreen } from "./paintReal";
import { isReal, realFloor, realPaint } from "./real";
import { INK, TOON, ZONE_TOON, bakeLight, canvasTexture, displayFont, floorLight, toonGradient } from "./toon";

/** Give the big painted pictures back to the graphics card when the look changes. */
function useFree(...things: ({ dispose: () => void } | null)[]) {
  useEffect(() => () => things.forEach((t) => t?.dispose()), things); // eslint-disable-line react-hooks/exhaustive-deps
}

const LOW = 3.4;
const flat = (w: number, d: number) => w > d;
const TALL = 6.4;
const PLUM = "#4a3f6b";
const PLUM_D = "#352d50";

/** Walls listed twice (room edge and outer shell) flicker, so draw each once. */
function uniqueWalls(): Rect[] {
  const inside = (a: Rect, b: Rect) =>
    a[0] >= b[0] - 0.01 && a[1] >= b[1] - 0.2 && a[2] <= b[2] + 0.01 && a[3] <= b[3] + 0.2;
  return COLLISION_MAP.filter((a, i) => !COLLISION_MAP.some((b, j) => i !== j && inside(a, b) && (!inside(b, a) || j < i)));
}

const isOuter = ([x0, z0, x1, z1]: Rect) =>
  x1 <= -37.8 || x0 >= 37.8 || z1 <= -31.8 || z0 >= 31.8;

function buildGym(): Built {
  const b = new Builder();
  const { cream, dark, gold, steel } = TOON;

  for (const r of uniqueWalls()) {
    const [x0, z0, x1, z1] = r;
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const h = isOuter(r) ? TALL : LOW;
    b.box(w, h, d, isOuter(r) ? PLUM : "#5a4d80", { p: [cx, h / 2, cz] });
    b.box(w + 0.06, 0.34, d + 0.06, dark, { p: [cx, 0.17, cz], ink: false });
    if (!isOuter(r)) b.box(w + 0.1, 0.12, d + 0.1, cream, { p: [cx, h, cz] });
  }

  // colour-drenched room interiors, light strip along the top
  for (const r of ROOMS) {
    const col = ZONE_TOON[r.id];
    const deep = isReal() ? col : "#" + new THREE.Color(col).multiplyScalar(0.62).getHexString();
    // real rooms: pale plaster above, the zone colour as a painted band below
    const upper = isReal() ? "#" + new THREE.Color("#b9b4aa").lerp(new THREE.Color(col), 0.1).getHexString() : col;
    const panel = (x: number, z: number, w: number, d: number) => {
      b.box(w, LOW - 0.5, d, upper, { p: [x, 1.9, z], ink: false });
      b.box(flat(w, d) ? w : 0.13, 0.9, flat(w, d) ? 0.13 : d, deep, { p: [x, 0.8, z], ink: false });
      b.box(w > d ? w : 0.09, 0.07, d > w ? d : 0.09, cream, { p: [x, LOW - 0.12, z], glow: true });
    };
    const seg = (side: "n" | "s" | "e" | "w") => {
      const across = side === "n" || side === "s";
      const lo = across ? r.x0 : r.z0, hi = across ? r.x1 : r.z1;
      const at = { n: r.z0 + 0.18, s: r.z1 - 0.18, w: r.x0 + 0.18, e: r.x1 - 0.18 }[side];
      const parts = r.open === side ? [[lo + 0.2, r.openA], [r.openB, hi - 0.2]] : [[lo + 0.2, hi - 0.2]];
      for (const [a, z] of parts) {
        if (across) panel((a + z) / 2, at, z - a, 0.05);
        else panel(at, (a + z) / 2, 0.05, z - a);
      }
    };
    (["n", "s", "e", "w"] as const).forEach(seg);

    // doorway: two posts and a lintel that carries the sign
    const mid = (r.openA + r.openB) / 2, wide = r.openB - r.openA;
    const doorAt: [number, number, number] =
      r.open === "n" ? [mid, 0, r.z0] : r.open === "s" ? [mid, 0, r.z1] : r.open === "w" ? [r.x0, 0, mid] : [r.x1, 0, mid];
    const turn = { n: Math.PI, s: 0, e: Math.PI / 2, w: -Math.PI / 2 }[r.open];
    b.at(doorAt, turn, () => {
      for (const s of [-1, 1]) b.box(0.5, LOW + 1.5, 0.6, dark, { p: [(s * (wide + 0.5)) / 2, (LOW + 1.5) / 2, 0] });
      b.box(wide + 1.5, 1.35, 0.5, dark, { p: [0, LOW + 0.72, 0] });
      b.box(wide - 0.1, 0.09, 0.56, col, { p: [0, LOW + 0.0, 0], glow: true });
      for (const s of [-1, 1]) b.box(0.07, LOW, 0.62, col, { p: [s * (wide / 2 - 0.04), LOW / 2, 0], glow: true });
    });
  }

  // window frames on the two long walls
  for (const s of [-1, 1]) {
    const x = s * 37.78;
    b.box(0.2, 0.22, 30.6, dark, { p: [x, 1.0, 0] }).box(0.2, 0.22, 30.6, dark, { p: [x, 6.02, 0] });
    for (let z = -15; z <= 15; z += 5) b.box(0.24, 5.1, 0.2, dark, { p: [x, 3.5, z] });
  }

  // columns, trusses
  for (const x of [-14, 14])
    for (const z of [-10, 10]) {
      b.box(0.8, TALL, 0.8, PLUM_D, { p: [x, TALL / 2, z] });
      b.box(0.86, 1.1, 0.86, gold, { p: [x, 1.0, z], ink: false });
      for (let i = 0; i < 3; i++) b.box(0.88, 0.16, 0.88, INK, { p: [x, 0.62 + i * 0.38, z], ink: false });
    }
  for (const z of [-13, 13]) b.box(50, 0.28, 0.28, dark, { p: [0, 5.9, z] });
  for (const x of [-19, 19]) b.box(0.28, 0.28, 30, dark, { p: [x, 5.9, 0] });
  for (const x of [-24, -10, 10, 24])
    for (const z of [-13, 13]) {
      b.cyl(0.02, 0.02, 0.7, dark, { p: [x, 5.5, z], ink: false, seg: 5 });
      b.cyl(0.16, 0.52, 0.36, gold, { p: [x, 5.0, z] });
      b.cyl(0.42, 0.42, 0.04, cream, { p: [x, 4.82, z], glow: true });
    }

  // main stage
  b.cyl(STAGE.r, STAGE.r + 0.12, STAGE.h, dark, { p: [0, STAGE.h / 2, 0], seg: 8, r: [0, Math.PI / 8, 0] });
  b.cyl(STAGE.r - 0.16, STAGE.r - 0.16, 0.012, "#6f4a2c", { p: [0, STAGE.h + 0.004, 0], seg: 8, r: [0, Math.PI / 8, 0], ink: false });
  b.box(1.3, 0.014, 2.9, "#c98a4b", { p: [0, STAGE.h + 0.008, 0], ink: false });
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    b.box(1.95, 0.05, 0.05, gold, { p: [Math.sin(a) * 2.6, 0.1, Math.cos(a) * 2.6], r: [0, a, 0], glow: true });
  }
  // plate trees beside the stage
  for (const s of [-1, 1])
    b.at([s * 3.9, 0, s * 3.4], Math.PI / 4, () => {
      b.box(0.9, 0.08, 0.6, dark, { p: [0, 0.04, 0] });
      b.box(0.09, 1.3, 0.09, steel, { p: [0, 0.65, 0] });
      plates(b, 0.1, 0.42, 0);
      plates(b, 0.1, 0.98, 0, false);
    });

  // jumbotron shell
  b.box(3.5, 1.9, 3.5, dark, { p: [0, 4.95, 0] });
  for (const x of [-1.4, 1.4]) for (const z of [-1.4, 1.4]) b.cyl(0.03, 0.03, 0.6, steel, { p: [x, 6.1, z], ink: false, seg: 5 });
  for (const s of [-1, 1]) {
    b.box(3.7, 0.07, 0.07, gold, { p: [0, 3.98, s * 1.8], glow: true });
    b.box(0.07, 0.07, 3.7, gold, { p: [s * 1.8, 3.98, 0], glow: true });
  }

  // info kiosks, screens on both faces
  for (const t of TERMINALS)
    b.at(t.position, t.rotY, () => {
      const c = ZONE_TOON[{ facility: "cardio", programs: "strength", membership: "recovery", trainers: "weights", contact: "functional", about: "exit" }[t.id]];
      b.box(1.5, 0.16, 0.9, dark, { p: [0, 0.08, 0] });
      b.box(0.36, 0.8, 0.26, steel, { p: [0, 0.5, 0] });
      b.box(1.62, 1.62, 0.2, dark, { p: [0, 1.62, 0] });
      b.box(1.62, 0.07, 0.24, c, { p: [0, 2.47, 0], glow: true });
    });

  // winners' podium in the About room
  b.at([33.6, 0, 27.4], -Math.PI / 4, () => {
    ([[0, 0.9, gold], [-1.25, 0.6, steel], [1.25, 0.4, TOON.orange]] as const).forEach(([x, h, c]) => {
      b.box(1.2, h, 1.2, c, { p: [x, h / 2, 0] });
      b.cyl(0.05, 0.16, 0.12, dark, { p: [x, h + 0.06, 0] });
      b.cyl(0.24, 0.07, 0.4, c, { p: [x, h + 0.32, 0] });
      for (const s of [-1, 1]) b.ring(0.1, 0.022, c, { p: [x + s * 0.23, h + 0.36, 0] });
    });
  });
  for (const z of [18.4, 30.4]) b.box(3.2, 0.16, 0.6, "#c98a4b", { p: [34, 0.5, z] }).box(2.8, 0.42, 0.4, dark, { p: [34, 0.21, z] });

  for (const p of PROPS)
    b.at(p.position, p.rotY, () => gear(b, p.kind, ZONE_TOON[p.zone]));

  return b.done();
}

/** Honeycomb light grid. A clean rep sends a ripple through it. */
const HEX = {
  vertexShader: `varying vec2 vP; varying vec3 vW;
    void main(){ vec4 w = modelMatrix*vec4(position,1.); vW=w.xyz; vP=w.xz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `varying vec2 vP; varying vec3 vW;
    uniform float uT,uAge,uPow,uMirror,uDark,uWin,uReal; uniform vec3 uA,uB; uniform vec2 uO;
    float h21(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
    void main(){
      vec2 at=vP; float far=0.;
      if(uReal>.5&&uMirror>.5){ // follow the reflection up to the ceiling, 6.3 m above
        vec3 I=normalize(vW-cameraPosition); far=6.3/max(-I.y,.04); at+=I.xz*far;
      }
      vec2 p=at/2.9; vec2 r=vec2(1.,1.7320508), h=r*.5;
      vec2 a=mod(p,r)-h, b=mod(p-h,r)-h; vec2 g=dot(a,a)<dot(b,b)?a:b; vec2 id=p-g;
      vec2 q=abs(g); float e=.5-max(dot(q,normalize(r)),q.x);
      float blur=mix(.018,uReal>.5?.13+min(far*.0025,.12):.16,uMirror);
      float line=1.-smoothstep(.014,.014+blur,e);
      float halo=exp(-e*11.)*.2;
      float n=h21(floor(id*4.+.5));
      float on=step(.4,n)*(.72+.28*sin(uT*.7+n*30.));
      float d=length(id*2.9-uO); vec2 vQ=at;
      float w=d-uAge*17.;
      float wave=exp(-w*w*.09)*uPow*exp(-uAge*1.1);
      if(uReal>.5&&uMirror<.5) halo*=.35;
      vec3 col=mix(uA,uB,clamp(wave*1.6,0.,1.));
      float edge=smoothstep(24.,17.,abs(vQ.x))*smoothstep(15.5,12.,abs(vQ.y));
      float party=uWin*(.55+.45*sin(d*1.1-uT*7.));
      col=mix(col,.55+.45*cos(6.283*(d*.045-uT*.35+vec3(0.,.33,.67))),party);
      float v=((line*on+halo*on)*(1.-uDark)+party*(line*1.1+.16)+wave*(line*1.4+.35))*edge;
      if(uMirror>.5){
        vec3 V=normalize(cameraPosition-vW);
        v*=uReal>.5?.012+.34*pow(1.-max(V.y,0.),4.):.03+.24*pow(1.-max(V.y,0.),3.);
      }
      #ifdef TONE_MAPPING
      if(uReal>.5&&uMirror>.5) v*=.4; // drawn straight to the screen, light adds up faster
      #endif
      gl_FragColor=vec4(col*v*mix(1.,mix(1.35,1.,uMirror),uReal),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

function HexLights() {
  const [top, floor] = useMemo(() => {
    const mk = (mirror: number) =>
      new THREE.ShaderMaterial({
        ...HEX,
        uniforms: {
          uT: { value: 0 }, uAge: { value: 99 }, uPow: { value: 0 }, uMirror: { value: mirror }, uDark: { value: 0 }, uWin: { value: 0 }, uReal: { value: isReal() ? 1 : 0 },
          uA: { value: new THREE.Color(isReal() ? "#fff8ee" : "#fff0cf") }, uB: { value: new THREE.Color("#ff9a3c") }, uO: { value: new THREE.Vector2() },
        },
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      });
    return [mk(0), mk(1)];
  }, []);
  useFrame(({ clock }, dt) => {
    live.rippleAge += dt;
    const on = useGame.getState().boss;
    const won = on && boss.phase === "win" && !MOTION_PREF ? 1 : 0;
    for (const m of [top, floor]) {
      m.uniforms.uT.value = MOTION_PREF ? 0 : clock.elapsedTime;
      m.uniforms.uDark.value = boss.dark;
      m.uniforms.uWin.value += (won - m.uniforms.uWin.value) * (1 - Math.exp(-dt * 5));
      m.uniforms.uAge.value = live.rippleAge;
      m.uniforms.uPow.value = MOTION_PREF ? 0 : live.ripplePower;
      m.uniforms.uO.value.set(live.x, live.z);
    }
  });
  return (
    <>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 6.3, 0]} material={top}>
        <planeGeometry args={[48, 31]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} material={floor} renderOrder={1}>
        <planeGeometry args={[48, 31]} />
      </mesh>
    </>
  );
}

/** Four-sided screen over the stage. Repaints only when a number changes. */
function Jumbotron() {
  const level = useGame((s) => s.level);
  const xp = useGame((s) => s.xp);
  const stamps = useGame((s) => s.stamps.length);
  const w = useGame((s) => s.workout);
  const big = useGame((s) => s.boss?.phase);
  const tex = useMemo(() => canvasTexture(768, 400, () => {}), []);
  useFree(tex);
  useEffect(() => {
    const c = (tex.image as HTMLCanvasElement).getContext("2d")!;
    const f = displayFont();
    const text = (t: string, x: number, y: number, size: number, col: string, al: CanvasTextAlign = "center") => {
      c.font = `700 ${size}px ${f}`;
      c.textAlign = al;
      c.fillStyle = col;
      c.fillText(t, x, y);
    };
    const last = w?.marks[w.marks.length - 1];
    const bg = w?.result ? TOON.gold : last === "perfect" ? TOON.orange : "#241c3d";
    c.fillStyle = bg;
    c.fillRect(0, 0, 768, 400);
    c.fillStyle = "rgba(0,0,0,.16)";
    for (let y = 0; y < 400; y += 8) c.fillRect(0, y, 768, 3);
    c.textBaseline = "middle";
    if (big) {
      if (big === "win") {
        c.fillStyle = TOON.gold;
        c.fillRect(0, 0, 768, 400);
      }
      text(big === "win" ? "CHAMPION" : "FINAL LIFT", 384, 110, 120, big === "win" ? INK : TOON.coral);
      text(`${BOSS_KG} KG`, 384, 268, 210, big === "win" ? INK : TOON.cream);
    } else if (w?.result) {
      text("GRADE", 384, 70, 64, INK);
      text(w.result.grade, 384, 226, 270, INK);
    } else if (w) {
      text(w.label, 384, 78, 72, TOON.cream);
      text(w.combo > 1 ? `${w.combo}× COMBO` : `${w.marks.filter((m) => m !== "miss").length} REPS`, 384, 232, 180, last === "perfect" ? INK : TOON.gold);
    } else {
      text("GYMVERSE", 384, 122, 176, TOON.gold);
      text(`LEVEL ${level}`, 44, 262, 72, TOON.cream, "left");
      text(`CIRCUIT ${stamps}/6`, 724, 262, 72, TOON.teal, "right");
      c.fillStyle = INK;
      c.fillRect(44, 322, 680, 34);
      c.fillStyle = TOON.orange;
      c.fillRect(44, 322, 680 * Math.min(1, xp / xpForLevel(level)), 34);
    }
    tex.needsUpdate = true;
  }, [tex, level, xp, stamps, w, big]);
  return (
    <group position={[0, 4.95, 0]}>
      {[0, 1, 2, 3].map((i) => (
        <group key={i} rotation={[0, (i * Math.PI) / 2, 0]}>
          <mesh position={[0, 0, 1.76]}>
            <planeGeometry args={[3.3, 1.7]} />
            <meshBasicMaterial map={tex} toneMapped={isReal()} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Picture({ map, p, r = 0, w, h, clear, bright = 1 }: { map: THREE.Texture; p: [number, number, number]; r?: number; w: number; h: number; clear?: boolean; bright?: number }) {
  // paint on a wall is lit by the room; screens and windows shine by themselves
  const paint = useMemo(() => (clear && isReal() ? realPaint(map) : null), [clear, map]);
  useFree(paint);
  if (paint)
    return (
      <mesh position={p} rotation={[0, r, 0]} material={paint} receiveShadow>
        <planeGeometry args={[w, h]} />
      </mesh>
    );
  return (
    <mesh position={p} rotation={[0, r, 0]}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={map} toneMapped={isReal()} transparent={clear} color={[bright, bright, bright]} />
    </mesh>
  );
}

function Signs() {
  const real = isReal();
  const letters = real ? paintLetters : paintMural;
  const doors = useMemo(
    () =>
      ROOMS.map((r) => {
        const mid = (r.openA + r.openB) / 2;
        const name = { weights: "FREE WEIGHTS", exit: "ABOUT US" }[r.id as string] ?? r.id.toUpperCase();
        const y = LOW + 0.76;
        const out = 0.27;
        const door = {
          n: { p: [mid, y, r.z0 - out], r: Math.PI },
          s: { p: [mid, y, r.z1 + out], r: 0 },
          w: { p: [r.x0 - out, y, mid], r: -Math.PI / 2 },
          e: { p: [r.x1 + out, y, mid], r: Math.PI / 2 },
        }[r.open] as { p: [number, number, number]; r: number };
        const cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
        // lettering on the wall you face when you walk in
        const back = {
          n: { p: [cx, 2.35, r.z1 - 0.23], r: Math.PI, w: 15 },
          s: { p: [cx, 2.35, r.z0 + 0.23], r: 0, w: 15 },
          w: { p: [r.x1 - 0.23, 2.35, cz], r: -Math.PI / 2, w: 13 },
          e: { p: [r.x0 + 0.23, 2.35, cz], r: Math.PI / 2, w: 13 },
        }[r.open] as { p: [number, number, number]; r: number; w: number };
        return { id: r.id, door, back, sign: letters(name, ZONE_TOON[r.id], TOON.dark, 1024, 210), mural: letters(name, real ? "#2a2a2c" : TOON.cream, null, 1536, 210) };
      }),
    [letters, real]
  );
  useFree(...doors.flatMap((d) => [d.sign, d.mural]));
  const lines = useMemo(() => CINEMATIC_LINES.map((t, i) => letters(t.replace(".", ""), real ? "#d8d4ca" : [TOON.gold, TOON.coral, TOON.teal, TOON.lilac][i], null)), [letters, real]);
  useFree(...lines);
  const spots: [number, number, number, number][] = [
    [-17, -31.8, 0, 0], [17, -31.8, 0, 1], [17, 31.8, Math.PI, 2], [-17, 31.8, Math.PI, 3],
  ];
  return (
    <group>
      {doors.map((d) => (
        <group key={d.id}>
          <Picture map={d.sign} p={d.door.p} r={d.door.r} w={5.7} h={1.17} />
          <Picture map={d.mural} p={d.back.p} r={d.back.r} w={d.back.w} h={d.back.w * (210 / 1536)} clear />
        </group>
      ))}
      {spots.map(([x, z, r, i]) => (
        <Picture key={i} map={lines[i]} p={[x, 3.7, z]} r={r} w={13} h={2.7} clear />
      ))}
      {TERMINALS.map((t) => (
        <Kiosk key={t.id} t={t} />
      ))}
    </group>
  );
}

function Kiosk({ t }: { t: (typeof TERMINALS)[number] }) {
  const zone = { facility: "cardio", programs: "strength", membership: "recovery", trainers: "weights", contact: "functional", about: "exit" }[t.id];
  const map = useMemo(() => (isReal() ? paintScreen : paintKiosk)(t.label, ZONE_TOON[zone], IS_MOBILE), [t.label, zone]);
  useFree(map);
  return (
    <group position={t.position} rotation={[0, t.rotY, 0]}>
      <Picture map={map} p={[0, 1.62, 0.106]} w={1.46} h={1.46} />
      <Picture map={map} p={[0, 1.62, -0.106]} r={Math.PI} w={1.46} h={1.46} />
    </group>
  );
}

/** Bars resting on their stations; each hides while someone is lifting it. */
function LooseBars() {
  const refs = useRef<(THREE.Group | null)[]>([]);
  const geo = useMemo(() => {
    const b = new Builder();
    barbell(b);
    return b.done();
  }, []);
  const list = useMemo(() => PROPS.map((p, i) => ({ p, i, at: LOOSE[p.kind] })).filter((x) => x.at), []);
  useFrame(() => {
    const st = useGame.getState();
    const busy = st.screen !== "gym" || (st.boss && !(boss.phase === "win" && boss.t > 1.5)) ? 0 : st.workout ? rhythm.index : -1;
    list.forEach((l, n) => {
      const o = refs.current[n];
      if (o) o.visible = l.i !== busy;
    });
  });
  return (
    <group>
      {list.map((l, n) => (
        <group key={l.i} position={l.p.position} rotation={[0, l.p.rotY, 0]}>
          <group ref={(o) => { refs.current[n] = o; }} position={[0, l.at!.y, l.at!.z]}>
            <Fused geo={geo} />
          </group>
        </group>
      ))}
    </group>
  );
}

/** Soft cone of light over the stage. */
function Spot() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: `varying float vH; varying vec3 vN,vV; void main(){ vH=uv.y; vec4 m=modelViewMatrix*vec4(position,1.); vN=normalMatrix*normal; vV=-m.xyz; gl_Position=projectionMatrix*m; }`,
        fragmentShader: `varying float vH; varying vec3 vN,vV; void main(){ float f=abs(dot(normalize(vN),normalize(vV))); gl_FragColor=vec4(vec3(1.,.82,.5)*pow(f,2.)*(.04+.2*vH*vH)*${isReal() ? ".45" : "1."},1.); }`,
        blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      }),
    []
  );
  return (
    <mesh position={[0, 2.05, 0]} material={mat}>
      <cylinderGeometry args={[1.5, 2.6, 3.8, 32, 1, true]} />
    </mesh>
  );
}

function Shell({ baked }: { baked: boolean }) {
  const lit = useMemo(() => floorLight(), []);
  const maxTex = useThree((s) => s.gl.capabilities.maxTextureSize);
  const floor = useMemo(() => (isReal() ? paintRealFloor : paintFloor)(IS_MOBILE || maxTex < 4096), [maxTex]);
  const west = useMemo(() => (isReal() ? paintRealSkyline : paintSkyline)(11), []);
  const east = useMemo(() => (isReal() ? paintRealSkyline : paintSkyline)(29), []);
  const rubber = useMemo(() => (isReal() ? realFloor(floor) : null), [floor]);
  useFree(floor, west, east, rubber);
  const bright = isReal() ? 1.05 : 1;
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[FLOOR_W, FLOOR_D]} />
        {rubber ? (
          <primitive object={rubber} attach="material" />
        ) : baked ? (
          <meshBasicMaterial map={floor} color={lit} toneMapped={false} />
        ) : (
          <meshToonMaterial map={floor} gradientMap={toonGradient()} />
        )}
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, TALL, 0]}>
        <planeGeometry args={[FLOOR_W, FLOOR_D]} />
        <meshBasicMaterial color={isReal() ? "#131214" : "#1b1629"} />
      </mesh>
      <Picture map={west} p={[-37.82, 3.5, 0]} r={Math.PI / 2} w={30} h={5.1} bright={bright} />
      <Picture map={east} p={[37.82, 3.5, 0]} r={-Math.PI / 2} w={30} h={5.1} bright={bright} />
    </group>
  );
}

/** `baked` skips live lighting on the building; used wherever shadows are off. */
export default memo(function GymWorld({ baked }: { baked: boolean }) {
  const gym = useMemo(() => {
    const g = buildGym();
    if (baked && g.toon) bakeLight(g.toon);
    return g;
  }, [baked]);
  return (
    <group>
      <Shell baked={baked} />
      <Fused geo={gym} baked={baked} standing />
      <Signs />
      <LooseBars />
      <Jumbotron />
      <HexLights />
      <Spot />
    </group>
  );
});
