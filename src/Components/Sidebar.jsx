import { useCallback, useEffect, useId, useRef } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion as Motion } from "framer-motion";
import {
  HiBars3,
  HiChartBar,
  HiChevronDoubleLeft,
  HiChevronDoubleRight,
  HiClipboardDocumentCheck,
  HiDocumentArrowDown,
  HiGlobeAlt,
  HiHome,
  HiPencilSquare,
  HiSquares2X2,
  HiXMark,
} from "react-icons/hi2";
import AccountMenu from "./AccountMenu";
import Brand from "./Brand";

const NAV = [
  {
    key: "resume",
    label: "Résumé",
    items: [
      { to: "/dashboard", label: "Overview", icon: HiHome },
      { to: "/resume-form", label: "Edit content", icon: HiPencilSquare },
      { to: "/resume", label: "Design & export", icon: HiDocumentArrowDown },
      { to: "/templates", label: "Templates", icon: HiSquares2X2 },
    ],
  },
  {
    key: "portfolio",
    label: "Portfolio",
    items: [{ to: "/portfolio", label: "My portfolio", icon: HiGlobeAlt }],
  },
  {
    key: "tools",
    label: "Tools",
    items: [
      { to: "/job-fit-analyzer", label: "Job fit analyzer", icon: HiChartBar },
      { to: "/ats-checker", label: "ATS check", icon: HiClipboardDocumentCheck },
    ],
  },
];

const isPlainClick = (event) =>
  !event.defaultPrevented &&
  event.button === 0 &&
  !event.metaKey &&
  !event.ctrlKey &&
  !event.shiftKey &&
  !event.altKey;

/**
 * Link click handler that lets the current page (e.g. unsaved design edits) confirm first.
 * Modified clicks keep native behaviour; the drawer closes before any guard dialog appears.
 */
function useGuardedLink(guardRef, onNavigate) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return useCallback(
    (event, to) => {
      if (!isPlainClick(event)) return;
      onNavigate?.();
      const guard = guardRef?.current;
      if (!guard || to === pathname) return;
      event.preventDefault();
      guard(() => navigate(to));
    },
    [guardRef, onNavigate, navigate, pathname]
  );
}

function BrandLink({ onClick }) {
  return (
    <Link to="/dashboard" className="ws-brand-link" onClick={(e) => onClick(e, "/dashboard")} aria-label="ResuMate overview">
      <Brand size="sm" />
    </Link>
  );
}

function SidebarBody({ collapsed = false, guardRef, onNavigate, onClose, onToggleCollapse, closeRef }) {
  const go = useGuardedLink(guardRef, onNavigate);
  // Desktop sidebar and mobile drawer can both be mounted, so label ids must be unique per instance.
  const uid = useId();
  const tip = (label) => (collapsed ? label : undefined);

  return (
    <div className="ws-side">
      <div className="ws-brand">
        <BrandLink onClick={go} />
        {onClose && (
          <button
            ref={closeRef}
            type="button"
            className="ws-side-btn"
            style={{ marginLeft: "auto" }}
            onClick={onClose}
            aria-label="Close navigation"
          >
            <HiXMark aria-hidden="true" />
          </button>
        )}
      </div>

      <nav className="ws-nav" aria-label="Workspace">
        {NAV.map((group) => (
          <div className="ws-nav-group" key={group.key}>
            <div className="ws-nav-label" id={`${uid}-${group.key}`}>
              {group.label}
            </div>
            <ul className="ws-nav-list" aria-labelledby={`${uid}-${group.key}`}>
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end
                      className="ws-navlink"
                      onClick={(e) => go(e, item.to)}
                      title={tip(item.label)}
                    >
                      <Icon aria-hidden="true" />
                      <span className="ws-navlink-text">{item.label}</span>
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="ws-side-foot">
        {onToggleCollapse && (
          <button
            type="button"
            className="ws-siderow ws-siderow-muted ws-collapse"
            onClick={onToggleCollapse}
            aria-expanded={!collapsed}
            title={tip("Expand sidebar")}
          >
            {collapsed ? <HiChevronDoubleRight aria-hidden="true" /> : <HiChevronDoubleLeft aria-hidden="true" />}
            <span className="ws-navlink-text">{collapsed ? "Expand sidebar" : "Collapse sidebar"}</span>
          </button>
        )}
        <div className="ws-account">
          <AccountMenu
            variant={onClose ? "drawer" : "sidebar"}
            collapsed={collapsed}
            guardRef={guardRef}
            onNavigate={onNavigate}
          />
        </div>
      </div>
    </div>
  );
}

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

function MobileDrawer({ open, onClose, guardRef }) {
  const panelRef = useRef(null);
  const closeRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    const onKey = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab" || !panelRef.current) return;
      const nodes = [...panelRef.current.querySelectorAll(FOCUSABLE)];
      if (!nodes.length) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    // Growing into the desktop layout swaps the drawer for the persistent sidebar.
    const desktop = window.matchMedia("(min-width: 1024px)");
    const onWide = (e) => e.matches && onClose();

    document.addEventListener("keydown", onKey);
    desktop.addEventListener("change", onWide);
    return () => {
      document.removeEventListener("keydown", onKey);
      desktop.removeEventListener("change", onWide);
      document.body.style.overflow = overflow;
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <>
          <Motion.div
            key="backdrop"
            className="ws-drawer-backdrop"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          />
          <Motion.div
            key="drawer"
            ref={panelRef}
            id="ws-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            className="ws-drawer"
            initial={{ x: "-100%", opacity: 0.6 }}
            animate={{ x: 0, opacity: 1, transition: { duration: 0.22, ease: [0.2, 0.7, 0.2, 1] } }}
            exit={{ x: "-100%", opacity: 0.6, transition: { duration: 0.16, ease: [0.4, 0, 1, 1] } }}
          >
            <SidebarBody guardRef={guardRef} onNavigate={onClose} onClose={onClose} closeRef={closeRef} />
          </Motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

/** Compact mobile header (<1024px) that opens the navigation dialog. */
export function MobileBar({ open, onOpen, guardRef }) {
  const go = useGuardedLink(guardRef);
  return (
    <header className="ws-mobilebar">
      <button
        type="button"
        className="ws-side-btn"
        onClick={onOpen}
        aria-label="Open navigation"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="ws-drawer"
      >
        <HiBars3 aria-hidden="true" />
      </button>
      <BrandLink onClick={go} />
    </header>
  );
}

/** Persistent desktop sidebar (≥1024px) plus the mobile navigation dialog. */
const Sidebar = ({ collapsed, onToggleCollapse, mobileOpen, onMobileClose, guardRef }) => (
  <>
    <aside className="ws-sidebar" data-collapsed={collapsed ? "true" : "false"} aria-label="Sidebar">
      <SidebarBody collapsed={collapsed} guardRef={guardRef} onToggleCollapse={onToggleCollapse} />
    </aside>
    <MobileDrawer open={mobileOpen} onClose={onMobileClose} guardRef={guardRef} />
  </>
);

export default Sidebar;
