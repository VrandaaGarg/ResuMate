import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { HiCamera, HiCheck, HiCloudArrowUp, HiExclamationCircle, HiMagnifyingGlassMinus, HiMagnifyingGlassPlus, HiTrash, HiUser, HiXMark } from "react-icons/hi2";
import { FaCropSimple, FaSpinner } from "react-icons/fa6";
import { validateImageFile } from "../services/fileStorage";
import "./Portrait/editor-ui.css";

const MAX_VIEWPORT = 240; // crop window, CSS px (shrinks to fit narrow screens)
const MIN_VIEWPORT = 160;
const OUTPUT_MAX = 640; // exported square, px
const MIN_SOURCE = 96;
const MAX_ZOOM = 4;
const NUDGE = 8;

// Crop position is the window centre in natural image pixels, so it survives viewport resizes.
const clampCenter = ({ cx, cy }, zoom, nw, nh) => {
  const half = Math.min(nw, nh) / (2 * zoom);
  return {
    cx: Math.min(nw - half, Math.max(half, cx)),
    cy: Math.min(nh - half, Math.max(half, cy)),
  };
};

const errorMessage = (error, fallback) =>
  (error && typeof error.message === "string" && error.message) || fallback;

/**
 * Square photo picker: choose → crop/zoom → hand the cropped File to the parent.
 * onUpload(file) / onRemove() are async and owned by the parent; throw to show an error here.
 * onBusyChange(true) while a crop is open or an upload/removal runs.
 */
const PhotoPicker = ({
  url = "",
  onUpload,
  onRemove,
  onBusyChange,
  disabled = false,
  label: labelProp,
  hint = "",
  fallback = null,
}) => {
  const label = typeof labelProp === "string" && labelProp.trim() ? labelProp.trim() : "Profile photo";
  const uid = useId();
  const inputRef = useRef(null);
  const chooseRef = useRef(null);
  const viewportRef = useRef(null);
  const cropBoxRef = useRef(null);
  const dragRef = useRef(null);
  const loadIdRef = useRef(0);
  const onBusyChangeRef = useRef(onBusyChange);
  const reportedRef = useRef(false);
  const opRef = useRef(false); // export/upload/remove in progress
  const mountedRef = useRef(false);
  const confirmTimer = useRef(null);

  const [busy, setBusy] = useState(null); // "export" | "upload" | "remove" | null
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [crop, setCrop] = useState(null); // { src, img, nw, nh }
  const [zoom, setZoom] = useState(1);
  const [center, setCenter] = useState({ cx: 0, cy: 0 });
  const [viewport, setViewport] = useState(MAX_VIEWPORT);
  const [dragging, setDragging] = useState(false);
  const [localPreview, setLocalPreview] = useState("");
  const [brokenUrl, setBrokenUrl] = useState("");
  const [dropActive, setDropActive] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  useEffect(() => {
    onBusyChangeRef.current = onBusyChange;
  }, [onBusyChange]);

  const report = useCallback((next) => {
    if (reportedRef.current === next) return;
    reportedRef.current = next;
    onBusyChangeRef.current?.(next);
  }, []);

  useEffect(() => {
    report(Boolean(crop) || Boolean(busy));
  }, [crop, busy, report]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearTimeout(confirmTimer.current);
      // A running operation clears busy itself when it settles.
      if (!opRef.current) report(false);
    };
  }, [report]);

  // Release object URLs when they are replaced or the picker unmounts.
  useEffect(() => () => crop && URL.revokeObjectURL(crop.src), [crop]);
  useEffect(() => () => localPreview && URL.revokeObjectURL(localPreview), [localPreview]);

  // Fit the crop window to its container on small screens.
  useLayoutEffect(() => {
    const box = cropBoxRef.current;
    if (!crop || !box) return;
    const fit = () =>
      setViewport(Math.max(MIN_VIEWPORT, Math.min(MAX_VIEWPORT, Math.floor(box.clientWidth))));
    fit();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    return () => observer.disconnect();
  }, [crop]);

  const locked = disabled || Boolean(busy);
  const cropLocked = Boolean(busy); // the crop stays usable even if the parent disables on busy
  const shownSrc = localPreview || (url && brokenUrl !== url ? url : "");
  const hasPhoto = Boolean(url);
  const scale = crop ? (viewport / Math.min(crop.nw, crop.nh)) * zoom : 1;
  const offset = crop ? { x: viewport / 2 - center.cx * scale, y: viewport / 2 - center.cy * scale } : { x: 0, y: 0 };

  const focusChooser = () => requestAnimationFrame(() => chooseRef.current?.focus());

  const closeCrop = () => {
    loadIdRef.current += 1;
    dragRef.current = null;
    setDragging(false);
    setCrop(null);
  };

  const openFile = async (file) => {
    if (!file || locked || crop) return;
    setError("");
    setConfirmRemove(false);

    const { isValid, errors } = validateImageFile(file);
    if (!isValid) {
      setError(errors.join(" "));
      return;
    }

    const loadId = ++loadIdRef.current;
    const src = URL.createObjectURL(file);
    const img = new Image();
    img.src = src;
    try {
      await img.decode();
    } catch {
      URL.revokeObjectURL(src);
      if (loadId === loadIdRef.current && mountedRef.current) {
        setError("We couldn't read that image. Try a different file.");
      }
      return;
    }
    if (loadId !== loadIdRef.current || !mountedRef.current) {
      URL.revokeObjectURL(src);
      return;
    }

    const nw = img.naturalWidth;
    const nh = img.naturalHeight;
    if (Math.min(nw, nh) < MIN_SOURCE) {
      URL.revokeObjectURL(src);
      setError(`That image is too small. Use one at least ${MIN_SOURCE}×${MIN_SOURCE} px.`);
      return;
    }

    setZoom(1);
    setCenter({ cx: nw / 2, cy: nh / 2 });
    setCrop({ src, img, nw, nh });
    setStatus("Photo loaded. Drag or use arrow keys to reposition, then choose Use photo.");
    requestAnimationFrame(() => viewportRef.current?.focus());
  };

  const handleInput = (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow picking the same file again
    openFile(file);
  };

  const applyZoom = (nextZoom) => {
    if (!crop || cropLocked) return;
    const z = Math.min(MAX_ZOOM, Math.max(1, nextZoom));
    setZoom(z);
    setCenter((c) => clampCenter(c, z, crop.nw, crop.nh));
  };

  // dx/dy are screen pixels; moving the image right shows more of its left side.
  const moveBy = (dx, dy) => {
    if (!crop || cropLocked) return;
    setCenter((c) => clampCenter({ cx: c.cx - dx / scale, cy: c.cy - dy / scale }, zoom, crop.nw, crop.nh));
  };

  const onPointerDown = (e) => {
    if (!crop || cropLocked) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { id: e.pointerId, sx: e.clientX, sy: e.clientY, start: center };
    setDragging(true);
  };

  const onPointerMove = (e) => {
    const d = dragRef.current;
    if (!d || d.id !== e.pointerId || !crop) return;
    setCenter(
      clampCenter(
        { cx: d.start.cx - (e.clientX - d.sx) / scale, cy: d.start.cy - (e.clientY - d.sy) / scale },
        zoom,
        crop.nw,
        crop.nh
      )
    );
  };

  const endDrag = (e) => {
    if (dragRef.current?.id !== e.pointerId) return;
    dragRef.current = null;
    setDragging(false);
  };

  const exportCrop = async (source) => {
    const side = Math.min(source.nw, source.nh) / zoom; // natural px covered by the window
    const out = Math.max(1, Math.min(OUTPUT_MAX, Math.round(side)));
    const canvas = document.createElement("canvas");
    canvas.width = out;
    canvas.height = out;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Your browser couldn't crop this image.");
    ctx.fillStyle = "#ffffff"; // flatten transparent PNGs
    ctx.fillRect(0, 0, out, out);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source.img, center.cx - side / 2, center.cy - side / 2, side, side, 0, 0, out, out);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
    if (!blob) throw new Error("Your browser couldn't crop this image.");
    return new File([blob], "profile-photo.jpg", { type: "image/jpeg", lastModified: Date.now() });
  };

  const runOp = async (kind, work) => {
    opRef.current = true;
    setBusy(kind);
    try {
      await work();
    } finally {
      opRef.current = false;
      if (mountedRef.current) setBusy(null);
      else report(false);
    }
  };

  const confirmCrop = async () => {
    if (!crop || opRef.current) return; // guards double confirm while toBlob runs
    const source = crop;
    setError("");
    await runOp("export", async () => {
      let file;
      try {
        file = await exportCrop(source);
      } catch (err) {
        if (mountedRef.current) setError(errorMessage(err, "Couldn't crop this image."));
        return;
      }
      const { isValid, errors } = validateImageFile(file);
      if (!isValid) {
        if (mountedRef.current) setError(errors.join(" "));
        return;
      }
      if (!mountedRef.current) return;

      setLocalPreview(URL.createObjectURL(file));
      closeCrop();
      setBusy("upload");
      setStatus("Saving photo…");
      try {
        await onUpload?.(file);
        if (mountedRef.current) setStatus("Photo updated.");
      } catch (err) {
        if (mountedRef.current) {
          setError(errorMessage(err, "Upload failed. Please try again."));
          setStatus("");
        }
      } finally {
        if (mountedRef.current) {
          setLocalPreview("");
          focusChooser();
        }
      }
    });
  };

  const handleRemove = async () => {
    if (locked || !hasPhoto || opRef.current) return;
    if (!confirmRemove) {
      setConfirmRemove(true);
      setStatus("Press remove again to confirm.");
      clearTimeout(confirmTimer.current);
      confirmTimer.current = setTimeout(() => setConfirmRemove(false), 4000);
      return;
    }
    clearTimeout(confirmTimer.current);
    setConfirmRemove(false);
    setError("");
    setStatus("Removing photo…");
    await runOp("remove", async () => {
      try {
        await onRemove?.();
        if (mountedRef.current) setStatus("Photo removed.");
      } catch (err) {
        if (mountedRef.current) {
          setError(errorMessage(err, "Couldn't remove the photo. Please try again."));
          setStatus("");
        }
      }
    });
    if (mountedRef.current) focusChooser();
  };

  const cancelCrop = () => {
    if (cropLocked) return;
    closeCrop();
    setStatus("Cropping cancelled.");
    focusChooser();
  };

  const onViewportKey = (e) => {
    const step = e.shiftKey ? NUDGE * 4 : NUDGE;
    const actions = {
      ArrowLeft: () => moveBy(step, 0),
      ArrowRight: () => moveBy(-step, 0),
      ArrowUp: () => moveBy(0, step),
      ArrowDown: () => moveBy(0, -step),
      "+": () => applyZoom(zoom + 0.1),
      "=": () => applyZoom(zoom + 0.1),
      "-": () => applyZoom(zoom - 0.1),
      Escape: cancelCrop,
      Enter: confirmCrop,
    };
    const action = actions[e.key];
    if (!action) return;
    e.preventDefault();
    if (!cropLocked) action();
  };

  const onDragOver = (e) => {
    if (locked || crop) return;
    e.preventDefault();
    setDropActive(true);
  };
  const onDrop = (e) => {
    e.preventDefault();
    setDropActive(false);
    if (locked || crop) return;
    openFile(e.dataTransfer.files?.[0]);
  };

  const ids = { label: `${uid}-label`, hint: `${uid}-hint`, error: `${uid}-error`, help: `${uid}-help`, zoom: `${uid}-zoom` };
  const spinner = <FaSpinner className="motion-safe:animate-spin" aria-hidden="true" />;
  const zoomPct = ((zoom - 1) / (MAX_ZOOM - 1)) * 100;

  return (
    <div
      role="group"
      aria-labelledby={ids.label}
      aria-describedby={`${ids.hint}${error ? ` ${ids.error}` : ""}`}
      aria-busy={Boolean(busy)}
      className="ed-root w-full min-w-0 text-[#132326]"
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleInput}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        disabled={locked}
      />

      {!crop ? (
        <div
          onDragOver={onDragOver}
          onDragLeave={() => setDropActive(false)}
          onDrop={onDrop}
          className={`flex flex-col items-center gap-4 rounded-xl border border-dashed p-4 motion-safe:transition-colors motion-safe:duration-150 min-[420px]:flex-row min-[420px]:items-start ${
            dropActive ? "border-[#0f766e] bg-[#e8f5f1]" : "border-[#cad4d4] bg-white"
          } ${disabled ? "opacity-60" : ""}`}
        >
          {/* Decorative preview with an empty overlay button: a mouse shortcut only (the labelled Upload button is the keyboard path). */}
          <div className="group/preview relative h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-[#dfe5e5] bg-[#f6f8f8]">
            {shownSrc ? (
              <img
                src={shownSrc}
                alt=""
                onError={() => !localPreview && setBrokenUrl(url)}
                className="h-full w-full object-cover"
              />
            ) : (
              <span aria-hidden="true" className="flex h-full w-full items-center justify-center text-[#6b7a7e]">
                {fallback || <HiUser className="text-2xl" />}
              </span>
            )}
            {!locked && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#132326]/50 text-white opacity-0 group-hover/preview:opacity-100 motion-safe:transition-opacity motion-safe:duration-150"
              >
                <HiCamera className="text-lg" />
              </span>
            )}
            {busy && (
              <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center bg-white/75 text-xl text-[#0f766e]">
                {spinner}
              </span>
            )}
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={locked}
              aria-label={hasPhoto ? `Replace ${label.toLowerCase()}` : `Upload ${label.toLowerCase()}`}
              tabIndex={-1}
              className="absolute inset-0 cursor-pointer disabled:cursor-not-allowed"
            />
          </div>

          <div className="min-w-0 flex-1 text-center min-[420px]:text-left">
            <p id={ids.label} className="text-sm font-bold leading-5">
              {label}
            </p>
            <p id={ids.hint} className="mt-0.5 text-[12.5px] leading-[18px] text-[#57666a]">
              JPEG, PNG or WebP up to 5 MB, cropped to a square. Photos are viewable by anyone with the link.
              {hint ? <span className="mt-0.5 block font-medium text-[#132326]">{hint}</span> : null}
              <span className="hidden sm:inline"> You can also drop an image here.</span>
            </p>

            <div className="mt-3 flex flex-wrap justify-center gap-2 min-[420px]:justify-start">
              <button
                ref={chooseRef}
                type="button"
                onClick={() => inputRef.current?.click()}
                disabled={locked}
                aria-busy={busy === "upload" || busy === "export"}
                className="ws-btn ws-primary"
              >
                {busy === "upload" || busy === "export" ? spinner : <HiCloudArrowUp aria-hidden="true" />}
                {busy === "upload" || busy === "export" ? "Saving…" : hasPhoto ? "Replace" : "Upload photo"}
              </button>

              {hasPhoto && (
                <button
                  type="button"
                  onClick={handleRemove}
                  disabled={locked}
                  aria-busy={busy === "remove"}
                  className={`ws-btn ${confirmRemove ? "ws-danger" : "hover:text-[#b42318]"}`}
                >
                  {busy === "remove" ? spinner : <HiTrash aria-hidden="true" />}
                  {busy === "remove" ? "Removing…" : confirmRemove ? "Confirm remove" : "Remove"}
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-[#dfe5e5] bg-white">
          <div className="flex items-center justify-between gap-3 border-b border-[#dfe5e5] px-3 py-2.5 sm:px-4">
            <p id={ids.label} className="flex min-w-0 items-center gap-2 text-sm font-bold">
              <FaCropSimple className="shrink-0 text-[#0f766e]" aria-hidden="true" />
              <span className="truncate">Adjust {label.toLowerCase()}</span>
            </p>
            <span id={ids.hint} className="ed-chip shrink-0">
              Square crop
            </span>
          </div>

          <div className="p-3 sm:p-4">
            {/* Unpadded measuring box: the crop window fits its clientWidth. */}
            <div ref={cropBoxRef} className="flex w-full min-w-0 flex-col items-center gap-3.5">
              <div
                ref={viewportRef}
                tabIndex={0}
                role="group"
                aria-roledescription="crop area"
                aria-label="Photo position"
                aria-describedby={ids.help}
                onKeyDown={onViewportKey}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                style={{ width: viewport, height: viewport, touchAction: "none" }}
                className={`ed-focus relative shrink-0 select-none overflow-hidden rounded-lg bg-[#132326] ${
                  cropLocked ? "cursor-wait" : dragging ? "cursor-grabbing" : "cursor-grab"
                }`}
              >
                <img
                  src={crop.src}
                  alt=""
                  draggable={false}
                  style={{
                    position: "absolute",
                    left: 0,
                    top: 0,
                    width: crop.nw * scale,
                    height: crop.nh * scale,
                    maxWidth: "none",
                    transform: `translate(${offset.x}px, ${offset.y}px)`,
                  }}
                />
                {/* Circular safe-area guide for round templates, with thirds while dragging */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-full"
                  style={{ boxShadow: "0 0 0 999px rgba(19, 35, 38, 0.42)", border: "1px dashed rgba(255,255,255,0.8)" }}
                />
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 motion-safe:transition-opacity motion-safe:duration-150 ${dragging ? "opacity-100" : "opacity-0"}`}
                  style={{
                    backgroundImage:
                      "linear-gradient(to right, rgba(255,255,255,.3) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,.3) 1px, transparent 1px)",
                    backgroundSize: `${viewport / 3}px ${viewport / 3}px`,
                    backgroundPosition: "-1px -1px",
                  }}
                />
                {busy === "export" && (
                  <span className="absolute inset-0 flex items-center justify-center bg-[#132326]/45 text-xl text-white">{spinner}</span>
                )}
              </div>

              <p id={ids.help} className="max-w-xs text-center text-[12px] leading-[18px] text-[#57666a]">
                Drag to reposition. Keyboard: arrow keys move, + / − zoom, Enter saves, Esc cancels.
              </p>

              <div className="flex w-full max-w-[260px] items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => applyZoom(zoom - 0.25)}
                  disabled={cropLocked || zoom <= 1}
                  aria-label="Zoom out"
                  className="ws-icon-btn shrink-0"
                >
                  <HiMagnifyingGlassMinus aria-hidden="true" />
                </button>
                <label htmlFor={ids.zoom} className="sr-only">
                  Zoom
                </label>
                <input
                  id={ids.zoom}
                  type="range"
                  min={1}
                  max={MAX_ZOOM}
                  step={0.01}
                  value={zoom}
                  disabled={cropLocked}
                  onChange={(e) => applyZoom(Number(e.target.value))}
                  aria-valuetext={`${Math.round(zoom * 100)}%`}
                  className="ed-range min-w-0 flex-1"
                  style={{ "--ed-pct": `${zoomPct}%` }}
                />
                <button
                  type="button"
                  onClick={() => applyZoom(zoom + 0.25)}
                  disabled={cropLocked || zoom >= MAX_ZOOM}
                  aria-label="Zoom in"
                  className="ws-icon-btn shrink-0"
                >
                  <HiMagnifyingGlassPlus aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2 border-t border-[#dfe5e5] bg-[#f6f8f8] px-3 py-2.5 sm:px-4">
            <button type="button" onClick={cancelCrop} disabled={cropLocked} className="ws-btn ws-ghost">
              <HiXMark aria-hidden="true" />
              Cancel
            </button>
            <button type="button" onClick={confirmCrop} disabled={cropLocked} aria-busy={busy === "export"} className="ws-btn ws-primary">
              {busy === "export" ? spinner : <HiCheck aria-hidden="true" />}
              {busy === "export" ? "Cropping…" : "Use photo"}
            </button>
          </div>
        </div>
      )}

      {error && (
        <p id={ids.error} role="alert" className="mt-2 flex items-start gap-1.5 text-[13px] leading-[18px] text-[#b42318]">
          <HiExclamationCircle className="mt-px shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
      <p className="sr-only" aria-live="polite">
        {status}
      </p>
    </div>
  );
};

export default PhotoPicker;
