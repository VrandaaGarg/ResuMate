import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion as Motion, useReducedMotion } from "framer-motion";
import { HiArrowRight, HiCamera, HiCheck } from "react-icons/hi2";
import { FaFont } from "react-icons/fa6";
import TemplatePreview from "../Components/Portrait/TemplatePreview.jsx";
import { templates } from "../utils/portrait.js";
import { readPreference, writePreference } from "../utils/workspacePreferences";
import "../Components/Portrait/editor-ui.css";

const FILTERS = [
  { id: "all", label: "All", test: () => true },
  { id: "portrait", label: "Portrait first", test: (t) => t.photoDefault },
  { id: "text", label: "Text first", test: (t) => !t.photoDefault },
];

const EASE = [0.2, 0, 0, 1];

export default function Templates() {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const [filter, setFilter] = useState("all");
  const [current] = useState(() => readPreference("selectedTemplate"));

  const visible = useMemo(() => templates.filter(FILTERS.find((f) => f.id === filter).test), [filter]);

  const choose = (id) => {
    writePreference("selectedTemplate", id);
    navigate("/resume");
  };

  return (
    <div className="ed-root ws-page">
      <header className="ws-header">
        <div className="min-w-0 max-w-xl">
          <h1 className="ws-title">Templates</h1>
          <p className="ws-subtitle">
            {templates.length} live layouts shown with sample content. Pick one, then tune the photo, type, colour and sections.
          </p>
        </div>

        <div role="radiogroup" aria-label="Filter by default presentation" className="ed-seg w-full auto-cols-auto sm:w-auto">
          {FILTERS.map((f) => {
            const active = f.id === filter;
            return (
              <button
                key={f.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setFilter(f.id)}
                className="ed-seg-opt ed-focus whitespace-nowrap px-2.5 sm:px-3.5"
              >
                {f.label}
                <span
                  className={`hidden text-[12px] tabular-nums min-[400px]:inline ${active ? "text-[#0f766e]" : "text-[#57666a]"}`}
                >
                  {templates.filter(f.test).length}
                </span>
              </button>
            );
          })}
        </div>
      </header>

      <p className="-mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] leading-5 text-[#57666a]">
        <span className="ed-chip">
          <HiCamera aria-hidden="true" /> Portrait first
        </span>
        <span>starts with a photo.</span>
        <span className="ed-chip">
          <FaFont aria-hidden="true" /> Text first
        </span>
        <span>starts without. Every layout can add or hide one.</span>
      </p>

      <Motion.ul
        layout={!reduceMotion}
        className="grid grid-cols-1 gap-x-6 gap-y-8 min-[560px]:grid-cols-2 xl:grid-cols-3"
      >
        <AnimatePresence mode="popLayout" initial={false}>
          {visible.map((t, i) => {
            const inUse = current === t.id;
            return (
              <Motion.li
                key={t.id}
                layout={!reduceMotion}
                initial={reduceMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0 }}
                transition={{ duration: 0.18, ease: EASE, delay: reduceMotion ? 0 : Math.min(i, 5) * 0.025 }}
                className="flex min-w-0 flex-col"
              >
                {/* Visual card; the overlay button below is the only interactive element. */}
                <div className="ed-card relative">
                  <div className="ed-card-frame">
                    <div className="ed-card-sheet">
                      <TemplatePreview templateId={t.id} />
                    </div>
                  </div>
                  <span aria-hidden="true" className="ed-card-cta pointer-events-none absolute inset-x-0 bottom-7 flex justify-center">
                    <span className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#132326] px-3 text-[13px] font-bold text-white">
                      Use template <HiArrowRight />
                    </span>
                  </span>
                  {inUse && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute left-5 top-5 inline-flex items-center gap-1 rounded-md bg-[#0f766e] px-2 py-0.5 text-[12px] font-bold leading-5 text-white"
                    >
                      <HiCheck /> In use
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => choose(t.id)}
                    aria-label={`Use the ${t.name} template${inUse ? " (in use)" : ""}`}
                    className="ed-card-hit ed-focus absolute inset-0 z-[1] cursor-pointer rounded-xl"
                  />
                </div>

                <div className="mt-3 flex items-start justify-between gap-3 px-0.5">
                  <div className="min-w-0">
                    <h2 className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[15px] font-bold leading-[22px] text-[#132326]">
                      <span
                        aria-hidden="true"
                        className="h-2 w-2 shrink-0 rounded-full ring-1 ring-black/10"
                        style={{ backgroundColor: t.accentColor || "#8a979a" }}
                      />
                      {t.name}
                      {t.original && <span className="ed-eyebrow">Original</span>}
                    </h2>
                    <p className="mt-0.5 text-[13px] leading-[19px] text-[#57666a]">{t.description}</p>
                  </div>
                  <span className="ed-chip mt-0.5 shrink-0">
                    {t.photoDefault ? <HiCamera aria-hidden="true" /> : <FaFont aria-hidden="true" />}
                    <span className="sr-only min-[400px]:not-sr-only">{t.photoDefault ? "Portrait first" : "Text first"}</span>
                  </span>
                </div>
              </Motion.li>
            );
          })}
        </AnimatePresence>
      </Motion.ul>

      {visible.length === 0 && (
        <p className="ws-panel px-6 py-10 text-center text-sm text-[#57666a]">No templates match this filter yet.</p>
      )}
    </div>
  );
}
