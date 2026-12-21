import { useRef, useState } from "react";
import { HiCamera, HiCloudArrowUp, HiExclamationCircle, HiEyeSlash, HiPhoto, HiUser } from "react-icons/hi2";
import PhotoPicker from "../PhotoPicker.jsx";
import showSuccessToast from "../showSuccessToast";
import { PanelSection, RangeField, Segmented, SwatchPicker } from "./EditorControls.jsx";
import { contrastColor, initialsFor, photoSource } from "../../utils/portrait.js";

const INITIAL_SWATCHES = ["#0f172a", "#0369a1", "#0f766e", "#4d7c0f", "#b45309", "#9f1239", "#6d28d9", "#475569"];
const SHAPE_RADIUS = { circle: "9999px", rounded: "28%", square: "2px" };
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

function FocusPad({ url, settings, onChange, disabled }) {
  const padRef = useRef(null);
  const { x = 50, y = 50 } = settings.photoPosition ?? {};
  const zoom = settings.photoZoom ?? 1;

  const setFromPointer = (e) => {
    const rect = padRef.current?.getBoundingClientRect();
    if (!rect) return;
    onChange({
      photoPosition: {
        x: Math.round(clamp(((e.clientX - rect.left) / rect.width) * 100, 0, 100)),
        y: Math.round(clamp(((e.clientY - rect.top) / rect.height) * 100, 0, 100)),
      },
    });
  };

  const onKeyDown = (e) => {
    const step = e.shiftKey ? 10 : 2;
    const delta = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!delta) return;
    e.preventDefault();
    onChange({ photoPosition: { x: clamp(x + delta[0], 0, 100), y: clamp(y + delta[1], 0, 100) } });
  };

  return (
    <div
      ref={padRef}
      tabIndex={disabled ? -1 : 0}
      role="group"
      aria-label={`Photo focus point: ${x}% across, ${y}% down. Use arrow keys to adjust, hold Shift for bigger steps.`}
      onPointerDown={(e) => {
        if (disabled) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        setFromPointer(e);
      }}
      onPointerMove={(e) => {
        if (!disabled && e.currentTarget.hasPointerCapture(e.pointerId)) setFromPointer(e);
      }}
      onKeyDown={disabled ? undefined : onKeyDown}
      className="ed-focus relative aspect-square w-[104px] shrink-0 cursor-crosshair touch-none overflow-hidden rounded-lg border border-[color:var(--ws-warm-line,#e7e3db)] bg-[#f6f8f8]"
    >
      <img
        src={url}
        alt=""
        draggable={false}
        className="h-full w-full object-cover"
        style={{ objectPosition: `${x}% ${y}%`, transform: `scale(${zoom})`, transformOrigin: `${x}% ${y}%` }}
      />
      {/* Crosshair guides through the focus point */}
      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 w-px bg-white/60" style={{ left: `${x}%` }} />
      <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 h-px bg-white/60" style={{ top: `${y}%` }} />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#0f766e]/70 ring-1 ring-[#132326]/40"
        style={{ left: `${x}%`, top: `${y}%` }}
      />
    </div>
  );
}

export default function PhotoPanel({
  settings,
  resume,
  profileUrl,
  onChange,
  upload,
  removePhoto,
  busy,
  onBusyChange,
}) {
  const [customOpen, setCustomOpen] = useState(false);

  const mode = settings.photoMode;
  const srcFor = (photoMode) => photoSource({ ...settings, photoMode }, resume, profileUrl);
  const profileSrc = srcFor("profile");
  const resumeSrc = srcFor("resume");
  const customSrc = srcFor("custom");
  const hasCustom = Boolean(customSrc);
  const customSelected = mode === "custom" || customOpen;

  const sources = [
    { value: "initials", label: "Initials", hint: "Monogram from your name", icon: <HiUser />, available: true },
    {
      value: "profile",
      label: "Profile photo",
      hint: profileSrc ? "From your account" : "Add one on your Profile page",
      icon: <HiCamera />,
      available: Boolean(profileSrc),
      url: profileSrc,
    },
    {
      value: "resume",
      label: "Résumé photo",
      hint: resumeSrc ? "From your résumé details" : "None in your résumé details",
      icon: <HiPhoto />,
      available: Boolean(resumeSrc),
      url: resumeSrc,
    },
    {
      value: "custom",
      label: "Custom upload",
      hint: hasCustom ? "Only for this template" : "Upload a photo for this template",
      icon: <HiCloudArrowUp />,
      available: true,
      url: customSrc,
    },
    { value: "hidden", label: "No photo", hint: "Hide the photo slot", icon: <HiEyeSlash />, available: true },
  ];

  const pick = (value) => {
    if (value === "custom") {
      setCustomOpen(true);
      if (hasCustom) onChange({ photoMode: "custom" });
      return;
    }
    setCustomOpen(false);
    onChange({ photoMode: value });
  };

  const current = sources.find((s) => s.value === mode);
  const imageUrl = current?.url && current.available ? current.url : null;
  const unavailable = current && !current.available && mode !== "custom";
  const showShape = mode !== "hidden";

  return (
    <>
      <PanelSection title="Photo source" hint="Every layout can show a photo or a monogram.">
        <div role="radiogroup" aria-label="Photo source" className="grid grid-cols-1 gap-1.5">
          {sources.map((s) => {
            const active = s.value === "custom" ? customSelected : s.value === mode && !customOpen;
            return (
              <button
                key={s.value}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={!s.available || busy}
                onClick={() => pick(s.value)}
                className="ed-choice ed-focus"
              >
                <span
                  aria-hidden="true"
                  className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[color:var(--ws-warm-line,#e7e3db)] text-[12px] font-bold"
                  style={
                    s.value === "initials"
                      ? { backgroundColor: settings.initialsBackground, color: contrastColor(settings.initialsBackground), borderColor: "transparent" }
                      : { backgroundColor: "#f6f8f8", color: "#57666a" }
                  }
                >
                  {s.value === "initials" ? (
                    initialsFor(resume?.name)
                  ) : s.url && s.available ? (
                    <img src={s.url} alt="" className="h-full w-full object-cover" />
                  ) : (
                    s.icon
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13.5px] font-medium leading-5 text-[#132326]">{s.label}</span>
                  <span className="block truncate text-[12px] leading-4 text-[#57666a]">{s.hint}</span>
                </span>
                <span aria-hidden="true" className="ed-radio" />
              </button>
            );
          })}
        </div>

        {unavailable && (
          <p role="status" className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12.5px] leading-[18px] text-amber-900">
            <HiExclamationCircle aria-hidden="true" className="mt-0.5 shrink-0" />
            The selected photo isn&apos;t available, so your initials are shown instead.
          </p>
        )}

        {customSelected && (
          <div className="mt-3">
            <PhotoPicker
              url={settings.customImageUrl || ""}
              label="Custom photo"
              disabled={busy}
              onBusyChange={onBusyChange}
              onUpload={async (file) => {
                await upload(file);
                setCustomOpen(false);
                showSuccessToast("Photo uploaded and saved");
              }}
              onRemove={async () => {
                await removePhoto();
                setCustomOpen(false);
                showSuccessToast("Photo removed");
              }}
            />
          </div>
        )}
      </PanelSection>

      {mode === "initials" && (
        <PanelSection title="Monogram colour">
          <SwatchPicker
            label="Initials background"
            value={settings.initialsBackground}
            swatches={INITIAL_SWATCHES}
            onChange={(c) => onChange({ initialsBackground: c })}
          />
        </PanelSection>
      )}

      {showShape && (
        <PanelSection title="Shape & size">
          <div className="space-y-4">
            <Segmented
              label="Photo shape"
              value={settings.photoShape}
              onChange={(v) => onChange({ photoShape: v })}
              options={["circle", "rounded", "square"].map((shape) => ({
                value: shape,
                label: shape[0].toUpperCase() + shape.slice(1),
                icon: (
                  <span
                    aria-hidden="true"
                    className="h-3 w-3 shrink-0 border-[1.5px] border-current"
                    style={{ borderRadius: SHAPE_RADIUS[shape] }}
                  />
                ),
              }))}
            />
            <RangeField
              label="Size"
              value={settings.photoSize}
              min={52}
              max={160}
              step={2}
              format={(v) => `${v}px`}
              onChange={(v) => onChange({ photoSize: v })}
            />
          </div>
        </PanelSection>
      )}

      {imageUrl && mode !== "initials" && mode !== "hidden" && (
        <PanelSection title="Framing" hint="Drag the point onto the face, then zoom to taste.">
          <div className="flex flex-col gap-4 min-[360px]:flex-row">
            <FocusPad url={imageUrl} settings={settings} onChange={onChange} disabled={busy} />
            <div className="min-w-0 flex-1 space-y-3">
              <RangeField
                label="Across"
                value={settings.photoPosition?.x ?? 50}
                min={0}
                max={100}
                format={(v) => `${v}%`}
                onChange={(v) => onChange({ photoPosition: { ...settings.photoPosition, x: v } })}
              />
              <RangeField
                label="Down"
                value={settings.photoPosition?.y ?? 50}
                min={0}
                max={100}
                format={(v) => `${v}%`}
                onChange={(v) => onChange({ photoPosition: { ...settings.photoPosition, y: v } })}
              />
            </div>
          </div>
          <div className="mt-4">
            <RangeField
              label="Zoom"
              value={settings.photoZoom ?? 1}
              min={1}
              max={2}
              step={0.05}
              format={(v) => `${v.toFixed(2)}×`}
              onChange={(v) => onChange({ photoZoom: v })}
            />
          </div>
        </PanelSection>
      )}
    </>
  );
}
