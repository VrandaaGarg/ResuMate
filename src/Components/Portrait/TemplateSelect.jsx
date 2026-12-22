// src/Components/Portrait/TemplateSelect.jsx
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { HiCheck, HiChevronDown, HiMagnifyingGlass, HiXMark } from "react-icons/hi2";
import { templates } from "../../utils/portrait.js";

const byName = (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
const GROUPS = [
  { key: "photo", label: "With photo", items: templates.filter((t) => t.photoDefault).sort(byName) },
  { key: "plain", label: "Without photo", items: templates.filter((t) => !t.photoDefault).sort(byName) },
];

// Case-, accent- and space-insensitive: "fo LIO" finds Folio.
const normalize = (s) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, "");

const filterGroups = (query) => {
  const q = normalize(query);
  return GROUPS.map((g) => ({ ...g, items: q ? g.items.filter((t) => normalize(t.name).includes(q)) : g.items })).filter(
    (g) => g.items.length,
  );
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
  mocha: "sideTint",
  dusk: "band",
  gild: "banner",
  press: "columns",
  axis: "diamond",
  mist: "centered",
  parchment: "summary",
  ember: "rightOrganic",
  vector: "angleRight",
  carbon: "sideStripe",
  saffron: "rightCol",
  harbor: "sideBand",
  crest: "darkBanner",
};

// sm: trigger (24×18); md: menu rows (32×24, the viewBox's own 3:4 ratio).
const GLYPH_SIZE = { sm: "h-6 w-[18px]", md: "h-8 w-6" };
// Menu height caps; the space left below the trigger wins when it is smaller.
const MENU_CAP_DESKTOP = 320;
const MENU_CAP_PHONE = 264;
const MENU_GAP = 6;
const MENU_GUTTER = 8;
// Below this on both sides, sticky heading + search leave no room for a row: overlay instead.
const MENU_MIN = 132;

function LayoutGlyph({ id, accent = "#52525b", size = "md" }) {
  const kind = GLYPH_KIND[id] ?? "rules";
  const tone = accent;
  const line = "#d4d4d8";
  const lines = (x, y, w, n, gap = 3, fill = line) =>
    Array.from({ length: n }, (_, i) => (
      <rect key={`${x}-${y}-${i}`} x={x} y={y + i * gap} width={i % 3 === 2 ? w * 0.7 : w} height="1.2" rx="0.6" fill={fill} />
    ));
  const inkLines = (x, y, w, n) => lines(x, y, w, n, 3, "rgba(255,255,255,0.32)");
  return (
    <svg viewBox="0 0 24 32" aria-hidden="true" className={`${GLYPH_SIZE[size]} shrink-0 rounded-[2px] bg-white ring-1 ring-[#cad4d4]`}>
      {kind === "centered" && (
        <>
          <rect x="6" y="4" width="12" height="2" rx="1" fill={tone} />
          <rect x="3" y="8.5" width="18" height="0.6" fill={tone} />
          {lines(3, 11, 18, 6)}
        </>
      )}
      {kind === "side" && (
        <>
          <rect x="0" y="0" width="8" height="32" fill={tone} />
          <circle cx="4" cy="5" r="2.2" fill="#fff" opacity="0.85" />
          <rect x="10.5" y="4" width="10" height="2" rx="1" fill="#3f3f46" />
          {lines(10.5, 9, 10.5, 7)}
        </>
      )}
      {kind === "sideTint" && (
        <>
          <rect x="0" y="0" width="9" height="32" fill={tone} opacity="0.22" />
          <circle cx="4.5" cy="6" r="3" fill={tone} />
          {lines(1.5, 12, 6, 5)}
          <rect x="11.5" y="4" width="9" height="2" rx="1" fill={tone} />
          {lines(11.5, 9, 9.5, 7)}
        </>
      )}
      {kind === "rules" && (
        <>
          <rect x="3" y="4" width="11" height="2" rx="1" fill="#3f3f46" />
          <rect x="3" y="9" width="18" height="0.8" fill={tone} />
          {lines(3, 11.5, 18, 3)}
          <rect x="3" y="20" width="18" height="0.8" fill={tone} />
          {lines(3, 22.5, 18, 3)}
        </>
      )}
      {kind === "banner" && (
        <>
          <rect x="0" y="0" width="24" height="9" fill={tone} />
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
          <rect x="3" y="4" width="11" height="2" rx="1" fill={tone} />
          {lines(3, 8, 11, 2)}
          <rect x="16" y="3" width="5" height="6" rx="1" fill={tone} opacity="0.35" />
          {lines(3, 15, 7, 5)}
          {lines(12, 15, 9, 5)}
        </>
      )}
      {kind === "monogram" && (
        <>
          <rect x="3" y="4" width="11" height="2" rx="1" fill="#3f3f46" />
          {lines(3, 8, 10, 1)}
          <rect x="17" y="3" width="4" height="4" fill={tone} />
          <rect x="3" y="12" width="18" height="0.6" fill={tone} />
          {lines(3, 14.5, 18, 5)}
        </>
      )}
      {kind === "rail" && (
        <>
          <rect x="20" y="0" width="4" height="10" fill={tone} />
          <rect x="15" y="2" width="6.5" height="7" fill="#3f3f46" />
          <rect x="3" y="3" width="10" height="2" rx="0.4" fill="#18181b" />
          <rect x="3" y="6" width="8" height="2" rx="0.4" fill="#18181b" />
          <rect x="3" y="9.5" width="7" height="1.3" fill={tone} />
          {lines(3, 15, 6, 5)}
          {lines(11, 15, 10, 5)}
          <rect x="11" y="27" width="10" height="0.8" fill={tone} />
        </>
      )}
      {kind === "band" && (
        <>
          <rect x="8" y="2" width="8" height="1.2" rx="0.6" fill={line} />
          <rect x="2" y="4.5" width="20" height="5" fill={tone} />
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
          <path d="M0 0H24V8C18 11 11 4 0 9Z" fill={tone} />
          <circle cx="18.5" cy="7.5" r="3" fill="#fff" stroke={tone} strokeWidth="0.8" />
          <rect x="3" y="3" width="9" height="1.6" rx="0.8" fill="#fff" />
          {lines(3, 13, 7.5, 4)}
          {lines(13, 13, 8, 4)}
          <path d="M0 32H24V25C17 22 9 30 0 26Z" fill={tone} />
        </>
      )}
      {kind === "geo" && (
        <>
          <path d="M0 0H13L4 9H0Z" fill={tone} />
          <path d="M24 3V9H17Z" fill={tone} opacity="0.7" />
          <rect x="0" y="10" width="8.5" height="22" fill={tone} opacity="0.16" />
          <circle cx="5" cy="7.5" r="3.4" fill="#fff" stroke={tone} strokeWidth="0.7" />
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
            <path key={y} d={`M9.5 ${y - 1.3}L10.8 ${y}L9.5 ${y + 1.3}L8.2 ${y}Z`} fill={tone} />
          ))}
          {lines(3, 12, 5, 6)}
          {lines(11.5, 12, 9.5, 6)}
        </>
      )}
      {kind === "summary" && (
        <>
          <rect x="3" y="3.5" width="13" height="2" rx="1" fill="#27272a" />
          <rect x="3" y="7" width="6" height="0.9" rx="0.45" fill={tone} />
          {lines(3, 10.5, 18, 3, 2)}
          {lines(3, 18, 6.5, 4)}
          {lines(12, 18, 9, 4)}
        </>
      )}
      {/* Ember: black right column, orange organic portrait straddling its edge. */}
      {kind === "rightOrganic" && (
        <>
          <rect x="15.5" y="0" width="8.5" height="32" fill="#18181b" />
          <path d="M16.2 2.6C18.6 1.4 21.6 2.2 22.1 4.9C22.6 7.6 20.9 10.2 18.1 10.3C15.2 10.4 13.3 8.3 13.6 5.9C13.8 4.4 14.7 3.3 16.2 2.6Z" fill={tone} />
          <rect x="3" y="4" width="9" height="2" rx="1" fill="#18181b" />
          <rect x="3" y="7.5" width="5" height="1" rx="0.5" fill={tone} />
          {lines(3, 12, 10, 6)}
          {inkLines(17.5, 14, 5, 5)}
        </>
      )}
      {/* Vector: dark right column under an angled orange banner. */}
      {kind === "angleRight" && (
        <>
          <rect x="16" y="0" width="8" height="32" fill="#1f2328" />
          <path d="M0 0H24V5.5L0 11Z" fill={tone} />
          <rect x="3" y="3" width="9" height="1.8" rx="0.9" fill="#fff" />
          <circle cx="20" cy="13" r="2.4" fill="#fff" opacity="0.9" />
          {lines(3, 14, 10.5, 6)}
          {inkLines(17.5, 18, 5, 4)}
        </>
      )}
      {/* Carbon: dark left column edged with an accent (gold) stripe. */}
      {kind === "sideStripe" && (
        <>
          <rect x="0" y="0" width="8" height="32" fill="#202226" />
          <rect x="8" y="0" width="1.1" height="32" fill={tone} />
          <circle cx="4" cy="5.5" r="2.4" fill="#fff" opacity="0.85" />
          {inkLines(1.5, 12, 5, 5)}
          <rect x="11" y="4" width="9.5" height="2" rx="1" fill="#202226" />
          <rect x="11" y="7.5" width="5" height="0.9" rx="0.45" fill={tone} />
          {lines(11, 11, 10, 6)}
        </>
      )}
      {/* Saffron: yellow right column. */}
      {kind === "rightCol" && (
        <>
          <rect x="15" y="0" width="9" height="32" fill={tone} />
          <circle cx="19.5" cy="6" r="2.8" fill="#fff" stroke="#27272a" strokeWidth="0.5" />
          <rect x="3" y="4" width="9.5" height="2" rx="1" fill="#27272a" />
          {lines(3, 8.5, 7, 1)}
          {lines(3, 12, 10, 6)}
          {lines(16.5, 12, 6, 5, 3, "rgba(39,39,42,0.28)")}
        </>
      )}
      {/* Harbor: accent sidebar with a gold band folded across the header. */}
      {kind === "sideBand" && (
        <>
          <rect x="0" y="0" width="8" height="32" fill={tone} />
          <rect x="8" y="3" width="16" height="6" fill="#f4c64a" />
          <circle cx="4" cy="6" r="2.6" fill="#fff" opacity="0.9" />
          <rect x="10.5" y="5" width="9" height="1.8" rx="0.9" fill="#1f2a37" />
          {inkLines(1.5, 13, 5, 5)}
          {lines(10.5, 12, 10.5, 6)}
        </>
      )}
      {/* Crest: charcoal header with accent (gold) section badges. */}
      {kind === "darkBanner" && (
        <>
          <rect x="0" y="0" width="24" height="9.5" fill="#25282d" />
          <rect x="2.5" y="2" width="5.5" height="5.5" fill="#fff" opacity="0.9" />
          <rect x="10" y="3" width="10" height="1.8" rx="0.9" fill="#fff" />
          <rect x="10" y="6" width="6" height="0.9" rx="0.45" fill={tone} />
          {[13, 22].map((y) => (
            <rect key={y} x="3" y={y} width="2.2" height="2.2" rx="0.4" fill={tone} />
          ))}
          {lines(6.5, 13.5, 14.5, 2)}
          {lines(6.5, 22.5, 14.5, 2)}
        </>
      )}
    </svg>
  );
}

/**
 * Searchable select (WAI-ARIA APG combobox with listbox popup).
 * The trigger is a menu button; the in-menu search field is the combobox and tracks
 * the active option with aria-activedescendant, so typing and arrowing never move focus.
 */
export default function TemplateSelect({ value, onSelect, disabled }) {
  const baseId = useId();
  const labelId = `${baseId}-label`;
  const valueId = `${baseId}-value`;
  const listId = `${baseId}-list`;
  const statusId = `${baseId}-status`;
  const optionId = (id) => `${baseId}-opt-${id}`;
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const inputRef = useRef(null);
  const scrollRef = useRef(null);
  const centerOnOpen = useRef(false);
  const focusSearchOnOpen = useRef(false);
  const lastPointer = useRef("mouse");
  // Hover must not auto-scroll the menu; keyboard, open and filter moves must.
  const scrollOnActive = useRef(true);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  // Explicit keyboard/hover choice; null falls back to the derived default below.
  const [pickedId, setPickedId] = useState(null);
  const [maxHeight, setMaxHeight] = useState(null);
  // "down" | "up" | "overlay" (covers the trigger, pinned to the visible viewport top).
  const [placement, setPlacement] = useState("down");
  const [overlayTop, setOverlayTop] = useState(0);

  const current = templates.find((t) => t.id === value) ?? templates[0];
  // Busy closes the list for good (it must not pop back open when re-enabled).
  if (disabled && open) setOpen(false);
  const isOpen = open && !disabled;

  const groups = filterGroups(query);
  const visible = groups.flatMap((g) => g.items);
  const picked = visible.find((t) => t.id === pickedId);
  const active = picked ?? (query.trim() ? visible[0] : visible.find((t) => t.id === current.id));
  const activeId = active?.id ?? null;
  const activeIndex = active ? visible.indexOf(active) : -1;
  const last = visible.length - 1;

  const moveActive = (index) => {
    if (!visible.length) return;
    scrollOnActive.current = true;
    setPickedId(visible[Math.min(last, Math.max(0, index))].id);
  };

  const openMenu = ({ initialQuery = "", focusSearch = true } = {}) => {
    if (disabled) return;
    centerOnOpen.current = !initialQuery;
    focusSearchOnOpen.current = focusSearch;
    scrollOnActive.current = true;
    setQuery(initialQuery);
    setPickedId(null);
    setOpen(true);
  };

  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) triggerRef.current?.focus();
  };

  const commit = (t) => {
    close();
    if (t && t.id !== value) onSelect(t.id);
  };

  const changeQuery = (next) => {
    scrollOnActive.current = true;
    setQuery(next);
    setPickedId(null);
  };

  const clearQuery = () => {
    changeQuery("");
    inputRef.current?.focus();
  };

  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [isOpen]);

  useLayoutEffect(() => {
    if (!isOpen || !focusSearchOnOpen.current) return;
    focusSearchOnOpen.current = false;
    inputRef.current?.focus({ preventScroll: true });
  }, [isOpen]);

  // Fit the menu to the visible (visual-viewport) space below the trigger, or above it when
  // below is short and above is roomier (e.g. phone keyboard open). Re-runs on resize/scroll.
  useLayoutEffect(() => {
    if (!isOpen) return;
    const fit = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const vv = window.visualViewport;
      const viewTop = vv?.offsetTop ?? 0;
      const viewBottom = viewTop + (vv?.height ?? window.innerHeight);
      const cap = window.matchMedia("(min-width: 640px)").matches ? MENU_CAP_DESKTOP : MENU_CAP_PHONE;
      const below = viewBottom - rect.bottom - MENU_GAP - MENU_GUTTER;
      const above = rect.top - viewTop - MENU_GAP - MENU_GUTTER;
      if (Math.max(above, below) < MENU_MIN) {
        setPlacement("overlay");
        setOverlayTop(Math.round(viewTop + MENU_GUTTER - rect.top));
        setMaxHeight(Math.max(0, Math.floor(Math.min(cap, viewBottom - viewTop - 2 * MENU_GUTTER))));
        return;
      }
      const up = below < cap && above > below;
      setPlacement(up ? "up" : "down");
      setMaxHeight(Math.max(0, Math.floor(Math.min(cap, up ? above : below))));
    };
    fit();
    const main = triggerRef.current?.closest("main");
    main?.addEventListener("scroll", fit, { passive: true });
    window.addEventListener("resize", fit);
    window.addEventListener("scroll", fit, { passive: true });
    window.visualViewport?.addEventListener("resize", fit);
    window.visualViewport?.addEventListener("scroll", fit);
    return () => {
      main?.removeEventListener("scroll", fit);
      window.removeEventListener("resize", fit);
      window.removeEventListener("scroll", fit);
      window.visualViewport?.removeEventListener("resize", fit);
      window.visualViewport?.removeEventListener("scroll", fit);
    };
  }, [isOpen]);

  // A new size or side can push the active row out of view; let the effect below re-reveal it.
  useLayoutEffect(() => {
    scrollOnActive.current = true;
  }, [maxHeight, placement]);

  // Keep the active row clear of its sticky group title (search sits outside the scroller); centre it on open.
  useLayoutEffect(() => {
    const list = scrollRef.current;
    if (!isOpen || !list || !activeId || !scrollOnActive.current) return;
    const option = document.getElementById(optionId(activeId));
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

  // Shared list navigation for the search field (and the trigger after a touch open).
  const navigate = (e) => {
    switch (e.key) {
      case "ArrowDown":
        moveActive(activeIndex < 0 ? 0 : activeIndex + 1);
        break;
      case "ArrowUp":
        moveActive(activeIndex < 0 ? last : activeIndex - 1);
        break;
      case "PageDown":
        moveActive(activeIndex + 4);
        break;
      case "PageUp":
        moveActive(Math.max(0, activeIndex - 4));
        break;
      default:
        return false;
    }
    e.preventDefault();
    return true;
  };

  const onSearchKeyDown = (e) => {
    if (e.nativeEvent.isComposing) return;
    if (navigate(e)) return;
    if (e.key === "Enter") {
      e.preventDefault();
      if (active) commit(active);
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      // First Escape clears a search; the next one closes.
      if (query) changeQuery("");
      else close();
    } else if (e.key === "Tab") {
      if (e.shiftKey) {
        e.preventDefault();
        close();
      } else {
        // Unmount the menu now and start from the trigger, so the browser's own Tab lands on the next control.
        flushSync(() => setOpen(false));
        triggerRef.current?.focus();
      }
    }
  };

  const onTriggerKeyDown = (e) => {
    if (disabled || e.altKey || e.ctrlKey || e.metaKey) return;
    const printable = e.key.length === 1 && e.key !== " ";

    if (!isOpen) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        openMenu();
      } else if (printable) {
        // Type-to-search straight from the closed trigger.
        e.preventDefault();
        openMenu({ initialQuery: e.key });
      }
      return;
    }

    // Touch-opened menu: hand keys over to the search field.
    if (navigate(e) || printable) {
      if (printable) {
        e.preventDefault();
        changeQuery(query + e.key);
      }
      inputRef.current?.focus({ preventScroll: true });
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  };

  const onRootBlur = (e) => {
    // Focus moved somewhere else entirely (e.g. screen-reader navigation): close quietly.
    if (isOpen && e.relatedTarget && !rootRef.current?.contains(e.relatedTarget)) setOpen(false);
  };

  const count = visible.length;
  const status = query.trim() ? (count ? `${count} template${count === 1 ? "" : "s"} found` : "No templates found") : "";

  return (
    <div ref={rootRef} onBlur={onRootBlur} className="relative min-w-0 flex-1 sm:w-[210px] sm:flex-none">
      <span id={labelId} className="sr-only">
        Template
      </span>
      <button
        ref={triggerRef}
        type="button"
        aria-labelledby={`${labelId} ${valueId}`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={isOpen ? listId : undefined}
        disabled={disabled}
        onKeyDown={onTriggerKeyDown}
        // Enter/Space are handled (and default-prevented) in onKeyDown; this also blocks Firefox's keyup click.
        onKeyUp={(e) => e.key === " " && e.preventDefault()}
        onPointerDown={(e) => {
          lastPointer.current = e.pointerType;
        }}
        onClick={(e) => {
          if (isOpen) return close();
          // Keyboard (detail 0) and mouse focus the search; touch avoids popping the on-screen keyboard.
          const touch = e.detail !== 0 && (lastPointer.current === "touch" || lastPointer.current === "pen");
          openMenu({ focusSearch: !touch });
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
          <span id={valueId} className="truncate text-sm font-bold text-[#132326]">
            {current.name}
          </span>
        </span>
        <HiChevronDown
          aria-hidden="true"
          className={`shrink-0 text-[#57666a] motion-safe:transition-transform motion-safe:duration-150 ${isOpen ? "rotate-180" : ""}`}
        />
      </button>

      {isOpen && (
        <div
          style={{ ...(maxHeight != null && { maxHeight }), ...(placement === "overlay" && { top: overlayTop }) }}
          className={`ed-menu absolute left-0 right-0 z-50 ${{ down: "top-full mt-1.5", up: "bottom-full mb-1.5", overlay: "" }[placement]} flex max-h-[264px] flex-col overflow-hidden rounded-xl border border-[#e7e3db] bg-white shadow-[0_16px_32px_-20px_rgba(19,35,38,0.4)] sm:left-auto sm:max-h-[320px] sm:w-[min(300px,calc(100vw-2rem))]`}
        >
          <div className="relative shrink-0 border-b border-[#f0ede6] p-1.5">
            <HiMagnifyingGlass aria-hidden="true" className="pointer-events-none absolute left-[18px] top-1/2 -translate-y-1/2 text-[15px] text-[#57666a]" />
            <input
              ref={inputRef}
              type="text"
              role="combobox"
              aria-label="Search templates"
              aria-autocomplete="list"
              aria-expanded="true"
              aria-controls={listId}
              aria-activedescendant={active ? optionId(active.id) : undefined}
              aria-describedby={statusId}
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="go"
              placeholder="Search templates"
              value={query}
              onChange={(e) => changeQuery(e.target.value)}
              onKeyDown={onSearchKeyDown}
              // 16px on phones stops iOS zooming into the field.
              className="h-9 w-full rounded-lg border border-transparent bg-[#f8f6f1] pl-8 pr-8 text-base text-[#132326] outline-none placeholder:text-[#7b878a] motion-safe:transition-[background-color,border-color,box-shadow] motion-safe:duration-150 focus:border-[#0f766e] focus:bg-white focus:shadow-[0_0_0_3px_rgba(15,118,110,0.14)] sm:text-[13px]"
            />
            {query && (
              <button
                type="button"
                tabIndex={-1}
                aria-label="Clear search"
                onPointerDown={(e) => e.preventDefault()}
                onClick={clearQuery}
                className="absolute right-3 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-[#57666a] hover:bg-[#ece9e2] hover:text-[#132326]"
              >
                <HiXMark aria-hidden="true" className="text-[15px]" />
              </button>
            )}
          </div>

          <span id={statusId} role="status" className="sr-only">
            {status}
          </span>

          <div ref={scrollRef} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <div id={listId} role="listbox" aria-labelledby={labelId} className="pb-1">
              {groups.map((group) => {
                const headingId = `${baseId}-${group.key}`;
                return (
                  <div key={group.key} role="group" aria-labelledby={headingId}>
                    <div
                      id={headingId}
                      role="presentation"
                      className="ed-eyebrow sticky top-0 z-10 flex items-baseline justify-between border-b border-[#f0ede6] bg-white px-3 pb-1 pt-2"
                    >
                      {group.label}
                      <span aria-hidden="true" className="font-medium tabular-nums tracking-normal text-[#8a9598]">
                        {group.items.length}
                      </span>
                    </div>
                    {group.items.map((t) => {
                      const selected = t.id === value;
                      const highlighted = t.id === activeId;
                      return (
                        <div
                          key={t.id}
                          id={optionId(t.id)}
                          role="option"
                          aria-selected={selected}
                          onPointerDown={(e) => e.preventDefault()}
                          onPointerMove={() => {
                            if (highlighted) return;
                            scrollOnActive.current = false;
                            setPickedId(t.id);
                          }}
                          onClick={() => commit(t)}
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
                );
              })}
            </div>

            {!count && (
              <div className="flex flex-col items-center px-4 pb-5 pt-6 text-center">
                <span aria-hidden="true" className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg border border-[#e7e3db] bg-[#f8f6f1] text-[#57666a]">
                  <HiMagnifyingGlass />
                </span>
                <p className="text-[13px] font-bold text-[#132326]">No templates match</p>
                <p className="mt-0.5 max-w-full truncate text-[12px] text-[#57666a]">“{query.trim()}”</p>
                <button
                  type="button"
                  tabIndex={-1}
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={clearQuery}
                  className="mt-3 rounded-md px-2 py-1 text-[12.5px] font-bold text-[#0f766e] hover:bg-[#e5f2ed]"
                >
                  Clear search
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
