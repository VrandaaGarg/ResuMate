// src/Pages/Resume.jsx
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useBlocker, useNavigate, useOutletContext } from "react-router-dom";
import { motion as Motion, useReducedMotion } from "framer-motion";
import { HiArrowRight, HiChartBar, HiCheck, HiChevronDown, HiClipboardDocumentCheck, HiPencilSquare, HiSquares2X2 } from "react-icons/hi2";
import PortraitEditor from "../Components/Portrait/PortraitEditor.jsx";
import UnsavedChangesDialog from "../Components/Portrait/UnsavedChangesDialog.jsx";
import { useResumeData } from "../Contexts/ResumeDataContext";
import { templates } from "../utils/portrait.js";
import { readPreference, writePreference } from "../utils/workspacePreferences";
import showErrorToast from "../Components/showErrorToast";
import "../Components/Portrait/editor-ui.css";

const GROUPS = [
  { key: "original", label: "Original", items: templates.filter((t) => t.original) },
  { key: "more", label: "More designs", items: templates.filter((t) => !t.original) },
].filter((g) => g.items.length);
const OPTIONS = GROUPS.flatMap((g) => g.items);

const validTemplateId = (value) => {
  const id = (value || "").toLowerCase();
  return OPTIONS.some((t) => t.id === id) ? id : OPTIONS[0].id;
};

// Small schematic of each layout, so options are recognisable at a glance.
const GLYPH_KIND = {
  classic: "centered",
  sidebar: "side",
  standard: "rules",
  azure: "sideTint",
  executive: "banner",
  editorial: "columns",
  evergreen: "side",
  prestige: "split",
  essential: "monogram",
  amber: "rail",
  slate: "band",
  linen: "centeredSide",
  tide: "wave",
  prism: "geo",
  facet: "diamond",
  folio: "summary",
};

// sm: trigger (24×18); md: menu rows (32×24, the viewBox's own 3:4 ratio).
const GLYPH_SIZE = { sm: "h-6 w-[18px]", md: "h-8 w-6" };
// Menu height caps; the space left below the trigger wins when it is smaller.
const MENU_CAP_DESKTOP = 280;
const MENU_CAP_PHONE = 240;

function LayoutGlyph({ id, accent = "#52525b", size = "md" }) {
  const kind = GLYPH_KIND[id] ?? "rules";
  const line = "#d4d4d8";
  const lines = (x, y, w, n, gap = 3) =>
    Array.from({ length: n }, (_, i) => <rect key={`${x}-${y}-${i}`} x={x} y={y + i * gap} width={i % 3 === 2 ? w * 0.7 : w} height="1.2" rx="0.6" fill={line} />);
  return (
    <svg viewBox="0 0 24 32" aria-hidden="true" className={`${GLYPH_SIZE[size]} shrink-0 rounded-[2px] bg-white ring-1 ring-[#cad4d4]`}>
      {kind === "centered" && (
        <>
          <rect x="6" y="4" width="12" height="2" rx="1" fill={accent} />
          <rect x="3" y="8.5" width="18" height="0.6" fill={accent} />
          {lines(3, 11, 18, 6)}
        </>
      )}
      {kind === "side" && (
        <>
          <rect x="0" y="0" width="8" height="32" fill={accent} />
          <circle cx="4" cy="5" r="2.2" fill="#fff" opacity="0.85" />
          <rect x="10.5" y="4" width="10" height="2" rx="1" fill="#3f3f46" />
          {lines(10.5, 9, 10.5, 7)}
        </>
      )}
      {kind === "sideTint" && (
        <>
          <rect x="0" y="0" width="9" height="32" fill={accent} opacity="0.22" />
          <circle cx="4.5" cy="6" r="3" fill={accent} />
          {lines(1.5, 12, 6, 5)}
          <rect x="11.5" y="4" width="9" height="2" rx="1" fill={accent} />
          {lines(11.5, 9, 9.5, 7)}
        </>
      )}
      {kind === "rules" && (
        <>
          <rect x="3" y="4" width="11" height="2" rx="1" fill="#3f3f46" />
          <rect x="3" y="9" width="18" height="0.8" fill={accent} />
          {lines(3, 11.5, 18, 3)}
          <rect x="3" y="20" width="18" height="0.8" fill={accent} />
          {lines(3, 22.5, 18, 3)}
        </>
      )}
      {kind === "banner" && (
        <>
          <rect x="0" y="0" width="24" height="9" fill={accent} />
          <circle cx="5" cy="4.5" r="2.6" fill="#fff" opacity="0.9" />
          <rect x="9.5" y="3.5" width="10" height="2" rx="1" fill="#fff" opacity="0.9" />
          {lines(3, 12, 6, 5)}
          {lines(11, 12, 10, 6)}
        </>
      )}
      {kind === "columns" && (
        <>
          <rect x="3" y="4" width="12" height="2" rx="1" fill="#27272a" />
          <rect x="3" y="8.5" width="18" height="0.5" fill="#27272a" />
          {lines(3, 11, 6.5, 6)}
          <rect x="11" y="11" width="0.4" height="16" fill={line} />
          {lines(12.5, 11, 8.5, 6)}
        </>
      )}
      {kind === "split" && (
        <>
          <rect x="3" y="4" width="11" height="2" rx="1" fill={accent} />
          {lines(3, 8, 11, 2)}
          <rect x="16" y="3" width="5" height="6" rx="1" fill={accent} opacity="0.35" />
          {lines(3, 15, 7, 5)}
          {lines(12, 15, 9, 5)}
        </>
      )}
      {kind === "monogram" && (
        <>
          <rect x="3" y="4" width="11" height="2" rx="1" fill="#3f3f46" />
          {lines(3, 8, 10, 1)}
          <rect x="17" y="3" width="4" height="4" fill={accent} />
          <rect x="3" y="12" width="18" height="0.6" fill={accent} />
          {lines(3, 14.5, 18, 5)}
        </>
      )}
      {kind === "rail" && (
        <>
          <rect x="20" y="0" width="4" height="10" fill={accent} />
          <rect x="15" y="2" width="6.5" height="7" fill="#3f3f46" />
          <rect x="3" y="3" width="10" height="2" rx="0.4" fill="#18181b" />
          <rect x="3" y="6" width="8" height="2" rx="0.4" fill="#18181b" />
          <rect x="3" y="9.5" width="7" height="1.3" fill={accent} />
          {lines(3, 15, 6, 5)}
          {lines(11, 15, 10, 5)}
          <rect x="11" y="27" width="10" height="0.8" fill={accent} />
        </>
      )}
      {kind === "band" && (
        <>
          <rect x="8" y="2" width="8" height="1.2" rx="0.6" fill={line} />
          <rect x="2" y="4.5" width="20" height="5" fill={accent} />
          <rect x="6" y="6.4" width="12" height="1.2" rx="0.6" fill="#fff" opacity="0.85" />
          {lines(3, 13, 5.5, 6)}
          <rect x="10" y="12" width="0.4" height="17" fill={line} />
          {lines(11.5, 13, 9.5, 6)}
        </>
      )}
      {kind === "centeredSide" && (
        <>
          <rect x="5" y="3.5" width="14" height="1.6" rx="0.8" fill="#3f3f46" />
          <rect x="8" y="6.5" width="8" height="0.9" rx="0.45" fill={line} />
          <rect x="3" y="9.5" width="18" height="0.4" fill="#a1a1aa" />
          <rect x="2" y="11" width="7.5" height="19" fill="#e4e4e7" />
          {lines(3, 13, 5.5, 6)}
          {lines(11.5, 13, 9.5, 6)}
        </>
      )}
      {kind === "wave" && (
        <>
          <path d="M0 0H24V8C18 11 11 4 0 9Z" fill={accent} />
          <circle cx="18.5" cy="7.5" r="3" fill="#fff" stroke={accent} strokeWidth="0.8" />
          <rect x="3" y="3" width="9" height="1.6" rx="0.8" fill="#fff" />
          {lines(3, 13, 7.5, 4)}
          {lines(13, 13, 8, 4)}
          <path d="M0 32H24V25C17 22 9 30 0 26Z" fill={accent} />
        </>
      )}
      {kind === "geo" && (
        <>
          <path d="M0 0H13L4 9H0Z" fill={accent} />
          <path d="M24 3V9H17Z" fill={accent} opacity="0.7" />
          <rect x="0" y="10" width="8.5" height="22" fill={accent} opacity="0.16" />
          <circle cx="5" cy="7.5" r="3.4" fill="#fff" stroke={accent} strokeWidth="0.7" />
          <rect x="10" y="3.5" width="10" height="1.8" rx="0.9" fill="#27272a" />
          {lines(1.5, 14, 5.5, 5)}
          {lines(10.5, 12, 10.5, 6)}
        </>
      )}
      {kind === "diamond" && (
        <>
          <rect x="5" y="3.5" width="14" height="1.6" rx="0.8" fill="#3f3f46" />
          <rect x="8" y="6.5" width="8" height="0.9" rx="0.45" fill={line} />
          <rect x="3" y="9.5" width="18" height="0.4" fill="#a1a1aa" />
          <rect x="9.3" y="10" width="0.4" height="20" fill="#a1a1aa" />
          {[14, 21, 27].map((y) => (
            <path key={y} d={`M9.5 ${y - 1.3}L10.8 ${y}L9.5 ${y + 1.3}L8.2 ${y}Z`} fill={accent} />
          ))}
          {lines(3, 12, 5, 6)}
          {lines(11.5, 12, 9.5, 6)}
        </>
      )}
      {kind === "summary" && (
        <>
          <rect x="3" y="3.5" width="13" height="2" rx="1" fill="#27272a" />
          <rect x="3" y="7" width="6" height="0.9" rx="0.45" fill={accent} />
          {lines(3, 10.5, 18, 3, 2)}
          {lines(3, 18, 6.5, 4)}
          {lines(12, 18, 9, 4)}
        </>
      )}
    </svg>
  );
}

/**
 * Select-only combobox (WAI-ARIA APG pattern): focus stays on the trigger,
 * the active option is tracked with aria-activedescendant.
 */
function TemplateSelect({ value, onSelect, disabled }) {
  const baseId = useId();
  const labelId = `${baseId}-label`;
  const listId = `${baseId}-list`;
  const optionId = (i) => `${baseId}-opt-${OPTIONS[i]?.id}`;
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const listRef = useRef(null);
  const centerOnOpen = useRef(false);
  const typeahead = useRef({ text: "", at: 0 });
  // Pointer hover must not auto-scroll the menu; keyboard/open moves must.
  const scrollOnActive = useRef(true);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [maxHeight, setMaxHeight] = useState(null);

  const selectedIndex = Math.max(0, OPTIONS.findIndex((t) => t.id === value));
  const current = OPTIONS[selectedIndex];
  // Busy closes the list for good (it must not pop back open when re-enabled).
  if (disabled && open) setOpen(false);
  const isOpen = open && !disabled;
  const last = OPTIONS.length - 1;

  const moveActive = (next) => {
    scrollOnActive.current = true;
    setActive(next);
  };

  const openAt = (index) => {
    if (disabled) return;
    centerOnOpen.current = true;
    moveActive(Math.min(last, Math.max(0, index)));
    setOpen(true);
  };

  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) triggerRef.current?.focus();
  };

  const commit = (index) => {
    const t = OPTIONS[index];
    close();
    if (t && t.id !== value) onSelect(t.id);
  };

  const matchTypeahead = (key) => {
    const now = Date.now();
    const t = typeahead.current;
    t.text = now - t.at > 600 ? key.toLowerCase() : t.text + key.toLowerCase();
    t.at = now;
    const start = isOpen ? active : selectedIndex;
    const ordered = [...OPTIONS.slice(start + 1), ...OPTIONS.slice(0, start + 1)];
    const hit = ordered.find((o) => o.name.toLowerCase().startsWith(t.text));
    return hit ? OPTIONS.indexOf(hit) : -1;
  };

  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [isOpen]);

  // Cap the menu (280px desktop, 240px phone), shrinking to the space below the trigger
  // (6px offset + 16px gutter) on open, resize and scroll.
  useLayoutEffect(() => {
    if (!isOpen) return;
    const fit = () => {
      const bottom = triggerRef.current?.getBoundingClientRect().bottom ?? 0;
      const viewport = window.visualViewport?.height ?? window.innerHeight;
      const cap = window.matchMedia("(min-width: 640px)").matches ? MENU_CAP_DESKTOP : MENU_CAP_PHONE;
      setMaxHeight(Math.min(cap, Math.max(120, Math.floor(viewport - bottom - 6 - 16))));
    };
    fit();
    const main = triggerRef.current?.closest("main");
    main?.addEventListener("scroll", fit, { passive: true });
    window.addEventListener("resize", fit);
    window.addEventListener("scroll", fit, { passive: true });
    window.visualViewport?.addEventListener("resize", fit);
    return () => {
      main?.removeEventListener("scroll", fit);
      window.removeEventListener("resize", fit);
      window.removeEventListener("scroll", fit);
      window.visualViewport?.removeEventListener("resize", fit);
    };
  }, [isOpen]);

  // Leave room for neighbouring designs on open; arrow keys scroll only as needed.
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!isOpen || !list || !scrollOnActive.current) return;
    const option = document.getElementById(optionId(active));
    if (!option) return;
    const label = option.parentElement?.querySelector('[role="presentation"]');
    const top = option.offsetTop - (label?.offsetHeight ?? 0);
    const bottom = option.offsetTop + option.offsetHeight;
    if (centerOnOpen.current) {
      centerOnOpen.current = false;
      const rowsAbove = Math.max(0, Math.floor((list.clientHeight - (bottom - top)) / (2 * option.offsetHeight)));
      list.scrollTop = Math.max(0, top - rowsAbove * option.offsetHeight);
    } else if (top < list.scrollTop) list.scrollTop = top;
    else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
  });

  const onKeyDown = (e) => {
    if (disabled || e.altKey || e.ctrlKey || e.metaKey) return;
    const printable = e.key.length === 1 && e.key !== " ";

    if (!isOpen) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        openAt(selectedIndex);
      } else if (e.key === "Home" || e.key === "End") {
        e.preventDefault();
        openAt(e.key === "Home" ? 0 : last);
      } else if (printable) {
        const hit = matchTypeahead(e.key);
        if (hit >= 0) openAt(hit);
      }
      return;
    }

    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        moveActive(Math.min(last, active + 1));
        break;
      case "ArrowUp":
        e.preventDefault();
        moveActive(Math.max(0, active - 1));
        break;
      case "Home":
        e.preventDefault();
        moveActive(0);
        break;
      case "End":
        e.preventDefault();
        moveActive(last);
        break;
      case "PageDown":
        e.preventDefault();
        moveActive(Math.min(last, active + 4));
        break;
      case "PageUp":
        e.preventDefault();
        moveActive(Math.max(0, active - 4));
        break;
      case "Enter":
      case " ":
        e.preventDefault();
        commit(active);
        break;
      case "Escape":
        e.preventDefault();
        e.stopPropagation();
        close();
        break;
      case "Tab":
        setOpen(false);
        break;
      default:
        if (printable) {
          const hit = matchTypeahead(e.key);
          if (hit >= 0) moveActive(hit);
        }
    }
  };

  return (
    <div ref={rootRef} className="relative min-w-0 flex-1 sm:w-[210px] sm:flex-none">
      <span id={labelId} className="sr-only">
        Template
      </span>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-labelledby={labelId}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listId}
        aria-activedescendant={isOpen ? optionId(active) : undefined}
        disabled={disabled}
        onKeyDown={onKeyDown}
        // Enter/Space are handled (and default-prevented) in onKeyDown; this also blocks Firefox's keyup click.
        onKeyUp={(e) => e.key === " " && e.preventDefault()}
        onClick={() => {
          if (isOpen) close();
          else openAt(selectedIndex);
        }}
        className={`ed-focus flex h-9 w-full items-center gap-2.5 rounded-lg border bg-white pl-2 pr-2.5 text-left motion-safe:transition-colors motion-safe:duration-150 disabled:cursor-wait disabled:opacity-60 ${
          isOpen ? "border-[#0f766e]" : "border-[#d6d1c7] hover:border-[#c4beb2]"
        }`}
      >
        <LayoutGlyph id={current.id} accent={current.accentColor} size="sm" />
        <span className="flex min-w-0 flex-1 items-baseline gap-2">
          <span aria-hidden="true" className="shrink-0 text-[12.5px] text-[#57666a]">
            Template
          </span>
          <span className="truncate text-sm font-bold text-[#132326]">{current.name}</span>
        </span>
        <HiChevronDown
          aria-hidden="true"
          className={`shrink-0 text-[#57666a] motion-safe:transition-transform motion-safe:duration-150 ${isOpen ? "rotate-180" : ""}`}
        />
      </button>

      {isOpen && (
        <div
          ref={listRef}
          id={listId}
          role="listbox"
          aria-labelledby={labelId}
          tabIndex={-1}
          style={maxHeight ? { maxHeight } : undefined}
          className="ed-menu absolute left-0 right-0 top-full z-50 mt-1.5 max-h-[240px] overflow-y-auto overscroll-contain rounded-xl border border-[#e7e3db] bg-white pb-1 shadow-[0_16px_32px_-20px_rgba(19,35,38,0.4)] sm:left-auto sm:max-h-[280px] sm:w-[min(300px,calc(100vw-2rem))]"
        >
          {GROUPS.map((group) => (
            <div key={group.key} role="group" aria-labelledby={`${baseId}-${group.key}`}>
              <div
                id={`${baseId}-${group.key}`}
                role="presentation"
                className="ed-eyebrow sticky top-0 z-10 border-b border-[#f0ede6] bg-white px-3 pb-1 pt-2"
              >
                {group.label}
              </div>
              {group.items.map((t) => {
                const i = OPTIONS.indexOf(t);
                const selected = t.id === value;
                const highlighted = i === active;
                return (
                  <div
                    key={t.id}
                    id={optionId(i)}
                    role="option"
                    aria-selected={selected}
                    onPointerDown={(e) => e.preventDefault()}
                    onPointerMove={() => {
                      if (i === active) return;
                      scrollOnActive.current = false;
                      setActive(i);
                    }}
                    onClick={() => commit(i)}
                    className={`flex min-h-11 cursor-pointer items-center gap-2.5 px-3 py-1.5 ${highlighted ? "bg-[#f3f1ec]" : ""}`}
                  >
                    <LayoutGlyph id={t.id} accent={t.accentColor} size="md" />
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate text-[13.5px] leading-[18px] text-[#132326] ${selected ? "font-bold" : "font-medium"}`}>
                        {t.name}
                      </span>
                      {/* Ellipsised visually; the full text stays in the option's accessible name. */}
                      <span title={t.description} className="block truncate text-[12px] leading-4 text-[#57666a]">
                        {t.description}
                      </span>
                    </span>
                    <HiCheck aria-hidden="true" className={`shrink-0 text-[#0f766e] ${selected ? "" : "invisible"}`} />
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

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

  const template = OPTIONS.find((t) => t.id === templateId);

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
