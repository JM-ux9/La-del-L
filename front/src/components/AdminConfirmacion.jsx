import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import "./AdminConfirmacion.css";

function AdminConfirmacion({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  danger = false,
  onConfirm,
  onClose,
}) {
  const dialogRef = useRef(null);
  const cancelButtonRef = useRef(null);
  const closeHandlerRef = useRef(onClose);
  closeHandlerRef.current = onClose;

  useEffect(() => {
    if (!open) return undefined;

    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    cancelButtonRef.current?.focus();

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeHandlerRef.current();
        return;
      }

      if (event.key !== "Tab") return;
      const buttons = dialogRef.current?.querySelectorAll("button:not(:disabled)");
      if (!buttons?.length) return;

      const firstButton = buttons[0];
      const lastButton = buttons[buttons.length - 1];
      if (event.shiftKey && document.activeElement === firstButton) {
        event.preventDefault();
        lastButton.focus();
      } else if (!event.shiftKey && document.activeElement === lastButton) {
        event.preventDefault();
        firstButton.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div
      className="admin-confirmacion-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        ref={dialogRef}
        className="admin-confirmacion"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="admin-confirmacion-title"
        aria-describedby="admin-confirmacion-message"
      >
        <div className="admin-confirmacion-icon" aria-hidden="true">?</div>
        <h2 className="admin-confirmacion-title" id="admin-confirmacion-title">
          {title}
        </h2>
        <p className="admin-confirmacion-message" id="admin-confirmacion-message">
          {message}
        </p>
        <div className="admin-confirmacion-actions">
          <button
            ref={cancelButtonRef}
            className="admin-confirmacion-cancel"
            type="button"
            onClick={onClose}
          >
            {cancelLabel}
          </button>
          <button
            className={`admin-confirmacion-confirm${danger ? " admin-confirmacion-danger" : ""}`}
            type="button"
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </section>
    </div>,
    document.body
  );
}

export default AdminConfirmacion;
