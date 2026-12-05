import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";

/*
  Modal built on the native <dialog> element.
  The browser gives us for free: focus trapping, Esc to close,
  returning focus to the button that opened it, and a ::backdrop.
  Usage: <Modal isOpen={open} onClose={() => setOpen(false)} title="...">...</Modal>
*/
function Modal({ isOpen, onClose, title, children, footer }) {
  const dialogRef = useRef(null);
  const titleId = useId();

  // Keep the real dialog in sync with the isOpen prop.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  // Fallback "click outside to close" for browsers without closedby support (Safari).
  function handleBackdropClick(event) {
    if ("closedBy" in HTMLDialogElement.prototype) return;
    if (event.target !== dialogRef.current) return;

    const rect = dialogRef.current.getBoundingClientRect();
    const clickedInside =
      event.clientX >= rect.left &&
      event.clientX <= rect.right &&
      event.clientY >= rect.top &&
      event.clientY <= rect.bottom;

    if (!clickedInside) dialogRef.current.close();
  }

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={handleBackdropClick}
      className="glass-strong m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl p-0 text-ink-900"
    >
      <header className="flex items-center justify-between border-b border-slate-200/60 px-6 py-4">
        <h1 id={titleId} className="text-base font-semibold">
          {title}
        </h1>
        <button
          type="button"
          onClick={() => dialogRef.current.close()}
          aria-label="Close"
          className="rounded-md p-1 text-ink-500 transition-colors hover:bg-slate-100 hover:text-ink-900"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </header>

      <div className="px-6 py-5">{children}</div>

      {footer && (
        <footer className="flex justify-end gap-2 border-t border-slate-200/60 px-6 py-4">
          {footer}
        </footer>
      )}
    </dialog>
  );
}

export default Modal;
