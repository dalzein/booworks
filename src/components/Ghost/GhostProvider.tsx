import { useCallback, useEffect, useRef, useState } from "react";
import { useMotionValue } from "motion/react";
import {
  GhostContext,
  type GhostMessage,
  type SayOptions,
} from "./ghostContext";

const MIN_DURATION = 1800;
const MAX_DURATION = 6000;

function estimateDuration(text: string) {
  // Roughly reading speed: a base beat plus time per character, clamped.
  return Math.min(MAX_DURATION, Math.max(MIN_DURATION, text.length * 45 + 1200));
}

export function GhostProvider({ children }: { children: React.ReactNode }) {
  const ghostX = useMotionValue(0);
  const ghostY = useMotionValue(0);
  const [current, setCurrent] = useState<GhostMessage | null>(null);
  const queue = useRef<GhostMessage[]>([]);
  const nextId = useRef(0);
  // Bumped whenever the queue or current message changes, to re-run the pump.
  const [tick, setTick] = useState(0);

  const say = useCallback((text: string, options?: SayOptions) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    queue.current.push({
      id: ++nextId.current,
      text: trimmed,
      duration: options?.duration ?? estimateDuration(trimmed),
    });
    setTick((value) => value + 1);
  }, []);

  useEffect(() => {
    if (current || queue.current.length === 0) return;
    setCurrent(queue.current.shift() ?? null);
  }, [current, tick]);

  useEffect(() => {
    if (!current) return;
    const timer = window.setTimeout(() => {
      setCurrent(null);
      setTick((value) => value + 1);
    }, current.duration);
    return () => window.clearTimeout(timer);
  }, [current]);

  return (
    <GhostContext.Provider value={{ say, current, ghostX, ghostY }}>
      {children}
    </GhostContext.Provider>
  );
}
