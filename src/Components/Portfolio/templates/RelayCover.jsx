import { useEffect, useRef } from "react";
import "./relayCover.css";

// Relay cover: grayscale at rest; on card hover, keyboard focus or touch, the whole image turns to color
// as a fine shimmer of ~4px cells, each fading in at a dithered offset. While running the <img> is
// hidden and two canvases carry it: color masked by m and a CSS-grayscale twin masked by 1 - m, summed
// with plus-lighter so alpha stays exact. Masks are our own cols x rows ImageData (no readback), scaled
// up unsmoothed; once revealed the canvases hide and the <img> drops its filter (data-pix="lit").

const IN_MS = 680;
const OUT_MS = 450;
const CELL_CSS = 4;
const FADE = 0.5; // share of the run each cell spends fading; the rest is spread across cell offsets
const TOUCH_HOLD_MS = 1400;
// Without additive blending the two layers would let the card show through, so the colors switch instantly.
const canAdd = () => Boolean(window.CSS?.supports?.("mix-blend-mode", "plus-lighter"));

function coverRect(nw, nh, w, h, pos) {
  const scale = Math.max(w / nw, h / nh);
  const dw = nw * scale;
  const dh = nh * scale;
  return { x: (w - dw) * pos[0], y: (h - dh) * pos[1], w: dw, h: dh };
}

function objectPosition(img) {
  const parts = getComputedStyle(img).objectPosition.split(/\s+/);
  const pct = (v) => (v && v.endsWith("%") ? Number.parseFloat(v) / 100 : 0.5);
  return [pct(parts[0]), pct(parts[1])];
}

function reducedMotion() {
  return typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function focusVisible(el) {
  try {
    return el.matches(":focus-visible");
  } catch {
    return true;
  }
}

// Interleaved gradient noise: evenly spread thresholds without white-noise clumps; a little jitter hides its lattice.
function ditherOffsets(cols, rows) {
  const offs = new Float32Array(cols * rows);
  for (let y = 0, k = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++, k++) {
      const ign = (52.9829189 * ((0.06711056 * x + 0.00583715 * y) % 1)) % 1;
      offs[k] = ign * 0.88 + Math.random() * 0.12;
    }
  }
  return offs;
}

const pixelRatio = () => Math.min(window.devicePixelRatio || 1, 3);

export default function RelayCover({ src, srcSet, sizes, width, height, alt, onError }) {
  const figRef = useRef(null);
  const imgRef = useRef(null);
  const colorRef = useRef(null);
  const grayRef = useRef(null);

  useEffect(() => {
    const fig = figRef.current;
    const img = imgRef.current;
    const color = colorRef.current;
    const gray = grayRef.current;
    if (!fig || !img || !color || !gray) return undefined;
    const card = fig.closest(".cv-work__item") || fig;

    const want = { hover: false, focus: false, touch: false };
    let p = 0; // 0 = gray, 1 = color
    let raf = 0;
    let last = 0;
    let touchTimer = 0;
    let field = null;

    const setState = (s) => {
      if (s) fig.dataset.pix = s;
      else delete fig.dataset.pix;
    };
    const active = () => want.hover || want.focus || want.touch;
    const ready = () => img.complete && img.naturalWidth > 0;

    const release = () => {
      if (field) field.src.width = field.src.height = field.mask.width = field.mask.height = 0;
      field = null;
      color.width = color.height = gray.width = gray.height = 0;
    };

    const draw = (w, h, srcCanvas, mask) => {
      const dpr = pixelRatio();
      const W = Math.round(w * dpr);
      const H = Math.round(h * dpr);
      const cell = Math.max(1, Math.round(CELL_CSS * dpr));
      const cols = Math.ceil(W / cell);
      const rows = Math.ceil(H / cell);

      const sctx = srcCanvas.getContext("2d");
      const mctx = mask.getContext("2d");
      const ctx = color.getContext("2d");
      const gctx = gray.getContext("2d");
      if (!sctx || !mctx || !ctx || !gctx) return false;

      srcCanvas.width = color.width = gray.width = W;
      srcCanvas.height = color.height = gray.height = H;
      const r = coverRect(img.naturalWidth, img.naturalHeight, W, H, objectPosition(img));
      sctx.imageSmoothingQuality = "high";
      sctx.drawImage(img, r.x, r.y, r.w, r.h);
      ctx.imageSmoothingEnabled = gctx.imageSmoothingEnabled = false;

      // Top half: color weights m; bottom half: gray weights 1 - m (alpha only).
      mask.width = cols;
      mask.height = rows * 2;
      const data = mctx.createImageData(cols, rows * 2);
      field = { src: srcCanvas, mask, mctx, data, ctx, gctx, offs: ditherOffsets(cols, rows), cols, rows, cell, W, H };
      return true;
    };

    const build = () => {
      const w = fig.clientWidth;
      const h = fig.clientHeight;
      if (!w || !h) return false;
      const srcCanvas = document.createElement("canvas");
      const mask = document.createElement("canvas");
      try {
        return draw(w, h, srcCanvas, mask);
      } catch {
        field = null;
        return false;
      } finally {
        if (!field) srcCanvas.width = srcCanvas.height = mask.width = mask.height = 0;
      }
    };

    const layer = (c, sy) => {
      const { src, mask, cols, rows, cell, W, H } = field;
      c.globalCompositeOperation = "source-over";
      c.clearRect(0, 0, W, H);
      c.drawImage(src, 0, 0);
      c.globalCompositeOperation = "destination-in";
      c.drawImage(mask, 0, sy, cols, rows, 0, 0, cols * cell, rows * cell);
      c.globalCompositeOperation = "source-over";
    };

    const paint = () => {
      const { offs, data, mctx, ctx, gctx, rows } = field;
      const d = data.data;
      const n = offs.length;
      const e = 0.5 - 0.5 * Math.cos(Math.PI * p);
      const spread = 1 - FADE;
      for (let k = 0; k < n; k++) {
        let m = (e - offs[k] * spread) / FADE;
        m = m <= 0 ? 0 : m >= 1 ? 1 : m * m * (3 - 2 * m);
        const a = Math.round(m * 255);
        d[k * 4 + 3] = a;
        d[(k + n) * 4 + 3] = 255 - a;
      }
      mctx.putImageData(data, 0, 0);
      layer(ctx, 0);
      layer(gctx, rows);
    };

    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    const settle = (on) => {
      stop();
      release();
      p = on ? 1 : 0;
      setState(on ? "lit" : null);
    };

    const frame = (now) => {
      raf = 0;
      if (!field) return;
      const dt = Math.min(64, now - last);
      last = now;
      const target = active() ? 1 : 0;
      const step = dt / (target ? IN_MS : OUT_MS);
      p = target > p ? Math.min(1, p + step) : Math.max(0, p - step);
      if (p !== target) {
        paint();
        raf = requestAnimationFrame(frame);
      } else if (target) {
        setState("lit");
      } else {
        settle(false);
      }
    };

    const update = () => {
      const on = active();
      if (!ready()) return settle(false);
      if (reducedMotion() || !canAdd()) return settle(on);
      if (!raf && p === (on ? 1 : 0)) {
        setState(on ? "lit" : null);
        return;
      }
      const dpr = pixelRatio();
      if (!field || field.W !== Math.round(fig.clientWidth * dpr) || field.H !== Math.round(fig.clientHeight * dpr)) {
        release();
        if (!build()) return settle(on);
      }
      try {
        paint();
      } catch {
        return settle(on);
      }
      setState("run");
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };

    const onEnter = (e) => {
      if (e.pointerType === "touch") return;
      want.hover = true;
      update();
    };
    const onLeave = (e) => {
      if (e.pointerType === "touch") return;
      want.hover = false;
      update();
    };
    const onFocusIn = (e) => {
      const next = focusVisible(e.target);
      if (next === want.focus) return;
      want.focus = next;
      update();
    };
    const onFocusOut = (e) => {
      if (e.relatedTarget && card.contains(e.relatedTarget)) return;
      if (!want.focus) return;
      want.focus = false;
      update();
    };
    const onTouchDown = (e) => {
      if (e.pointerType !== "touch") return;
      clearTimeout(touchTimer);
      want.touch = true;
      update();
    };
    const endTouch = () => {
      clearTimeout(touchTimer);
      if (!want.touch) return;
      want.touch = false;
      update();
    };
    const onTouchUp = (e) => {
      if (e.pointerType !== "touch") return;
      clearTimeout(touchTimer);
      touchTimer = setTimeout(endTouch, TOUCH_HOLD_MS);
    };
    const onTouchCancel = (e) => {
      if (e.pointerType === "touch") endTouch();
    };
    // A new currentSrc (srcset swap) invalidates any painted field.
    const onLoad = () => {
      stop();
      release();
      if (active()) update();
      else settle(false);
    };

    card.addEventListener("pointerenter", onEnter);
    card.addEventListener("pointerleave", onLeave);
    card.addEventListener("focusin", onFocusIn);
    card.addEventListener("focusout", onFocusOut);
    fig.addEventListener("pointerdown", onTouchDown);
    fig.addEventListener("pointerup", onTouchUp);
    fig.addEventListener("pointercancel", onTouchCancel);
    img.addEventListener("load", onLoad);

    return () => {
      stop();
      clearTimeout(touchTimer);
      release();
      card.removeEventListener("pointerenter", onEnter);
      card.removeEventListener("pointerleave", onLeave);
      card.removeEventListener("focusin", onFocusIn);
      card.removeEventListener("focusout", onFocusOut);
      fig.removeEventListener("pointerdown", onTouchDown);
      fig.removeEventListener("pointerup", onTouchUp);
      fig.removeEventListener("pointercancel", onTouchCancel);
      img.removeEventListener("load", onLoad);
      delete fig.dataset.pix;
    };
  }, []);

  return (
    <figure className="cv-cover rl-cover" ref={figRef}>
      <img ref={imgRef} src={src} srcSet={srcSet} sizes={sizes} width={width} height={height} alt={alt} loading="lazy" decoding="async" onError={onError} />
      <span className="rl-cover__fx" aria-hidden="true">
        <canvas className="rl-cover__gray" ref={grayRef} width={0} height={0} />
        <canvas className="rl-cover__color" ref={colorRef} width={0} height={0} />
      </span>
    </figure>
  );
}
