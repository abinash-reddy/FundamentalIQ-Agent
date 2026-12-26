export const duration = { instant: 0.1, fast: 0.18, base: 0.28, slow: 0.5, draw: 0.6, cinematic: 1.2 };
export const ease = {
  out: [0.16, 1, 0.3, 1],
  inOut: [0.65, 0, 0.35, 1],
  exit: [0.4, 0, 1, 1],
} satisfies Record<string, [number, number, number, number]>;
export const spring = {
  ui: { type: "spring", stiffness: 380, damping: 34 },
  panel: { type: "spring", stiffness: 220, damping: 28 },
} as const;
export const stagger = { tight: 0.03, base: 0.06, loose: 0.1 };
