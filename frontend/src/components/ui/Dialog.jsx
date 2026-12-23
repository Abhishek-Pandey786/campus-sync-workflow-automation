import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const VARIANTS = {
  drawer: {
    overlay: "justify-end",
    panel: "h-full w-full max-w-lg overflow-y-auto animate-slide-in-right",
  },
  modal: {
    overlay: "items-end justify-center p-3 sm:items-center",
    panel: "max-h-full w-full max-w-lg overflow-y-auto rounded-lg animate-slide-up",
  },
};

/** Modal dialog: traps focus, closes on Escape or backdrop click, returns focus to what opened it. */
export default function Dialog({ variant = "modal", labelledBy, onClose, children }) {
  const panelRef = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const opener = document.activeElement;
    const page = document.getElementById("root");
    const overflow = document.body.style.overflow;
    page.inert = true;
    document.body.style.overflow = "hidden";
    panelRef.current.focus();

    const onKey = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close.current();
        return;
      }
      if (e.key !== "Tab") return;
      const items = [...panelRef.current.querySelectorAll(FOCUSABLE)];
      const first = items[0];
      const last = items[items.length - 1];
      const inside = items.includes(document.activeElement);
      if (e.shiftKey && (!inside || document.activeElement === first)) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && (!inside || document.activeElement === last)) {
        e.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", onKey);

    return () => {
      document.removeEventListener("keydown", onKey);
      page.inert = false;
      document.body.style.overflow = overflow;
      // If the opener has gone (e.g. filtered out after an update), fall back to the page content
      (opener?.isConnected ? opener : document.getElementById("content"))?.focus();
    };
  }, []);

  // A button that disappears after an action would drop focus outside the dialog
  useEffect(() => {
    if (document.activeElement === document.body) panelRef.current.focus();
  });

  const style = VARIANTS[variant];
  return createPortal(
    <div
      className={`ui fixed inset-0 z-50 flex bg-navy-950/60 font-body text-ink ${style.overlay}`}
      onMouseDown={(e) => e.target === e.currentTarget && close.current()}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        className={`bg-paper shadow-2xl focus-visible:!outline-none motion-reduce:animate-none ${style.panel}`}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
