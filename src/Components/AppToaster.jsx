import { useRef } from "react";
import { Toaster, resolveValue, toast } from "react-hot-toast";
import { HiCheckCircle, HiExclamationCircle, HiInformationCircle, HiXMark } from "react-icons/hi2";
import PenDocument from "./Loaders/PenDocument";
import { toastOptions } from "./toastSurface";
import "./AppToaster.css";

const ICONS = {
  success: <HiCheckCircle aria-hidden="true" focusable="false" />,
  error: <HiExclamationCircle aria-hidden="true" focusable="false" />,
  info: <HiInformationCircle aria-hidden="true" focusable="false" />,
  loading: <PenDocument />,
};

// Re-issuing the same id updates the card in place; it restarts the timer from now with the given duration.
const REISSUE = { success: toast.success, error: toast.error, blank: toast };

function ToastCard({ t }) {
  const heldMs = useRef(null); // Time left when the close button took keyboard focus.
  const message = resolveValue(t.message, t);
  if (t.type === "custom") return <div {...t.ariaProps}>{message}</div>;

  const hold = (event) => {
    const reissue = REISSUE[t.type];
    if (!reissue || !t.visible || heldMs.current !== null || !Number.isFinite(t.duration)) return;
    if (!event.currentTarget.matches(":focus-visible")) return; // Mouse focus is covered by hover pause.
    heldMs.current = Math.max(1, t.duration + t.pauseDuration - (Date.now() - t.createdAt));
    reissue(t.message, { id: t.id, duration: Infinity, ariaProps: t.ariaProps });
  };

  const resume = () => {
    const remaining = heldMs.current;
    heldMs.current = null;
    // A dismissed card must stay dismissed; re-issuing would set visible back to true.
    // While hovered, react-hot-toast keeps the resumed timer paused until the pointer leaves.
    if (remaining === null || !t.visible) return;
    REISSUE[t.type]?.(t.message, { id: t.id, duration: remaining, ariaProps: t.ariaProps });
  };

  const tone = t.type === "blank" ? "info" : t.type;
  // Default ariaProps are set per toast, so errors are promoted here rather than via toastOptions.
  const live = t.type === "error" ? { role: "alert", "aria-live": "assertive" } : t.ariaProps;

  return (
    // inert keeps a dismissed card out of the tab order while it fades out.
    <div className="rt-toast" data-tone={tone} data-state={t.visible ? "open" : "closed"} inert={!t.visible}>
      <span className="rt-toast__icon" aria-hidden="true">
        {t.icon ?? ICONS[tone]}
      </span>
      <div className="rt-toast__msg" {...live} aria-atomic="true">
        {message}
      </div>
      {t.type !== "loading" && (
        <button
          type="button"
          className="rt-toast__close"
          aria-label="Dismiss notification"
          onFocus={hold}
          onBlur={resume}
          onClick={() => {
            heldMs.current = null;
            toast.dismiss(t.id);
          }}
        >
          <HiXMark aria-hidden="true" focusable="false" />
        </button>
      )}
    </div>
  );
}

/** One toaster and one card renderer for every page; helpers only pick the toast type. */
export default function AppToaster() {
  return (
    <Toaster
      position="top-right"
      gutter={10}
      containerStyle={{
        top: "max(16px, env(safe-area-inset-top))",
        right: "max(16px, env(safe-area-inset-right))",
        left: "max(16px, env(safe-area-inset-left))",
      }}
      toastOptions={toastOptions}
    >
      {(t) => <ToastCard t={t} />}
    </Toaster>
  );
}
