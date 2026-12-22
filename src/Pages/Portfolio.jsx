// src/Pages/Portfolio.jsx
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  HiMiniAdjustmentsHorizontal,
  HiMiniArrowPath,
  HiMiniArrowRight,
  HiMiniArrowUturnLeft,
  HiMiniArrowsPointingIn,
  HiMiniArrowsPointingOut,
  HiMiniCheck,
  HiMiniCloudArrowUp,
  HiMiniComputerDesktop,
  HiMiniDevicePhoneMobile,
  HiMiniDeviceTablet,
  HiMiniExclamationCircle,
  HiMiniExclamationTriangle,
  HiMiniEye,
  HiMiniGlobeAlt,
  HiMiniLockClosed,
  HiMiniPencilSquare,
  HiMiniXMark,
} from "react-icons/hi2";
import { usePortfolioDraft } from "../hooks/usePortfolioDraft";
import useWorkspaceLoading from "../hooks/useWorkspaceLoading";
import PageLoader from "../Components/Loaders/PageLoader";
import Canvas from "../Components/Portfolio/Canvas";
import PortfolioEditor from "../Components/Portfolio/PortfolioEditor";
import PublishDialog from "../Components/Portfolio/PublishDialog";
import UnsavedChangesDialog from "../Components/Portrait/UnsavedChangesDialog";
import { useCanvasTheme } from "../hooks/useCanvasTheme";
import "./portfolio.css";

// Real CSS viewport sizes, so Canvas container queries, sticky parts and jump links behave as on that device.
const DEVICES = [
  { id: "desktop", label: "Desktop", width: 1280, height: 800, icon: HiMiniComputerDesktop },
  { id: "tablet", label: "Tablet", width: 768, height: 1024, icon: HiMiniDeviceTablet },
  { id: "mobile", label: "Mobile", width: 390, height: 844, icon: HiMiniDevicePhoneMobile },
];
const MIN_SCREEN = 420;

const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

// Start on the device closest to the screen the user is holding.
const initialDevice = () => {
  if (!window.matchMedia) return "desktop";
  if (window.matchMedia("(max-width: 599px)").matches) return "mobile";
  if (window.matchMedia("(max-width: 1023px)").matches) return "tablet";
  return "desktop";
};

const scrollRatio = (el) => (el ? el.scrollTop / Math.max(1, el.scrollHeight - el.clientHeight) : 0);
const applyRatio = (el, ratio) => {
  if (el) el.scrollTop = ratio * (el.scrollHeight - el.clientHeight);
};

// Editor sits beside the preview from this width (matches portfolio.css); below it, the toggle swaps views.
const SPLIT_QUERY = "(min-width: 1024px)";
const EDITOR_WIDTH = 335;
const isSplit = () => window.matchMedia?.(SPLIT_QUERY).matches ?? true;

// One status for the header pill, fullscreen bar and announcements.
function statusOf(draft, dirty, busy) {
  const live = Boolean(draft?.publication);
  const outdated = live && (dirty || draft.publication.revision !== draft.revision);
  if (busy === "save") return { tone: live ? "live" : "idle", live, label: live ? "Live" : "Private draft", detail: "" };
  if (busy === "publish") return { tone: "busy", live, label: live ? "Updating live site…" : "Publishing…", detail: "" };
  if (busy === "unpublish") return { tone: "busy", live, label: "Unpublishing…", detail: "" };
  if (live && dirty) return { tone: "warn", live, label: "Unsaved changes", detail: "Live site is out of date" };
  if (live && outdated) return { tone: "pending", live, label: "Live", detail: "Saved changes not published" };
  if (live) return { tone: "live", live, label: "Live", detail: "Up to date" };
  if (dirty) return { tone: "warn", live, label: "Unsaved changes", detail: "Private" };
  return { tone: "idle", live, label: "Private draft", detail: "All changes saved" };
}

export default function Portfolio() {
  const {
    draft,
    preview,
    source,
    loading,
    creating,
    error,
    retry,
    create,
    canCreate,
    change,
    dirty,
    busy,
    save,
    discard,
    publish,
    unpublish,
    problem,
    clearProblem,
    guardDialog,
  } = usePortfolioDraft();
  const [publishOpen, setPublishOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const publishBtnRef = useRef(null);
  const discardBtnRef = useRef(null);
  const waiting = useWorkspaceLoading(loading);
  if (waiting) return null;

  const status = draft ? statusOf(draft, dirty, busy) : null;
  const live = Boolean(draft?.publication);
  const outdated = live && (dirty || draft.publication.revision !== draft.revision);
  const conflict = /another tab/i.test(problem || "");

  let body;
  if (loading) {
    body = <PageLoader fullScreen={false} label="Loading your portfolio…" />;
  } else if (error && !draft) {
    body = (
      <div role="alert" className="pf-panel pf-state pf-enter">
        <span className="pf-state-icon" aria-hidden="true">
          <HiMiniExclamationCircle />
        </span>
        <h2 className="pf-state-title">Portfolio unavailable</h2>
        <p className="pf-state-text">{error}</p>
        <button type="button" className="ws-btn ws-primary pf-btn" onClick={retry}>
          <HiMiniArrowPath aria-hidden="true" />
          Try again
        </button>
      </div>
    );
  } else if (draft && preview) {
    body = (
      <PreviewStudio
        preview={preview}
        draft={draft}
        onChange={change}
        busy={busy}
        dirty={dirty}
        status={status}
        onSave={save}
        onDiscard={() => setDiscardOpen(true)}
      />
    );
  } else {
    body = (
      <Onboarding canCreate={canCreate} creating={creating} onCreate={create} onCheckAgain={retry} source={source} />
    );
  }

  return (
    <div className="ws-page pf">
      <header className="pf-head">
        <div className="pf-head-copy">
          <h1 className="pf-title">Portfolio</h1>
          <p className="pf-subtitle">
            {draft
              ? "Edit your portfolio without changing your résumé."
              : "A one-page website built from your résumé."}
          </p>
        </div>
        {draft && preview && (
          <div className="pf-head-actions" aria-busy={Boolean(busy) || undefined}>
            <StatusPill status={status} />
            <div className="pf-head-buttons">
              {dirty && (
                <button
                  ref={discardBtnRef}
                  type="button"
                  className="ws-btn ws-ghost pf-btn pf-discard"
                  onClick={() => setDiscardOpen(true)}
                  disabled={Boolean(busy)}
                >
                  <HiMiniArrowUturnLeft aria-hidden="true" />
                  Discard
                </button>
              )}
              {(dirty || busy === "save") && (
                <button
                  type="button"
                  className="ws-btn ws-primary pf-btn pf-save"
                  onClick={() => save()}
                  disabled={Boolean(busy)}
                  aria-keyshortcuts="Control+S Meta+S"
                  title="Save changes (Ctrl+S)"
                >
                  {busy === "save" ? (
                    <span className="pf-spinner" aria-hidden="true" />
                  ) : (
                    <HiMiniCheck aria-hidden="true" />
                  )}
                  {busy === "save" ? "Saving…" : "Save changes"}
                </button>
              )}
              <button
                ref={publishBtnRef}
                type="button"
                className={`ws-btn pf-btn pf-publish${!dirty && (!live || outdated) ? " ws-primary" : ""}`}
                onClick={() => {
                  clearProblem();
                  setPublishOpen(true);
                }}
                disabled={Boolean(busy)}
                aria-haspopup="dialog"
              >
                <HiMiniGlobeAlt aria-hidden="true" />
                {live ? "Manage publishing" : "Publish"}
                {live && outdated && <span className="pf-publish-dot" aria-label="(update available)" role="img" />}
              </button>
            </div>
          </div>
        )}
      </header>

      {draft && problem && !publishOpen && !discardOpen && (
        <div className="pf-problem pf-enter" role="alert">
          <HiMiniExclamationTriangle aria-hidden="true" className="pf-problem-icon" />
          <p className="pf-problem-text">{problem}</p>
          <div className="pf-problem-actions">
            {conflict && (
              <button
                type="button"
                className="ws-btn pf-btn pf-problem-reload"
                onClick={retry}
                disabled={Boolean(busy)}
              >
                <HiMiniArrowPath aria-hidden="true" />
                Reload latest
                <span className="pf-problem-warn">discards your edits</span>
              </button>
            )}
            <button type="button" className="pf-problem-x" onClick={clearProblem} aria-label="Dismiss message">
              <HiMiniXMark aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {body}

      {publishOpen && draft && (
        <PublishDialog
          draft={draft}
          name={preview?.content?.name}
          dirty={dirty}
          busy={busy}
          problem={problem}
          clearProblem={clearProblem}
          onPublish={publish}
          onUnpublish={unpublish}
          onClose={() => {
            // Keep any problem so the header banner (and its Reload latest action) takes over after closing.
            setPublishOpen(false);
            requestAnimationFrame(() => publishBtnRef.current?.focus({ preventScroll: true }));
          }}
        />
      )}
      {discardOpen && draft && (
        <DiscardDialog
          busy={busy}
          problem={problem}
          live={live}
          onConfirm={discard}
          onClose={(done) => {
            setDiscardOpen(false);
            // After a discard the Discard button is gone, so land on Publish instead.
            const target = done ? publishBtnRef : discardBtnRef;
            requestAnimationFrame(() => target.current?.focus({ preventScroll: true }));
          }}
        />
      )}
      <UnsavedChangesDialog {...guardDialog} portfolio />
    </div>
  );
}

function StatusPill({ status }) {
  const Icon = status.live ? HiMiniGlobeAlt : HiMiniLockClosed;
  return (
    <p className="pf-status" data-tone={status.tone} role="status">
      {status.tone === "busy" ? (
        <span className="pf-status-spin" aria-hidden="true" />
      ) : status.tone === "warn" || status.tone === "pending" ? (
        <span className="pf-status-dot" aria-hidden="true" />
      ) : (
        <Icon aria-hidden="true" />
      )}
      <span className="pf-status-label">{status.label}</span>
      {status.detail && <span className="pf-status-detail">{status.detail}</span>}
    </p>
  );
}

/* ───────── Discard confirmation (native modal) ───────── */

function DiscardDialog({ busy, problem, live, onConfirm, onClose }) {
  const ref = useRef(null);
  const doneRef = useRef(false);
  const locked = Boolean(busy);

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const confirm = async () => {
    if (locked) return;
    const ok = await onConfirm();
    if (ok) {
      doneRef.current = true;
      ref.current?.close();
    }
  };

  return (
    <dialog
      ref={ref}
      className="pf-confirm"
      aria-labelledby="pf-discard-title"
      aria-describedby="pf-discard-desc"
      onCancel={(e) => {
        if (locked) e.preventDefault();
      }}
      onClose={() => onClose(doneRef.current)}
      onClick={(e) => {
        if (e.target === ref.current && !locked) ref.current.close();
      }}
    >
      <h2 className="pf-confirm-title" id="pf-discard-title">
        Discard unsaved changes?
      </h2>
      <p className="pf-confirm-text" id="pf-discard-desc">
        Your portfolio goes back to its last saved version.{" "}
        {live ? "Your live site isn’t affected." : "This can’t be undone."}
      </p>
      {problem && (
        <p className="pf-confirm-problem" role="alert">
          {problem}
        </p>
      )}
      <div className="pf-confirm-foot">
        <button type="button" className="ws-btn ws-ghost pf-btn" onClick={() => ref.current?.close()} disabled={locked} autoFocus>
          Keep editing
        </button>
        <button type="button" className="ws-btn ws-danger pf-btn" onClick={confirm} disabled={locked}>
          Discard changes
        </button>
      </div>
    </dialog>
  );
}

/* ───────── First visit ───────── */

function Onboarding({ canCreate, creating, onCreate, onCheckAgain, source }) {
  const name = (canCreate && source?.name?.trim()) || "";
  const role = (canCreate && source?.professionalTitle?.trim()) || "";

  return (
    <section className="pf-panel pf-intro pf-enter" aria-labelledby="pf-intro-title" aria-busy={creating || undefined}>
      <div className="pf-intro-copy">
        <p className="pf-eyebrow">{canCreate ? "Ready to create" : "Résumé needed"}</p>
        <h2 className="pf-intro-title" id="pf-intro-title">
          {canCreate ? "Turn your résumé into a website" : "Start with your résumé"}
        </h2>
        <p className="pf-lede">
          {canCreate
            ? "Your saved résumé is laid out as a clean one-page site that reads well on any screen. Empty sections are left out."
            : "Your portfolio is built from your saved résumé. Write one or import a file, then come back to create it."}
        </p>

        <div className="pf-actions">
          {canCreate ? (
            <button
              type="button"
              className="ws-btn ws-primary pf-btn pf-create"
              onClick={onCreate}
              disabled={creating}
              aria-describedby="pf-privacy"
            >
              {creating ? <span className="pf-spinner" aria-hidden="true" /> : null}
              {creating ? "Creating draft…" : "Create portfolio"}
              {!creating && <HiMiniArrowRight aria-hidden="true" className="pf-create-arrow" />}
            </button>
          ) : (
            <>
              <Link to="/resume-form" className="ws-btn ws-primary pf-btn">
                <HiMiniPencilSquare aria-hidden="true" />
                Write résumé
              </Link>
              <Link to="/dashboard" state={{ openUpload: true }} className="ws-btn pf-btn">
                <HiMiniCloudArrowUp aria-hidden="true" />
                Import a file
              </Link>
              <button
                type="button"
                className="ws-btn ws-ghost pf-btn"
                onClick={onCheckAgain}
                aria-describedby="pf-check-hint"
              >
                <HiMiniArrowPath aria-hidden="true" />
                Check again
              </button>
            </>
          )}
        </div>
        {!canCreate && (
          <p className="pf-hint" id="pf-check-hint">
            Saved your résumé in another tab? Check again to pick it up.
          </p>
        )}
        <p className="sr-only" role="status">
          {creating ? "Creating your portfolio draft" : ""}
        </p>

        <p className="pf-privacy" id="pf-privacy">
          <HiMiniLockClosed aria-hidden="true" />
          <span>
            <strong>Private by default.</strong> Creating saves a snapshot of your résumé as a draft. Only you can see
            this draft until you publish it.
          </span>
        </p>
      </div>

      <Miniature name={name} role={role} />
    </section>
  );
}

// Decorative fine-line construction drawing, echoing the Canvas hero.
const Sketch = ({ className }) => (
  <svg className={className} viewBox="0 0 120 120" fill="none" aria-hidden="true">
    <circle cx="60" cy="60" r="44" />
    <circle cx="60" cy="60" r="22" />
    <path d="M16 60h88M60 16v88M29 29l62 62" />
    <rect x="38" y="38" width="44" height="44" transform="rotate(45 60 60)" />
    <circle className="pf-sketch-dot" cx="91" cy="91" r="2.5" />
  </svg>
);

function Miniature({ name, role }) {
  const display = name || "Your Name";
  const initials =
    display
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase() || "YN";

  return (
    <div className="pf-mini" aria-hidden="true">
      <div className="pf-mini-page">
        <div className="pf-mini-nav">
          <b>{initials}</b>
          <span />
          <span />
          <span />
        </div>
        <div className="pf-mini-hero">
          <div className="pf-mini-hero-text">
            <strong className="pf-mini-name">{display}</strong>
            <em className="pf-mini-role">{role || "Your title"}</em>
            <i style={{ width: "92%" }} />
            <i style={{ width: "70%" }} />
          </div>
          <Sketch className="pf-sketch" />
        </div>
        <div className="pf-mini-index">
          {["01", "02", "03"].map((n) => (
            <div key={n}>
              <small>{n}</small>
              <i />
              <i style={{ width: "64%" }} />
            </div>
          ))}
        </div>
      </div>
      <div className="pf-mini-phone">
        <b>{initials}</b>
        <Sketch className="pf-sketch" />
        <strong className="pf-mini-name">{display}</strong>
        <i />
        <i style={{ width: "60%" }} />
      </div>
    </div>
  );
}

/* ───────── Draft preview ───────── */

function PreviewStudio({ preview, draft, onChange, busy, dirty, status, onSave, onDiscard }) {
  const [deviceId, setDeviceId] = useState(initialDevice);
  const [editing, setEditing] = useState(false);
  const [full, setFull] = useState(false);
  const [box, setBox] = useState({ width: 0, height: 0 });
  // One theme for both Canvas instances, so a toggle in fullscreen carries back to the inline preview.
  const { dark, toggleTheme } = useCanvasTheme();
  const index = Math.max(0, DEVICES.findIndex((d) => d.id === deviceId));
  const device = DEVICES[index];

  const stageRef = useRef(null);
  const fitRef = useRef(null);
  const frameRef = useRef(null);
  const viewportRef = useRef(null);
  const fullScrollRef = useRef(null);
  const dialogRef = useRef(null);
  const triggerRef = useRef(null);
  const ratioRef = useRef(0);
  const firstRender = useRef(true);
  const editToggleRef = useRef(null);
  const editorHeadRef = useRef(null);
  const autoDevice = useRef(null);
  const focusEditor = useRef(false);

  const pickDevice = (id) => {
    autoDevice.current = null;
    setDeviceId(id);
  };

  // Beside the editor, a desktop preview would shrink to a third; drop to a device that fits the column instead.
  const openEditor = () => {
    if (deviceId === "desktop" && isSplit()) {
      const column = (fitRef.current?.clientWidth ?? 0) - EDITOR_WIDTH;
      const next = column < 560 ? "mobile" : "tablet";
      autoDevice.current = next;
      setDeviceId(next);
    }
    focusEditor.current = true;
    setEditing(true);
  };
  const closeEditor = (returnFocus = true) => {
    if (autoDevice.current && autoDevice.current === deviceId) setDeviceId("desktop");
    autoDevice.current = null;
    setEditing(false);
    if (returnFocus) requestAnimationFrame(() => editToggleRef.current?.focus({ preventScroll: true }));
  };

  useEffect(() => {
    if (!editing || !focusEditor.current) return;
    focusEditor.current = false;
    editorHeadRef.current?.focus({ preventScroll: isSplit() });
  }, [editing]);

  // Stage width, plus the height left below the stage when the page is at the top, so the screen fits the window.
  const measure = useCallback(() => {
    const stage = stageRef.current;
    const fit = fitRef.current;
    if (!stage || !fit) return;
    const scroller = stage.closest(".ws-main");
    const top = stage.getBoundingClientRect().top + (scroller?.scrollTop ?? 0) + window.scrollY;
    const pad = parseFloat(getComputedStyle(stage).paddingTop) * 2;
    const height = Math.max(MIN_SCREEN, window.innerHeight - top - pad - 20);
    setBox((prev) =>
      prev.width === fit.clientWidth && prev.height === height ? prev : { width: fit.clientWidth, height }
    );
  }, []);

  useLayoutEffect(() => {
    measure();
  }, [measure, deviceId, editing]);

  useEffect(() => {
    const ro = new ResizeObserver(measure);
    ro.observe(fitRef.current);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [measure]);

  // A short settle on device change; the viewport keeps its node, so the reading position survives.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (reducedMotion()) return;
    frameRef.current?.animate(
      [
        { opacity: 0.55, transform: "translateY(6px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 220, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)" }
    );
  }, [deviceId]);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!full || !dialog || dialog.open) return;
    dialog.showModal();
    applyRatio(fullScrollRef.current, ratioRef.current);
  }, [full]);

  const openFullscreen = () => {
    ratioRef.current = scrollRatio(viewportRef.current);
    setFull(true);
  };
  // Read before the dialog hides; a closed dialog has no layout to measure.
  // A draft that fits fullscreen has no scroll range, so keep the inline position instead of resetting it.
  const saveFullRatio = () => {
    const el = fullScrollRef.current;
    if (el && el.scrollHeight - el.clientHeight > 0) ratioRef.current = scrollRatio(el);
  };
  const exitFullscreen = () => {
    saveFullRatio();
    dialogRef.current?.close();
  };
  // Fires for the exit button and Escape alike.
  const onDialogClose = () => {
    setFull(false);
    requestAnimationFrame(() => {
      applyRatio(viewportRef.current, ratioRef.current);
      triggerRef.current?.focus({ preventScroll: true });
    });
  };

  const scale = box.width ? Math.min(1, Math.max(0.1, box.width / device.width)) : 1;
  const screenHeight = Math.min(device.height, Math.round(box.height / scale));
  const percent = Math.round(scale * 100);

  return (
    <>
      <section
        className="pf-panel pf-studio pf-enter"
        aria-label={editing ? "Portfolio editor and preview" : "Portfolio preview"}
        data-editing={editing || undefined}
      >
        <div className="pf-toolbar">
          <button
            ref={editToggleRef}
            type="button"
            className="pf-edit-toggle"
            aria-pressed={editing}
            aria-controls="pf-editor"
            onClick={() => (editing ? closeEditor(false) : openEditor())}
          >
            <HiMiniAdjustmentsHorizontal aria-hidden="true" />
            <span className="pf-edit-text">Edit portfolio</span>
          </button>

          <div className="pf-seg" role="group" aria-label="Preview width" style={{ "--pf-i": index }}>
            {DEVICES.map((d) => {
              const Icon = d.icon;
              return (
                <button
                  key={d.id}
                  type="button"
                  className="pf-seg-btn"
                  aria-pressed={d.id === deviceId}
                  onClick={() => pickDevice(d.id)}
                  title={`${d.label}, ${d.width} px`}
                >
                  <Icon aria-hidden="true" />
                  <span className="pf-seg-text">{d.label}</span>
                </button>
              );
            })}
          </div>

          <p className="pf-readout" aria-live="polite">
            <span className="pf-readout-width">{device.width} px</span>
            {scale < 1 && <span className="pf-readout-scale">at {percent}%</span>}
          </p>

          <button
            ref={triggerRef}
            type="button"
            className="pf-tool"
            onClick={openFullscreen}
            aria-haspopup="dialog"
            title="Fullscreen"
          >
            <HiMiniArrowsPointingOut aria-hidden="true" />
            <span className="pf-tool-text">Fullscreen</span>
          </button>
        </div>

        <div className="pf-work">
          <aside
            id="pf-editor"
            className="pf-editor"
            aria-labelledby="pf-editor-title"
            hidden={!editing}
          >
            <div className="pf-editor-inner">
              <div className="pf-editor-head">
                <h2 className="pf-editor-title" id="pf-editor-title" ref={editorHeadRef} tabIndex={-1}>
                  Edit portfolio
                </h2>
                <p className="pf-editor-sub">
                  {dirty ? "Preview shows unsaved changes" : "Changes appear in the preview as you type"}
                </p>
                <button
                  type="button"
                  className="pf-editor-close"
                  onClick={() => closeEditor()}
                  title="Close the editor and return to the full preview"
                >
                  <HiMiniEye aria-hidden="true" />
                  Done
                </button>
              </div>
              <div className="pf-editor-body">
                <PortfolioEditor draft={draft} onChange={onChange} disabled={Boolean(busy)} />
              </div>
              {/* Phones: the header controls scroll away, so keep save within reach of the fields. */}
              <div className="pf-editor-foot">
                <span className="pf-editor-foot-status" data-tone={status.tone}>
                  {status.label}
                </span>
                {dirty && (
                  <button type="button" className="ws-btn ws-ghost pf-btn" onClick={onDiscard} disabled={Boolean(busy)}>
                    Discard
                  </button>
                )}
                {(dirty || busy === "save") && (
                  <button
                    type="button"
                    className="ws-btn ws-primary pf-btn"
                    onClick={() => onSave()}
                    disabled={Boolean(busy)}
                  >
                    {busy === "save" ? "Saving…" : "Save changes"}
                  </button>
                )}
              </div>
            </div>
          </aside>

          <div className="pf-stage" data-device={device.id} ref={stageRef}>
            <div className="pf-fit" ref={fitRef}>
              <div
                ref={frameRef}
                className="pf-frame"
                data-device={device.id}
                style={{
                  width: device.width * scale,
                  height: screenHeight * scale,
                  visibility: box.width ? "visible" : "hidden",
                }}
              >
                {/* The scroll container itself is scaled, so everything inside works in real device pixels. */}
                <div
                  ref={viewportRef}
                  className={device.id === "desktop" ? "pf-viewport" : "pf-viewport no-scrollbar"}
                  data-portfolio-scroll
                  role="region"
                  aria-label={`${device.label} preview, ${device.width} pixels wide`}
                  tabIndex={0}
                  style={{
                    width: device.width,
                    height: screenHeight,
                    transform: scale < 1 ? `scale(${scale})` : undefined,
                  }}
                >
                  <div className="pf-canvas">
                    <Canvas {...preview} dark={dark} toggleTheme={toggleTheme} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <dialog
        ref={dialogRef}
        className="pf-full"
        aria-label="Portfolio preview, fullscreen"
        onCancel={saveFullRatio}
        onClose={onDialogClose}
      >
        {full && (
          <>
            <div className="pf-full-bar">
              <p className="pf-full-meta" data-tone={status.tone}>
                {status.live ? <HiMiniGlobeAlt aria-hidden="true" /> : <HiMiniLockClosed aria-hidden="true" />}
                <span>{status.label}</span>
                <span className="pf-full-device">{device.label}</span>
              </p>
              <span className="pf-full-hint" aria-hidden="true">
                <kbd>Esc</kbd> to exit
              </span>
              <button type="button" className="pf-tool pf-full-exit" onClick={exitFullscreen} autoFocus>
                <HiMiniArrowsPointingIn aria-hidden="true" />
                Exit
              </button>
            </div>
            <div
              className="pf-full-scroll"
              data-device={device.id}
              data-portfolio-scroll
              ref={fullScrollRef}
              role="region"
              aria-label={`${device.label} preview, fullscreen`}
              tabIndex={0}
            >
              <div className="pf-canvas pf-canvas-full" style={{ "--pf-col": `${device.width}px` }}>
                <Canvas {...preview} dark={dark} toggleTheme={toggleTheme} />
              </div>
            </div>
          </>
        )}
      </dialog>
    </>
  );
}
