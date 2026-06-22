import { animate, motion, useMotionValue } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import styles from "./TargetLock.module.css";

type Contact = { cx: number; cy: number; size: number };

const COUNT = 5;
const SCAN_MS = 1500;
const EDGE = 10; // keep blips (and their corner brackets) clear of the edge
const GAP = 7; // minimum clear space between two blip edges

const reducedMotion =
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function pickOther(current: number): number {
  let next = current;
  while (next === current) next = Math.floor(Math.random() * COUNT);
  return next;
}

function clear(c: Contact, others: Contact[]): boolean {
  return others.every(
    (o) => Math.hypot(o.cx - c.cx, o.cy - c.cy) >= o.size / 2 + c.size / 2 + GAP
  );
}

// Rejection-sample a blip that fits inside the scope without touching any of
// `others`. Falls back to a last try if the scope is too crowded to place it.
function spawn(w: number, h: number, others: Contact[]): Contact {
  let candidate: Contact | null = null;
  for (let tries = 0; tries < 200; tries++) {
    const size = 13 + Math.round(Math.random() * 19);
    const r = size / 2;
    candidate = {
      cx: EDGE + r + Math.random() * Math.max(0, w - 2 * (EDGE + r)),
      cy: EDGE + r + Math.random() * Math.max(0, h - 2 * (EDGE + r)),
      size,
    };
    if (clear(candidate, others)) return candidate;
  }
  return candidate as Contact;
}

function makeField(w: number, h: number): Contact[] {
  const placed: Contact[] = [];
  for (let i = 0; i < COUNT; i++) placed.push(spawn(w, h, placed));
  return placed;
}

/**
 * A heads-up-display reticle on a radar scope. It auto-scans target to target,
 * resizing its corner brackets to frame each blip; hover (or Tab) to take the
 * lock, then click to fire: the locked blip detonates, the kill-count climbs,
 * and it respawns (never overlapping another) while the reticle springs on.
 *
 * The reticle never measures anything in JS: its position and size come purely
 * from CSS anchor positioning. React only flips which blip is the active anchor.
 */
export default function TargetLock() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [active, setActive] = useState(0);
  const [kills, setKills] = useState(0);
  const [burst, setBurst] = useState<{ key: number; index: number } | null>(null);

  const stage = useRef<HTMLDivElement>(null);
  const dims = useRef({ w: 0, h: 0 });
  const activeRef = useRef(active);
  activeRef.current = active;
  const paused = useRef(false);
  const burstKey = useRef(0);

  // Measure the scope and lay out a non-overlapping field, re-laying it out if
  // the tile is ever resized.
  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return;
    const layout = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h || (w === dims.current.w && h === dims.current.h)) return;
      dims.current = { w, h };
      setContacts(makeField(w, h));
    };
    layout();
    const observer = new ResizeObserver(layout);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // A short, bounded scale punch on each new lock. A tween (not a spring) so it
  // can't accumulate velocity and blow up when you sweep across blips quickly.
  const scale = useMotionValue(1);
  useEffect(() => {
    if (reducedMotion) return;
    const controls = animate(scale, [0.92, 1.04, 1], {
      duration: 0.32,
      ease: "easeOut",
    });
    return () => controls.stop();
  }, [active, scale]);

  // Idle scan, held while the user is aiming at a blip.
  useEffect(() => {
    const id = window.setInterval(() => {
      if (!paused.current) setActive(pickOther);
    }, SCAN_MS);
    return () => window.clearInterval(id);
  }, []);

  const fire = () => {
    if (!contacts.length) return;
    const hit = activeRef.current;
    setBurst({ key: burstKey.current++, index: hit });
    setKills((k) => k + 1);
    setActive(pickOther(hit));
    window.setTimeout(() => {
      const { w, h } = dims.current;
      setContacts((cs) =>
        cs.map((c, i) =>
          i === hit ? spawn(w, h, cs.filter((_, j) => j !== hit)) : c
        )
      );
      setBurst((b) => (b?.index === hit ? null : b));
    }, 460);
  };

  const aim = (i: number) => {
    paused.current = true;
    setActive(i);
  };
  const release = () => {
    paused.current = false;
  };

  return (
    <div
      ref={stage}
      className={styles.stage}
      data-active={active}
      data-pop={burst ? burst.index : -1}
      onPointerDown={fire}
    >
      <span className={styles.sweep} aria-hidden="true" />
      <span className={styles.score} aria-hidden="true">
        <i className={styles.scoreMark} />
        {String(kills).padStart(2, "0")}
      </span>

      {contacts.map((c, i) => (
        <button
          type="button"
          key={i}
          className={styles.contact}
          data-active={i === active}
          data-popping={burst?.index === i}
          style={{
            left: c.cx - c.size / 2,
            top: c.cy - c.size / 2,
            width: c.size,
            height: c.size,
          }}
          onPointerEnter={() => aim(i)}
          onPointerLeave={release}
          onFocus={() => aim(i)}
          onBlur={release}
          aria-label={`Fire on contact ${i + 1}`}
        />
      ))}

      {burst && (
        <span key={burst.key} className={styles.burst} aria-hidden="true">
          <span className={styles.burstRing} />
          {Array.from({ length: 6 }, (_, k) => (
            <i
              key={k}
              className={styles.shard}
              style={{ ["--a" as string]: `${k * 60}deg` } as React.CSSProperties}
            />
          ))}
        </span>
      )}

      <span key={`ping-${active}`} className={styles.ping} aria-hidden="true" />

      <motion.span className={styles.reticle} style={{ scale }} aria-hidden="true">
        <i className={`${styles.corner} ${styles.tl}`} />
        <i className={`${styles.corner} ${styles.tr}`} />
        <i className={`${styles.corner} ${styles.bl}`} />
        <i className={`${styles.corner} ${styles.br}`} />
        <i className={styles.cross} />
      </motion.span>
    </div>
  );
}
