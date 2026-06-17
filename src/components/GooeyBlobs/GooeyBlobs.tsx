import { motion } from "motion/react";
import { useId, useRef } from "react";
import styles from "./GooeyBlobs.module.css";

export default function GooeyBlobs() {
  const field = useRef<HTMLDivElement>(null);
  // Unique per instance so a second copy doesn't collide on the filter id.
  const filterId = `goo-${useId().replace(/:/g, "")}`;

  return (
    <div className={styles.wrap}>
      {/* The goo filter: blur the blobs, then crush the alpha back to hard
          edges. Where two blurred blobs overlap they fuse into one shape. */}
      <svg className={styles.defs} aria-hidden="true">
        <defs>
          <filter id={filterId}>
            <feGaussianBlur in="SourceGraphic" stdDeviation="7" result="blur" />
            <feColorMatrix
              in="blur"
              mode="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 19 -9"
              result="goo"
            />
            <feBlend in="SourceGraphic" in2="goo" />
          </filter>
        </defs>
      </svg>

      <div ref={field} className={styles.field}>
        <div className={styles.blobLayer} style={{ filter: `url(#${filterId})` }}>
          <span className={`${styles.blob} ${styles.center}`} />
          <motion.span
            className={`${styles.blob} ${styles.dragger}`}
            drag
            dragConstraints={field}
            dragElastic={0.2}
            dragTransition={{
              power: 0.2,
              timeConstant: 200,
              bounceStiffness: 400,
              bounceDamping: 30,
            }}
            whileDrag={{ scale: 1.1, cursor: "grabbing" }}
          />
        </div>
      </div>
      <span className={styles.hint}>drag the blob</span>
    </div>
  );
}
