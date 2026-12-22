import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import PortraitDocument, { TideWave } from "./PortraitDocument.jsx";
import "./PagedResume.css";

// Fragmentation geometry, in CSS px at 96dpi. Keep in sync with PagedResume.css.
const PAGE_W = 794;
const PAGE_H = 1122;
// Entries taller than this may split across sheets; shorter ones move whole.
const LONG_ENTRY = 300;
// Sections shorter than this stay on one sheet.
const SHORT_SECTION = 170;

const isTransparent = (color) => !color || color === "transparent" || /rgba\(.*,\s*0\)$/.test(color);

const fragments = (el, box, scale) =>
  Array.from(el.getClientRects())
    .filter((r) => r.height > 0.5 && r.width > 0.5)
    .map((r) => {
      const x = (r.left - box.left) / scale;
      const col = Math.max(0, Math.floor((x + 1) / PAGE_W));
      return {
        col,
        x: x - col * PAGE_W,
        y: (r.top - box.top) / scale,
        w: r.width / scale,
        h: r.height / scale,
      };
    });

const totalHeight = (frags) => frags.reduce((sum, f) => sum + f.h, 0);

/** Applies the same keep-together policy to every copy so all sheets fragment identically. */
const applyPolicy = (flows, entryFlags, sectionFlags) => {
  flows.forEach((flow) => {
    flow.querySelectorAll(".pd-entry").forEach((el, i) => el.toggleAttribute("data-pr-flow", Boolean(entryFlags[i])));
    flow.querySelectorAll(".pd-sec").forEach((el, i) => el.toggleAttribute("data-pr-keep", Boolean(sectionFlags[i])));
  });
};

const hasOwnText = (el) => {
  for (const node of el.childNodes) if (node.nodeType === Node.TEXT_NODE && node.nodeValue.trim()) return true;
  return false;
};

// Attribute toggles that remember any value React rendered, so it can be restored exactly.
const setHidden = (el, on) => {
  const mine = el.hasAttribute("data-pr-ah");
  if (on) {
    if (!mine && el.getAttribute("aria-hidden") === "true") return;
    if (!mine) el.setAttribute("data-pr-ah", el.getAttribute("aria-hidden") ?? "");
    if (el.getAttribute("aria-hidden") !== "true") el.setAttribute("aria-hidden", "true");
  } else if (mine) {
    const prev = el.getAttribute("data-pr-ah");
    el.removeAttribute("data-pr-ah");
    if (prev) el.setAttribute("aria-hidden", prev);
    else el.removeAttribute("aria-hidden");
  }
};

const setUnfocusable = (el, on) => {
  const mine = el.hasAttribute("data-pr-tab");
  if (on && !mine) {
    el.setAttribute("data-pr-tab", el.getAttribute("tabindex") ?? "");
    el.setAttribute("tabindex", "-1");
  } else if (!on && mine) {
    const prev = el.getAttribute("data-pr-tab");
    el.removeAttribute("data-pr-tab");
    if (prev) el.setAttribute("tabindex", prev);
    else el.removeAttribute("tabindex");
  }
};

/**
 * Every sheet holds the whole document, so each copy exposes to assistive tech (and the tab order) only
 * what that sheet shows. Text blocks split across sheets are read once, on the sheet where they start.
 */
const planAccessibility = (page, box, scale) => {
  const nodes = Array.from(page.querySelectorAll("*"));
  const index = new Map(nodes.map((el, j) => [el, j]));
  const parent = nodes.map((el) => index.get(el.parentElement) ?? -1);
  const kind = new Int8Array(nodes.length); // 0 container, 1 unit (owns its text), 2 inside a unit
  const owner = new Int32Array(nodes.length).fill(-1);
  const spans = new Array(nodes.length);
  const focusCol = new Map();
  let lastContentCol = -1;

  nodes.forEach((el, j) => {
    const frags = fragments(el, box, scale);
    if (parent[j] >= 0 && kind[parent[j]] !== 0) {
      kind[j] = 2;
    } else if (hasOwnText(el) || el.tagName === "IMG") {
      kind[j] = 1;
      owner[j] = frags.length ? frags[0].col : -1;
    } else {
      spans[j] = new Set(frags.map((f) => f.col));
    }
    if (kind[j] !== 0 || el.tagName === "svg") frags.forEach((f) => (lastContentCol = Math.max(lastContentCol, f.col)));
    if (el.tagName === "A") focusCol.set(j, frags.length ? frags[0].col : 0);
  });

  const hiddenOn = (j, sheet) =>
    kind[j] === 1 ? owner[j] >= 0 && owner[j] !== sheet : kind[j] === 0 && spans[j].size > 0 && !spans[j].has(sheet);

  const apply = (copyPage, sheet) => {
    const copy = copyPage.querySelectorAll("*");
    if (copy.length !== nodes.length) return;
    const hidden = new Uint8Array(nodes.length);
    for (let j = 0; j < nodes.length; j += 1) {
      const self = hiddenOn(j, sheet);
      const inherited = parent[j] >= 0 && hidden[parent[j]] === 1;
      hidden[j] = self || inherited ? 1 : 0;
      setHidden(copy[j], self && !inherited);
    }
    focusCol.forEach((col, j) => setUnfocusable(copy[j], col !== sheet));
  };

  return { apply, lastContentCol };
};

const sameRails = (a, b) =>
  a.length === b.length &&
  a.every((r, i) => r.left === b[i].left && r.width === b[i].width && r.color === b[i].color && r.from === b[i].from && r.top === b[i].top);

/**
 * Renders the resume as real A4 sheets. Every sheet holds an identical copy of the document laid out
 * in a fixed-height multi-column flow (one column = one page); sheet N shows column N through a clip.
 * The browser decides every break, so screen and print paginate the same way.
 */
const PagedResume = ({ onPageCount, onPhotoLoadingChange, ...docProps }) => {
  const rootRef = useRef(null);
  const flowRef = useRef(null);
  const [scale, setScale] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [rails, setRails] = useState([]);
  // "accent|soft" when the template closes its last sheet with a wave backdrop (tide), else "".
  const [wave, setWave] = useState("");

  const measure = useCallback(() => {
    const root = rootRef.current;
    const flow = flowRef.current;
    const page = flow?.querySelector(".pd-page");
    if (!root || !page) return;

    const box = flow.getBoundingClientRect();
    const s = box.height / PAGE_H || 1;

    // Measure the original flow each time. A split grid entry can otherwise alternate
    // across the height threshold and keep changing the number of sheets.
    const entries = flow.querySelectorAll(".pd-entry");
    const sections = flow.querySelectorAll(".pd-sec");
    entries.forEach((el) => el.removeAttribute("data-pr-flow"));
    sections.forEach((el) => el.removeAttribute("data-pr-keep"));
    const entryFlags = Array.from(entries, (el) => totalHeight(fragments(el, box, s)) > LONG_ENTRY);
    const sectionFlags = Array.from(sections, (el) => totalHeight(fragments(el, box, s)) <= SHORT_SECTION);
    const flows = root.querySelectorAll(".paged-resume__flow");
    applyPolicy(flows, entryFlags, sectionFlags);

    const pageFrags = fragments(page, box, s);
    if (!pageFrags.length) return;
    const last = pageFrags[pageFrags.length - 1];
    const endCol = last.col;
    const docEnd = last.y + last.h;

    // Sheets are counted by real content, so a trailing fragment holding only padding or a rule is dropped.
    const a11y = planAccessibility(page, box, s);
    flows.forEach((copy, sheet) => {
      const copyPage = copy.querySelector(".pd-page");
      if (copyPage) a11y.apply(copyPage, sheet);
    });
    const sheets = Math.max(1, (a11y.lastContentCol >= 0 ? a11y.lastContentCol : endCol) + 1);

    // Opaque regions that run to the end of the document (sidebars) continue through gutters and the last sheet.
    // The page background is read unmasked, then hidden again so rails sit under seam-free region edges.
    root.removeAttribute("data-pr-bare");
    const nextRails = [];
    const candidates = [page, ...page.children, ...Array.from(page.children).flatMap((c) => Array.from(c.children))];
    candidates.forEach((el) => {
      const cs = getComputedStyle(el);
      if (isTransparent(cs.backgroundColor) || cs.position === "absolute" || cs.position === "fixed" || cs.clipPath !== "none") return;
      const frags = fragments(el, box, s);
      const end = frags[frags.length - 1];
      // A grid column can continue past a subpixel final fragment of its parent.
      if (!end || end.col < endCol || (end.col === endCol && end.y + end.h < docEnd - 1)) return;
      const first = frags[0];
      nextRails.push({
        left: Math.round(first.x * 100) / 100,
        width: Math.round(first.w * 100) / 100,
        color: cs.backgroundColor,
        from: first.col,
        top: Math.round(first.y * 100) / 100,
      });
    });
    root.setAttribute("data-pr-bare", "");

    const pageStyle = getComputedStyle(page);
    const nextWave = page.classList.contains("pd-tpl-tide")
      ? `${pageStyle.getPropertyValue("--accent").trim()}|${pageStyle.getPropertyValue("--soft").trim()}`
      : "";

    setPageCount(sheets);
    setRails((prev) => (sameRails(prev, nextRails) ? prev : nextRails));
    setWave(nextWave);
  }, []);

  // Runs after every commit: props changed, or new sheet copies mounted and need the same policy.
  useLayoutEffect(() => {
    measure();
  });

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const fit = () => {
      const width = root.clientWidth;
      if (width > 0) setScale(Math.min(1, width / PAGE_W));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(root);
    return () => ro.disconnect();
  }, []);

  // Web fonts and late images change metrics without a React render.
  useEffect(() => {
    const flow = flowRef.current;
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    const fonts = document.fonts;
    fonts?.ready.then(schedule);
    fonts?.addEventListener?.("loadingdone", schedule);
    flow?.addEventListener("load", schedule, true);
    return () => {
      cancelAnimationFrame(frame);
      fonts?.removeEventListener?.("loadingdone", schedule);
      flow?.removeEventListener("load", schedule, true);
    };
  }, [measure]);

  useEffect(() => {
    onPageCount?.(pageCount);
  }, [pageCount, onPageCount]);

  const total = String(pageCount).padStart(2, "0");
  const [waveAccent, waveSoft] = wave.split("|");
  const vectorFooter = docProps.templateId === "vector" ? {
    "--vector-footer-color": docProps.settings.accentColor,
    "--vector-footer-width": `${56.5 + docProps.settings.columnWidth}%`,
  } : undefined;

  return (
    <div
      ref={rootRef}
      className="paged-resume"
      role="group"
      aria-label={`Resume preview, ${pageCount} ${pageCount === 1 ? "page" : "pages"}`}
      style={{ "--pr-scale": scale }}
    >
      {Array.from({ length: pageCount }, (_, i) => (
        <div
          key={i}
          className="paged-resume__page"
          data-page={i + 1}
          role="group"
          aria-label={`Page ${i + 1} of ${pageCount}`}
        >
          <div className="paged-resume__label" aria-hidden="true">
            <span>
              Page <b>{String(i + 1).padStart(2, "0")}</b>
            </span>
            <span className="paged-resume__rule" />
            <span>of {total}</span>
          </div>
          <div className="paged-resume__frame">
            <div className="paged-resume__sheet" style={i === pageCount - 1 ? vectorFooter : undefined}>
              {rails.map((rail, r) =>
                i < rail.from ? null : (
                  <span
                    key={r}
                    className="paged-resume__rail"
                    style={{ left: rail.left, width: rail.width, top: i === rail.from ? rail.top : 0, background: rail.color }}
                  />
                ),
              )}
              {wave && i === pageCount - 1 && (
                <div className="paged-resume__backdrop" style={{ "--accent": waveAccent, "--soft": waveSoft }}>
                  <TideWave edge="bottom" />
                </div>
              )}
              <div
                ref={i === 0 ? flowRef : undefined}
                className="paged-resume__flow"
                style={i > 0 ? { transform: `translateX(${-i * PAGE_W}px)` } : undefined}
              >
                <div className="paged-resume__doc">
                  <PortraitDocument {...docProps} onPhotoLoadingChange={i === 0 ? onPhotoLoadingChange : undefined} />
                </div>
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

export default PagedResume;
