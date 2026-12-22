import { useCallback, useEffect, useRef, useState } from "react";
import { HiMiniArrowUp, HiMiniArrowUpRight, HiMiniMoon, HiMiniSun } from "react-icons/hi2";
import "./SiteChrome.css";
import RelayFooter from "./templates/RelayFooter";

// Readable link text; the href itself stays untouched.
const prettyHref = (href = "") =>
  href
    .replace(/^(mailto:|tel:|[a-z][a-z0-9+.-]*:\/\/)/i, "")
    .replace(/^www\./i, "")
    .replace(/\/+$/, "");

/* ——— Masthead ——— */
export function PortfolioHeader({ name, mono, photo = "", template, items = [], active, sid, jump, barRef, dark, toggleTheme }) {
  // Any real destination gets the nav; at narrow widths it collapses behind the disclosure (CSS decides when).
  const menu = items.length > 0;
  const navId = sid("nav");
  const now = active === "home" ? "" : items.find((i) => i.key === active)?.nav || "";

  const [open, setOpen] = useState(false);
  // Remember which URL failed, so a new photo gets a fresh try and a broken one falls back to initials.
  const [failedPhoto, setFailedPhoto] = useState("");
  const showPhoto = Boolean(photo) && failedPhoto !== photo;
  if (!menu && open) setOpen(false);
  const isOpen = menu && open;

  const barEl = useRef(null);
  const burgerRef = useRef(null);
  const navRef = useRef(null);

  const setBar = useCallback(
    (node) => {
      barEl.current = node;
      if (typeof barRef === "function") barRef(node);
      else if (barRef) barRef.current = node;
    },
    [barRef]
  );

  // Scroll only the panel (never the host) so a focused link is fully visible. Layout px, scale-safe.
  const reveal = (link) => {
    const nav = navRef.current;
    if (!nav || !link || !nav.contains(link) || nav.scrollHeight <= nav.clientHeight) return;
    const gap = 8;
    const top = link.offsetTop;
    const bottom = top + link.offsetHeight;
    if (top - gap < nav.scrollTop) nav.scrollTop = Math.max(0, top - gap);
    else if (bottom + gap > nav.scrollTop + nav.clientHeight) nav.scrollTop = bottom + gap - nav.clientHeight;
  };

  const close = (restore) => {
    setOpen(false);
    if (restore) burgerRef.current?.focus({ preventScroll: true });
  };

  // While open: size the panel to the visible scroller, close on wide resize, Escape and outside press.
  // Re-runs on template change so a restyled bar is re-measured without closing.
  useEffect(() => {
    const bar = barEl.current;
    const burger = burgerRef.current;
    if (!isOpen || !bar || !burger) return undefined;
    const scroller = bar.closest("[data-portfolio-scroll]");
    let frame = 0;

    const measure = () => {
      frame = 0;
      if (getComputedStyle(burger).display === "none") {
        setOpen(false);
        return;
      }
      const bRect = bar.getBoundingClientRect();
      const scale = bar.offsetHeight ? bRect.height / bar.offsetHeight || 1 : 1;
      const viewTop = scroller ? scroller.getBoundingClientRect().top + scroller.clientTop * scale : 0;
      const viewH = scroller ? scroller.clientHeight : window.innerHeight;
      const room = Math.max(0, Math.round(viewH - (bRect.bottom - viewTop) / scale));
      // Applied directly so the panel is sized before the focused link is revealed.
      bar.style.setProperty("--sc-room", `${room}px`);
      bar.toggleAttribute("data-short", room < 360);
      reveal(document.activeElement);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };

    const onPointer = (e) => {
      if (!bar.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      // Keep Escape from also closing a host <dialog> (fullscreen preview).
      e.preventDefault();
      e.stopPropagation();
      close(true);
    };
    // WebKit: tabbing past the last control into browser chrome gives focusout a null relatedTarget,
    // so the page losing focus is the signal. In-page clicks never blur the window.
    const onWinBlur = () => {
      if (!document.hasFocus()) setOpen(false);
    };

    measure();
    const ro = new ResizeObserver(schedule);
    ro.observe(bar);
    if (scroller) ro.observe(scroller);
    const scrollTarget = scroller || window;
    scrollTarget.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    document.addEventListener("pointerdown", onPointer, true);
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("blur", onWinBlur);

    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      scrollTarget.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      document.removeEventListener("pointerdown", onPointer, true);
      document.removeEventListener("keydown", onKey, true);
      window.removeEventListener("blur", onWinBlur);
    };
  }, [isOpen, template]);

  // On open (after the panel is sized above), focus the current or first link and bring it into view.
  useEffect(() => {
    const nav = navRef.current;
    if (!isOpen || !nav) return;
    const link = nav.querySelector("[aria-current]") || nav.querySelector("a");
    link?.focus({ preventScroll: true });
    reveal(link);
  }, [isOpen]);

  const onBlur = (e) => {
    if (!isOpen) return;
    const to = e.relatedTarget;
    if (to) {
      if (!e.currentTarget.contains(to)) setOpen(false);
      return;
    }
    // Null target: a Safari click on a non-focusable spot keeps the page focused (stay open);
    // focus leaving the document does not. Checked after the focus change settles.
    requestAnimationFrame(() => {
      if (!document.hasFocus()) setOpen(false);
    });
  };

  // Arrow/Home/End move through the open panel.
  const onNavKey = (e) => {
    if (!isOpen || !navRef.current) return;
    const links = Array.from(navRef.current.querySelectorAll("a"));
    const i = links.indexOf(document.activeElement);
    const last = links.length - 1;
    const next = { ArrowDown: i < last ? i + 1 : 0, ArrowUp: i > 0 ? i - 1 : last, Home: 0, End: last }[e.key];
    if (next === undefined || !links[next]) return;
    e.preventDefault();
    links[next].focus({ preventScroll: true });
    reveal(links[next]);
  };

  const go = (e, key) => {
    setOpen(false);
    jump(e, sid(key));
  };

  const lines = template === "axis" ? 3 : 2;

  return (
    <header
      ref={setBar}
      className="cv-bar sc-bar"
      data-menu={menu || undefined}
      data-open={isOpen || undefined}
      // Focusable only by script/pointer: clicks on empty panel space stay "inside" for the focus-exit check.
      tabIndex={-1}
      onBlur={onBlur}
    >
      {menu && (
        <button
          ref={burgerRef}
          type="button"
          className="sc-burger"
          aria-label="Menu"
          aria-expanded={isOpen}
          aria-controls={navId}
          onClick={() => setOpen((o) => !o)}
        >
          <span className="sc-burger__icon" aria-hidden="true">
            {Array.from({ length: lines }, (_, i) => (
              <span key={i} />
            ))}
          </span>
        </button>
      )}

      {name && (
        <a className="sc-brand" href={`#${sid("top")}`} onClick={(e) => go(e, "top")} aria-label={`${name}, back to top`}>
          <span className="sc-brand__mark" data-photo={showPhoto || undefined} aria-hidden="true">
            {showPhoto ? (
              <img
                className="sc-brand__photo"
                src={photo}
                alt=""
                width={64}
                height={64}
                decoding="async"
                onError={() => setFailedPhoto(photo)}
              />
            ) : (
              mono
            )}
          </span>
          <span className="sc-brand__text" aria-hidden="true">
            <span className="sc-brand__name">{name}</span>
            {menu && now && (
              <span className="sc-brand__now" key={now}>
                {now}
              </span>
            )}
          </span>
        </a>
      )}

      {menu && (
        <nav
          id={navId}
          ref={navRef}
          className="sc-nav"
          aria-label="Portfolio"
          onKeyDown={onNavKey}
          onFocus={(e) => isOpen && reveal(e.target)}
        >
          <ul className="sc-nav__list">
            {items.map((it) => (
              <li key={it.key} className="sc-nav__item">
                <a
                  className="sc-nav__link"
                  href={it.href || `#${sid(it.key)}`}
                  data-key={it.key}
                  aria-current={active === it.key ? "page" : undefined}
                  onClick={(e) => go(e, it.key)}
                >
                  <span className="sc-nav__num" aria-hidden="true">
                    {it.num}
                  </span>
                  <span className="sc-nav__label">{it.nav}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}

      {toggleTheme && (
        <button
          type="button"
          className="sc-theme"
          onClick={toggleTheme}
          aria-pressed={Boolean(dark)}
          aria-label="Dark theme"
          title={dark ? "Switch to light theme" : "Switch to dark theme"}
        >
          <span className="sc-theme__track" aria-hidden="true">
            <span className="sc-theme__thumb">
              <HiMiniSun className="sc-theme__sun" />
              <HiMiniMoon className="sc-theme__moon" />
            </span>
          </span>
        </button>
      )}

      {menu && <span className="sc-scrim" aria-hidden="true" onClick={() => setOpen(false)} />}
    </header>
  );
}

/* ——— Footer ——— */
export function PortfolioFooter({ name, mono, template, contacts = [], sid, jump }) {
  if (template === "relay") return <RelayFooter name={name} mono={mono} contacts={contacts} sid={sid} jump={jump} />;
  const hasLinks = contacts.length > 0;
  const headId = sid("contact-h");

  return (
    <footer
      className="cv-foot sc-foot"
      id={sid("contact")}
      tabIndex={-1}
      data-links={hasLinks || undefined}
      data-chrome={template}
      aria-labelledby={hasLinks ? headId : undefined}
    >
      {hasLinks && (
        <div className="sc-foot__contact">
          <h2 className="sc-foot__title" id={headId} tabIndex={-1}>
            Contact
          </h2>
          <ul className="sc-foot__links">
            {contacts.map((c) => {
              const Icon = c.icon;
              const shown = prettyHref(c.href);
              return (
                <li key={c.key}>
                  <a
                    className="sc-foot__link"
                    href={c.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${c.label} (opens in new tab)`}
                  >
                    {Icon && <Icon className="sc-foot__icon" aria-hidden="true" />}
                    <span className="sc-foot__label">{c.label}</span>
                    {shown && shown !== c.label && <span className="sc-foot__href">{shown}</span>}
                    <HiMiniArrowUpRight className="sc-foot__arrow" aria-hidden="true" />
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className="sc-foot__base">
        {name && (
          <p className="sc-foot__id">
            {mono && (
              <span className="sc-foot__mark" aria-hidden="true">
                {mono}
              </span>
            )}
            <span className="sc-foot__name">{name}</span>
          </p>
        )}
        <a className="sc-foot__top" href={`#${sid("top")}`} onClick={(e) => jump(e, sid("top"))}>
          <span>Back to top</span>
          <HiMiniArrowUp aria-hidden="true" />
        </a>
      </div>
    </footer>
  );
}
