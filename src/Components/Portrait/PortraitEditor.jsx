import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useReactToPrint } from "react-to-print";
import { HiAdjustmentsHorizontal, HiArrowPath, HiArrowUturnLeft, HiCheck, HiExclamationCircle, HiPencilSquare, HiPhoto, HiPrinter, HiSquare3Stack3D } from "react-icons/hi2";
import { FaArrowRotateLeft, FaFloppyDisk, FaSpinner } from "react-icons/fa6";
import PageLoader from "../Loaders/PageLoader";
import PagedResume from "./PagedResume.jsx";
import PhotoPanel from "./PhotoPanel.jsx";
import SectionOrderList from "./SectionOrderList.jsx";
import DesignPanel from "./DesignPanel.jsx";
import { PanelSection } from "./EditorControls.jsx";
import { usePortraitSettings } from "../../hooks/usePortraitSettings.js";
import useWorkspaceLoading from "../../hooks/useWorkspaceLoading";
import { photoSource, sectionLabels, templates } from "../../utils/portrait.js";
import showSuccessToast from "../showSuccessToast";
import showErrorToast from "../showErrorToast";
import "./editor-ui.css";

// PagedResume lays out whole A4 sheets, so print must use A4 with no extra margin.
const PRINT_PAGE_STYLE = `
  @page { size: A4; margin: 0; }
  html, body { margin: 0; padding: 0; background: #fff; }
  * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
`;

const preloadImage = (src, timeout = 8000) =>
  new Promise((resolve) => {
    const img = new Image();
    const timer = setTimeout(() => resolve(false), timeout);
    img.onload = () => {
      clearTimeout(timer);
      resolve(true);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(false);
    };
    img.src = src;
  });

const waitForPreview = async (root) => {
  const imgs = root ? [...root.querySelectorAll("img")] : [];
  await Promise.all(
    imgs.map((img) =>
      img.complete
        ? Promise.resolve()
        : new Promise((resolve) => {
            img.addEventListener("load", resolve, { once: true });
            img.addEventListener("error", resolve, { once: true });
            setTimeout(resolve, 5000);
          })
    )
  );
  // Let the paginator apply the final font metrics before react-to-print clones the sheets.
  await document.fonts?.ready;
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  if (!root?.isConnected) throw new Error("The preview was closed before printing.");
};

function SaveStatus({ saving, photoBusy, dirty, failed, onRetry }) {
  let content;
  if (photoBusy)
    content = (
      <>
        <FaSpinner className="motion-safe:animate-spin" aria-hidden="true" /> Updating photo…
      </>
    );
  else if (saving)
    content = (
      <>
        <FaSpinner className="motion-safe:animate-spin" aria-hidden="true" /> Saving…
      </>
    );
  else if (failed && dirty)
    content = (
      <span className="inline-flex items-center gap-1.5 text-[#b42318]">
        <HiExclamationCircle aria-hidden="true" /> Not saved
        <button
          type="button"
          onClick={onRetry}
          className="ed-focus rounded font-bold underline decoration-1 underline-offset-2 hover:text-[#912018]"
        >
          Retry
        </button>
      </span>
    );
  else if (dirty)
    content = (
      <span className="inline-flex items-center gap-2 text-[#8a5a00]">
        <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#d68a00]" /> Unsaved changes
      </span>
    );
  else
    content = (
      <>
        <HiCheck aria-hidden="true" className="text-[#0f766e]" /> All changes saved
      </>
    );
  return (
    <span role="status" className="inline-flex items-center gap-1.5 whitespace-nowrap">
      {content}
    </span>
  );
}

const TABS = [
  { id: "photo", label: "Photo", icon: HiPhoto },
  { id: "design", label: "Design", icon: HiAdjustmentsHorizontal },
  { id: "sections", label: "Sections", icon: HiSquare3Stack3D },
];

/**
 * Settings editor + live preview for one portrait template.
 * Mount with `key={templateId}`. Exposes `{ dirty, save }` via `controllerRef`
 * so the parent can guard template switches / navigation.
 */
export default function PortraitEditor({ templateId, resume, onEditDetails, controllerRef, onBusyChange }) {
  const { settings, profileUrl, loading, saving, error, dirty, change, save, upload, removePhoto, reset, reload } =
    usePortraitSettings(templateId);
  const waiting = useWorkspaceLoading(loading);

  const template = useMemo(() => templates.find((t) => t.id === templateId), [templateId]);
  const [tab, setTab] = useState("photo");
  // Lives here so open groups survive switching between inspector tabs.
  const [openGroups, setOpenGroups] = useState({ colour: true });
  const toggleGroup = useCallback((id) => setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] })), []);
  const [saveFailed, setSaveFailed] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [printOverride, setPrintOverride] = useState(null);
  const [pageCount, setPageCount] = useState(1);
  const printRef = useRef(null);
  const pendingPrint = useRef(false);
  const tabsId = useId();

  const persist = useCallback(async () => {
    try {
      await save();
      setSaveFailed(false);
      showSuccessToast("Design saved");
      return true;
    } catch (err) {
      setSaveFailed(true);
      showErrorToast(err?.message || "Couldn't save your design. Please try again.");
      return false;
    }
  }, [save]);

  const onChange = useCallback(
    (patch) => {
      setSaveFailed(false);
      change(patch);
    },
    [change]
  );

  const busyNow = saving || photoBusy || printing;
  useEffect(() => {
    if (!controllerRef) return;
    controllerRef.current = { dirty: Boolean(dirty), busy: busyNow, save: persist };
    return () => {
      controllerRef.current = null;
    };
  }, [controllerRef, dirty, busyNow, persist]);

  useEffect(() => {
    onBusyChange?.(busyNow);
  }, [onBusyChange, busyNow]);

  useEffect(() => () => onBusyChange?.(false), [onBusyChange]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (dirty && !saving && !photoBusy) persist();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dirty, saving, photoBusy, persist]);

  const reactToPrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `${resume?.name?.trim() || "Resume"} - ${template?.name ?? "Resume"}`,
    pageStyle: PRINT_PAGE_STYLE,
    onBeforePrint: () => waitForPreview(printRef.current),
    onAfterPrint: () => {
      setPrintOverride(null);
      setPrinting(false);
    },
    onPrintError: () => {
      setPrintOverride(null);
      setPrinting(false);
      showErrorToast("Printing failed. Please try again.");
    },
  });

  useEffect(() => {
    if (printOverride && pendingPrint.current) {
      pendingPrint.current = false;
      reactToPrint();
    }
  }, [printOverride, reactToPrint]);

  const handlePrint = async () => {
    if (!settings) return;
    setPrinting(true);
    const url = settings.photoMode === "hidden" ? "" : photoSource(settings, resume, profileUrl);
    if (url && !(await preloadImage(url))) {
      showErrorToast("Your photo couldn't load, so this print uses your initials.");
      pendingPrint.current = true;
      setPrintOverride({ photoMode: "initials" });
      return;
    }
    reactToPrint();
  };

  if (error) {
    return (
      <div role="alert" className="ws-panel ed-root flex flex-col items-center px-6 py-10 text-center">
        <span aria-hidden="true" className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg border border-[#f3d1cd] bg-[#fdf1f0] text-[#b42318]">
          <HiExclamationCircle />
        </span>
        <h2 className="ws-section-title">We couldn&apos;t load this template</h2>
        <p className="ws-subtitle max-w-sm">{error}</p>
        <button type="button" onClick={reload} className="ws-btn ws-primary mt-5">
          <HiArrowPath aria-hidden="true" /> Try again
        </button>
      </div>
    );
  }

  if (waiting) return null;
  if (loading) return <PageLoader fullScreen={false} label="Loading editor…" />;

  const busy = busyNow;
  const showSave = dirty && !photoBusy;
  const previewSettings = printOverride ? { ...settings, ...printOverride } : settings;

  const onTabKey = (e) => {
    const i = TABS.findIndex((t) => t.id === tab);
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: TABS.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const target = TABS[(next + TABS.length) % TABS.length];
    setTab(target.id);
    document.getElementById(`${tabsId}-tab-${target.id}`)?.focus();
  };

  return (
    <div className={`ed-root ed-editor ${showSave ? "pb-24 lg:pb-0" : ""}`}>
      <div className="ws-panel">
        {/* Status + document actions */}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 border-b border-[color:var(--ws-warm-line,#e7e3db)] px-3 py-2.5 sm:px-4">
          <p className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-[#57666a]">
            <span className="inline-flex items-center gap-2 tabular-nums text-[#132326]">
              <span className="ed-chip">A4</span>
              {pageCount} {pageCount === 1 ? "page" : "pages"}
            </span>
            <span aria-hidden="true" className="h-3.5 w-px bg-[var(--ws-warm-line,#e7e3db)]" />
            <SaveStatus saving={saving} photoBusy={photoBusy} dirty={dirty} failed={saveFailed} onRetry={persist} />
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={onEditDetails} className="ws-btn">
              <HiPencilSquare aria-hidden="true" /> Edit details
            </button>
            <button type="button" onClick={handlePrint} disabled={printing || photoBusy} aria-busy={printing} className="ws-btn">
              {printing ? <FaSpinner className="motion-safe:animate-spin" aria-hidden="true" /> : <HiPrinter aria-hidden="true" />}
              {printing ? "Preparing…" : "Print / PDF"}
            </button>
            {showSave && (
              <button
                type="button"
                onClick={persist}
                disabled={busy}
                aria-busy={saving}
                title="Save (Ctrl/⌘ + S)"
                className="ws-btn ws-primary hidden lg:inline-flex"
              >
                {saving ? <FaSpinner className="motion-safe:animate-spin" aria-hidden="true" /> : <FaFloppyDisk aria-hidden="true" />}
                {saving ? "Saving…" : "Save changes"}
              </button>
            )}
          </div>
        </div>

        <div className="ed-grid">
          <section aria-label="Preview" className="ed-preview">
            {/* printRef wraps the sheets only: no padding, shadow or background that would leak into print. */}
            <div ref={printRef} className="mx-auto w-full max-w-[794px]">
              <PagedResume
                templateId={templateId}
                resume={resume}
                settings={previewSettings}
                profileUrl={profileUrl}
                onPageCount={setPageCount}
              />
            </div>
          </section>

          <aside aria-label="Customise template" className="ed-inspector">
            <div role="tablist" aria-label="Customisation" onKeyDown={onTabKey} className="flex shrink-0 border-b border-[color:var(--ws-warm-line,#e7e3db)] px-2">
              {TABS.map(({ id, label, icon }) => {
                const TabIcon = icon;
                const active = id === tab;
                return (
                  <button
                    key={id}
                    id={`${tabsId}-tab-${id}`}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-controls={`${tabsId}-panel`}
                    tabIndex={active ? 0 : -1}
                    onClick={() => setTab(id)}
                    className="ed-tab"
                  >
                    <TabIcon aria-hidden="true" className="hidden shrink-0 text-[15px] min-[360px]:block" />
                    {label}
                  </button>
                );
              })}
            </div>

            <div
              id={`${tabsId}-panel`}
              role="tabpanel"
              aria-labelledby={`${tabsId}-tab-${tab}`}
              className="ed-inspector-body px-4 sm:px-5"
            >
              {tab === "photo" && (
                <PhotoPanel
                  settings={settings}
                  resume={resume}
                  profileUrl={profileUrl}
                  onChange={onChange}
                  upload={upload}
                  removePhoto={removePhoto}
                  busy={busy}
                  onBusyChange={setPhotoBusy}
                />
              )}

              {tab === "design" && (
                <DesignPanel
                  templateId={templateId}
                  template={template}
                  settings={settings}
                  onChange={onChange}
                  openGroups={openGroups}
                  onToggleGroup={toggleGroup}
                />
              )}

              {tab === "sections" && (
                <PanelSection title="Sections" hint="Drag to reorder, or use the handle with your keyboard. Hidden sections stay saved.">
                  <SectionOrderList
                    templateId={templateId}
                    settings={settings}
                    sectionLabels={sectionLabels}
                    resume={resume}
                    onChange={onChange}
                    disabled={saving}
                  />
                </PanelSection>
              )}
            </div>

            <div className="flex shrink-0 flex-wrap items-center justify-between gap-1 border-t border-[color:var(--ws-warm-line,#e7e3db)] px-2.5 py-2">
              <button
                type="button"
                onClick={() => {
                  reset();
                  setSaveFailed(false);
                  showSuccessToast("Template defaults restored.");
                }}
                disabled={busy}
                className="ws-btn ws-ghost"
              >
                <FaArrowRotateLeft aria-hidden="true" /> Reset to defaults
              </button>
              {dirty && (
                <button type="button" onClick={reload} disabled={busy} className="ws-btn ws-ghost">
                  <HiArrowUturnLeft aria-hidden="true" /> Revert to saved
                </button>
              )}
            </div>
          </aside>
        </div>
      </div>

      {/* Mobile save bar: the only Save control below lg */}
      {showSave && (
        <div className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 flex items-center justify-between gap-3 rounded-xl border border-[color:var(--ws-warm-line,#e7e3db)] bg-white py-2 pl-4 pr-2 shadow-[0_10px_30px_-18px_rgba(19,35,38,0.45)] lg:hidden">
          <span className="flex min-w-0 items-center gap-2 text-[13px] text-[#132326]">
            <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${saveFailed && !saving ? "bg-[#b42318]" : "bg-[#d68a00]"}`} />
            <span className="truncate">{saving ? "Saving changes…" : saveFailed ? "Changes not saved" : "Unsaved changes"}</span>
          </span>
          <button type="button" onClick={persist} disabled={busy} aria-busy={saving} className="ws-btn ws-primary shrink-0">
            {saving ? <FaSpinner className="motion-safe:animate-spin" aria-hidden="true" /> : <FaFloppyDisk aria-hidden="true" />}
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      )}
    </div>
  );
}
