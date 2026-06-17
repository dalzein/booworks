import styles from "./SegmentedControl.module.css";

export default function SegmentedControl({
  options,
  value,
  onChange,
  className,
}: {
  options: string[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  const selectedIndex = options.indexOf(value);

  return (
    <div
      className={`${styles.seg} ${className ?? ""}`}
      data-selected={selectedIndex}
      role="tablist"
    >
      {/* Sits behind the chips; anchor positioning slides it to the selected
          chip at rest and the hovered chip on hover — no JS measuring. */}
      <span className={styles.bubble} aria-hidden="true" />
      {options.map((option) => (
        <button
          key={option}
          type="button"
          role="tab"
          aria-selected={option === value}
          data-active={option === value}
          className={styles.chip}
          onClick={() => onChange(option)}
        >
          {option}
        </button>
      ))}
    </div>
  );
}
