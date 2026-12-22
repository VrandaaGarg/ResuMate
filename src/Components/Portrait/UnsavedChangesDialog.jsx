import { useEffect, useId, useRef } from "react";
import { HiExclamationCircle, HiTrash } from "react-icons/hi2";
import { FaFloppyDisk, FaSpinner } from "react-icons/fa6";
import "./editor-ui.css";

/** Native <dialog> modal: focus trap, Escape and backdrop come from the browser. */
export default function UnsavedChangesDialog({ open, saving, onSave, onDiscard, onCancel, portfolio = false }) {
  const ref = useRef(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={descId}
      onCancel={(e) => {
        e.preventDefault();
        if (!saving) onCancel();
      }}
      onClick={(e) => {
        if (e.target === ref.current && !saving) onCancel();
      }}
      className="ed-dialog m-auto w-[min(calc(100vw-2rem),30rem)] max-w-[calc(100vw-2rem)] rounded-xl border border-[color:var(--ws-warm-line,#e7e3db)] bg-white p-0 text-[#132326]"
    >
      <div className="flex gap-3.5 p-5 sm:p-6">
        <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-700">
          <HiExclamationCircle />
        </span>
        <div className="min-w-0">
          <h2 id={titleId} className="text-base font-bold leading-6">
            {portfolio ? "Save your portfolio changes?" : "Save your design changes?"}
          </h2>
          <p id={descId} className="mt-1 text-sm leading-[1.55] text-[#57666a]">
            {portfolio
              ? "Save changes to your private draft before leaving, or discard them. Your live site won’t change."
              : "This template has unsaved changes. Save them before you continue, or discard them."}
          </p>
        </div>
      </div>
      <div className="ed-dialog-footer border-t border-[color:var(--ws-warm-line,#e7e3db)] bg-[var(--ws-paper-sunk,#f5f3ee)] px-5 py-4 sm:px-6">
        <div className="ed-dialog-actions">
          <button type="button" onClick={onCancel} disabled={saving} className="ws-btn ws-ghost ed-dialog-dismiss">
            Keep editing
          </button>
          <button type="button" onClick={onDiscard} disabled={saving} className="ws-btn text-[#b42318] hover:text-[#912018]">
            <HiTrash aria-hidden="true" /> Discard
          </button>
          <button type="button" autoFocus onClick={onSave} disabled={saving} aria-busy={saving} className="ws-btn ws-primary">
            {saving ? <FaSpinner className="motion-safe:animate-spin" aria-hidden="true" /> : <FaFloppyDisk aria-hidden="true" />}
            {saving ? "Saving…" : "Save & continue"}
          </button>
        </div>
      </div>
    </dialog>
  );
}
