import { useEffect, useRef } from "react";

// A card on the left on wide screens and a bottom sheet on phones.
// `contentKey` changes when the panel shows something new while open.
export function SidePanel({ open, label, contentKey, onClose, children }) {
  const panel = useRef(null);

  // Move keyboard and screen reader users into the panel, and back to where
  // they were once it closes.
  useEffect(() => {
    if (!open) return undefined;
    const cameFrom = document.activeElement;
    return () => cameFrom?.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    panel.current.scrollTop = 0;
    panel.current.focus({ preventScroll: true });
  }, [open, contentKey]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    addEventListener("keydown", onKeyDown);
    return () => removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  return (
    <section
      ref={panel}
      tabIndex={-1}
      inert={!open}
      aria-label={label}
      data-open={open}
      className="side-panel overflow-y-auto overscroll-contain border-line bg-paper outline-none"
    >
      <div className="relative p-5 sm:p-6">
        {children}
        <button
          type="button"
          onClick={onClose}
          aria-label={`Close ${label.toLowerCase()}`}
          className="absolute top-3 right-3 grid size-11 cursor-pointer place-items-center rounded-full text-muted transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-ink"
        >
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
    </section>
  );
}
