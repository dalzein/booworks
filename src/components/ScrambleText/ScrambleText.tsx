import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*<>/{}";
const ROLL_MS = 45;

function randomGlyph() {
  return GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
}

export type ScrambleHandle = { run: () => void };

const ScrambleText = forwardRef<
  ScrambleHandle,
  {
    text: string;
    className?: string;
    style?: React.CSSProperties;
    /** "mount" runs once on mount, "hover" on its own pointer-enter,
     *  "manual" only when run() is called via ref. */
    scrambleOn?: "mount" | "hover" | "manual";
    /** Time to fully reveal the string, in ms. */
    duration?: number;
  }
>(function ScrambleText(
  { text, className, style, scrambleOn = "mount", duration = 700 },
  forwardedRef
) {
  const [display, setDisplay] = useState(text);
  const raf = useRef(0);
  const glyphs = useRef<string[]>([]);

  const run = useCallback(() => {
    cancelAnimationFrame(raf.current);
    const start = performance.now();
    const settle = duration * 0.3;
    const length = Math.max(1, text.length);
    let lastBucket = -1;

    const tick = () => {
      const elapsed = performance.now() - start;
      const bucket = Math.floor(elapsed / ROLL_MS);
      if (bucket !== lastBucket) {
        lastBucket = bucket;
        glyphs.current = text.split("").map(randomGlyph);
      }

      const out = text
        .split("")
        .map((char, i) => {
          if (char === " ") return " ";
          // Characters resolve left-to-right; each locks once time passes it.
          const resolveAt = (i / length) * duration + settle;
          return elapsed >= resolveAt ? char : glyphs.current[i];
        })
        .join("");

      setDisplay(out);
      if (elapsed < duration + settle) {
        raf.current = requestAnimationFrame(tick);
      } else {
        setDisplay(text);
      }
    };

    raf.current = requestAnimationFrame(tick);
  }, [text, duration]);

  useImperativeHandle(forwardedRef, () => ({ run }), [run]);

  useEffect(() => {
    if (scrambleOn === "mount") run();
    return () => cancelAnimationFrame(raf.current);
  }, [scrambleOn, run]);

  return (
    <span
      className={className}
      style={style}
      aria-label={text}
      onPointerEnter={scrambleOn === "hover" ? run : undefined}
    >
      <span aria-hidden="true">{display}</span>
    </span>
  );
});

export default ScrambleText;
