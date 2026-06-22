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

const DURATION = 1;

const ease = cubicBezier(0.33, 1, 0.68, 1);

// easeOutBack - the digit roll overshoots its target then settles; raise the
// second control value for a bigger overshoot.
const overshoot = cubicBezier(0.34, 1.3, 0.64, 1);

const HIDDEN = { opacity: 0, x: -20, filter: "blur(4px)" };
const SHOWN = { opacity: 1, x: 0, filter: "blur(0px)" };
const CHAR_TRANSITION = { duration: DURATION, ease };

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
  animateOnMount,
}: {
  digit: number;
  direction: number;
  animateOnMount: boolean;
}) {
  // Start the strip on 0 when an intro roll is wanted; the mount effect then
  // rolls forward (direction 0 -> forward) up to the real digit on its own.
  const pos = useMotionValue(MIDDLE + (animateOnMount ? 0 : digit));
  const y = useTransform(pos, (p) => `-${(p / CELLS) * 100}%`);

  useEffect(() => {
    // Normalise into the centre copy first. Shifting by whole copies (10
    // cells) is invisible - the strip repeats - and keeps a single move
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
      duration: DURATION,
      ease: overshoot,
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
  animateOnMount = false,
}: {
  number?: number;
  format?: "number" | "currency";
  /** Roll the digits up from zero on first mount instead of appearing in place. */
  animateOnMount?: boolean;
}) {
  const previous = useRef(number);
  const direction =
    number > previous.current ? 1 : number < previous.current ? -1 : 0;
  useEffect(() => {
    previous.current = number;
  }, [number]);

  const { formatted, array } = useMemo(() => {
    const formatter =
      format === "currency"
        ? new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" })
        : new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

    const formatted = formatter.format(number);
    return { formatted, array: formatted.split("") };
  }, [number, format]);

  return (
    // role="img" + aria-label exposes the value as a single readable graphic;
    // without it a screen reader would announce every "0123456789" strip.
    <div className={styles.numberTicker} role="img" aria-label={formatted}>
      <AnimatePresence mode="popLayout" initial={false}>
        {array.map((item, index) => {
          const rightToLeftIndex = array.length - 1 - index;

          // Key separators right-to-left too, so they stay put (rather than
          // remounting) as the number gains or loses a grouping comma.
          const nonDigitKey =
            item === "$" ? "currency-symbol" : `sep-${rightToLeftIndex}`;

          return item.match(/[0-9]/) ? (
            <motion.div
              key={`digit-${rightToLeftIndex}`}
              className={styles.numberWrapper}
              initial={HIDDEN}
              animate={SHOWN}
              exit={HIDDEN}
              transition={CHAR_TRANSITION}
              layout
            >
              <OdometerColumn
                digit={Number(item)}
                direction={direction}
                animateOnMount={animateOnMount}
              />
            </motion.div>
          ) : (
            <motion.span
              key={nonDigitKey}
              initial={HIDDEN}
              animate={SHOWN}
              exit={HIDDEN}
              transition={CHAR_TRANSITION}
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
