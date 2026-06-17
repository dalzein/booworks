import { animate, useMotionValue } from "motion/react";
import { useEffect, useId, useRef } from "react";
import styles from "./LiquidDistort.module.css";

export default function LiquidDistort({ text = "liquid" }: { text?: string }) {
  const displacement = useRef<SVGFEDisplacementMapElement>(null);
  // Unique per instance so a second copy (e.g. the expanded view) doesn't
  // collide on the filter id.
  const filterId = `liquid-${useId().replace(/:/g, "")}`;

  // On hover the displacement strength ramps up; the *pattern* itself is kept
  // continuously flowing by the animated turbulence below, so it never looks
  // like the same frozen warp.
  const scale = useMotionValue(0);

  useEffect(
    () =>
      scale.on("change", (value) => {
        displacement.current?.setAttribute("scale", String(value));
      }),
    [scale]
  );

  const enter = () =>
    animate(scale, 18, { type: "spring", stiffness: 120, damping: 16 });
  const leave = () =>
    animate(scale, 0, { type: "spring", stiffness: 160, damping: 24 });

  return (
    <div className={styles.wrap} onPointerEnter={enter} onPointerLeave={leave}>
      <svg className={styles.defs} aria-hidden="true">
        <filter id={filterId}>
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.018 0.024"
            numOctaves={2}
            seed={7}
            result="noise"
          >
            {/* Continuously morph the field so the ripple flows like water. */}
            <animate
              attributeName="baseFrequency"
              dur="4s"
              values="0.018 0.024; 0.026 0.014; 0.014 0.028; 0.018 0.024"
              repeatCount="indefinite"
              calcMode="spline"
              keyTimes="0; 0.33; 0.66; 1"
              keySplines="0.4 0 0.6 1; 0.4 0 0.6 1; 0.4 0 0.6 1"
            />
          </feTurbulence>
          <feDisplacementMap
            ref={displacement}
            in="SourceGraphic"
            in2="noise"
            scale="0"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </svg>

      <span className={styles.target} style={{ filter: `url(#${filterId})` }}>
        {text}
      </span>
    </div>
  );
}
