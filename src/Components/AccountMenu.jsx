import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  HiArrowRightOnRectangle,
  HiChevronDown,
  HiChevronUpDown,
  HiHome,
  HiUserCircle,
} from "react-icons/hi2";
import { useAuth } from "../Contexts/AuthContext";
import { useProfilePhoto } from "../Contexts/ProfilePhotoContext";
import showErrorToast from "./showErrorToast";
import showSuccessToast from "./showSuccessToast";
import "./AccountMenu.css";

const preloadProfile = () => import("../Pages/Profile").catch(() => {});

const GAP = 8;
const EDGE = 8;
// Below this much room on either side the menu overlays the viewport instead of squeezing.
const MIN_SCROLL = 140;

const initialsOf = (user) => {
  const source = (user?.displayName || user?.email || "").trim();
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  return ((parts[0]?.[0] || "") + (parts[1]?.[0] || "")).toUpperCase() || "R";
};

const isPlainClick = (event) =>
  !event.defaultPrevented &&
  event.button === 0 &&
  !event.metaKey &&
  !event.ctrlKey &&
  !event.shiftKey &&
  !event.altKey;

const menuItems = (menu) => [...(menu?.querySelectorAll('[role="menuitem"]') ?? [])];
const focusItem = (menu, index) => {
  const list = menuItems(menu);
  if (list.length) list[(index + list.length) % list.length].focus();
};

function Avatar({ user, photo, size }) {
  // Remember the URL that failed so a new photo gets a fresh attempt without an effect.
  const [failed, setFailed] = useState("");
  const showPhoto = Boolean(photo) && failed !== photo;
  return (
    <span className="am-avatar" data-size={size} aria-hidden="true">
      {showPhoto ? (
        <img src={photo} alt="" referrerPolicy="no-referrer" draggable="false" onError={() => setFailed(photo)} />
      ) : (
        initialsOf(user)
      )}
    </span>
  );
}

const clamp = (value, min, max) => Math.min(Math.max(value, min), Math.max(min, max));

/**
 * Vertical slot beside the trigger: the preferred side if it fits, else the other side, else the
 * roomier side with internal scrolling, else (very short viewports) the full viewport height.
 */
function fitVertical(r, height, vh, preferUp) {
  const below = vh - r.bottom - GAP - EDGE;
  const above = r.top - GAP - EDGE;
  const down = (max) => ({ top: r.bottom + GAP, maxHeight: max, up: false });
  const up = (h, max) => ({ top: r.top - GAP - h, maxHeight: max, up: true });

  for (const side of preferUp ? ["up", "down"] : ["down", "up"]) {
    if (side === "down" && height <= below) return down();
    if (side === "up" && height <= above) return up(height);
  }
  if (Math.max(below, above) >= MIN_SCROLL) return below >= above ? down(below) : up(above, above);
  return { top: EDGE, maxHeight: vh - EDGE * 2, up: below < above };
}

const CB_CONTAIN = /paint|layout|strict|content/;

/**
 * Viewport offset of the box that `position: fixed` resolves against. Normally the viewport (0,0);
 * a transformed/filtered/contained ancestor (e.g. the drawer mid-slide) becomes the containing block.
 * Reads ancestors only, never the menu's own (scale-animated) box.
 */
function fixedOrigin(menu) {
  for (let node = menu.parentElement; node && node !== document.documentElement; node = node.parentElement) {
    const s = getComputedStyle(node);
    if (
      s.transform !== "none" ||
      s.perspective !== "none" ||
      s.filter !== "none" ||
      (s.backdropFilter && s.backdropFilter !== "none") ||
      /transform|perspective|filter/.test(s.willChange) ||
      CB_CONTAIN.test(s.contain)
    ) {
      const rect = node.getBoundingClientRect();
      return { x: rect.left + node.clientLeft, y: rect.top + node.clientTop };
    }
  }
  return { x: 0, y: 0 };
}

const triggerVisible = (trigger) => trigger.isConnected && trigger.getClientRects().length > 0;

/**
 * Writes fixed-position styles straight onto the menu so it stays inside the viewport.
 * Sizes come from offsetWidth/offsetHeight (layout size, unaffected by the open animation's scale).
 * Returns false when the trigger is not rendered (e.g. hidden at a breakpoint).
 */
function placeMenu(variant, collapsed, trigger, menu) {
  if (!triggerVisible(trigger)) return false;
  const r = trigger.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return false;
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;
  const anchored = variant !== "header" && !collapsed;

  const { scrollTop } = menu;
  Object.assign(menu.style, {
    maxHeight: "none",
    width: anchored ? `${Math.max(r.width, 228)}px` : "",
  });
  const width = menu.offsetWidth;
  const height = menu.offsetHeight;
  const box = fixedOrigin(menu);

  let left;
  let top;
  let maxHeight;
  let origin;
  if (collapsed && variant === "sidebar") {
    left = r.right + GAP + 2;
    maxHeight = vh - EDGE * 2;
    top = clamp(r.bottom - height, EDGE, vh - Math.min(height, maxHeight) - EDGE);
    origin = "bottom left";
  } else {
    const slot = fitVertical(r, height, vh, anchored);
    left = anchored ? clamp(r.left, EDGE, vw - width - EDGE) : clamp(r.right - width, EDGE, vw - width - EDGE);
    top = slot.top;
    maxHeight = slot.maxHeight;
    origin = `${slot.up ? "bottom" : "top"} ${anchored ? "left" : "right"}`;
  }

  Object.assign(menu.style, {
    top: `${Math.round(top - box.y)}px`,
    left: `${Math.round(left - box.x)}px`,
    maxHeight: maxHeight === undefined ? "" : `${Math.floor(maxHeight)}px`,
    transformOrigin: origin,
  });
  menu.scrollTop = scrollTop;
  return true;
}

/**
 * Account trigger + dropdown shared by the public header, desktop sidebar and mobile drawer.
 *
 * - `variant`: "header" | "sidebar" | "drawer"
 * - `collapsed`: sidebar rail mode (avatar-only trigger, menu opens to the right)
 * - `guardRef`: ref to the workspace unsaved-changes guard, `guard(action)`
 * - `onNavigate`: called before any plain-click action (the drawer closes itself with it)
 */
export default function AccountMenu({ variant = "header", collapsed = false, guardRef, onNavigate }) {
  const { user, logout } = useAuth();
  const photo = useProfilePhoto() || "";
  const navigate = useNavigate();
  const location = useLocation();
  const { pathname } = location;
  const uid = useId();
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const focusTarget = useRef("menu");
  const signingOut = useRef(false);
  const [open, setOpen] = useState(false);
  // True once the menu has been positioned and is visible (focusable).
  const [ready, setReady] = useState(false);
  // Inside an aria-modal dialog (the drawer) the menu must live in that dialog's subtree.
  const [portalRoot, setPortalRoot] = useState(null);

  // Any navigation (including back/forward to an earlier entry) or account switch closes the menu.
  const resetToken = `${location.key}|${user?.uid ?? ""}`;
  const [seenToken, setSeenToken] = useState(resetToken);
  if (seenToken !== resetToken) {
    setSeenToken(resetToken);
    setOpen(false);
    setReady(false);
  }

  const isRail = variant === "sidebar" && collapsed;
  const name = user?.displayName || (variant === "header" ? user?.email?.split("@")[0] : "") || "Your account";
  const menuId = `${uid}-menu`;
  const nameId = `${uid}-name`;
  const mailId = `${uid}-mail`;

  const close = useCallback((restoreFocus) => {
    setOpen(false);
    setReady(false);
    if (restoreFocus) triggerRef.current?.focus();
  }, []);

  const openMenu = (target) => {
    focusTarget.current = target;
    preloadProfile();
    setPortalRoot(triggerRef.current?.closest('[aria-modal="true"]') ?? document.body);
    setOpen(true);
  };

  // Positioning only: places on open / rail change, then re-places only when the anchor actually moves. Never moves focus.
  useLayoutEffect(() => {
    if (!open || !triggerRef.current || !menuRef.current) return;
    let anchor = "";
    let frame = 0;
    const anchorKey = (trigger) => {
      const r = trigger.getBoundingClientRect();
      return `${r.left}|${r.top}|${r.width}|${r.height}|${window.innerWidth}|${window.innerHeight}`;
    };
    const place = () => {
      const trigger = triggerRef.current;
      const menu = menuRef.current;
      if (!trigger || !menu) return;
      // Trigger hidden (sidebar ↔ drawer breakpoint, header layout change): nothing to anchor to.
      if (!placeMenu(variant, collapsed, trigger, menu)) return close(false);
      anchor = anchorKey(trigger);
      setReady(true);
    };
    // Coalesced to one check per frame; the menu is re-measured only if the trigger or viewport changed.
    const sync = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const trigger = triggerRef.current;
        if (!trigger) return;
        if (!triggerVisible(trigger)) return close(false);
        if (anchorKey(trigger) !== anchor) place();
      });
    };
    // Only scrollers that contain the trigger can move it; .ws-main and the menu's own scrolling are ignored.
    const onScroll = (event) => {
      const scroller = event.target === document ? document.documentElement : event.target;
      if (scroller instanceof Node && scroller.contains(triggerRef.current)) sync();
    };
    place();

    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(sync) : null;
    observer?.observe(triggerRef.current);
    window.addEventListener("resize", sync);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("resize", sync);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open, variant, collapsed, close]);

  // Initial focus once the menu is visible; hidden (visibility: hidden) elements cannot take focus.
  useLayoutEffect(() => {
    const menu = menuRef.current;
    if (!ready || !menu) return;
    const target = focusTarget.current;
    if (target === "first") focusItem(menu, 0);
    else if (target === "last") focusItem(menu, -1);
    else menu.focus({ preventScroll: true });
  }, [ready]);

  useEffect(() => {
    if (!open) return;
    // Capture phase: runs before the drawer's document listener, so the first Escape only closes this menu.
    const onKey = (event) => {
      const inMenu = menuRef.current?.contains(document.activeElement);
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        close(true);
      } else if (event.key === "Tab") {
        if (!inMenu) return close(false);
        event.preventDefault();
        event.stopPropagation();
        close(true);
      }
    };
    const onPointer = (event) => {
      const t = event.target;
      if (menuRef.current?.contains(t) || triggerRef.current?.contains(t)) return;
      close(false);
    };
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onPointer, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerdown", onPointer, true);
    };
  }, [open, close]);

  if (!user) return null;

  const onTriggerKeyDown = (event) => {
    if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (open) focusItem(menuRef.current, 0);
      else openMenu("first");
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (open) focusItem(menuRef.current, -1);
      else openMenu("last");
    }
  };

  const onMenuKeyDown = (event) => {
    const menu = menuRef.current;
    const list = menuItems(menu);
    const index = list.indexOf(document.activeElement);
    const keys = {
      ArrowDown: () => focusItem(menu, index + 1),
      ArrowUp: () => focusItem(menu, index < 0 ? -1 : index - 1),
      Home: () => focusItem(menu, 0),
      End: () => focusItem(menu, -1),
    };
    if (keys[event.key]) {
      event.preventDefault();
      keys[event.key]();
      return;
    }
    if (event.key.length === 1 && /\S/.test(event.key)) {
      const char = event.key.toLowerCase();
      const ordered = [...list.slice(index + 1), ...list.slice(0, index + 1)];
      ordered.find((node) => node.textContent.trim().toLowerCase().startsWith(char))?.focus();
    }
  };

  const onLinkClick = (event, to) => {
    if (!isPlainClick(event)) return;
    close(variant !== "drawer");
    onNavigate?.();
    const guard = guardRef?.current;
    if (!guard || to === pathname) return;
    event.preventDefault();
    guard(() => navigate(to));
  };

  const handleSignOut = () => {
    close(variant !== "drawer");
    onNavigate?.();
    const signOut = async () => {
      if (signingOut.current) return;
      signingOut.current = true;
      try {
        await logout();
        navigate("/");
        showSuccessToast("Logged out successfully!");
      } catch {
        showErrorToast("Couldn’t sign out. Please try again.");
      } finally {
        signingOut.current = false;
      }
    };
    const guard = guardRef?.current;
    if (guard) guard(signOut);
    else signOut();
  };

  const links = [
    variant === "header" && { to: "/dashboard", label: "Dashboard", icon: HiHome },
    { to: "/profile", label: "Profile", icon: HiUserCircle, preload: true },
  ].filter(Boolean);

  // Portaled into <body> the menu sits outside every landmark, so it gets its own named one.
  // Inside the drawer dialog it is already contained, so it stays unwrapped there.
  const withLandmark = (node) =>
    portalRoot === document.body ? (
      <nav aria-label="Account" className="am-landmark">
        {node}
      </nav>
    ) : (
      node
    );

  const TriggerIcon = variant === "header" ? HiChevronDown : HiChevronUpDown;

  return (
    <div className="am-root" data-variant={variant}>
      <button
        ref={triggerRef}
        type="button"
        className="am-trigger"
        data-variant={variant}
        data-rail={isRail ? "true" : undefined}
        data-active={pathname === "/profile" ? "true" : undefined}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={isRail || variant === "header" ? `Account: ${name}` : undefined}
        title={isRail ? `Account: ${name}` : undefined}
        onClick={(event) => (open ? close(false) : openMenu(event.detail === 0 ? "first" : "menu"))}
        onKeyDown={onTriggerKeyDown}
        onPointerEnter={preloadProfile}
        onFocus={preloadProfile}
      >
        <Avatar user={user} photo={photo} size={variant === "header" ? "md" : "sm"} />
        <span className="am-trigger-text">
          <span className="am-trigger-name">{name}</span>
          {variant !== "header" && user.email && <span className="am-trigger-mail">{user.email}</span>}
        </span>
        <TriggerIcon className="am-trigger-chev" aria-hidden="true" />
      </button>

      {open &&
        portalRoot &&
        createPortal(
          withLandmark(
          <div
            ref={menuRef}
            id={menuId}
            role="menu"
            tabIndex={-1}
            aria-labelledby={nameId}
            aria-describedby={user.email ? mailId : undefined}
            className="am-menu"
            data-variant={variant}
            data-ready={ready ? "true" : "false"}
            onKeyDown={onMenuKeyDown}
          >
            <div className="am-identity" role="none">
              <Avatar user={user} photo={photo} size="lg" />
              <div className="am-identity-text">
                <span className="am-identity-name" id={nameId}>
                  {name}
                </span>
                {user.email && (
                  <span className="am-identity-mail" id={mailId}>
                    {user.email}
                  </span>
                )}
              </div>
            </div>

            <div className="am-group" role="none">
              {links.map((link) => {
                const Icon = link.icon;
                return (
                  <Link
                    key={link.to}
                    to={link.to}
                    role="menuitem"
                    tabIndex={-1}
                    className="am-item"
                    aria-current={pathname === link.to ? "page" : undefined}
                    onPointerEnter={link.preload ? preloadProfile : undefined}
                    onFocus={link.preload ? preloadProfile : undefined}
                    onClick={(event) => onLinkClick(event, link.to)}
                  >
                    <Icon aria-hidden="true" />
                    <span>{link.label}</span>
                  </Link>
                );
              })}
            </div>

            <div className="am-sep" role="separator" />

            <div className="am-group" role="none">
              <button type="button" role="menuitem" tabIndex={-1} className="am-item am-item-danger" onClick={handleSignOut}>
                <HiArrowRightOnRectangle aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
          ),
          portalRoot
        )}
    </div>
  );
}
