import { AnimatePresence, cubicBezier, motion, type Variants } from "motion/react";
import { useMemo } from "react";
import styles from "./SpeechBubble.module.css";
import type { GhostMessage } from "./ghostContext";

export type BubblePlacement = {
  vertical: "above" | "below";
  align: "left" | "center" | "right";
};

const ease = cubicBezier(0.22, 1, 0.36, 1);

const bubble: Variants = {
  hidden: (placement: BubblePlacement) => ({
    opacity: 0,
    scale: 0.5,
    y: placement.vertical === "above" ? 10 : -10,
    filter: "blur(4px)",
  }),
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    filter: "blur(0px)",
    transition: {
      type: "spring",
      stiffness: 520,
      damping: 24,
      mass: 0.7,
      delayChildren: 0.08,
      staggerChildren: 0.035,
    },
  },
  exit: (placement: BubblePlacement) => ({
    opacity: 0,
    scale: 0.6,
    y: placement.vertical === "above" ? 6 : -6,
    filter: "blur(4px)",
    transition: { duration: 0.18, ease },
  }),
};

const word: Variants = {
  hidden: { opacity: 0, y: 6, filter: "blur(3px)" },
  visible: {
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: { duration: 0.32, ease },
  },
};

export default function SpeechBubble({
  message,
  placement,
}: {
  message: GhostMessage | null;
  placement: BubblePlacement;
}) {
  const words = useMemo(() => message?.text.split(/(\s+)/) ?? [], [message]);

  return (
    <AnimatePresence mode="wait" custom={placement}>
      {message && (
        // Static wrapper owns horizontal/vertical anchoring so the inner
        // bubble is free to animate its own transform (scale/y/blur).
        <div
          key={message.id}
          className={styles.anchor}
          data-vertical={placement.vertical}
          data-align={placement.align}
        >
          <motion.div
            className={styles.bubble}
            data-vertical={placement.vertical}
            data-align={placement.align}
            custom={placement}
            variants={bubble}
            initial="hidden"
            animate="visible"
            exit="exit"
          >
            <span className={styles.text}>
              {words.map((chunk, index) =>
                chunk.trim() === "" ? (
                  <span key={index}> </span>
                ) : (
                  <motion.span
                    key={index}
                    className={styles.word}
                    variants={word}
                  >
                    {chunk}
                  </motion.span>
                )
              )}
            </span>
            <span className={styles.tail} aria-hidden="true" />
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
