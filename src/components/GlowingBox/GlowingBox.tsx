import styles from "./GlowingBox.module.css";

export default function GlowingBox({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className={styles.glowingBox}>{children}</div>;
}
