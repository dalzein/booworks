import { useRef } from "react";
import { useMotionValueEvent } from "motion/react";
import { useGhost } from "../Ghost/ghostContext";
import styles from "./GitHubLink.module.css";

const REPO_URL = "https://github.com/dalzein/booworks";

// Lines the ghost throws out when it drifts past its own source link.
const LINES = [
  "that's where I live",
  "my source is in there",
  "peek at my guts?",
  "wanna see how I'm made?",
  "all my secrets, right there",
  "go on, read my source",
  "that's my little home",
];

// Ghost has to get this close (px) before it pipes up, then has to wander
// back out past the exit ring before it can speak again — so one line per
// approach, not a stream.
const ENTER_RADIUS = 130;
const EXIT_RADIUS = 200;

export default function GitHubLink() {
  const { say, ghostX, ghostY } = useGhost();
  const ref = useRef<HTMLAnchorElement>(null);
  const armed = useRef(true);
  const lastLine = useRef(-1);

  useMotionValueEvent(ghostY, "change", () => {
    const el = ref.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const dx = ghostX.get() - (rect.left + rect.width / 2);
    const dy = ghostY.get() - (rect.top + rect.height / 2);
    const dist = Math.hypot(dx, dy);

    if (dist < ENTER_RADIUS && armed.current) {
      armed.current = false;
      // Pick a line, never the same one twice in a row.
      let i = Math.floor(Math.random() * LINES.length);
      if (i === lastLine.current) i = (i + 1) % LINES.length;
      lastLine.current = i;
      say(LINES[i]);
    } else if (dist > EXIT_RADIUS) {
      armed.current = true;
    }
  });

  return (
    <a
      ref={ref}
      className={styles.link}
      href={REPO_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="View source on GitHub"
    >
      <svg viewBox="0 0 16 16" width="22" height="22" aria-hidden="true">
        <path
          fill="currentColor"
          d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0016 8c0-4.42-3.58-8-8-8z"
        />
      </svg>
    </a>
  );
}
