import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { AnimatePresence, cubicBezier, motion } from "motion/react";
import { useGhost } from "../Ghost/ghostContext";
import ScrambleText, { type ScrambleHandle } from "../ScrambleText/ScrambleText";
import SegmentedControl from "../SegmentedControl/SegmentedControl";
import MagneticButton from "../MagneticButton/MagneticButton";
import ElasticToggle from "../ElasticToggle/ElasticToggle";
import SpringDraggable from "../SpringDraggable/SpringDraggable";
import TiltCard from "../TiltCard/TiltCard";
import GooeyBlobs from "../GooeyBlobs/GooeyBlobs";
import LiquidDistort from "../LiquidDistort/LiquidDistort";
import DotField from "../DotField/DotField";
import NumberScrubber from "../NumberScrubber/NumberScrubber";
import SpringMesh from "../SpringMesh/SpringMesh";
import ElasticSlingshot from "../ElasticSlingshot/ElasticSlingshot";
import styles from "./Lab.module.css";

const ease = cubicBezier(0.22, 1, 0.36, 1);

const LINES: Record<string, string[]> = {
  magnetic: ["Ooh, magnetic!", "I feel the pull.", "Come here, you.", "Boop.", "Resistance is futile.", "Snappy little thing.", "Can't... let... go."],
  toggle: ["Flip flop.", "On! ...or off?", "Squish.", "Click-clack.", "Wibble wobble.", "Toggle me timbers.", "Goo goo ga ga."],
  drag: ["Wheee!", "Fling me!", "Catch!", "Round and round.", "Throw it harder!", "Weeee, physics!", "Whoosh."],
  tilt: ["Shiny!", "Ooh, sparkly.", "Tilt-a-whirl.", "Look at those colours.", "Holographic, baby.", "So glossy.", "Dazzling."],
  gooey: ["Squish squish.", "Gloop.", "Blobby!", "Merge them!", "Goo goo.", "Sticky business.", "Two become one."],
  liquid: ["Wavy.", "Stir it up.", "Ripple ripple.", "Make a splash.", "Liquid letters!", "Wooshy.", "Getting drippy."],
  dotfield: ["Whoa, force!", "Part the dots.", "Push and pull.", "Ripples everywhere.", "Feel the field.", "Wibble wobble.", "Magnetic vibes."],
  scrubber: ["Tick tick tick.", "Numbers go brrr.", "Roll 'em!", "Up and down.", "Spin the dials.", "Counting...", "Higher! Lower!"],
  mesh: ["Boing!", "Stretchy!", "Twang!", "Pull it!", "Trampoline time.", "Wobble net.", "Springy!"],
  slingshot: ["Take aim...", "Steady...", "Pull baaack.", "Let it rip!", "Ready, aim...", "Get 'em!", "Fire when ready."],
  filter: ["Sorting the toys.", "Good choice.", "Ooh, this lot.", "Filtering!", "Nice picks.", "Let's see these."],
};

/** Run a state change as a View Transition when the browser supports it. */
function startViewTransition(update: () => void) {
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => { finished: Promise<void> };
  };
  if (doc.startViewTransition) {
    return doc.startViewTransition(() => flushSync(update));
  }
  update();
  return null;
}

function Cell({
  id,
  label,
  isExpanding,
  onExpand,
  onChatter,
  children,
}: {
  id: string;
  label: string;
  isExpanding: boolean;
  onExpand: (id: string) => void;
  onChatter: (id: string) => void;
  children: React.ReactNode;
}) {
  const scramble = useRef<ScrambleHandle>(null);
  const moveAccum = useRef(0);
  const lastPt = useRef<{ x: number; y: number } | null>(null);

  return (
    <motion.div
      layout
      className={styles.cell}
      // Only the expanding tile is named, so the morphing card paints above
      // the others. Its label shares a name with the detail title so the
      // heading glides into place as its own group instead of cross-fading.
      style={{ viewTransitionName: isExpanding ? "lab-expand" : "none" }}
      onPointerEnter={() => {
        scramble.current?.run();
        moveAccum.current = 0;
        lastPt.current = null;
      }}
      onPointerDown={() => onChatter(id)}
      onPointerMove={(e) => {
        const p = lastPt.current;
        if (p) moveAccum.current += Math.hypot(e.clientX - p.x, e.clientY - p.y);
        lastPt.current = { x: e.clientX, y: e.clientY };
        if (moveAccum.current > 90) {
          moveAccum.current = 0;
          onChatter(id);
        }
      }}
      onPointerLeave={() => {
        lastPt.current = null;
      }}
      initial={{ opacity: 0, scale: 0.9, filter: "blur(4px)" }}
      animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
      exit={{ opacity: 0, scale: 0.9, filter: "blur(4px)" }}
      transition={{ duration: 0.32, ease }}
    >
      <div className={styles.cellHead}>
        <ScrambleText
          ref={scramble}
          text={label}
          scrambleOn="manual"
          className={styles.cellLabel}
          style={{ viewTransitionName: isExpanding ? "lab-title" : "none" }}
        />
        <button
          type="button"
          className={styles.expand}
          aria-label={`Expand ${label}`}
          onClick={() => onExpand(id)}
        >
          ⤢
        </button>
      </div>
      <div className={styles.cellBody}>{children}</div>
    </motion.div>
  );
}

export default function Lab() {
  const { say } = useGhost();
  const [filter, setFilter] = useState("All");
  const [active, setActive] = useState<string | null>(null);
  const [expanding, setExpanding] = useState<string | null>(null);

  // Throttle the ghost's chatter: a global gap, plus a longer per-source gap so
  // any one tile doesn't repeat too quickly.
  const lastChatter = useRef<{ global: number; perId: Record<string, number> }>({
    global: 0,
    perId: {},
  });
  const chatter = useCallback(
    (id: string) => {
      const pool = LINES[id];
      if (!pool) return;
      const now = performance.now();
      const c = lastChatter.current;
      if (now - c.global < 1600) return;
      if (now - (c.perId[id] ?? 0) < 5000) return;
      c.global = now;
      c.perId[id] = now;
      say(pool[Math.floor(Math.random() * pool.length)]);
    },
    [say]
  );

  const items = useMemo(
    () => [
      {
        id: "magnetic",
        label: "MAGNETIC",
        category: "Pointer",
        desc: "A button with a gravitational field — it leans toward your cursor before you reach it, the label drifting further for depth.",
        node: <MagneticButton>Press me</MagneticButton>,
      },
      {
        id: "toggle",
        label: "ELASTIC TOGGLE",
        category: "Inputs",
        desc: "A switch whose thumb goes liquid mid-slide, stretching with its own velocity before it settles.",
        node: <ElasticToggle />,
      },
      {
        id: "drag",
        label: "SPRING DRAG",
        category: "Physics",
        desc: "Fling it across a near-frictionless box. It ricochets off every wall, squashing with a soft jelly wobble and a shock-ring on each hit, slowly bleeding speed until it coasts to rest.",
        node: <SpringDraggable />,
      },
      {
        id: "tilt",
        label: "HOLO CARD",
        category: "Pointer",
        desc: "A holographic foil card — a rainbow sheen and glitter that track the light as you tilt it in 3D.",
        node: <TiltCard />,
      },
      {
        id: "gooey",
        label: "GOOEY MERGE",
        category: "Physics",
        desc: "Metaballs via an SVG goo filter — drag one blob into the other and they fuse with a liquid bridge.",
        node: <GooeyBlobs />,
      },
      {
        id: "liquid",
        label: "LIQUID TEXT",
        category: "Pointer",
        desc: "Text pushed through animated SVG turbulence — crisp at rest, rippling like water when you point at it.",
        node: <LiquidDistort />,
      },
      {
        id: "dotfield",
        label: "FORCE FIELD",
        category: "Generative",
        desc: "A field of dots that flee and swell around your cursor, easing back to rest in its wake.",
        node: <DotField />,
      },
      {
        id: "scrubber",
        label: "ODOMETER",
        category: "Inputs",
        desc: "Drag left or right to scrub the counter — the digits roll like a trip meter, up and down.",
        node: <NumberScrubber />,
      },
      {
        id: "mesh",
        label: "SPRING MESH",
        category: "Physics",
        desc: "Grab any node and pull — the whole elastic net stretches, ripples, and wobbles back to rest.",
        node: <SpringMesh />,
      },
      {
        id: "slingshot",
        label: "SLINGSHOT",
        category: "Physics",
        desc: "Pull back the pouch and release to fire a projectile on an arc — pop the ghosts drifting past for points.",
        node: <ElasticSlingshot />,
      },
    ],
    []
  );

  const categories = useMemo(
    () => ["All", ...Array.from(new Set(items.map((item) => item.category)))],
    [items]
  );

  const visible = items.filter(
    (item) => filter === "All" || item.category === filter
  );
  const activeItem = items.find((item) => item.id === active) ?? null;

  const handleFilter = (next: string) => {
    setFilter(next);
    chatter("filter");
  };

  const open = (id: string) => {
    // Commit the shared name onto the tile first, so the *old* snapshot has it.
    flushSync(() => setExpanding(id));
    startViewTransition(() => setActive(id));
  };

  const close = () => {
    const transition = startViewTransition(() => setActive(null));
    // Keep the name on the tile through the morph-back, then release it.
    if (transition?.finished) {
      transition.finished.finally(() => setExpanding(null));
    } else {
      setExpanding(null);
    }
  };

  useEffect(() => {
    if (!active) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active]);

  return (
    <section className={styles.lab}>
      <SegmentedControl
        options={categories}
        value={filter}
        onChange={handleFilter}
      />
      <motion.div className={styles.grid} layout>
        <AnimatePresence mode="popLayout">
          {visible.map((item) => (
            <Cell
              key={item.id}
              id={item.id}
              label={item.label}
              isExpanding={expanding === item.id && active === null}
              onExpand={open}
              onChatter={chatter}
            >
              {item.node}
            </Cell>
          ))}
        </AnimatePresence>
      </motion.div>

      {activeItem && (
        <div className={styles.overlay} role="dialog" aria-modal="true">
          <div className={styles.backdrop} onClick={close} />
          <div className={styles.detail} style={{ viewTransitionName: "lab-expand" }}>
            <div className={styles.detailHead}>
              <h2
                className={styles.detailTitle}
                style={{ viewTransitionName: "lab-title" }}
              >
                {activeItem.label}
              </h2>
              <button
                type="button"
                className={styles.close}
                aria-label="Close"
                onClick={close}
              >
                ✕
              </button>
            </div>
            <div className={styles.detailBody}>{activeItem.node}</div>
            <p className={styles.detailDesc}>{activeItem.desc}</p>
          </div>
        </div>
      )}
    </section>
  );
}
