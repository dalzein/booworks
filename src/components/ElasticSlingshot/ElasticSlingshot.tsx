import { useLayoutEffect, useRef, useState } from "react";
import GhostIcon from "../svgs/GhostIcon/GhostIcon";
import { useGhost } from "../Ghost/ghostContext";
import styles from "./ElasticSlingshot.module.css";

const GHOSTS = 4;
const GRAVITY = 820;
const POWER = 10.5;
const PULL_MAX = 62;
const PROJ_R = 8;
const GHOST_R = 13;
const POP_MS = 260;
const PREVIEW_DOTS = 7;

type Target = { x: number; y: number; vx: number; vy: number; alive: boolean; pop: number };

const HITS = ["Gotcha!", "Pow!", "Bullseye!", "Boo to you too!"];

export default function ElasticSlingshot() {
  const { say } = useGhost();
  const box = useRef<HTMLDivElement>(null);
  const bandEl = useRef<SVGLineElement>(null);
  const projEl = useRef<HTMLSpanElement>(null);
  const ghostEls = useRef<HTMLSpanElement[]>([]);
  const dotEls = useRef<HTMLSpanElement[]>([]);
  const [score, setScore] = useState(0);

  const anchor = useRef({ x: 0, y: 0 });
  const proj = useRef({ x: 0, y: 0, vx: 0, vy: 0, flying: false });
  const targets = useRef<Target[]>(
    Array.from({ length: GHOSTS }, () => ({
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      alive: false,
      pop: 0,
    }))
  );
  const dragging = useRef(false);
  const lastSpoke = useRef(0);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;

    const fieldBottom = () => anchor.current.y - 24;
    const spawn = (t: Target) => {
      const w = el.clientWidth;
      const fromLeft = Math.random() < 0.5;
      t.x = fromLeft ? -24 : w + 24;
      t.y = 14 + Math.random() * Math.max(20, fieldBottom() - 30);
      t.vx = (fromLeft ? 1 : -1) * (34 + Math.random() * 46);
      t.vy = (Math.random() - 0.5) * 26;
      t.alive = true;
      t.pop = 0;
    };

    const place = () => {
      // Leave room below the anchor so a downward pull stays on screen.
      anchor.current = {
        x: el.clientWidth / 2,
        y: el.clientHeight - PULL_MAX - 18,
      };
      if (!proj.current.flying && !dragging.current) {
        proj.current.x = anchor.current.x;
        proj.current.y = anchor.current.y;
      }
    };
    place();
    targets.current.forEach((t, i) => {
      spawn(t);
      t.x = (el.clientWidth / (GHOSTS + 1)) * (i + 1);
    });

    const observer = new ResizeObserver(place);
    observer.observe(el);

    const local = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const clampPull = (px: number, py: number) => {
      let dx = px - anchor.current.x;
      let dy = py - anchor.current.y;
      const len = Math.hypot(dx, dy);
      if (len > PULL_MAX) {
        dx = (dx / len) * PULL_MAX;
        dy = (dy / len) * PULL_MAX;
      }
      proj.current.x = anchor.current.x + dx;
      proj.current.y = anchor.current.y + dy;
    };
    const onDown = (e: PointerEvent) => {
      if (proj.current.flying) return;
      dragging.current = true;
      const p = local(e);
      clampPull(p.x, p.y);
      el.setPointerCapture?.(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging.current) return;
      const p = local(e);
      clampPull(p.x, p.y);
    };
    const onUp = () => {
      if (!dragging.current) return;
      dragging.current = false;
      const dx = anchor.current.x - proj.current.x;
      const dy = anchor.current.y - proj.current.y;
      if (Math.hypot(dx, dy) < 8) {
        proj.current.x = anchor.current.x;
        proj.current.y = anchor.current.y;
        return;
      }
      proj.current.vx = dx * POWER;
      proj.current.vy = dy * POWER;
      proj.current.flying = true;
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
      const w = el.clientWidth;
      const h = el.clientHeight;
      const p = proj.current;

      if (p.flying) {
        p.vy += GRAVITY * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.y > h + 30 || p.x < -40 || p.x > w + 40) {
          p.flying = false;
          p.vx = 0;
          p.vy = 0;
          p.x = anchor.current.x;
          p.y = anchor.current.y;
        }
      }

      const bottom = fieldBottom();
      for (const t of targets.current) {
        if (t.alive) {
          t.x += t.vx * dt;
          t.y += t.vy * dt;
          if (t.y < 12 || t.y > bottom) t.vy *= -1;
          if (t.x < -36 || t.x > w + 36) spawn(t);
          if (p.flying && Math.hypot(p.x - t.x, p.y - t.y) < PROJ_R + GHOST_R) {
            t.alive = false;
            t.pop = now;
            setScore((s) => s + 1);
            if (now - lastSpoke.current > 1500) {
              lastSpoke.current = now;
              say(HITS[Math.floor(Math.random() * HITS.length)]);
            }
          }
        } else if (t.pop && now - t.pop > POP_MS) {
          spawn(t);
        }
      }

      if (bandEl.current) {
        bandEl.current.setAttribute("x1", String(anchor.current.x));
        bandEl.current.setAttribute("y1", String(anchor.current.y));
        bandEl.current.setAttribute("x2", String(p.x));
        bandEl.current.setAttribute("y2", String(p.y));
        bandEl.current.style.opacity = p.flying ? "0" : "0.7";
      }
      if (projEl.current) {
        projEl.current.style.transform = `translate(${p.x - PROJ_R}px, ${
          p.y - PROJ_R
        }px)`;
      }

      const aiming = dragging.current && !p.flying;
      let sx = p.x;
      let sy = p.y;
      const svx = (anchor.current.x - p.x) * POWER;
      let svy = (anchor.current.y - p.y) * POWER;
      for (let i = 0; i < PREVIEW_DOTS; i++) {
        const dot = dotEls.current[i];
        if (!dot) continue;
        if (!aiming) {
          dot.style.opacity = "0";
          continue;
        }
        const step = 0.05;
        sx += svx * step;
        svy += GRAVITY * step;
        sy += svy * step;
        dot.style.transform = `translate(${sx - 3}px, ${sy - 3}px)`;
        dot.style.opacity = String(0.55 * (1 - i / PREVIEW_DOTS));
      }

      for (let i = 0; i < targets.current.length; i++) {
        const t = targets.current[i];
        const g = ghostEls.current[i];
        if (!g) continue;
        let scale = 1;
        let opacity = 1;
        if (!t.alive) {
          const k = Math.min(1, (now - t.pop) / POP_MS);
          scale = 1 + k * 0.9;
          opacity = 1 - k;
        }
        g.style.transform = `translate(${t.x - 11}px, ${t.y - 11}px) scale(${scale})`;
        g.style.opacity = String(opacity);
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
  }, [say]);

  return (
    <div ref={box} className={styles.area}>
      <svg className={styles.band} aria-hidden="true">
        <line ref={bandEl} className={styles.bandLine} />
      </svg>
      {Array.from({ length: PREVIEW_DOTS }, (_, i) => (
        <span
          key={`d${i}`}
          ref={(el) => {
            if (el) dotEls.current[i] = el;
          }}
          className={styles.dot}
        />
      ))}
      {targets.current.map((_, i) => (
        <span
          key={i}
          ref={(el) => {
            if (el) ghostEls.current[i] = el;
          }}
          className={styles.target}
        >
          <GhostIcon size="1.4rem" />
        </span>
      ))}
      <span ref={projEl} className={styles.proj} />
      <span className={styles.score}>{score}</span>
    </div>
  );
}
