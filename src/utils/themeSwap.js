let clear = null;

export const endThemeSwap = () => clear?.();

// Leaves Cove's arched window uncovered (below the sticky bar), so its dawn/dusk stays visible from the first frame.
function sceneHole(canvas) {
  const scene = canvas.querySelector(".co-scene__window");
  if (!scene) return "";
  const c = canvas.getBoundingClientRect();
  const s = scene.getBoundingClientRect();
  const k = canvas.offsetWidth ? c.width / canvas.offsetWidth || 1 : 1;
  const bar = canvas.querySelector(".sc-bar")?.getBoundingClientRect().bottom ?? c.top;
  const px = (n) => Math.round((n / k) * 100) / 100;
  const [x, y, w, h] = [px(s.left - c.left), px(s.top - c.top), px(s.width), px(s.height)];
  const r = w / 2;
  const top = Math.max(y, px(bar - c.top));
  if (!w || !h || top >= y + h) return "";
  const spring = Math.max(top, y + r);
  const half = top < y + r ? Math.sqrt(Math.max(0, r * r - (y + r - top) ** 2)) : r;
  const page = `M0 0H${canvas.offsetWidth}V${canvas.offsetHeight}H0Z`;
  const arch = `M${x} ${spring}A${r} ${r} 0 0 1 ${x + r - half} ${top}H${x + r + half}A${r} ${r} 0 0 1 ${x + w} ${spring}V${y + h}H${x}Z`;
  return `path(evenodd, "${page}${arch}")`;
}

// Call right before changing the theme. Element color transitions pause so each page repaints once, and a veil in
// the old background color fades out on the GPU (SiteChrome.css: [data-swap] and .cv-veil).
export function softenThemeSwap(canvas, veil) {
  endThemeSwap();
  if (!canvas || !veil?.animate) return;
  const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  veil.style.backgroundColor = getComputedStyle(canvas).backgroundColor;
  veil.style.clipPath = sceneHole(canvas);
  // The inline and fullscreen previews share one theme, so both repaint.
  const canvases = document.querySelectorAll(".cv-canvas");
  canvases.forEach((el) => el.setAttribute("data-swap", ""));

  const fade = veil.animate([{ opacity: still ? 0 : 1 }, { opacity: 0 }], { duration: still ? 50 : 300, easing: "ease-out" });
  const done = () => {
    clear = null;
    fade.cancel();
    canvases.forEach((el) => el.removeAttribute("data-swap"));
  };
  clear = done;
  fade.onfinish = () => {
    if (clear === done) done();
  };
}
