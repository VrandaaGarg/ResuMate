import { memo, useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion as Motion, useReducedMotion } from "framer-motion";
import { HiArrowRight, HiCamera, HiChevronLeft, HiChevronRight } from "react-icons/hi2";
import { FaFont } from "react-icons/fa6";
import TemplatePreview from "../Portrait/TemplatePreview.jsx";
import { templates } from "../../utils/portrait.js";
import { writePreference } from "../../utils/workspacePreferences.js";

const COUNT = templates.length;

// Shortest signed distance from the active slide, e.g. -1 = left neighbour.
const offsetOf = (index, current) => {
  let d = (index - current + COUNT) % COUNT;
  if (d > COUNT / 2) d -= COUNT;
  return d;
};

const layoutFor = (width) => {
  if (width < 400) return { card: 176, shift: 124, sideScale: 0.76, sideOpacity: 0.45 };
  if (width < 640) return { card: 200, shift: 150, sideScale: 0.78, sideOpacity: 0.5 };
  if (width < 1024) return { card: 260, shift: 240, sideScale: 0.82, sideOpacity: 0.7 };
  return { card: 320, shift: 330, sideScale: 0.84, sideOpacity: 0.75 };
};

const TemplateCarousel = () => {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const [current, setCurrent] = useState(0);
  const [layout, setLayout] = useState(() => layoutFor(typeof window === "undefined" ? 1280 : window.innerWidth));
  const touchStart = useRef(null);

  useEffect(() => {
    const onResize = () => setLayout(layoutFor(window.innerWidth));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const go = useCallback((delta) => setCurrent((c) => (c + delta + COUNT) % COUNT), []);

  const choose = (id) => {
    // Survives the login/sign-up redirect; /resume reads it on mount.
    writePreference("selectedTemplate", id);
    navigate("/resume");
  };

  const active = templates[current];
  const stageHeight = Math.round((layout.card * 297) / 210) + 24;

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Resume templates"
      className="relative mx-auto w-full max-w-6xl px-3 sm:px-4 md:px-0"
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") go(-1);
        if (e.key === "ArrowRight") go(1);
      }}
    >
      <div className="mb-6 flex min-h-[5.5rem] flex-col items-center justify-center text-center" aria-live="polite">
        <Motion.div
          key={active.id}
          initial={reduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <span className="sr-only">
            Template {current + 1} of {COUNT}:
          </span>
          <h3 className="flex flex-wrap items-center justify-center gap-2 text-lg font-bold text-gray-900 md:text-2xl">
            {active.name}
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ${
                active.photoDefault ? "bg-sky-50 text-sky-700 ring-sky-200" : "bg-slate-50 text-slate-600 ring-slate-200"
              }`}
            >
              {active.photoDefault ? <HiCamera aria-hidden="true" /> : <FaFont aria-hidden="true" />}
              {active.photoDefault ? "Portrait first" : "Text first"}
            </span>
          </h3>
          <p className="mx-auto mt-1 max-w-md px-2 text-sm text-gray-600 md:text-base">{active.description}</p>
        </Motion.div>
      </div>

      <div
        className="relative w-full overflow-hidden"
        style={{ height: stageHeight }}
        onTouchStart={(e) => {
          touchStart.current = e.targetTouches[0].clientX;
        }}
        onTouchEnd={(e) => {
          if (touchStart.current == null) return;
          const dx = e.changedTouches[0].clientX - touchStart.current;
          touchStart.current = null;
          if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
        }}
      >
        {templates.map((t, i) => {
          const d = offsetOf(i, current);
          const shown = Math.abs(d) <= 1;
          const center = d === 0;
          return (
            <Motion.div
              key={t.id}
              role="group"
              aria-roledescription="slide"
              aria-label={`${t.name}, ${i + 1} of ${COUNT}`}
              aria-hidden={!shown}
              inert={!shown}
              className="absolute left-1/2 top-3"
              style={{ width: layout.card, marginLeft: -layout.card / 2, transformOrigin: "center top" }}
              initial={false}
              animate={{
                x: shown ? d * layout.shift : Math.sign(d) * layout.shift * 1.6,
                scale: center ? 1 : shown ? layout.sideScale : 0.7,
                opacity: center ? 1 : shown ? layout.sideOpacity : 0,
                zIndex: center ? 3 : shown ? 2 : 0,
              }}
              transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 260, damping: 32 }}
            >
              <button
                type="button"
                tabIndex={shown ? 0 : -1}
                onClick={() => (center ? choose(t.id) : go(d))}
                aria-label={center ? `Use the ${t.name} template` : `Show ${t.name}`}
                className="group relative block w-full overflow-hidden rounded-[3px] bg-white text-left shadow-[0_2px_4px_rgba(15,23,42,0.06),0_24px_60px_-24px_rgba(15,23,42,0.45)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-400/60"
              >
                {Math.abs(d) <= 2 ? (
                  <TemplatePreview templateId={t.id} eager={shown} />
                ) : (
                  <div className="aspect-[210/297] w-full bg-white" />
                )}
                {center && (
                  <span className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center bg-gradient-to-t from-slate-900/55 to-transparent pb-5 pt-16 opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">
                    <span className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-900 shadow-lg">
                      Use this template <HiArrowRight aria-hidden="true" />
                    </span>
                  </span>
                )}
              </button>
            </Motion.div>
          );
        })}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-white to-transparent" />
      </div>

      <div className="mt-6 flex flex-col items-center gap-4">
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => go(-1)}
            aria-label="Previous template"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-slate-700 shadow ring-1 ring-slate-200 transition hover:text-sky-700 hover:ring-sky-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          >
            <HiChevronLeft className="text-lg" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => choose(active.id)}
            className="inline-flex min-w-0 items-center gap-2 whitespace-nowrap rounded-full bg-gradient-to-r from-sky-600 to-blue-600 px-4 py-2.5 sm:px-5 text-sm font-semibold text-white shadow-lg transition hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2"
          >
            Use {active.name} <HiArrowRight aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => go(1)}
            aria-label="Next template"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-slate-700 shadow ring-1 ring-slate-200 transition hover:text-sky-700 hover:ring-sky-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          >
            <HiChevronRight className="text-lg" aria-hidden="true" />
          </button>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-1">
          {templates.map((t, i) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setCurrent(i)}
              aria-label={`Go to ${t.name}`}
              aria-current={i === current ? "true" : undefined}
              className="group flex h-6 items-center px-0.5 focus-visible:outline-none"
            >
              <span
                className={`block h-1.5 rounded-full transition-all duration-300 group-focus-visible:ring-2 group-focus-visible:ring-sky-500 group-focus-visible:ring-offset-1 ${
                  i === current ? "w-6 bg-sky-600" : "w-1.5 bg-slate-300 group-hover:bg-slate-400"
                }`}
              />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};

export default memo(TemplateCarousel);
