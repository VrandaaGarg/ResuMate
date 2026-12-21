// src/Components/Dialog/Dialog.jsx
// Shared modal shell: portal, focus trap, Escape, scroll lock, stacking and ~160ms transitions.
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { HiXMark } from "react-icons/hi2";
import {
  getDialogStack,
  pushDialog,
  removeDialog,
  subscribeDialogs,
} from "./dialogStack";
import "./Dialog.css";

const EXIT_MS = 160;
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

const prefersReducedMotion = () =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

const focusablesIn = (node) =>
  Array.from(node.querySelectorAll(FOCUSABLE)).filter(
    (el) => el.getClientRects().length > 0
  );

const Dialog = ({
  open,
  onClose,
  busy = false,
  title,
  ariaLabel,
  description,
  icon,
  tone = "default",
  role = "dialog",
  size = "md",
  hideClose = false,
  initialFocusRef,
  onSubmit,
  footer,
  children,
}) => {
  const id = useId();
  const titleId = `${id}-title`;
  const descId = `${id}-desc`;
  const panelRef = useRef(null);
  const lastFocusRef = useRef(null);
  const returnFocusRef = useRef(null);
  const latest = useRef({ busy, onClose });

  const [mounted, setMounted] = useState(open);
  const [closing, setClosing] = useState(false);
  const [prevOpen, setPrevOpen] = useState(open);

  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setMounted(true);
      setClosing(false);
    } else if (mounted) {
      setClosing(true);
    }
  }

  const active = mounted && !closing;
  const stack = useSyncExternalStore(subscribeDialogs, getDialogStack);
  const index = stack.indexOf(id);
  const isTop = index === -1 ? active : index === stack.length - 1;
  const covered = index !== -1 && index < stack.length - 1;
  const stacked = index > 0;

  useLayoutEffect(() => {
    latest.current = { busy, onClose };
  });

  useEffect(() => {
    if (!closing) return undefined;
    const timer = setTimeout(
      () => {
        setMounted(false);
        setClosing(false);
      },
      prefersReducedMotion() ? 0 : EXIT_MS
    );
    return () => clearTimeout(timer);
  }, [closing]);

  // Register while active; remember and later restore the opener's focus.
  useLayoutEffect(() => {
    if (!active) return undefined;
    returnFocusRef.current = document.activeElement;
    pushDialog(id);
    return () => {
      removeDialog(id);
      const target = returnFocusRef.current;
      if (target?.isConnected && typeof target.focus === "function") {
        requestAnimationFrame(() => {
          if (!getDialogStack().length) target.focus({ preventScroll: true });
        });
      }
    };
  }, [active, id]);

  // Move focus in when this dialog becomes the top-most one.
  useEffect(() => {
    const panel = panelRef.current;
    if (!active || !isTop || !panel || panel.contains(document.activeElement)) {
      return;
    }
    const target =
      (lastFocusRef.current?.isConnected && !lastFocusRef.current.disabled
        ? lastFocusRef.current
        : null) ||
      initialFocusRef?.current ||
      focusablesIn(panel)[0] ||
      panel;
    target.focus({ preventScroll: true });
  }, [active, isTop, initialFocusRef]);

  useEffect(() => {
    if (!active) return undefined;
    const onKeyDown = (event) => {
      const current = getDialogStack();
      if (current[current.length - 1] !== id) return;
      if (event.key === "Escape") {
        event.preventDefault();
        if (!latest.current.busy) latest.current.onClose?.();
        return;
      }
      if (event.key !== "Tab" || !panelRef.current) return;
      const items = focusablesIn(panelRef.current);
      if (!items.length) {
        event.preventDefault();
        panelRef.current.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const inside = panelRef.current.contains(document.activeElement);
      if (event.shiftKey && (document.activeElement === first || !inside)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !inside)) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [active, id]);

  const pressStartedOnBackdrop = useRef(false);

  if (!mounted) return null;

  const requestClose = () => {
    if (!busy && onClose) onClose();
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    onSubmit?.(event);
  };

  const content = (
    <>
      {(title || icon) && (
        <header className="rm-dialog__head">
          {icon && (
            <span className={`rm-dialog__icon rm-dialog__icon--${tone}`} aria-hidden="true">
              {icon}
            </span>
          )}
          <div className="rm-dialog__titles">
            <h2 id={titleId} className="rm-dialog__title">
              {title}
            </h2>
            {description && (
              <p id={descId} className="rm-dialog__desc">
                {description}
              </p>
            )}
          </div>
          {!hideClose && onClose && (
            <button
              type="button"
              className="ws-icon-btn rm-dialog__close"
              onClick={requestClose}
              disabled={busy}
              aria-label="Close dialog"
            >
              <HiXMark size={18} aria-hidden="true" />
            </button>
          )}
        </header>
      )}
      <div className="rm-dialog__body">{children}</div>
      {footer && <footer className="rm-dialog__foot">{footer}</footer>}
    </>
  );

  return createPortal(
    <div
      className={[
        "rm-dialog",
        closing && "is-closing",
        stacked && "is-stacked",
        covered && "is-covered",
      ]
        .filter(Boolean)
        .join(" ")}
      inert={!isTop || closing ? true : undefined}
      onPointerDown={(event) => {
        pressStartedOnBackdrop.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (pressStartedOnBackdrop.current && event.target === event.currentTarget) {
          requestClose();
        }
        pressStartedOnBackdrop.current = false;
      }}
    >
      <div
        ref={panelRef}
        className={`rm-dialog__panel rm-dialog__panel--${size}`}
        role={role}
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-label={title ? undefined : ariaLabel}
        aria-describedby={description ? descId : undefined}
        aria-busy={busy || undefined}
        tabIndex={-1}
        onFocus={(event) => {
          if (event.target !== panelRef.current) lastFocusRef.current = event.target;
        }}
      >
        {onSubmit ? (
          <form className="rm-dialog__form" onSubmit={handleSubmit} noValidate>
            {content}
          </form>
        ) : (
          content
        )}
      </div>
    </div>,
    document.body
  );
};

export default Dialog;
