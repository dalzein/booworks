import {
  frame,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
} from "motion/react";
import { useEffect, useRef, useState } from "react";
import styles from "./Ghost.module.css";
import GhostIcon from "../svgs/GhostIcon/GhostIcon";
import SpeechBubble, { type BubblePlacement } from "./SpeechBubble";
import { useGhost } from "./ghostContext";

const spring = { mass: 0.5, bounce: 0 };
const ORBIT_RADIUS = 50;
const ORBIT_SPEED = 0.5;
const BOB_AMPLITUDE = 10;
const BOB_SPEED = 0.5;

function placementFor(x: number, y: number): BubblePlacement {
  const margin = 150;
  return {
    vertical: y < 170 ? "below" : "above",
    align:
      x < margin ? "left" : x > window.innerWidth - margin ? "right" : "center",
  };
}

export default function Ghost() {
  const { current, ghostX, ghostY } = useGhost();

  const cursorX = useSpring(0, spring);
  const cursorY = useSpring(0, spring);
  const orbitX = useMotionValue(0);
  const orbitY = useMotionValue(0);
  const bob = useMotionValue(0);
  const x = useTransform(() => cursorX.get() + orbitX.get());
  const y = useTransform(() => cursorY.get() + orbitY.get() + bob.get());
  // Split so the bubble (a sibling) never inherits the flip, and so the
  // ghost can squash/stretch independently of facing direction.
  const scaleX = useMotionValue(1);
  const scaleY = useMotionValue(1);

  const ref = useRef<HTMLDivElement>(null);
  const mousePos = useRef({ x: 0, y: 0 });
  const animationRef = useRef<number | null>(null);
  const lastTime = useRef<number>(performance.now());
  const orbitAngle = useRef<number>(0);
  const bobPhase = useRef<number>(0);
  const prevX = useRef<number>(0);
  const facing = useRef<number>(1);
  const pop = useRef<number>(0);

  const [placement, setPlacement] = useState<BubblePlacement>({
    vertical: "above",
    align: "center",
  });

  // Lock the bubble's side once per line so it doesn't flip mid-sentence,
  // and give a little excited bounce as it starts talking.
  useEffect(() => {
    if (!current) return;
    setPlacement(placementFor(mousePos.current.x, mousePos.current.y));
    pop.current = 0.35;
  }, [current]);

  useEffect(() => {
    if (!ref.current) return;

    const handlePointerMove = ({ clientX, clientY }: PointerEvent) => {
      mousePos.current = { x: clientX, y: clientY };
    };

    const animate = () => {
      const element = ref.current;
      if (!element) return;

      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime.current) / 1000);
      lastTime.current = now;

      // Integrate phases so the angle never snaps.
      orbitAngle.current += dt * ORBIT_SPEED;
      bobPhase.current += dt * BOB_SPEED * Math.PI * 2;

      orbitX.set(Math.cos(orbitAngle.current) * ORBIT_RADIUS);
      orbitY.set(Math.sin(orbitAngle.current) * ORBIT_RADIUS * 0.8);
      bob.set(Math.sin(bobPhase.current) * BOB_AMPLITUDE);

      pop.current *= Math.exp(-dt * 6);
      const popScale = 1 + pop.current;

      // Squash-and-stretch: taller at the top of the bob, squatter at the
      // bottom. scaleX conserves the flip sign.
      const stretch = Math.sin(bobPhase.current) * 0.05;
      scaleY.set((1 + stretch) * popScale);

      const currentX = x.get();
      const deltaX = currentX - prevX.current;
      prevX.current = currentX;
      if (deltaX > 0.05) facing.current = 1;
      else if (deltaX < -0.05) facing.current = -1;
      scaleX.set(facing.current * (1 - stretch) * popScale);

      // Publish our screen-space centre (element is at 0,0 + transform; the
      // icon is 2rem ≈ 32px) so the tail can trail us.
      ghostX.set(x.get() + 16);
      ghostY.set(y.get() + 16);

      frame.read(() => {
        const targetX =
          mousePos.current.x - element.offsetLeft - element.offsetWidth / 2;
        const targetY =
          mousePos.current.y - element.offsetTop - element.offsetHeight / 2;

        cursorX.set(targetX);
        cursorY.set(targetY);
      });

      animationRef.current = requestAnimationFrame(animate);
    };

    window.addEventListener("pointermove", handlePointerMove);
    animationRef.current = requestAnimationFrame(animate);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [cursorX, cursorY, orbitX, orbitY, bob, x, y, scaleX, scaleY, ghostX, ghostY]);

  return (
    <motion.div ref={ref} className={styles.ghost} style={{ x, y }}>
      <motion.div className={styles.body} style={{ scaleX, scaleY }}>
        <GhostIcon size="2rem" />
      </motion.div>
      <SpeechBubble message={current} placement={placement} />
    </motion.div>
  );
}
