import { animate, motion, useMotionValue, useSpring } from "motion/react";
import { useId, useState } from "react";
import styles from "./ElasticToggle.module.css";

// Kept in sync with the CSS sizing below.
const TRACK_WIDTH = 72;
const PADDING = 4;
const THUMB = 26;
const TRAVEL = TRACK_WIDTH - THUMB - PADDING * 2;

const snap = { type: "spring", stiffness: 500, damping: 24, mass: 1 } as const;

export default function ElasticToggle({
  defaultOn = false,
  onChange,
}: {
  defaultOn?: boolean;
  onChange?: (on: boolean) => void;
}) {
  const [on, setOn] = useState(defaultOn);
  const x = useMotionValue(defaultOn ? TRAVEL : 0);
  // A blob that lags behind the thumb. Under the goo filter the two fuse, so
  // fast moves stretch into a liquid pill that snaps back to a circle.
  const trail = useSpring(x, { stiffness: 260, damping: 20, mass: 0.9 });
  const gooId = `toggle-goo-${useId().replace(/:/g, "")}`;

  const settle = (next: boolean) => {
    setOn(next);
    onChange?.(next);
    animate(x, next ? TRAVEL : 0, snap);
  };

  return (
    <motion.button
      type="button"
      role="switch"
      aria-checked={on}
      className={styles.track}
      data-on={on}
      onTap={() => settle(!on)}
    >
      <svg className={styles.defs} aria-hidden="true">
        <filter id={gooId}>
          <feGaussianBlur in="SourceGraphic" stdDeviation="5" result="blur" />
          <feColorMatrix
            in="blur"
            mode="matrix"
            values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7"
          />
        </filter>
      </svg>

      <div className={styles.layer} style={{ filter: `url(#${gooId})` }}>
        <motion.span className={styles.trail} style={{ x: trail }} />
        <motion.span
          className={styles.thumb}
          style={{ x }}
          drag="x"
          dragConstraints={{ left: 0, right: TRAVEL }}
          dragElastic={0.06}
          dragMomentum={false}
          whileTap={{ cursor: "grabbing" }}
          onDragEnd={(_event, info) => {
            const v = info.velocity.x;
            const next = v > 250 ? true : v < -250 ? false : x.get() > TRAVEL / 2;
            settle(next);
          }}
        />
      </div>
    </motion.button>
  );
}
