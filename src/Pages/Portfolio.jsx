// src/Pages/Portfolio.jsx
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useOutletContext } from "react-router-dom";
import {
  HiMiniAdjustmentsHorizontal,
  HiMiniArrowDownOnSquare,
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
import ImportWebsiteDialog from "../Components/Portfolio/ImportWebsiteDialog";
import UnsavedChangesDialog from "../Components/Portrait/UnsavedChangesDialog";
import { useAuth } from "../Contexts/AuthContext";
import { useCanvasTheme } from "../hooks/useCanvasTheme";
import { useWebsiteImport } from "../hooks/useWebsiteImport";
import { projectEntries } from "../utils/portfolioProjects";
import { isHidden } from "../utils/visibility";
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
// Beside the editor, a default Desktop preview narrower than half size shows as Tablet until there is room again.
const DESKTOP_MIN_ROOM = 640;
const isSplit = () => window.matchMedia?.(SPLIT_QUERY).matches ?? true;

// A project page that was renamed or hidden falls back to the archive, or home when no projects remain.
function settleView(view, content) {
  if (view === "home") return view;
  const list = Array.isArray(content?.projects) ? content.projects.filter((p) => !isHidden(p)) : [];
  const entries = projectEntries(list);
  if (!entries.length) return "home";
  return view === "archive" || entries.some((p) => p.slug === view) ? view : "archive";
}

// The page's single status line. While saving, the Save button carries the progress, so the status stays put.
function statusOf(draft, dirty, busy) {
  const live = Boolean(draft?.publication);
  const outdated = live && (dirty || draft.publication.revision !== draft.revision);
  if (busy === "save") return { tone: live ? "live" : "idle", live, label: live ? "Live" : "Draft", detail: "" };
  if (busy === "publish") return { tone: "busy", live, label: live ? "Updating live site…" : "Publishing…", detail: "" };
  if (busy === "unpublish") return { tone: "busy", live, label: "Unpublishing…", detail: "" };
  if (live && dirty) return { tone: "warn", live, label: "Unsaved changes", detail: "Live site not updated" };
  if (live && outdated) return { tone: "pending", live, label: "Live", detail: "Saved changes not published" };
  if (live) return { tone: "live", live, label: "Live", detail: "Up to date" };
  if (dirty) return { tone: "warn", live, label: "Unsaved changes", detail: "" };
  return { tone: "idle", live, label: "Draft", detail: "Not published" };
}

// Keyed by account, so one person's draft, pasted text or import never carries over to the next.
export default function Portfolio() {
  const { user } = useAuth();
  return <PortfolioPage key={user.uid} />;
}

function PortfolioPage() {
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
    importPortfolio,
    uploadImage,
    setItemImage,
    setUploading,
  } = usePortfolioDraft();
  const [publishOpen, setPublishOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const publishBtnRef = useRef(null);
  const discardBtnRef = useRef(null);
  const discardOpener = useRef(null);
  const importBtnRef = useRef(null);
  const importOpener = useRef(null);
  const pageRef = useRef(null);
  const importer = useWebsiteImport({ draft, importPortfolio });
  const location = useLocation();
  const navigate = useNavigate();

  // Dashboard's "Import from a website" lands here; open once loading is done, then drop the flag.
  useEffect(() => {
    if (loading || !location.state?.openImport) return;
    // A draft that failed to load must not be replaced by an import.
    if (!(error && !draft)) {
      importOpener.current = null;
      setImportOpen(true);
    }
    navigate(location.pathname, { replace: true, state: null });
  }, [loading, error, draft, location, navigate]);

  const waiting = useWorkspaceLoading(loading);
  if (waiting) return null;

  const openImport = () => {
    importOpener.current = document.activeElement;
    setImportOpen(true);
  };
  const closeImport = () => {
    setImportOpen(false);
    // A résumé-only import leaves onboarding on screen, so load the résumé it just saved.
    if (importer.done?.resume && !draft) retry();
    requestAnimationFrame(() => {
      const opener = importOpener.current;
      if (opener?.isConnected) opener.focus({ preventScroll: true });
      else importBtnRef.current?.focus({ preventScroll: true });
    });
  };
  // After an import, land on the preview (or the edit toggle when the editor hides the preview).
  const viewImported = () => {
    setImportOpen(false);
    requestAnimationFrame(() => {
      const viewport = pageRef.current?.querySelector(".pf-viewport");
      if (viewport?.getClientRects().length) viewport.focus();
      else pageRef.current?.querySelector(".pf-edit-toggle")?.focus();
    });
  };

  // Header and editor footer both open Discard. The clicked button (not activeElement, which Safari leaves on body)
  // and its place are recorded now, because a successful discard unmounts it before focus returns.
  const openDiscard = (event) => {
    const button = event?.currentTarget ?? null;
    discardOpener.current = { button, inFooter: Boolean(button?.closest(".pf-editor-foot")) };
    setDiscardOpen(true);
  };
  const closeDiscard = (done) => {
    setDiscardOpen(false);
    const { button, inFooter } = discardOpener.current ?? {};
    discardOpener.current = null;
    requestAnimationFrame(() => {
      const visible = (el) => el?.isConnected && el.getClientRects().length > 0;
      const preview = pageRef.current?.querySelector(".pf-editor-foot .pf-editor-close");
      // Discarded: the Discard buttons are gone, so stay in the editor footer (Preview) or land on Publish.
      // Kept editing: back to the button that opened the dialog.
      const targets = done
        ? inFooter
          ? [preview, publishBtnRef.current]
          : [publishBtnRef.current, preview]
        : [button, discardBtnRef.current, publishBtnRef.current];
      targets.find(visible)?.focus({ preventScroll: true });
    });
  };

  // Save buttons go disabled while saving and unmount once clean, which drops focus to <body>. Clicks only:
  // Cmd/Ctrl+S saves inside the hook and leaves focus alone. If the user has moved on, don't take focus back.
  const saveFromButton = async (event) => {
    const button = event.currentTarget;
    const inFooter = Boolean(button.closest(".pf-editor-foot"));
    const ok = await save();
    const usable = (el) => el?.isConnected && !el.disabled && el.getClientRects().length > 0;
    let frames = 0;
    const settle = () => {
      const active = document.activeElement;
      if (active && active !== document.body && active !== button) return;
      const preview = pageRef.current?.querySelector(".pf-editor-foot .pf-editor-close");
      // Saved: Preview in the editor footer, or Publish (the next step) from the header. Failed: back to Save.
      const targets = ok
        ? inFooter
          ? [preview, publishBtnRef.current]
          : [publishBtnRef.current, preview]
        : [button, publishBtnRef.current];
      const target = targets.find(usable);
      // Buttons stay disabled until the post-save render commits; wait a few frames for it.
      if (target) target.focus({ preventScroll: true });
      else if (++frames < 4) requestAnimationFrame(settle);
    };
    requestAnimationFrame(settle);
  };

  const status = draft ? statusOf(draft, dirty, busy) : null;
  const live = Boolean(draft?.publication);
  const outdated = live && (dirty || draft.publication.revision !== draft.revision);
  const conflict = /another tab/i.test(problem || "");
  const publishLabel = !live ? "Publish" : outdated ? "Publish changes" : "Manage publishing";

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
        onSave={saveFromButton}
        onDiscard={openDiscard}
        onImport={openImport}
        importBtnRef={importBtnRef}
        images={{ onUploadImage: uploadImage, onItemImage: setItemImage, onUploading: setUploading }}
      />
    );
  } else {
    body = (
      <Onboarding
        canCreate={canCreate}
        creating={creating}
        onCreate={create}
        onCheckAgain={retry}
        onImport={openImport}
        importBtnRef={importBtnRef}
        source={source}
      />
    );
  }

  return (
    <div className="ws-page pf" ref={pageRef}>
      <header className="pf-head">
        <div className="pf-head-copy">
          <h1 className="pf-title">Portfolio</h1>
          {draft && preview ? (
            <StatusPill status={status} />
          ) : (
            <p className="pf-subtitle">A one-page website built from your résumé.</p>
          )}
        </div>
        {draft && preview && (
          <div className="pf-head-actions pf-head-buttons" aria-busy={Boolean(busy) || undefined}>
            {dirty && (
              <button
                ref={discardBtnRef}
                type="button"
                className="ws-btn ws-ghost pf-btn pf-discard"
                onClick={openDiscard}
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
                onClick={saveFromButton}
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
              {publishLabel}
            </button>
          </div>
        )}
      </header>

      {draft && problem && !publishOpen && !discardOpen && !importOpen && (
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
          onClose={closeDiscard}
        />
      )}
      {importOpen && (
        <ImportWebsiteDialog
          importer={importer}
          dirty={dirty}
          onClose={closeImport}
          onViewPortfolio={viewImported}
        />
      )}
      <UnsavedChangesDialog {...guardDialog} portfolio />
    </div>
  );
}

// One quiet line under the title: a tone dot, the state, and what it means.
function StatusPill({ status }) {
  return (
    <p className="pf-status" data-tone={status.tone} role="status">
      {status.tone === "busy" ? (
        <span className="pf-status-spin" aria-hidden="true" />
      ) : (
        <span className="pf-status-dot" aria-hidden="true" />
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

function Onboarding({ canCreate, creating, onCreate, onCheckAgain, onImport, importBtnRef, source }) {
  const name = (canCreate && source?.name?.trim()) || "";
  const role = (canCreate && source?.professionalTitle?.trim()) || "";

  const importButton = (
    <button
      ref={importBtnRef}
      type="button"
      className="ws-btn pf-btn pf-import-start"
      onClick={onImport}
      disabled={creating}
      aria-haspopup="dialog"
    >
      <HiMiniArrowDownOnSquare aria-hidden="true" />
      Import from a website
    </button>
  );

  return (
    <section className="pf-panel pf-intro pf-enter" aria-labelledby="pf-intro-title" aria-busy={creating || undefined}>
      <div className="pf-intro-copy">
        <p className="pf-eyebrow">{canCreate ? "Ready to create" : "Get started"}</p>
        <h2 className="pf-intro-title" id="pf-intro-title">
          {canCreate ? "Turn your résumé into a website" : "Start from your résumé or website"}
        </h2>
        <p className="pf-lede">
          {canCreate
            ? "Your saved résumé is laid out as a clean one-page site that reads well on any screen. Empty sections are left out."
            : "Build your portfolio from a saved résumé, or import a website you already have. You review what we find before anything is saved."}
        </p>

        <div className="pf-actions">
          {canCreate ? (
            <>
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
              {importButton}
            </>
          ) : (
            <>
              <Link to="/resume-form" className="ws-btn ws-primary pf-btn">
                <HiMiniPencilSquare aria-hidden="true" />
                Write résumé
              </Link>
              {importButton}
            </>
          )}
        </div>
        {!canCreate && (
          <p className="pf-hint" id="pf-check-hint">
            Have a résumé file?{" "}
            <Link to="/dashboard" state={{ openUpload: true }} className="pf-hint-link">
              <HiMiniCloudArrowUp aria-hidden="true" />
              Import a file
            </Link>
            <span className="pf-hint-sep" aria-hidden="true">
              ·
            </span>
            Saved it in another tab?{" "}
            <button type="button" className="pf-hint-link" onClick={onCheckAgain}>
              <HiMiniArrowPath aria-hidden="true" />
              Check again
            </button>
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

// Small layered-hills ink print, echoing the Canvas hero.
const Sketch = ({ className }) => (
  <svg className={className} viewBox="0 0 120 84" aria-hidden="true">
    <rect className="pf-sketch-paper" x="0.5" y="0.5" width="119" height="83" />
    <circle className="pf-sketch-sun" cx="86" cy="25" r="8" />
    <path className="pf-sketch-far" d="M0 50C16 40 28 44 42 37S70 29 86 39s24 4 34-2V84H0Z" />
    <path className="pf-sketch-mid" d="M0 61C15 53 30 57 46 50s32 2 50 8 18-2 24-4V84H0Z" />
    <path className="pf-sketch-near" d="M0 71C20 65 36 69 54 63s36 5 66 1V84H0Z" />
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
          {["a", "b"].map((n) => (
            <div key={n}>
              <span className="pf-mini-cover" />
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

function PreviewStudio({ preview, draft, onChange, busy, dirty, onSave, onDiscard, onImport, importBtnRef, images }) {
  const [deviceId, setDeviceId] = useState(initialDevice);
  const [editing, setEditing] = useState(false);
  const [full, setFull] = useState(false);
  // An explicit device pick is never overridden.
  const [manual, setManual] = useState(false);
  // room: the stage's full width (padding included), the same whichever device it shows, so the choice can't flip-flop.
  const [box, setBox] = useState({ width: 0, height: 0, room: 0, split: true });
  const { holdSidebar } = useOutletContext() ?? {};
  // One theme for both Canvas instances, so a toggle in fullscreen carries back to the inline preview.
  const { dark, toggleTheme } = useCanvasTheme();
  // One page for both previews, kept in memory only: no URL, history or public route is touched.
  const [view, setView] = useState("home");
  const shownView = settleView(view, preview?.content);
  if (shownView !== view) setView(shownView);
  const cramped = editing && box.split && box.room > 0 && box.room < DESKTOP_MIN_ROOM;
  const shownId = !manual && deviceId === "desktop" && cramped ? "tablet" : deviceId;
  const index = Math.max(0, DEVICES.findIndex((d) => d.id === shownId));
  const device = DEVICES[index];

  const stageRef = useRef(null);
  const fitRef = useRef(null);
  const frameRef = useRef(null);
  const viewportRef = useRef(null);
  const fullScrollRef = useRef(null);
  const dialogRef = useRef(null);
  const triggerRef = useRef(null);
  const fullOpener = useRef(null);
  const ratioRef = useRef(0);
  const firstRender = useRef(true);
  const editToggleRef = useRef(null);
  const editorRef = useRef(null);
  const focusEditor = useRef(false);

  // A new page starts at the top, so a ratio saved on the previous page must not be restored.
  useEffect(() => {
    ratioRef.current = 0;
  }, [shownView]);

  const pickDevice = (id) => {
    setManual(true);
    setDeviceId(id);
  };

  const openEditor = () => {
    focusEditor.current = true;
    setEditing(true);
  };
  const closeEditor = (returnFocus = true) => {
    setEditing(false);
    if (returnFocus) requestAnimationFrame(() => editToggleRef.current?.focus({ preventScroll: true }));
  };

  // While editing, the dashboard nav sits on its rail to give the preview room; released on close or leave.
  useEffect(() => {
    if (!editing || !holdSidebar) return;
    holdSidebar(true);
    return () => holdSidebar(false);
  }, [editing, holdSidebar]);

  useEffect(() => {
    if (!editing || !focusEditor.current) return;
    focusEditor.current = false;
    // Land on the active editor tab: the first control of the panel.
    editorRef.current?.querySelector('[role="tab"][aria-selected="true"]')?.focus({ preventScroll: isSplit() });
  }, [editing]);

  // Stage width, plus the height left for it when the page is at the top: everything under the stage (panel
  // border, page padding) is measured, so the studio ends just above the window's bottom edge.
  const measure = useCallback(() => {
    const stage = stageRef.current;
    const fit = fitRef.current;
    if (!stage || !fit) return;
    const scroller = stage.closest(".ws-main");
    const rect = stage.getBoundingClientRect();
    const top = rect.top + (scroller?.scrollTop ?? 0) + window.scrollY;
    const below = Math.max(0, (stage.closest(".ws-content")?.getBoundingClientRect().bottom ?? rect.bottom) - rect.bottom);
    const pad = parseFloat(getComputedStyle(stage).paddingTop) * 2;
    const height = Math.max(MIN_SCREEN, Math.floor(window.innerHeight - top - pad - below));
    const next = { width: fit.clientWidth, height, room: stage.clientWidth, split: isSplit() };
    setBox((prev) =>
      prev.width === next.width && prev.height === next.height && prev.room === next.room && prev.split === next.split
        ? prev
        : next
    );
  }, []);

  useLayoutEffect(() => {
    measure();
  }, [measure, device.id, editing]);

  useEffect(() => {
    const ro = new ResizeObserver(measure);
    ro.observe(fitRef.current);
    // The header, status line or problem banner changing height moves the stage.
    const page = stageRef.current?.closest(".pf");
    if (page) ro.observe(page);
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
  }, [device.id]);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!full || !dialog || dialog.open) return;
    dialog.showModal();
    applyRatio(fullScrollRef.current, ratioRef.current);
  }, [full]);

  const openFullscreen = (event) => {
    fullOpener.current = event?.currentTarget ?? null;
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
      const opener = fullOpener.current;
      fullOpener.current = null;
      (opener?.isConnected && opener.getClientRects().length ? opener : triggerRef.current)?.focus({ preventScroll: true });
    });
  };

  const scale = box.width ? Math.min(1, Math.max(0.1, box.width / device.width)) : 1;
  // Desktop fills the stage like a browser window; tablet and phone keep their screen proportions.
  const fill = Math.floor(box.height / scale);
  const screenHeight = device.id === "desktop" ? fill : Math.min(device.height, fill);
  const saving = busy === "save";
  // Below half size the page's links are too small to tap, so the Canvas goes inert while the viewport stays
  // scrollable; a small button opens fullscreen, where the Canvas renders at the screen's real width and is
  // fully interactive. Beside the editor it stays a live preview.
  const overview = !editing && box.width > 0 && scale < 0.5;

  return (
    <>
      <section
        className="pf-panel pf-studio pf-enter"
        aria-label={editing ? "Portfolio editor and preview" : "Portfolio preview"}
        data-editing={editing || undefined}
      >
        <div className="pf-toolbar">
          <div className="pf-toolbar-start">
            <button
              ref={editToggleRef}
              type="button"
              className="pf-edit-toggle"
              aria-pressed={editing}
              aria-controls="pf-editor"
              onClick={() => (editing ? closeEditor(false) : openEditor())}
            >
              <HiMiniAdjustmentsHorizontal aria-hidden="true" />
              <span className="pf-edit-text">Edit</span>
            </button>
            <button
              ref={importBtnRef}
              type="button"
              className="pf-tool pf-import"
              onClick={onImport}
              disabled={Boolean(busy)}
              aria-haspopup="dialog"
              title="Import from a website"
            >
              <HiMiniArrowDownOnSquare aria-hidden="true" />
              <span className="pf-tool-text">Import</span>
              <span className="sr-only"> from a website</span>
            </button>
          </div>

          <div className="pf-seg" role="group" aria-label="Preview device" style={{ "--pf-i": index }}>
            {DEVICES.map((d) => {
              const Icon = d.icon;
              return (
                <button
                  key={d.id}
                  type="button"
                  className="pf-seg-btn"
                  aria-pressed={d.id === shownId}
                  onClick={() => pickDevice(d.id)}
                  title={`${d.label} · ${d.width} px`}
                >
                  <Icon aria-hidden="true" />
                  <span className="pf-seg-text">{d.label}</span>
                </button>
              );
            })}
          </div>

          <div className="pf-toolbar-end">
            <button
              ref={triggerRef}
              type="button"
              className="pf-tool pf-tool-icon"
              onClick={openFullscreen}
              aria-haspopup="dialog"
              aria-label="Fullscreen preview"
              title="Fullscreen preview"
            >
              <HiMiniArrowsPointingOut aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="pf-work">
          <aside
            id="pf-editor"
            ref={editorRef}
            className="pf-editor"
            aria-labelledby="pf-editor-title"
            hidden={!editing}
          >
            <div className="pf-editor-inner">
              <h2 className="pf-editor-title sr-only" id="pf-editor-title">
                Edit portfolio
              </h2>
              <div className="pf-editor-body">
                <PortfolioEditor draft={draft} onChange={onChange} disabled={Boolean(busy) && busy !== "upload"} {...images} />
              </div>
              {/* Below the split layout the editor replaces the preview and the page header scrolls away,
                  so the way back to the preview and Save/Discard stay pinned here (the header hides its copies). */}
              <div className="pf-editor-foot" aria-busy={Boolean(busy) || undefined}>
                <button type="button" className="pf-editor-close" onClick={() => closeEditor()}>
                  <HiMiniEye aria-hidden="true" />
                  <span className="pf-editor-close-text">Preview</span>
                </button>
                {dirty || saving ? (
                  <>
                    {dirty && (
                      <button type="button" className="ws-btn ws-ghost pf-btn pf-discard" onClick={onDiscard} disabled={Boolean(busy)}>
                        Discard
                      </button>
                    )}
                    <button
                      type="button"
                      className="ws-btn ws-primary pf-btn pf-save"
                      onClick={onSave}
                      disabled={Boolean(busy)}
                    >
                      {saving ? <span className="pf-spinner" aria-hidden="true" /> : <HiMiniCheck aria-hidden="true" />}
                      {saving ? "Saving…" : "Save"}
                    </button>
                  </>
                ) : (
                  <span className="pf-editor-foot-status">All changes saved</span>
                )}
              </div>
            </div>
          </aside>

          <div className="pf-stage" data-device={device.id} ref={stageRef}>
            <div className="pf-fit" ref={fitRef} style={{ minHeight: box.height || undefined }}>
              <div
                ref={frameRef}
                className="pf-frame"
                data-device={device.id}
                data-overview={overview || undefined}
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
                  <div className="pf-canvas" inert={overview}>
                    <Canvas {...preview} dark={dark} toggleTheme={toggleTheme} view={shownView} onView={setView} />
                  </div>
                </div>
                {overview && (
                  <>
                    <button
                      type="button"
                      className="pf-overview"
                      onClick={openFullscreen}
                      aria-haspopup="dialog"
                      aria-describedby="pf-overview-note"
                    >
                      <span className="pf-overview-cta">
                        <HiMiniArrowsPointingOut aria-hidden="true" />
                        Open full preview
                      </span>
                    </button>
                    <span className="sr-only" id="pf-overview-note">
                      {`${device.label} layout shown at ${Math.round(scale * 100)}%. Scroll to look through it; links work in the full preview.`}
                    </span>
                  </>
                )}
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
              <p className="pf-full-meta">Portfolio preview</p>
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
              aria-label="Portfolio preview"
              tabIndex={0}
            >
              <div className="pf-canvas pf-canvas-full" style={{ "--pf-col": `${device.width}px` }}>
                <Canvas {...preview} dark={dark} toggleTheme={toggleTheme} view={shownView} onView={setView} />
              </div>
            </div>
          </>
        )}
      </dialog>
    </>
  );
}
