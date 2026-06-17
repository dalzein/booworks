import { motion } from "motion/react";
import { useRef, useState } from "react";
import NumberTicker from "../NumberTicker/NumberTicker";
import styles from "./NumberScrubber.module.css";

export default function NumberScrubber() {
  const [value, setValue] = useState(0);
  const accum = useRef(0);
  const lastCommit = useRef(0);

  const commit = () => setValue(Math.max(0, Math.round(accum.current)));

  return (
    <div className={styles.wrap}>
      <span className={styles.value}>
        <NumberTicker number={value} roll="odometer" />
      </span>

      {/* Rubber-bands back to centre so you can scrub indefinitely; the drag
          delta drives the counter up (right) or down (left). The odometer is
          heavy to re-roll, so commits are throttled to keep frames smooth. */}
      <motion.div
        className={styles.scrubber}
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.16}
        whileTap={{ cursor: "grabbing" }}
        onDrag={(_event, info) => {
          // Clamp the accumulator (not just the display) so scrubbing below
          // zero doesn't bank hidden negative value you'd have to climb back.
          accum.current = Math.max(0, accum.current + info.delta.x * 0.6);
          const now = performance.now();
          if (now - lastCommit.current >= 70) {
            lastCommit.current = now;
            commit();
          }
        }}
        onDragEnd={commit}
      >
        <span className={styles.grip} />
        <span className={styles.hint}>drag to scrub</span>
        <span className={styles.grip} />
      </motion.div>
    </div>
  );
}
