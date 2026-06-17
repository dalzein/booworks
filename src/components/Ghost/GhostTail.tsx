import { useEffect, useRef } from "react";
import { useGhost } from "./ghostContext";
import styles from "./GhostTail.module.css";

const POINTS = 16;

export default function GhostTail() {
  const { ghostX, ghostY } = useGhost();
  const circles = useRef<SVGCircleElement[]>([]);
  const group = useRef<SVGGElement>(null);
  const points = useRef(
    Array.from({ length: POINTS }, () => ({ x: 0, y: 0 }))
  );
  const seeded = useRef(false);

  useEffect(() => {
    let raf = 0;

    const tick = () => {
      const hx = ghostX.get();
      const hy = ghostY.get();

      // Seed the whole chain on the ghost the first time it has a position.
      if (!seeded.current && (hx !== 0 || hy !== 0)) {
        points.current.forEach((p) => {
          p.x = hx;
          p.y = hy;
        });
        seeded.current = true;
      }

      // Head chases the ghost; each link chases the one ahead (springy IK).
      const head = points.current[0];
      head.x += (hx - head.x) * 0.5;
      head.y += (hy - head.y) * 0.5;
      for (let i = 1; i < POINTS; i++) {
        const lead = points.current[i - 1];
        const p = points.current[i];
        p.x += (lead.x - p.x) * 0.35;
        p.y += (lead.y - p.y) * 0.35;
      }

      for (let i = 0; i < POINTS; i++) {
        const c = circles.current[i];
        if (!c) continue;
        c.setAttribute("cx", String(points.current[i].x));
        c.setAttribute("cy", String(points.current[i].y));
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ghostX, ghostY]);

  return (
    <svg className={styles.tail} aria-hidden="true">
      <defs>
        <filter id="ghost-tail-goo">
          <feGaussianBlur in="SourceGraphic" stdDeviation="5" result="blur" />
          <feColorMatrix
            in="blur"
            mode="matrix"
            values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 16 -7"
          />
        </filter>
      </defs>
      <g
        ref={group}
        className={styles.group}
        filter="url(#ghost-tail-goo)"
      >
        {Array.from({ length: POINTS }, (_, i) => (
          <circle
            key={i}
            ref={(el) => {
              if (el) circles.current[i] = el;
            }}
            r={Math.max(1, 10 * (1 - i / POINTS))}
          />
        ))}
      </g>
    </svg>
  );
}
