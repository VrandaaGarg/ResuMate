import { memo, useEffect, useMemo, useRef, useState } from "react";
import PortraitDocument from "./PortraitDocument.jsx";
import { defaultSettings, sampleResume } from "../../utils/portrait.js";

/**
 * Non-interactive A4 thumbnail of a template filled with demo data.
 * PortraitDocument sizes itself with container units, so it scales to the card width.
 * Mounts lazily once near the viewport unless `eager` is set.
 */
function TemplatePreview({ templateId, resume, settings, profileUrl, eager = false, className = "" }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(eager);

  useEffect(() => {
    if (visible) return;
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: "300px" }
    );
    io.observe(node);
    return () => io.disconnect();
  }, [visible]);

  const resolved = useMemo(() => settings ?? defaultSettings(templateId), [settings, templateId]);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      inert
      className={`relative aspect-[210/297] w-full overflow-hidden bg-white select-none pointer-events-none ${className}`}
    >
      {visible ? (
        <PortraitDocument
          templateId={templateId}
          resume={resume ?? sampleResume}
          settings={resolved}
          profileUrl={profileUrl}
        />
      ) : (
        <div className="absolute inset-0 animate-pulse p-[8%] space-y-[4%]">
          <div className="h-[6%] w-1/2 rounded bg-slate-200" />
          <div className="h-[2%] w-1/3 rounded bg-slate-100" />
          <div className="h-[1.5%] w-full rounded bg-slate-100 mt-[8%]" />
          <div className="h-[1.5%] w-11/12 rounded bg-slate-100" />
          <div className="h-[1.5%] w-4/5 rounded bg-slate-100" />
        </div>
      )}
    </div>
  );
}

export default memo(TemplatePreview);
