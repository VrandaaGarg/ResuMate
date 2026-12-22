import { useEffect, useRef } from "react";
import { HiMiniArrowUp } from "react-icons/hi2";
import "./relayFooter.css";

const STIFF = 0.18;
const DAMP = 0.7;
const MAX_TILT = 6;
// Keeps a tilted tooltip's corners inside the footer.
const EDGE = 6;
const LIFT = 8;

const reduceMotion = () => Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
const isFocusVisible = (el) => {
  try {
    return el.matches(":focus-visible");
  } catch {
    return false;
  }
};

// Relay footer: identity on the left, icon links + back to top on the right, one shared cursor-following tooltip.
export default function RelayFooter({ name, mono, contacts = [], sid, jump }) {
  const rowRef = useRef(null);
  const tipRef = useRef(null);
  const labelRef = useRef(null);
  const subRef = useRef(null);
  const st = useRef({ show: false, btn: null, muted: null, x: 0, v: 0, target: 0, y: 0, pad: 0, still: true, frame: 0, timer: 0, onKey: null });

  useEffect(() => {
    const t = st.current;
    return () => {
      cancelAnimationFrame(t.frame);
      clearTimeout(t.timer);
      if (t.onKey) document.removeEventListener("keydown", t.onKey, true);
    };
  }, []);

  const render = () => {
    const t = st.current;
    const el = tipRef.current;
    const row = rowRef.current;
    if (!el || !row) return;
    const w = el.offsetWidth;
    const half = w / 2;
    const min = half + EDGE - t.pad;
    const cx = Math.min(Math.max(t.x, min), Math.max(min, row.offsetWidth + t.pad - half - EDGE));
    const left = cx - half;
    const tilt = t.still ? 0 : Math.max(-MAX_TILT, Math.min(MAX_TILT, t.v * 0.9));
    el.style.setProperty("--rl-caret", `${Math.min(Math.max(t.x - left, 10), w - 10)}px`);
    el.style.transform = `translate3d(${left}px, ${t.y}px, 0) translateY(-100%) rotate(${tilt}deg)`;
  };

  const tick = () => {
    const t = st.current;
    t.frame = 0;
    t.v = (t.v + (t.target - t.x) * STIFF) * DAMP;
    t.x += t.v;
    if (Math.abs(t.target - t.x) < 0.1 && Math.abs(t.v) < 0.05) {
      t.x = t.target;
      t.v = 0;
    } else {
      t.frame = requestAnimationFrame(tick);
    }
    render();
  };

  const hide = (now) => {
    const t = st.current;
    clearTimeout(t.timer);
    const go = () => {
      if (!now && t.btn && t.btn === document.activeElement && isFocusVisible(t.btn)) return;
      t.show = false;
      t.btn = null;
      cancelAnimationFrame(t.frame);
      t.frame = 0;
      if (tipRef.current) delete tipRef.current.dataset.show;
      if (t.onKey) document.removeEventListener("keydown", t.onKey, true);
      t.onKey = null;
    };
    if (now) go();
    else t.timer = setTimeout(go, 90);
  };

  // clientX null = keyboard focus: centred on the icon, no motion.
  const show = (btn, clientX) => {
    const t = st.current;
    const el = tipRef.current;
    const row = rowRef.current;
    if (!el || !row || t.muted === btn) return;
    clearTimeout(t.timer);
    const r = row.getBoundingClientRect();
    const b = btn.getBoundingClientRect();
    const scale = row.offsetWidth ? r.width / row.offsetWidth || 1 : 1;
    if (t.btn !== btn) {
      labelRef.current.textContent = btn.dataset.tip || "";
      subRef.current.textContent = btn.dataset.tipSub || "";
      t.btn = btn;
    }
    const x = ((clientX ?? b.left + b.width / 2) - r.left) / scale;
    t.pad = Math.max(0, (row.parentElement.getBoundingClientRect().right - r.right) / scale);
    t.y = (b.top - r.top) / scale - LIFT;
    t.target = x;
    t.still = clientX == null || reduceMotion();
    if (!t.show || t.still) {
      cancelAnimationFrame(t.frame);
      t.frame = 0;
      t.x = x;
      t.v = 0;
      render();
    } else if (!t.frame) {
      t.frame = requestAnimationFrame(tick);
    }
    if (!t.show) {
      t.show = true;
      el.dataset.show = "";
      t.onKey = (e) => {
        if (e.key !== "Escape" || !st.current.show) return;
        // Dismiss only the tooltip; keep a host <dialog> (fullscreen preview) open.
        e.preventDefault();
        e.stopPropagation();
        const { btn: b } = st.current;
        // Muted until the pointer or focus leaves; from the tooltip itself it already has.
        if (b?.matches(":hover") || b === document.activeElement) st.current.muted = b;
        hide(true);
      };
      document.addEventListener("keydown", t.onKey, true);
    }
  };

  const tipHandlers = {
    onPointerEnter: (e) => e.pointerType !== "touch" && show(e.currentTarget, e.clientX),
    onPointerMove: (e) => e.pointerType !== "touch" && show(e.currentTarget, e.clientX),
    onPointerLeave: (e) => {
      if (e.pointerType === "touch") return;
      if (st.current.muted === e.currentTarget) st.current.muted = null;
      hide(false);
    },
    onFocus: (e) => isFocusVisible(e.currentTarget) && show(e.currentTarget, null),
    onBlur: (e) => {
      if (st.current.muted === e.currentTarget) st.current.muted = null;
      hide(false);
    },
  };

  const hasLinks = contacts.length > 0;

  return (
    <footer className="cv-foot sc-foot rl-foot" id={sid("contact")} data-chrome="relay" data-links={hasLinks || undefined}>
      <div className="rl-foot__row" ref={rowRef}>
        {name && (
          <p className="rl-foot__id">
            {mono && (
              <span className="rl-foot__mark" aria-hidden="true">
                {mono}
              </span>
            )}
            <span className="rl-foot__name">{name}</span>
          </p>
        )}

        <div className="rl-foot__actions">
          {hasLinks && (
            <>
              <ul className="rl-foot__links" aria-label="Profiles">
                {contacts.map((c) => {
                  const Icon = c.icon;
                  return (
                    <li key={c.key}>
                      <a
                        className="rl-foot__btn"
                        href={c.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${c.label}${c.display && c.display !== c.label ? `, ${c.display}` : ""} (opens in new tab)`}
                        data-tip={c.label}
                        data-tip-sub={c.display && c.display !== c.label ? c.display : undefined}
                        {...tipHandlers}
                      >
                        {Icon && <Icon className="rl-foot__icon" aria-hidden="true" />}
                      </a>
                    </li>
                  );
                })}
              </ul>
              <span className="rl-foot__sep" aria-hidden="true" />
            </>
          )}
          <a
            className="rl-foot__btn rl-foot__top"
            href={`#${sid("top")}`}
            aria-label="Back to top"
            data-tip="Back to top"
            {...tipHandlers}
            onClick={(e) => {
              hide(true);
              jump(e, sid("top"));
            }}
          >
            <HiMiniArrowUp className="rl-foot__icon" aria-hidden="true" />
          </a>
        </div>

        <span
          className="rl-tip"
          ref={tipRef}
          aria-hidden="true"
          onPointerEnter={() => clearTimeout(st.current.timer)}
          onPointerLeave={() => hide(false)}
        >
          <span className="rl-tip__box">
            <span className="rl-tip__label" ref={labelRef} />
            <span className="rl-tip__sub" ref={subRef} />
          </span>
        </span>
      </div>
    </footer>
  );
}
