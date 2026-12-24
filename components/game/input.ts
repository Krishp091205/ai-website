import { create } from "zustand";

/** Low-latency imperative input shared between keyboard, mouse, and touch. */
interface InputState {
  fwd: number; // -1..1 (W=+, S=-)
  strafe: number; // -1..1 (D=+, A=-)
  sprint: boolean;
  jump: boolean;
  interact: boolean;
  lookX: number; // pixels moved since the last frame
  lookY: number;
  /** touch stick: x right, y forward */
  joy: { x: number; y: number };
  joyActive: boolean;
  setKeys: (k: Partial<Pick<InputState, "fwd" | "strafe" | "sprint" | "jump">>) => void;
  press: () => void;
  applyLook: (x: number, y: number) => void;
  setJoy: (x: number, y: number, active: boolean) => void;
  /** clear what this frame used up */
  drain: () => void;
  resetAll: () => void;
}

export const useInput = create<InputState>((set, get) => ({
  fwd: 0,
  strafe: 0,
  sprint: false,
  jump: false,
  interact: false,
  lookX: 0,
  lookY: 0,
  joy: { x: 0, y: 0 },
  joyActive: false,
  setKeys: (k) => set(k),
  press: () => set({ interact: true }),
  applyLook: (x, y) => set((s) => ({ lookX: s.lookX + x, lookY: s.lookY + y })),
  setJoy: (x, y, joyActive) => set({ joy: { x, y }, joyActive }),
  drain: () => {
    const s = get();
    if (s.lookX || s.lookY || s.interact) set({ lookX: 0, lookY: 0, interact: false });
  },
  resetAll: () =>
    set({ fwd: 0, strafe: 0, sprint: false, interact: false, jump: false, joy: { x: 0, y: 0 }, joyActive: false }),
}));
