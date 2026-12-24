import type { PortalId, WorldZoneId } from "./store";

/** Axis-aligned collision rectangle on the XZ plane: [x0, z0, x1, z1] */
export type Rect = [number, number, number, number];

/** Wall segment helper direction a given side of a room is 'open' */
type OpenSide = "n" | "s" | "e" | "w";

const T = 0.3; // wall thickness

function segColliders(
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  open?: OpenSide,
  openA = 0,
  openB = 0
): Rect[] {
  const out: Rect[] = [];
  const push = (r: Rect) => out.push(r);
  // north wall (z = z0)
  if (open !== "n") push([x0, z0 - T / 2, x1, z0 + T / 2]);
  else {
    if (openA - x0 > 0.4) push([x0, z0 - T / 2, openA, z0 + T / 2]);
    if (x1 - openB > 0.4) push([openB, z0 - T / 2, x1, z0 + T / 2]);
  }
  // south wall (z = z1)
  if (open !== "s") push([x0, z1 - T / 2, x1, z1 + T / 2]);
  else {
    if (openA - x0 > 0.4) push([x0, z1 - T / 2, openA, z1 + T / 2]);
    if (x1 - openB > 0.4) push([openB, z1 - T / 2, x1, z1 + T / 2]);
  }
  // west wall (x = x0)
  if (open !== "w") push([x0 - T / 2, z0, x0 + T / 2, z1]);
  else {
    if (openA - z0 > 0.4) push([x0 - T / 2, z0, x0 + T / 2, openA]);
    if (z1 - openB > 0.4) push([x0 - T / 2, openB, x0 + T / 2, z1]);
  }
  // east wall (x = x1)
  if (open !== "e") push([x1 - T / 2, z0, x1 + T / 2, z1]);
  else {
    if (openA - z0 > 0.4) push([x1 - T / 2, z0, x1 + T / 2, openA]);
    if (z1 - openB > 0.4) push([x1 - T / 2, openB, x1 + T / 2, z1]);
  }
  return out;
}

const WORLD_X0 = -38;
const WORLD_X1 = 38;
const WORLD_Z0 = -32;
const WORLD_Z1 = 32;

// ---- room definitions ----
export const ROOMS: {
  id: WorldZoneId;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  open: OpenSide;
  openA: number;
  openB: number;
}[] = [
  { id: "cardio", x0: -10, x1: 10, z0: -32, z1: -16, open: "s", openA: -4, openB: 4 },
  { id: "strength", x0: -38, x1: -24, z0: -32, z1: -16, open: "e", openA: -28, openB: -22 },
  { id: "recovery", x0: 24, x1: 38, z0: -32, z1: -16, open: "w", openA: -28, openB: -22 },
  { id: "weights", x0: -38, x1: -24, z0: 16, z1: 32, open: "e", openA: 22, openB: 28 },
  { id: "functional", x0: -10, x1: 10, z0: 16, z1: 32, open: "n", openA: -4, openB: 4 },
  { id: "exit", x0: 24, x1: 38, z0: 16, z1: 32, open: "w", openA: 22, openB: 28 },
];

export const colliders: Rect[] = [];

for (const r of ROOMS) {
  colliders.push(...segColliders(r.x0, r.x1, r.z0, r.z1, r.open, r.openA, r.openB));
}

// Close the north/south outer strip gaps between rooms and the outer shell.
// North boundary gaps between rooms along z=-32.
const northGaps: [number, number][] = [
  [-24, -10],
  [10, 24],
];
const southGaps: [number, number][] = [
  [-24, -10],
  [10, 24],
];
for (const [a, b] of northGaps) colliders.push([a, WORLD_Z0 - T / 2, b, WORLD_Z0 + T / 2]);
for (const [a, b] of southGaps) colliders.push([a, WORLD_Z1 - T / 2, b, WORLD_Z1 + T / 2]);

// West / east atrium boundary closes (between west/east room pairs).
colliders.push([WORLD_X0 - T / 2, -16, WORLD_X0 + T / 2, 16]); // west atrium
colliders.push([WORLD_X1 - T / 2, -16, WORLD_X1 + T / 2, 16]); // east atrium

// Outer shell corners to seal the four corner exterior pockets.
colliders.push([WORLD_X0 - T / 2, WORLD_Z0 - T / 2, WORLD_X0 + T / 2, -16]); // nw
colliders.push([WORLD_X1 - T / 2, WORLD_Z0 - T / 2, WORLD_X1 + T / 2, -16]); // ne
colliders.push([WORLD_X0 - T / 2, 16, WORLD_X0 + T / 2, WORLD_Z1 + T / 2]); // sw
colliders.push([WORLD_X1 - T / 2, 16, WORLD_X1 + T / 2, WORLD_Z1 + T / 2]); // se

export interface ZoneMeta {
  id: WorldZoneId;
  name: string;
  accent: string;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  terminal?: PortalId;
  subtitle: string;
}

export const WORLD_ZONES: ZoneMeta[] = [
  { id: "entry", name: "ENTRY", accent: "#d4af37", x0: -24, x1: 24, z0: -16, z1: 16, subtitle: "Spawn & lobby" },
  { id: "cardio", name: "CARDIO", accent: "#f5d77a", x0: -10, x1: 10, z0: -32, z1: -16, terminal: "facility", subtitle: "Endurance deck" },
  { id: "strength", name: "STRENGTH", accent: "#d4af37", x0: -38, x1: -24, z0: -32, z1: -16, terminal: "programs", subtitle: "Big lifts" },
  { id: "weights", name: "FREE WEIGHTS", accent: "#e8c766", x0: -38, x1: -24, z0: 16, z1: 32, terminal: "trainers", subtitle: "Iron floor" },
  { id: "functional", name: "FUNCTIONAL", accent: "#cfae4e", x0: -10, x1: 10, z0: 16, z1: 32, terminal: "contact", subtitle: "Movement lab" },
  { id: "recovery", name: "RECOVERY", accent: "#fff1d6", x0: 24, x1: 38, z0: -32, z1: -16, terminal: "membership", subtitle: "Recharge lounge" },
  { id: "exit", name: "EXIT", accent: "#b8860b", x0: 24, x1: 38, z0: 16, z1: 32, terminal: "about", subtitle: "Next level" },
];

export const ROOM_BY_ID: Record<WorldZoneId, ZoneMeta> = Object.fromEntries(
  WORLD_ZONES.map((z) => [z.id, z])
) as Record<WorldZoneId, ZoneMeta>;

export type EquipmentKind =
  | "treadmill"
  | "bike"
  | "rower"
  | "squatrack"
  | "benchpress"
  | "dumbbells"
  | "kettlebell"
  | "plyobox"
  | "ropes"
  | "mat"
  | "sauna"
  | "plunge"
  | "medball"
  | "press"
  | "deadlift";

export interface InteractiveProp {
  kind: EquipmentKind;
  label: string;
  sub: string;
  accent: string;
  xp: number;
  position: [number, number, number];
  /** the athlete trains facing local -Z; rotY turns the whole station */
  rotY: number;
  /** interaction radius */
  radius: number;
  /** solid radius the player cannot walk through; 0 = walk over it */
  solid: number;
  zone: WorldZoneId;
  reps?: string;
}

const E = -Math.PI / 2; // face east
const W = Math.PI / 2; // face west
const S = Math.PI; // face south

export const PROPS: InteractiveProp[] = [
  // ---- MAIN STAGE ----
  { kind: "deadlift", label: "DEADLIFT", sub: "MAIN STAGE", accent: "#e8c766", xp: 20, position: [0, 0, 0], rotY: E, radius: 2.2, solid: 0, zone: "entry", reps: "HEAVY SINGLES" },
  // ---- CARDIO ----
  { kind: "treadmill", label: "TREADMILL", sub: "CARDIO STATION", accent: "#f5d77a", xp: 12, position: [-3.6, 0, -28], rotY: S, radius: 2, solid: 0.9, zone: "cardio", reps: "10 MIN · HIIT" },
  { kind: "treadmill", label: "TREADMILL", sub: "CARDIO STATION", accent: "#f5d77a", xp: 12, position: [0, 0, -28], rotY: S, radius: 2, solid: 0.9, zone: "cardio", reps: "8 MIN · STEADY" },
  { kind: "bike", label: "ASSAULT BIKE", sub: "CARDIO STATION", accent: "#f5d77a", xp: 14, position: [7, 0, -24.5], rotY: S, radius: 2, solid: 0.8, zone: "cardio", reps: "6 X 30s SPRINTS" },
  { kind: "rower", label: "ROWING ERG", sub: "CARDIO STATION", accent: "#f5d77a", xp: 13, position: [-7, 0, -23.5], rotY: S, radius: 2.1, solid: 0.9, zone: "cardio", reps: "2KM TIME TRIAL" },
  // ---- STRENGTH ----
  { kind: "squatrack", label: "SQUAT RACK", sub: "STRENGTH STATION", accent: "#d4af37", xp: 18, position: [-33.6, 0, -28.6], rotY: E, radius: 2.4, solid: 1, zone: "strength", reps: "5 X 5" },
  { kind: "benchpress", label: "BENCH PRESS", sub: "STRENGTH STATION", accent: "#d4af37", xp: 16, position: [-33.2, 0, -24], rotY: E, radius: 2.1, solid: 0.9, zone: "strength", reps: "4 X 8" },
  { kind: "squatrack", label: "SQUAT RACK", sub: "STRENGTH STATION", accent: "#d4af37", xp: 18, position: [-33.6, 0, -19.4], rotY: E, radius: 2.4, solid: 1, zone: "strength", reps: "3 X 5 HEAVY" },
  // ---- FREE WEIGHTS ----
  { kind: "dumbbells", label: "DUMBBELL RACK", sub: "FREE WEIGHTS", accent: "#e8c766", xp: 12, position: [-34.6, 0, 20], rotY: E, radius: 2, solid: 0.7, zone: "weights", reps: "DB CURL · 3 X 12" },
  { kind: "kettlebell", label: "KETTLEBELL ROW", sub: "FREE WEIGHTS", accent: "#e8c766", xp: 13, position: [-34.6, 0, 27.6], rotY: E, radius: 2, solid: 0.7, zone: "weights", reps: "SWING · 3 X 15" },
  { kind: "press", label: "DUMBBELL PRESS", sub: "FREE WEIGHTS", accent: "#e8c766", xp: 14, position: [-28, 0, 18.8], rotY: S, radius: 2, solid: 0.7, zone: "weights", reps: "3 X 10" },
  // ---- FUNCTIONAL ----
  { kind: "plyobox", label: "PLYO BOXES", sub: "FUNCTIONAL TRAINING", accent: "#cfae4e", xp: 15, position: [-5.6, 0, 28], rotY: 0, radius: 2.1, solid: 0.7, zone: "functional", reps: "BOX JUMPS · 5 X 8" },
  { kind: "ropes", label: "BATTLE ROPES", sub: "FUNCTIONAL TRAINING", accent: "#cfae4e", xp: 15, position: [6.4, 0, 29.4], rotY: 0, radius: 2.2, solid: 0.6, zone: "functional", reps: "WAVES · 3 X 40s" },
  { kind: "medball", label: "MEDICINE BALL", sub: "FUNCTIONAL TRAINING", accent: "#cfae4e", xp: 11, position: [0.4, 0, 28], rotY: 0, radius: 2, solid: 0.6, zone: "functional", reps: "SLAM · 3 X 12" },
  // ---- RECOVERY ----
  { kind: "mat", label: "STRETCH MAT", sub: "RECOVERY", accent: "#fff1d6", xp: 10, position: [30, 0, -19], rotY: W, radius: 2, solid: 0, zone: "recovery", reps: "MOBILITY · 10 MIN" },
  { kind: "sauna", label: "SAUNA POD", sub: "RECOVERY", accent: "#fff1d6", xp: 12, position: [35.4, 0, -28.4], rotY: W, radius: 2.3, solid: 1.2, zone: "recovery", reps: "HEAT · 12 MIN" },
  { kind: "plunge", label: "COLD PLUNGE", sub: "RECOVERY", accent: "#fff1d6", xp: 13, position: [34.6, 0, -21.6], rotY: W, radius: 2.3, solid: 1.1, zone: "recovery", reps: "RECOVERY · 5 MIN" },
];

// ---- Terminals (content panels). Positioned on walls / pedestals per zone. ----
export interface Terminal {
  id: PortalId;
  label: string;
  position: [number, number, number];
  rotY: number;
  radius: number;
  accent: string;
}

export const TERMINALS: Terminal[] = [
  { id: "facility", label: "FACILITY", position: [0, 0, -18.4], rotY: 0, radius: 2.6, accent: "#f5d77a" },
  { id: "programs", label: "PROGRAMS", position: [-23.6, 0, -24.4], rotY: -Math.PI / 2, radius: 2.6, accent: "#d4af37" },
  { id: "membership", label: "MEMBERSHIP", position: [23.6, 0, -21], rotY: Math.PI / 2, radius: 2.6, accent: "#fff1d6" },
  { id: "trainers", label: "TRAINERS", position: [-24.8, 0, 24], rotY: Math.PI, radius: 2.6, accent: "#e8c766" },
  { id: "contact", label: "CONTACT", position: [0, 0, 18.4], rotY: Math.PI, radius: 2.6, accent: "#cfae4e" },
  { id: "about", label: "ABOUT", position: [30.4, 0, 20], rotY: Math.PI, radius: 2.6, accent: "#b8860b" },
];

/** Floor lanes, drawn like a metro map: one colour per zone, stage to doorway. */
export const LANES: { zone: WorldZoneId; pts: [number, number][] }[] = [
  { zone: "cardio", pts: [[0, -3.2], [0, -17]] },
  { zone: "strength", pts: [[-2.6, -2.6], [-17, -17], [-17, -25], [-25, -25]] },
  { zone: "recovery", pts: [[2.6, -2.6], [17, -17], [17, -25], [25, -25]] },
  { zone: "weights", pts: [[-2.6, 2.6], [-17, 17], [-17, 25], [-25, 25]] },
  { zone: "functional", pts: [[0, 3.2], [0, 17]] },
  { zone: "exit", pts: [[2.6, 2.6], [17, 17], [17, 25], [25, 25]] },
];

/** Raised centre platform. */
export const STAGE = { r: 2.7, h: 0.16 };

/** One station in each of these zones completes the arena circuit. */
export const CIRCUIT: WorldZoneId[] = ["entry", "cardio", "strength", "weights", "functional", "recovery"];

/** Safe standing spot when travelling to a zone. */
export const ARRIVE: Record<WorldZoneId, [number, number, number]> = {
  entry: [3.6, 0, 0],
  cardio: [2.4, 0, -21],
  strength: [-28, 0, -25],
  recovery: [28, 0, -25],
  weights: [-28.5, 0, 24.5],
  functional: [2.6, 0, 22],
  exit: [28, 0, 26],
};

export const COLLISION_MAP = colliders;
