import GhostIcon from "../svgs/GhostIcon/GhostIcon";
import styles from "./Header.module.css";

export default function Header() {
  return (
    <header className={styles.header}>
      <div className={styles.logo}>
        <GhostIcon size="2rem" />
        <h1>
          <span className={styles.mark}>boo</span>
          <span className={styles.suffix}>works</span>
        </h1>
      </div>
    </header>
  );
}
