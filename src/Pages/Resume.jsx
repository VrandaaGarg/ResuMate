// src/Pages/Resume.jsx
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useBlocker, useNavigate, useOutletContext } from "react-router-dom";
import { motion as Motion, useReducedMotion } from "framer-motion";
import { HiArrowRight, HiChartBar, HiClipboardDocumentCheck, HiPencilSquare, HiSquares2X2 } from "react-icons/hi2";
import PortraitEditor from "../Components/Portrait/PortraitEditor.jsx";
import UnsavedChangesDialog from "../Components/Portrait/UnsavedChangesDialog.jsx";
import TemplateSelect from "../Components/Portrait/TemplateSelect.jsx";
import { useResumeData } from "../Contexts/ResumeDataContext";
import { templates } from "../utils/portrait.js";
import { readPreference, writePreference } from "../utils/workspacePreferences";
import showErrorToast from "../Components/showErrorToast";
import "../Components/Portrait/editor-ui.css";

// templates[0] is the original Classic design.
const FALLBACK_TEMPLATE_ID = templates[0].id;

const validTemplateId = (value) => {
  const id = (value || "").toLowerCase();
  return templates.some((t) => t.id === id) ? id : FALLBACK_TEMPLATE_ID;
};

export default function Resume() {
  const navigate = useNavigate();
  const { guardRef } = useOutletContext();
  const reduceMotion = useReducedMotion();
  const { resume } = useResumeData();

  const [templateId, setTemplateId] = useState(() => validTemplateId(readPreference("selectedTemplate")));
  const controllerRef = useRef(null);
  const [pendingAction, setPendingAction] = useState(null);
  const [guardSaving, setGuardSaving] = useState(false);
  const [editorBusy, setEditorBusy] = useState(false);

  useEffect(() => {
    writePreference("selectedTemplate", templateId);
  }, [templateId]);

  // Run `action` now, or ask first if the editor has unsaved changes. Blocked while saving/uploading.
  const guard = useCallback((action, cancel) => {
    if (controllerRef.current?.busy) {
      cancel?.();
      showErrorToast("Please wait until your changes finish saving.");
      return;
    }
    if (controllerRef.current?.dirty) setPendingAction(() => action);
    else action();
  }, []);

  const blockHistory = useCallback(({ historyAction, currentLocation, nextLocation }) => {
    if (historyAction !== "POP" || currentLocation.pathname === nextLocation.pathname) return false;
    return Boolean(controllerRef.current?.dirty || controllerRef.current?.busy);
  }, []);
  const historyBlocker = useBlocker(blockHistory);
  useEffect(() => {
    if (historyBlocker.state === "blocked") guard(historyBlocker.proceed, historyBlocker.reset);
  }, [guard, historyBlocker]);

  useLayoutEffect(() => {
    if (!guardRef) return;
    guardRef.current = guard;
    return () => { guardRef.current = null; };
  }, [guardRef, guard]);

  const selectTemplate = useCallback((id) => guard(() => setTemplateId(validTemplateId(id))), [guard]);
  const goTo = useCallback((path) => guard(() => navigate(path)), [guard, navigate]);

  const confirmSave = async () => {
    setGuardSaving(true);
    const ok = (await controllerRef.current?.save?.()) ?? true;
    setGuardSaving(false);
    if (!ok) return;
    const action = pendingAction;
    setPendingAction(null);
    action?.();
  };

  const confirmDiscard = () => {
    const action = pendingAction;
    setPendingAction(null);
    action?.();
  };

  const template = templates.find((t) => t.id === templateId);

  if (!resume?.name?.trim()) {
    return (
      <div className="ed-root ws-page">
        <div className="ws-panel mx-auto flex w-full max-w-md flex-col items-center px-6 py-10 text-center sm:px-8">
          <span aria-hidden="true" className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg border border-[#e7e3db] bg-[#f8f6f1] text-[#0f766e]">
            <HiPencilSquare />
          </span>
          <h1 className="ws-section-title">Add your details first</h1>
          <p className="ws-subtitle">
            Fill in your résumé details to start designing.
            {template && (
              <>
                {" "}Your chosen template, <span className="font-bold text-[#132326]">{template.name}</span>, will be ready.
              </>
            )}
          </p>
          <button type="button" onClick={() => navigate("/resume-form")} className="ws-btn ws-primary mt-6">
            Enter details <HiArrowRight aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="ed-root ws-page">
      <header className="ws-header relative z-30">
        <div className="min-w-0">
          <h1 className="ws-title">Résumé</h1>
          <p className="ws-subtitle">Adjust the photo, type, colour and sections. Changes preview instantly.</p>
        </div>
        <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto">
          <TemplateSelect value={templateId} onSelect={selectTemplate} disabled={editorBusy} />
          <button
            type="button"
            onClick={() => goTo("/templates")}
            disabled={editorBusy}
            title="Browse all templates"
            className="ws-btn shrink-0"
          >
            <HiSquares2X2 aria-hidden="true" />
            <span className="hidden sm:inline">Gallery</span>
            <span className="sr-only sm:hidden">Browse template gallery</span>
          </button>
        </div>
      </header>

      <Motion.div
        key={templateId}
        className="min-w-0"
        initial={reduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.18, ease: "easeOut" }}
      >
        <PortraitEditor
          key={templateId}
          templateId={templateId}
          resume={resume}
          controllerRef={controllerRef}
          onBusyChange={setEditorBusy}
          onEditDetails={() => goTo("/resume-form")}
        />
      </Motion.div>

      <nav aria-label="Next steps" className="flex flex-wrap items-center gap-x-1 gap-y-1 border-t border-[#e7e3db] pt-4">
        <span className="ed-eyebrow mr-2">Next steps</span>
        <button type="button" onClick={() => goTo("/job-fit-analyzer")} className="ws-btn ws-ghost">
          <HiChartBar aria-hidden="true" /> Analyze job fit
        </button>
        <button type="button" onClick={() => goTo("/ats-checker")} className="ws-btn ws-ghost">
          <HiClipboardDocumentCheck aria-hidden="true" /> Check ATS score
        </button>
      </nav>

      <UnsavedChangesDialog
        open={Boolean(pendingAction)}
        saving={guardSaving}
        onSave={confirmSave}
        onDiscard={confirmDiscard}
        onCancel={() => {
          historyBlocker.reset?.();
          setPendingAction(null);
        }}
      />
    </div>
  );
}
