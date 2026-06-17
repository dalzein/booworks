import { motion, useSpring, useTransform } from "motion/react";
import { useEffect, useRef } from "react";
import styles from "./MagneticButton.module.css";

const spring = { stiffness: 260, damping: 16, mass: 0.5 };

/** How far the button leans toward the cursor (0..1 of the offset). */
const PULL = 0.38;
/** Radius of the gravitational field, in px from the button's centre. */
const RADIUS = 150;
/** Width of the soft ramp at the edge of the field, so it eases in. */
const FADE = 80;

export default function MagneticButton({
  children = "Press me",
  onPress,
}: {
  children?: React.ReactNode;
  onPress?: () => void;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const x = useSpring(0, spring);
  const y = useSpring(0, spring);
  const labelX = useTransform(x, (value) => value * 0.4);
  const labelY = useTransform(y, (value) => value * 0.4);

  useEffect(() => {
    const handleMove = (event: PointerEvent) => {
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      // Resting centre: strip out the live transform so the field doesn't
      // chase the button as it moves.
      const cx = rect.left + rect.width / 2 - x.get();
      const cy = rect.top + rect.height / 2 - y.get();

      const dx = event.clientX - cx;
      const dy = event.clientY - cy;
      const distance = Math.hypot(dx, dy);

      if (distance > RADIUS) {
        x.set(0);
        y.set(0);
        return;
      }

      const falloff = Math.min(1, (RADIUS - distance) / FADE);
      x.set(dx * PULL * falloff);
      y.set(dy * PULL * falloff);
    };

    window.addEventListener("pointermove", handleMove);
    return () => window.removeEventListener("pointermove", handleMove);
  }, [x, y]);

  return (
    <motion.button
      ref={ref}
      type="button"
      className={styles.button}
      style={{ x, y }}
      onClick={onPress}
      whileTap={{ scale: 0.94 }}
    >
      <motion.span className={styles.label} style={{ x: labelX, y: labelY }}>
        {children}
      </motion.span>
    </motion.button>
  );
}
