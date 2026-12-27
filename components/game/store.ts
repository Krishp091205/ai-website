import { create } from "zustand";
import { CIRCUIT, PROPS } from "./level";
import { BEATS, boss, live, ripple, set as rhythm, type BossPhase, type Judge } from "./live";
import { sound } from "./sound";

export type Screen = "intro" | "profile" | "gym";
export type PortalId =
  | "about"
  | "programs"
  | "trainers"
  | "facility"
  | "membership"
  | "contact";

export type WorldZoneId =
  | "entry"
  | "cardio"
  | "strength"
  | "weights"
  | "functional"
  | "recovery"
  | "exit";

export type ViewMode = "first" | "third";

export type Quality = "low" | "medium" | "high" | "ultra";

export interface MissionState {
  id: string;
  accepted: boolean;
  status: "active" | "completed";
  startedAt: number;
  progress: number;
  completedExercises: string[];
  xpReward: number;
  xpEarned: number;
  completedAt: number | null;
}

/** "real" is the realistic gym, "cartoon" the flat comic-book one. */
export type GymLook = "real" | "cartoon";

export interface Settings {
  sound: boolean;
  music: boolean;
  cinematics: boolean;
  quality: Quality;
  look: GymLook;
  hudBrightness: number;
  colorblind: boolean;
  viewMode: ViewMode;
  mouseSensitivity: number;
  cameraSensitivity: number;
  fov: number;
  motionBlur: boolean;
  sfx: boolean;
}

interface Feedback {
  id: number;
  text: string;
  accent?: string;
}

/** What the workout HUD shows. The frame-by-frame timing is in live.ts. */
export interface WorkoutView {
  index: number;
  label: string;
  sub: string;
  xp: number;
  marks: Judge[];
  combo: number;
  bestCombo: number;
  result: null | { grade: "S" | "A" | "B" | "C"; xp: number; stamped: boolean; circuitDone: boolean };
}

interface GameState {
  screen: Screen;
  portalOpen: PortalId | null;
  viewMode: ViewMode;
  /** content panel being opened; drives the camera and the colour wipe */
  portalNext: PortalId | null;
  cursor: { label: string | null; sub: string | null; x: number; y: number };
  objective: string;
  objectiveDone: boolean;
  settings: Settings;
  soundOn: boolean;
  replayIntro: boolean;
  profilePanel: boolean;
  gymEntries: number;

  // ---- Player / progression ----
  level: number;
  fitnessScore: number;
  xp: number;
  streak: number;
  currentZone: WorldZoneId;
  interaction: string | null;
  interactingId: string | null;
  feedback: Feedback[];
  locked: boolean;
  pointerLocked: boolean;
  missions: Record<string, MissionState>;
  visitedZones: WorldZoneId[];
  /** increments whenever the player is teleported (e.g. from the gym map) */
  teleportSeq: number;

  setScreen: (s: Screen) => void;
  setReplayIntro: (v: boolean) => void;
  setProfilePanel: (v: boolean) => void;
  openPortal: (id: PortalId) => void;
  closePortal: () => void;
  setCursor: (c: Partial<GameState["cursor"]>) => void;
  setObjective: (o: string, done?: boolean) => void;
  setSettings: (s: Partial<Settings>) => void;
  setViewMode: (v: ViewMode) => void;
  setCurrentZone: (z: WorldZoneId) => void;
  setInteraction: (id: string | null, label?: string | null) => void;
  setLocked: (v: boolean) => void;
  mapOpen: boolean;
  setMapOpen: (v: boolean) => void;
  workout: WorkoutView | null;
  /** the final lift, when it is running */
  boss: { phase: BossPhase; time: number; best: boolean } | null;
  bossBest: number | null;
  startBoss: () => void;
  winBoss: () => void;
  closeBoss: () => void;
  stamps: WorldZoneId[];
  beginWorkout: (index: number, p: { label: string; sub: string; xp: number; kind: typeof rhythm.kind }) => void;
  judgeRep: (j: Judge) => void;
  finishWorkout: (zone: WorldZoneId) => void;
  closeWorkout: () => void;
  notify: (text: string, accent?: string) => void;
  resetProgression: () => void;
  acceptMission: (id: string, xpReward: number) => void;
  toggleMissionExercise: (id: string, exercise: string, total: number) => void;
  completeMission: (id: string) => void;
  enterZone: (zone: WorldZoneId) => void;
  teleportTo: (pos: [number, number, number], zone: WorldZoneId) => void;
}

const LEVEL_THRESHOLDS = [500, 1200, 2400, 4000, 6000, 8500, 12000, 17000, 24000];

/** Reps out of ten that count as clearing a zone. */
export const CLEAR_REPS = 4;

/** XP needed to leave a level. */
export function xpForLevel(level: number) {
  return LEVEL_THRESHOLDS[level - 1] ?? 6000 + (level - 10) * 1500;
}

function applyXp(level: number, xpInto: number, amount: number) {
  let nextLevel = level;
  let nextXp = xpInto + amount;
  let leveled = false;
  let guard = 0;
  while (guard++ < 20) {
    const need = xpForLevel(nextLevel);
    if (nextXp >= need) {
      nextXp -= need;
      nextLevel += 1;
      leveled = true;
    } else break;
  }
  return { xp: nextXp, level: nextLevel, leveled };
}

export const useGame = create<GameState>((set, get) => ({
  screen: "intro",
  portalOpen: null,
  viewMode: "third",
  portalNext: null,
  cursor: { label: null, sub: null, x: -100, y: -100 },
  objective: "EXPLORE THE TRAINING FLOOR",
  objectiveDone: false,
  soundOn: false,
  replayIntro: true,
  profilePanel: false,
  gymEntries: 0,

  level: 27,
  fitnessScore: 87,
  xp: 4820,
  streak: 4,
  currentZone: "entry",
  interaction: null,
  interactingId: null,
  feedback: [],
  locked: false,
  pointerLocked: false,
  missions: {},
  visitedZones: [],
  teleportSeq: 0,

  settings: {
    sound: false,
    music: false,
    cinematics: true,
    quality: "high",
    look: "real",
    hudBrightness: 1,
    colorblind: false,
    viewMode: "third",
    mouseSensitivity: 1,
    cameraSensitivity: 1,
    fov: 64,
    motionBlur: true,
    sfx: true,
  },

  setScreen: (screen) =>
    set({
      screen,
      portalOpen: null,
      portalNext: null,
      workout: null,
      boss: null,
      profilePanel: false,
      gymEntries: screen === "gym" ? get().gymEntries + 1 : get().gymEntries,
    }),
  setReplayIntro: (v) => set({ replayIntro: v }),
  setProfilePanel: (v) => set({ profilePanel: v }),
  openPortal: (id) => {
    if (get().portalOpen || get().portalNext) return;
    set({ portalNext: id, locked: true, interaction: null, interactingId: null });
    window.setTimeout(() => {
      if (get().portalNext === id) set({ portalOpen: id });
    }, MOTION_PREF ? 0 : 420);
    try {
      window.history.replaceState(null, "", `#zone/${id}`);
    } catch {
      /* ignore */
    }
  },
  closePortal: () => {
    set({ portalOpen: null, portalNext: null, locked: false });
    try {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    } catch {
      /* ignore */
    }
  },
  setCursor: (c) => {
    const cur = get().cursor;
    if (Object.entries(c).every(([k, v]) => cur[k as keyof typeof cur] === v)) return;
    set({ cursor: { ...cur, ...c } });
  },
  setObjective: (objective, done = false) => set({ objective, objectiveDone: done }),
  setSettings: (s) => {
    const next = { ...get().settings, ...s };
    set({ settings: next, viewMode: next.viewMode ?? get().viewMode });
  },
  setViewMode: (v) => set({ viewMode: v, settings: { ...get().settings, viewMode: v } }),
  setCurrentZone: (z) => {
    const st = get();
    if (st.currentZone === z) return;
    set({ currentZone: z });
    get().enterZone(z);
  },
  setInteraction: (id, label = null) =>
    set({ interactingId: id, interaction: label }),
  setLocked: (v) => set({ locked: v }),
  mapOpen: false,
  setMapOpen: (v) => set({ mapOpen: v }),

  workout: null,
  stamps: [],
  boss: null,
  bossBest: null,

  startBoss: () => {
    rhythm.active = false;
    Object.assign(boss, { phase: "intro", t: 0, power: 0, shown: 0, time: 0, beat: 0 });
    live.x = live.z = 0;
    live.face = live.yaw = -Math.PI / 2;
    sound.blackout();
    set({ boss: { phase: "intro", time: 0, best: false }, workout: null, interaction: null, interactingId: null });
  },

  winBoss: () => {
    const s = get();
    const time = Math.round(boss.time * 10) / 10;
    const best = s.bossBest === null || time < s.bossBest;
    const res = applyXp(s.level, s.xp, 300);
    set({
      boss: { phase: "win", time, best },
      bossBest: best ? time : s.bossBest,
      xp: res.xp,
      level: res.level,
      streak: s.streak + 1,
    });
    if (res.leveled) window.setTimeout(() => get().notify("LEVEL UP!", "#ffc93c"), 900);
  },

  closeBoss: () => set({ boss: null }),

  notify: (text, accent) => {
    const id = Date.now() + Math.random();
    set({ feedback: [...get().feedback.slice(-3), { id, text, accent }] });
    window.setTimeout(() => {
      set({ feedback: get().feedback.filter((f) => f.id !== id) });
    }, 2200);
  },

  beginWorkout: (index, p) => {
    Object.assign(rhythm, {
      active: true,
      index,
      kind: p.kind,
      t: 0,
      nextAt: 2,
      period: 1.05,
      beat: 0,
      judged: false,
      repAge: -1,
      effort: 0.35,
      combo: 0,
      half: false,
    });
    set({
      interaction: null,
      interactingId: null,
      workout: { index, label: p.label, sub: p.sub, xp: p.xp, marks: [], combo: 0, bestCombo: 0, result: null },
    });
  },

  judgeRep: (j) => {
    const w = get().workout;
    if (!w || w.result) return;
    const combo = j === "miss" ? 0 : w.combo + 1;
    rhythm.combo = combo;
    if (j === "miss") {
      rhythm.effort = Math.max(0.25, rhythm.effort - 0.2);
      sound.miss();
    } else {
      rhythm.repAge = 0;
      rhythm.repDur = rhythm.period * 0.8;
      rhythm.effort = Math.min(1, rhythm.effort + (j === "perfect" ? 0.14 : 0.07));
      live.punch = j === "perfect" ? 1 : 0.45;
      ripple(j === "perfect" ? 1 : 0.4);
      sound.clank(combo, j === "perfect");
      try {
        if (!MOTION_PREF) navigator.vibrate?.(j === "perfect" ? 18 : 8);
      } catch {
        /* unsupported */
      }
    }
    set({ workout: { ...w, marks: [...w.marks, j], combo, bestCombo: Math.max(w.bestCombo, combo) } });
  },

  finishWorkout: (zone) => {
    const s = get();
    const w = s.workout;
    if (!w || w.result) return;
    rhythm.active = false;
    const score =
      w.marks.reduce((n, m) => n + (m === "perfect" ? 1 : m === "good" ? 0.6 : 0), 0) / BEATS;
    const grade = score >= 0.88 ? "S" : score >= 0.68 ? "A" : score >= 0.4 ? "B" : "C";
    const reps = w.marks.filter((m) => m !== "miss").length;
    const stamped = reps >= CLEAR_REPS && CIRCUIT.includes(zone) && !s.stamps.includes(zone);
    const stamps = stamped ? [...s.stamps, zone] : s.stamps;
    const circuitDone = stamped && stamps.length === CIRCUIT.length;
    const gained = Math.round(reps ? w.xp * (1 + score) : 0) + (circuitDone ? 250 : 0);
    const res = applyXp(s.level, s.xp, gained);
    set({
      xp: res.xp,
      level: res.level,
      fitnessScore: Math.min(100, s.fitnessScore + 1),
      streak: s.streak + 1,
      stamps,
      objective: circuitDone ? "ARENA CIRCUIT COMPLETE" : s.objective,
      objectiveDone: circuitDone || s.objectiveDone,
      workout: { ...w, result: { grade, xp: gained, stamped, circuitDone } },
    });
    ripple(circuitDone ? 1.6 : 1.2);
    sound.finish(grade === "S" || circuitDone);
    if (res.leveled) window.setTimeout(() => get().notify("LEVEL UP!", "#ffc93c"), 600);
  },

  closeWorkout: () => {
    rhythm.active = false;
    set({ workout: null });
  },

  resetProgression: () =>
    set({ level: 27, fitnessScore: 87, xp: 4820, streak: 4, missions: {}, visitedZones: [], stamps: [], bossBest: null }),

  acceptMission: (id, xpReward) => {
    const s = get();
    if (s.missions[id]?.accepted) return;
    const now = Date.now();
    set({
      missions: {
        ...s.missions,
        [id]: {
          id,
          accepted: true,
          status: "active",
          startedAt: now,
          progress: 0,
          completedExercises: [],
          xpReward,
          xpEarned: 0,
          completedAt: null,
        },
      },
      objective: "COMPLETE YOUR ACCEPTED MISSION",
      objectiveDone: false,
    });
  },

  toggleMissionExercise: (id, exercise, total) => {
    const s = get();
    const m = s.missions[id];
    if (!m || m.status === "completed") return;
    const exists = m.completedExercises.includes(exercise);
    const completedExercises = exists
      ? m.completedExercises.filter((x) => x !== exercise)
      : [...m.completedExercises, exercise];
    const progress = total > 0 ? Math.round((completedExercises.length / total) * 100) : m.progress;
    set({
      missions: {
        ...s.missions,
        [id]: { ...m, completedExercises, progress },
      },
    });
  },

  completeMission: (id) => {
    const s = get();
    const m = s.missions[id];
    if (!m || m.status === "completed") return;
    const res = applyXp(s.level, s.xp, m.xpReward);
    const now = Date.now();
    set({
      missions: {
        ...s.missions,
        [id]: { ...m, status: "completed", progress: 100, xpEarned: m.xpReward, completedAt: now },
      },
      xp: res.xp,
      level: res.level,
      objective: "MISSION COMPLETE — CONTINUE EXPLORING",
      objectiveDone: true,
    });
    get().notify(`+${m.xpReward} XP`, "#ffc93c");
    get().notify("MISSION COMPLETE");
    if (res.leveled) get().notify("LEVEL UP!", "#ffc93c");
  },

  enterZone: (zone) => {
    const s = get();
    if (zone === "entry") return;
    const visited = s.visitedZones.includes(zone) ? s.visitedZones : [...s.visitedZones, zone];
    set({ visitedZones: visited });
  },

  teleportTo: (pos, zone) => {
    live.x = pos[0];
    live.z = pos[2];
    // arrive looking into the room, away from the main stage
    if (zone !== "entry") live.yaw = Math.atan2(-pos[0], -pos[2]);
    live.face = live.yaw;
    set({ currentZone: zone, teleportSeq: get().teleportSeq + 1, locked: false });
    get().enterZone(zone);
  },
}));

export const MOTION_PREF = typeof window !== "undefined"
  ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
  : false;

export const IS_FINE_POINTER = typeof window !== "undefined"
  ? window.matchMedia("(pointer: fine)").matches
  : true;

export const IS_MOBILE = typeof window !== "undefined"
  ? window.matchMedia("(pointer: coarse), (max-width: 768px)").matches
  : false;

/** First station of the first circuit zone not stamped yet; -1 when all done. */
export function nextStation(stamps: WorldZoneId[]) {
  const zone = CIRCUIT.find((z) => !stamps.includes(z));
  return zone ? PROPS.findIndex((p) => p.zone === zone) : -1;
}

/** Some browsers and locked-down machines cannot draw 3D at all. */
export const HAS_3D = (() => {
  if (typeof document === "undefined") return true;
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
})();
