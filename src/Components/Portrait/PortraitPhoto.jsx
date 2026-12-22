import { useEffect, useRef, useState } from "react";
import { contrastColor, initialsFor } from "../../utils/portrait.js";
import { validHex } from "./portraitHelpers.js";

const PortraitPhoto = ({ src, name, settings, accent, className = "", onLoadingChange }) => {
  const [settled, setSettled] = useState({ loaded: "", failed: "" });
  const notifyRef = useRef(onLoadingChange);

  useEffect(() => {
    notifyRef.current = onLoadingChange;
  }, [onLoadingChange]);

  const showImage = Boolean(src) && settled.failed !== src;
  const loading = showImage && settled.loaded !== src;

  useEffect(() => {
    notifyRef.current?.(loading);
  }, [loading]);

  useEffect(() => () => notifyRef.current?.(false), []);

  const { x, y } = settings.photoPosition;
  const background = validHex(settings.initialsBackground, accent);

  return (
    <div
      className={`pd-photo pd-photo--${settings.photoShape} ${className}`}
      style={{
        "--photo": settings.photoSize,
        background: showImage ? undefined : background,
        color: showImage ? undefined : contrastColor(background),
      }}
    >
      {showImage ? (
        <img
          src={src}
          alt={name ? `Portrait of ${name}` : "Portrait"}
          loading="eager"
          decoding="async"
          draggable="false"
          onLoad={() => setSettled((prev) => ({ ...prev, loaded: src }))}
          onError={() => setSettled((prev) => ({ ...prev, failed: src }))}
          style={{
            objectPosition: `${x}% ${y}%`,
            transformOrigin: `${x}% ${y}%`,
            transform: settings.photoZoom > 1 ? `scale(${settings.photoZoom})` : undefined,
          }}
        />
      ) : (
        <span className="pd-photo__initials" aria-hidden={!name}>
          {initialsFor(name)}
        </span>
      )}
    </div>
  );
};

export default PortraitPhoto;
