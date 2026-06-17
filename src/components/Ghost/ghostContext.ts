import { createContext, useContext } from "react";
import type { MotionValue } from "motion/react";

export type SayOptions = {
  /** How long the bubble stays up, in ms. Defaults to a length-based estimate. */
  duration?: number;
};

export type GhostMessage = {
  id: number;
  text: string;
  duration: number;
};

export type GhostContextValue = {
  /** Queue a line for the ghost to speak. Safe to call from anywhere in the tree. */
  say: (text: string, options?: SayOptions) => void;
  /** The line currently being shown, or null when the ghost is quiet. */
  current: GhostMessage | null;
  /** The ghost's live screen-space centre, so things can trail it. */
  ghostX: MotionValue<number>;
  ghostY: MotionValue<number>;
};

export const GhostContext = createContext<GhostContextValue | null>(null);

export function useGhost() {
  const context = useContext(GhostContext);
  if (!context) {
    throw new Error("useGhost must be used within a <GhostProvider>");
  }
  return context;
}
