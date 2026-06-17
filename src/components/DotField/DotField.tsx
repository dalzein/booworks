import { useLayoutEffect, useRef } from "react";
import styles from "./DotField.module.css";

const COLS = 14;
const ROWS = 7;
const RADIUS = 120;
const PUSH = 26;
const REST_R = 2.5;
const PEAK_R = 6.5;

export default function DotField() {
  const svg = useRef<SVGSVGElement>(null);
  const circles = useRef<SVGCircleElement[]>([]);
  const base = useRef<{ x: number; y: number }[]>([]);
  const state = useRef<{ ox: number; oy: number; r: number }[]>([]);
  const pointer = useRef({ x: 0, y: 0, active: false });

  useLayoutEffect(() => {
    const el = svg.current;
    if (!el) return;

    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      const cw = w / COLS;
      const ch = h / ROWS;
      base.current = [];
      for (let row = 0; row < ROWS; row++) {
        for (let col = 0; col < COLS; col++) {
          base.current.push({ x: (col + 0.5) * cw, y: (row + 0.5) * ch });
        }
      }
      // Seat the circles immediately so there's no first-frame flash.
      for (let i = 0; i < circles.current.length; i++) {
        const b = base.current[i];
        const c = circles.current[i];
        if (!b || !c) continue;
        c.setAttribute("cx", String(b.x + (state.current[i]?.ox ?? 0)));
        c.setAttribute("cy", String(b.y + (state.current[i]?.oy ?? 0)));
      }
    };

    if (state.current.length === 0) {
      state.current = Array.from({ length: COLS * ROWS }, () => ({
        ox: 0,
        oy: 0,
        r: REST_R,
      }));
    }
    measure();

    const observer = new ResizeObserver(measure);
    observer.observe(el);

    const onMove = (event: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      pointer.current = {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
        active: true,
      };
    };
    const onLeave = () => {
      pointer.current.active = false;
    };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);

    let raf = 0;
    const tick = () => {
      const p = pointer.current;
      for (let i = 0; i < base.current.length; i++) {
        const b = base.current[i];
        const c = circles.current[i];
        const s = state.current[i];
        if (!b || !c || !s) continue;

        let tox = 0;
        let toy = 0;
        let tr = REST_R;
        if (p.active) {
          const dx = b.x - p.x;
          const dy = b.y - p.y;
          const dist = Math.hypot(dx, dy) || 0.0001;
          if (dist < RADIUS) {
            const f = 1 - dist / RADIUS;
            tox = (dx / dist) * PUSH * f;
            toy = (dy / dist) * PUSH * f;
            tr = REST_R + f * (PEAK_R - REST_R);
          }
        }

        s.ox += (tox - s.ox) * 0.18;
        s.oy += (toy - s.oy) * 0.18;
        s.r += (tr - s.r) * 0.18;

        c.setAttribute("cx", String(b.x + s.ox));
        c.setAttribute("cy", String(b.y + s.oy));
        c.setAttribute("r", String(s.r));
        const glow = (s.r - REST_R) / (PEAK_R - REST_R);
        c.setAttribute("opacity", String(0.22 + Math.min(1, Math.max(0, glow)) * 0.78));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <svg ref={svg} className={styles.field} aria-hidden="true">
      {Array.from({ length: COLS * ROWS }, (_, i) => (
        <circle
          key={i}
          ref={(el) => {
            if (el) circles.current[i] = el;
          }}
          className={styles.dot}
          r={REST_R}
          opacity={0.22}
        />
      ))}
    </svg>
  );
}
