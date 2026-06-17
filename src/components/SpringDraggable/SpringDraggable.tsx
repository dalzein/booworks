import {
  motion,
  useSpring,
  useTransform,
  useMotionValue,
  animate,
} from "motion/react";
import { useEffect, useRef, useState } from "react";
import styles from "./SpringDraggable.module.css";

// Velocity (px/s) at which the stretch and glow saturate. Low so the puck
// looks lively at ordinary speeds, not only on hard flings.
const SPEED_REF = 1100;
const STRETCH = 0.14; // max elongation along the axis of travel (subtle)
const SQUASH = 0.07; // max pinch across it (rough volume preservation)
const IMPACT_MIN = 60; // min wall-hit speed before it reacts (low → soft taps wobble too)

// Free-flight physics after release. Friction is deliberately low so a fling
// ricochets around the box many times; most energy is shed on the bounces.
const AIR = 0.4; // exponential air drag per second (low → long glide)
const RESTITUTION = 0.86; // velocity kept after each wall bounce
const REST_SPEED = 16; // px/s below which it's considered stopped

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

type Ripple = { id: number; left: number; top: number; size: number };

export default function SpringDraggable({
  onThrow,
}: {
  /** Called on release with the throw speed in px/s. */
  onThrow?: (speed: number) => void;
}) {
  const surface = useRef<HTMLDivElement>(null);
  const puck = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);

  const [ripples, setRipples] = useState<Ripple[]>([]);
  const [touched, setTouched] = useState(false);
  const rippleId = useRef(0);

  // The puck's own (smooth) flight velocity, published from the physics loop.
  // Deriving the deformation from this instead of useVelocity avoids the frame
  // jitter that made the stretch glitchy.
  const velX = useMotionValue(0);
  const velY = useMotionValue(0);
  const speed = useTransform([velX, velY], ([a, b]: number[]) => Math.hypot(a, b));

  // Squash & stretch: gently elongate along the axis of travel and pinch across
  // it. Decoupled per-axis (no rotation), magnitudes kept small for a subtle look.
  const sxVel = useTransform([velX, velY], ([a, b]: number[]) => {
    const nx = Math.min(1, Math.abs(a) / SPEED_REF);
    const ny = Math.min(1, Math.abs(b) / SPEED_REF);
    return 1 + STRETCH * nx - SQUASH * ny;
  });
  const syVel = useTransform([velX, velY], ([a, b]: number[]) => {
    const nx = Math.min(1, Math.abs(a) / SPEED_REF);
    const ny = Math.min(1, Math.abs(b) / SPEED_REF);
    return 1 + STRETCH * ny - SQUASH * nx;
  });
  const sxSpring = useSpring(sxVel, { stiffness: 200, damping: 26, mass: 0.5 });
  const sySpring = useSpring(syVel, { stiffness: 200, damping: 26, mass: 0.5 });

  // A soft jelly squash fired on each wall impact, plus a grab "pop", both
  // multiplied onto the velocity stretch. The final scale is clamped so the
  // product can never balloon.
  const sxHit = useMotionValue(1);
  const syHit = useMotionValue(1);
  const pop = useMotionValue(1);
  const scaleX = useTransform(
    [sxSpring, sxHit, pop],
    ([a, b, c]: number[]) => clamp(a * b * c, 0.78, 1.32)
  );
  const scaleY = useTransform(
    [sySpring, syHit, pop],
    ([a, b, c]: number[]) => clamp(a * b * c, 0.78, 1.32)
  );

  const glow = useTransform(speed, [120, SPEED_REF], [0, 0.8], { clamp: true });
  const glowSpring = useSpring(glow, { stiffness: 220, damping: 30 });

  const hit = (axis: "x" | "y", sign: number, strength: number) => {
    const along = axis === "x" ? sxHit : syHit;
    const across = axis === "x" ? syHit : sxHit;
    // Strike the jelly with an impulse rather than teleporting it to a squashed
    // value: the scale springs away from 1 and back on its own, so the
    // deformation builds and releases continuously. With no instant jump there's
    // nothing for a slow frame to land on mid-snap, so it can't read as a
    // rectangle flicker. The clamped scale caps amplitude on the hardest hits.
    const kick = 1.6 + 1.7 * strength; // peak ≈ kick / √stiffness ≈ 0.12–0.24
    const jelly = { type: "spring", stiffness: 190, damping: 12, mass: 1 } as const;
    animate(along, 1, { ...jelly, velocity: -kick }); // squash inward
    animate(across, 1, { ...jelly, velocity: kick * 0.85 }); // bulge across

    const s = surface.current;
    if (!s) return;
    const W = s.clientWidth;
    const H = s.clientHeight;
    // Shockwave ring at the contact point on the wall it struck.
    const left = axis === "x" ? (sign > 0 ? W : 0) : W / 2 + x.get();
    const top = axis === "y" ? (sign > 0 ? H : 0) : H / 2 + y.get();
    const id = rippleId.current++;
    setRipples((r) => [...r, { id, left, top, size: 26 + 52 * strength }]);
  };

  // Free-flight integrator: takes the release velocity and bounces the puck off
  // the walls with low friction until it coasts to a stop. Motion's own inertia
  // is disabled (dragMomentum={false}); we own x/y between drags.
  const raf = useRef(0);
  const vel = useRef({ x: 0, y: 0 });

  const stopFling = () => {
    cancelAnimationFrame(raf.current);
    raf.current = 0;
  };

  const fling = (vx0: number, vy0: number) => {
    stopFling();
    vel.current = { x: vx0, y: vy0 };
    let last = performance.now();

    const step = (now: number) => {
      const s = surface.current;
      const p = puck.current;
      if (!s || !p) {
        raf.current = 0;
        return;
      }
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;

      const maxX = Math.max(0, (s.clientWidth - p.offsetWidth) / 2);
      const maxY = Math.max(0, (s.clientHeight - p.offsetHeight) / 2);
      const v = vel.current;

      const decay = Math.exp(-AIR * dt);
      v.x *= decay;
      v.y *= decay;

      let nx = x.get() + v.x * dt;
      let ny = y.get() + v.y * dt;

      // Reflect off each wall, losing a little speed, and punch out a squash +
      // shock-ring whenever the impact is hard enough to notice.
      if (nx > maxX) {
        const sp = Math.abs(v.x);
        nx = 2 * maxX - nx;
        v.x = -v.x * RESTITUTION;
        if (sp > IMPACT_MIN) hit("x", 1, Math.min(1, sp / SPEED_REF));
      } else if (nx < -maxX) {
        const sp = Math.abs(v.x);
        nx = -2 * maxX - nx;
        v.x = -v.x * RESTITUTION;
        if (sp > IMPACT_MIN) hit("x", -1, Math.min(1, sp / SPEED_REF));
      }
      if (ny > maxY) {
        const sp = Math.abs(v.y);
        ny = 2 * maxY - ny;
        v.y = -v.y * RESTITUTION;
        if (sp > IMPACT_MIN) hit("y", 1, Math.min(1, sp / SPEED_REF));
      } else if (ny < -maxY) {
        const sp = Math.abs(v.y);
        ny = -2 * maxY - ny;
        v.y = -v.y * RESTITUTION;
        if (sp > IMPACT_MIN) hit("y", -1, Math.min(1, sp / SPEED_REF));
      }

      x.set(clamp(nx, -maxX, maxX));
      y.set(clamp(ny, -maxY, maxY));
      velX.set(v.x);
      velY.set(v.y);

      if (Math.hypot(v.x, v.y) < REST_SPEED) {
        velX.set(0);
        velY.set(0);
        raf.current = 0;
        return;
      }
      raf.current = requestAnimationFrame(step);
    };

    raf.current = requestAnimationFrame(step);
  };

  // dragConstraints only clamps while dragging. If the surface later shrinks
  // (e.g. the grid reflows when the filter changes), pull the puck back inside
  // so it can't be stranded out of view. We re-clamp every frame for a short
  // window to ride an animated resize in rather than snapping once.
  useEffect(() => {
    const surfaceEl = surface.current;
    const puckEl = puck.current;
    if (!surfaceEl || !puckEl) return;

    let resizeRaf = 0;
    const onResize = () => {
      const start = performance.now();
      const loop = () => {
        const maxX = Math.max(0, (surfaceEl.clientWidth - puckEl.offsetWidth) / 2);
        const maxY = Math.max(0, (surfaceEl.clientHeight - puckEl.offsetHeight) / 2);
        x.set(clamp(x.get(), -maxX, maxX));
        y.set(clamp(y.get(), -maxY, maxY));
        if (performance.now() - start < 450) resizeRaf = requestAnimationFrame(loop);
      };
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(loop);
    };

    const observer = new ResizeObserver(onResize);
    observer.observe(surfaceEl);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(resizeRaf);
    };
  }, [x, y]);

  // Stop the flight loop if the component unmounts mid-bounce.
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  return (
    <div ref={surface} className={styles.surface}>
      <motion.div
        aria-hidden
        className={styles.glow}
        style={{ x, y, opacity: glowSpring }}
      />

      <motion.div
        ref={puck}
        className={styles.puck}
        style={{ x, y, scaleX, scaleY }}
        drag
        dragConstraints={surface}
        dragElastic={0.5}
        dragMomentum={false}
        whileDrag={{ cursor: "grabbing" }}
        onDragStart={() => {
          stopFling();
          velX.set(0);
          velY.set(0);
          setTouched(true);
          animate(pop, 1.1, { type: "spring", stiffness: 400, damping: 18 });
        }}
        onDragEnd={(_event, info) => {
          animate(pop, 1, { type: "spring", stiffness: 300, damping: 20 });
          onThrow?.(Math.hypot(info.velocity.x, info.velocity.y));
          fling(info.velocity.x, info.velocity.y);
        }}
      >
        <span className={styles.grip} aria-hidden>
          <i />
          <i />
          <i />
        </span>
      </motion.div>

      {ripples.map((r) => (
        <span
          key={r.id}
          className={styles.ripple}
          style={
            {
              left: r.left,
              top: r.top,
              "--size": `${r.size}px`,
            } as React.CSSProperties
          }
          onAnimationEnd={() =>
            setRipples((list) => list.filter((item) => item.id !== r.id))
          }
        />
      ))}

      <span className={styles.hint} data-hidden={touched}>
        drag · fling
      </span>
    </div>
  );
}
