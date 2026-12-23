import { useEffect, useRef, useState } from "react";

// Full class names, so Tailwind keeps their styles in the build
const DIRECTION = { top: "", left: "reveal-left", right: "reveal-right" };

/** Fades its content in from the top or a side the first time it scrolls into view. */
export default function Reveal({ from = "top", delay = 0, className = "", children }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(() => !("IntersectionObserver" in window));

  useEffect(() => {
    if (visible) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && setVisible(true),
      { threshold: 0.15 },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [visible]);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      // Content reached by keyboard must never stay hidden
      onFocus={() => setVisible(true)}
      className={`reveal ${DIRECTION[from]} ${visible ? "is-visible" : ""} ${className}`}
    >
      {children}
    </div>
  );
}
