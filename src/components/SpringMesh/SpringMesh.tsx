import { useLayoutEffect, useRef } from "react";
import styles from "./SpringMesh.module.css";

const COLS = 9;
const ROWS = 5;
const K = 70; // pull back to rest position
const C = 140; // coupling between neighbours (how a tug propagates)
const D = 8; // damping

type Node = {
  rx: number;
  ry: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fx: number;
  fy: number;
};

const linkPairs: [number, number][] = [];
for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    const i = r * COLS + c;
    if (c < COLS - 1) linkPairs.push([i, i + 1]);
    if (r < ROWS - 1) linkPairs.push([i, i + COLS]);
  }
}

export default function SpringMesh() {
  const svg = useRef<SVGSVGElement>(null);
  const nodeEls = useRef<SVGCircleElement[]>([]);
  const lineEls = useRef<SVGLineElement[]>([]);
  const nodes = useRef<Node[]>([]);
  const drag = useRef<number | null>(null);
  const pointer = useRef({ x: 0, y: 0 });

  useLayoutEffect(() => {
    const el = svg.current;
    if (!el) return;

    const build = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      const mx = Math.min(40, w * 0.12);
      const my = Math.min(28, h * 0.14);
      const sx = (w - 2 * mx) / (COLS - 1);
      const sy = (h - 2 * my) / (ROWS - 1);
      const arr: Node[] = [];
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const rx = mx + c * sx;
          const ry = my + r * sy;
          arr.push({ rx, ry, x: rx, y: ry, vx: 0, vy: 0, fx: 0, fy: 0 });
        }
      }
      nodes.current = arr;
    };
    build();

    const observer = new ResizeObserver(build);
    observer.observe(el);

    const local = (e: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };
    const onDown = (e: PointerEvent) => {
      const p = local(e);
      let best = 0;
      let bestDist = Infinity;
      nodes.current.forEach((n, i) => {
        const d = (n.x - p.x) ** 2 + (n.y - p.y) ** 2;
        if (d < bestDist) {
          bestDist = d;
          best = i;
        }
      });
      drag.current = best;
      pointer.current = p;
      el.setPointerCapture?.(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (drag.current == null) return;
      pointer.current = local(e);
    };
    const onUp = () => {
      drag.current = null;
    };
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);

    let raf = 0;
    let last = performance.now();
    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      const ns = nodes.current;
      const steps = 2;
      const h = dt / steps;

      for (let s = 0; s < steps; s++) {
        for (let i = 0; i < ns.length; i++) {
          ns[i].fx = 0;
          ns[i].fy = 0;
        }
        // Coupling: each link shares the difference of the two ends' offsets.
        for (const [ai, bi] of linkPairs) {
          const a = ns[ai];
          const b = ns[bi];
          const fx = C * (b.x - b.rx - (a.x - a.rx));
          const fy = C * (b.y - b.ry - (a.y - a.ry));
          a.fx += fx;
          a.fy += fy;
          b.fx -= fx;
          b.fy -= fy;
        }
        for (let i = 0; i < ns.length; i++) {
          const n = ns[i];
          if (i === drag.current) {
            n.x = pointer.current.x;
            n.y = pointer.current.y;
            n.vx = 0;
            n.vy = 0;
            continue;
          }
          const fx = n.fx - K * (n.x - n.rx) - D * n.vx;
          const fy = n.fy - K * (n.y - n.ry) - D * n.vy;
          n.vx = Math.max(-2500, Math.min(2500, n.vx + fx * h));
          n.vy = Math.max(-2500, Math.min(2500, n.vy + fy * h));
          n.x += n.vx * h;
          n.y += n.vy * h;
        }
      }

      for (let i = 0; i < ns.length; i++) {
        const c = nodeEls.current[i];
        if (c) {
          c.setAttribute("cx", String(ns[i].x));
          c.setAttribute("cy", String(ns[i].y));
        }
      }
      for (let i = 0; i < linkPairs.length; i++) {
        const le = lineEls.current[i];
        if (!le) continue;
        const a = ns[linkPairs[i][0]];
        const b = ns[linkPairs[i][1]];
        le.setAttribute("x1", String(a.x));
        le.setAttribute("y1", String(a.y));
        le.setAttribute("x2", String(b.x));
        le.setAttribute("y2", String(b.y));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, []);

  return (
    <svg ref={svg} className={styles.mesh} aria-hidden="true">
      {linkPairs.map((_, i) => (
        <line
          key={`l${i}`}
          ref={(el) => {
            if (el) lineEls.current[i] = el;
          }}
          className={styles.link}
        />
      ))}
      {Array.from({ length: COLS * ROWS }, (_, i) => (
        <circle
          key={`n${i}`}
          ref={(el) => {
            if (el) nodeEls.current[i] = el;
          }}
          r={4}
          className={styles.node}
        />
      ))}
    </svg>
  );
}
