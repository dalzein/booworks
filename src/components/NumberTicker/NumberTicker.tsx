import {
  AnimatePresence,
  animate,
  cubicBezier,
  motion,
  useMotionValue,
  useTransform,
} from "motion/react";
import { useEffect, useMemo, useRef } from "react";
import styles from "./NumberTicker.module.css";

const ease = cubicBezier(0.33, 1, 0.68, 1);

export type RollMode = "shortest" | "odometer";

/**
 * Shortest-path column: each 0-9 strip slides the minimum distance to its
 * target digit. Lower digits can move opposite to the value (8 -> 0 goes down).
 */
function ShortestColumn({ digit }: { digit: number }) {
  return (
    <motion.div
      className={styles.numberColumn}
      initial={{ y: "0%" }}
      animate={{ y: `-${digit * 10}%` }}
      transition={{ duration: 1, ease }}
    >
      {Array.from({ length: 10 }, (_, i) => (
        <span key={i}>{i}</span>
      ))}
    </motion.div>
  );
}

const COPIES = 3;
const CELLS = 10 * COPIES;
const MIDDLE = 10; // start index of the centre copy

/**
 * Odometer column: always rolls the way the number moved (forward on an
 * increase), wrapping 9 -> 0 like a trip meter. We over-render the strip and
 * rebase to the centre copy once settled, so wraps never visibly jump.
 */
function OdometerColumn({
  digit,
  direction,
}: {
  digit: number;
  direction: number;
}) {
  const pos = useMotionValue(MIDDLE + digit);
  const y = useTransform(pos, (p) => `-${(p / CELLS) * 100}%`);

  useEffect(() => {
    // Normalise into the centre copy first. Shifting by whole copies (10
    // cells) is invisible — the strip repeats — and keeps a single move
    // within bounds even when ticks interrupt each other mid-spin.
    let current = pos.get();
    while (current >= MIDDLE + 10) current -= 10;
    while (current < MIDDLE) current += 10;
    if (current !== pos.get()) pos.set(current);

    // Snap the start to a whole cell so the target stays digit-aligned even
    // if we were interrupted at a fractional position.
    const base = Math.round(current);
    const currentDigit = ((base % 10) + 10) % 10;

    // Steps to reach the target digit, going the way the number moved.
    const steps =
      direction < 0
        ? (currentDigit - digit + 10) % 10
        : (digit - currentDigit + 10) % 10;

    // Nothing to do only if we're already aligned on the right digit.
    if (steps === 0 && current === base) return;

    const target = direction < 0 ? base - steps : base + steps;
    const controls = animate(pos, target, {
      // Match the shortest-path column's timing/feel exactly.
      duration: 1,
      ease,
      onComplete: () => {
        // Land exactly on the centre-copy cell for this digit.
        const settled = ((Math.round(pos.get()) % 10) + 10) % 10;
        pos.set(MIDDLE + settled);
      },
    });
    return () => controls.stop();
  }, [digit, direction, pos]);

  return (
    <motion.div className={styles.numberColumn} style={{ y }}>
      {Array.from({ length: CELLS }, (_, i) => (
        <span key={i}>{i % 10}</span>
      ))}
    </motion.div>
  );
}

export default function NumberTicker({
  number = 1234,
  format = "number",
  roll = "shortest",
}: {
  number?: number;
  format?: "number" | "currency";
  roll?: RollMode;
}) {
  const previous = useRef(number);
  const direction =
    number > previous.current ? 1 : number < previous.current ? -1 : 0;
  useEffect(() => {
    previous.current = number;
  }, [number]);

  const array = useMemo(() => {
    const formatter =
      format === "currency"
        ? new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" })
        : new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

    return formatter.format(number).split("");
  }, [number, format]);

  return (
    <div className={styles.numberTicker}>
      <AnimatePresence mode="popLayout" initial={false}>
        {array.map((item, index) => {
          const rightToLeftIndex = array.length - 1 - index;

          const nonDigitKey =
            item === "$" ? "currency-symbol" : `char-left-${index}`;

          return item.match(/[0-9]/) ? (
            <motion.div
              key={`digit-${rightToLeftIndex}`}
              className={styles.numberWrapper}
              initial={{ opacity: 0, x: -20, filter: "blur(4px)" }}
              animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, x: -20, filter: "blur(4px)" }}
              transition={{ duration: 1, ease }}
              layout
            >
              {roll === "odometer" ? (
                <OdometerColumn digit={Number(item)} direction={direction} />
              ) : (
                <ShortestColumn digit={Number(item)} />
              )}
            </motion.div>
          ) : (
            <motion.span
              key={nonDigitKey}
              initial={{ opacity: 0, x: -20, filter: "blur(4px)" }}
              animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, x: -20, filter: "blur(4px)" }}
              transition={{ duration: 1, ease }}
              layout
            >
              {item}
            </motion.span>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
