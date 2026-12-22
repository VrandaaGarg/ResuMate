// src/Components/DeleteConfirmModal.jsx
import { useRef, useState } from "react";
import { HiDocumentText, HiExclamationTriangle, HiTrash } from "react-icons/hi2";
import Dialog from "./Dialog/Dialog";

const DeleteConfirmModal = ({
  isOpen,
  onClose,
  onConfirm,
  fileName,
  isDeleting = false,
}) => {
  const cancelRef = useRef(null);
  const confirmLockRef = useRef(false);
  const [pending, setPending] = useState(false);
  // Keep the name visible while the dialog animates out after the parent clears it.
  const [shownName, setShownName] = useState(fileName);
  if (fileName && fileName !== shownName) {
    setShownName(fileName);
  }

  const busy = isDeleting || pending;

  const handleConfirm = async () => {
    if (confirmLockRef.current || isDeleting) return;
    confirmLockRef.current = true;
    setPending(true);
    try {
      await onConfirm?.();
    } finally {
      confirmLockRef.current = false;
      setPending(false);
    }
  };

  return (
    <Dialog
      open={isOpen}
      onClose={onClose}
      busy={busy}
      role="alertdialog"
      size="sm"
      tone="danger"
      icon={<HiTrash size={18} />}
      title="Delete this resume?"
      description="The file will be removed from your uploads for good."
      initialFocusRef={cancelRef}
      footer={
        <>
          <button
            ref={cancelRef}
            type="button"
            className="ws-btn ws-ghost"
            onClick={onClose}
            disabled={busy}
          >
            Keep file
          </button>
          <button
            type="button"
            className="ws-btn ws-danger"
            onClick={handleConfirm}
            disabled={busy}
            aria-live="polite"
          >
            <HiTrash size={15} aria-hidden="true" />
            {busy ? "Deleting…" : "Delete resume"}
          </button>
        </>
      }
    >
      <div className="rm-stack">
        {shownName && (
          <div className="rm-file">
            <span className="rm-file__icon" aria-hidden="true">
              <HiDocumentText size={18} />
            </span>
            <span className="rm-file__text">
              <span className="rm-file__name" title={shownName}>
                {shownName}
              </span>
            </span>
          </div>
        )}
        <p className="rm-note">
          <HiExclamationTriangle size={14} aria-hidden="true" />
          This can&apos;t be undone.
        </p>
      </div>
    </Dialog>
  );
};

export default DeleteConfirmModal;
