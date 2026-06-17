import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useSpring,
} from "motion/react";
import { useRef } from "react";
import styles from "./TiltCard.module.css";

const MAX_TILT = 14;
const spring = { stiffness: 220, damping: 18, mass: 0.5 };

export default function TiltCard({
  children,
}: {
  children?: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const rotateX = useSpring(0, spring);
  const rotateY = useSpring(0, spring);
  const px = useSpring(50, spring);
  const py = useSpring(50, spring);
  const sheen = useMotionValue(0);

  const glare = useMotionTemplate`radial-gradient(circle at ${px}% ${py}%, hsl(0 0% 100% / 0.5), transparent 55%)`;
  const foilPos = useMotionTemplate`${px}% ${py}%`;
  const sparklePos = useMotionTemplate`${px}% ${py}%`;

  const handleMove = (event: React.PointerEvent) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    const fx = (event.clientX - rect.left) / rect.width;
    const fy = (event.clientY - rect.top) / rect.height;
    rotateY.set((fx - 0.5) * MAX_TILT * 2);
    rotateX.set(-(fy - 0.5) * MAX_TILT * 2);
    px.set(fx * 100);
    py.set(fy * 100);
    sheen.set(1);
  };

  const reset = () => {
    rotateX.set(0);
    rotateY.set(0);
    px.set(50);
    py.set(50);
    sheen.set(0);
  };

  return (
    <div
      ref={ref}
      className={styles.perspective}
      onPointerMove={handleMove}
      onPointerLeave={reset}
    >
      <motion.div className={styles.card} style={{ rotateX, rotateY }}>
        <motion.div
          className={styles.foil}
          style={{ backgroundPosition: foilPos, opacity: sheen }}
          aria-hidden="true"
        />
        <motion.div
          className={styles.sparkle}
          style={{ backgroundPosition: sparklePos, opacity: sheen }}
          aria-hidden="true"
        />
        <div className={styles.content}>
          {children ?? (
            <>
              <span className={styles.kicker}>
                <span className={styles.kickerMark}>boo</span>
                <span className={styles.kickerSuffix}>works</span>
              </span>
              <strong className={styles.title}>Holo</strong>
            </>
          )}
        </div>
        <motion.div
          className={styles.glare}
          style={{ background: glare, opacity: sheen }}
          aria-hidden="true"
        />
      </motion.div>
    </div>
  );
}
