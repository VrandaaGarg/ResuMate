import "./Brand.css";

/**
 * ResuMate logo (mark from /favicon.svg). Renders no link: wrap it in the caller's Link/button.
 * @param {{ markOnly?: boolean, size?: "sm" | "md" | "lg", label?: string, className?: string }} props
 * markOnly: icon only, announced as `label` (pass label="" when the wrapper already names it).
 */
const Brand = ({ markOnly = false, size = "md", label = "ResuMate", className = "" }) => (
  <span
    className={`rm-brand rm-brand--${size}${markOnly ? " rm-brand--mark-only" : ""}${
      className ? ` ${className}` : ""
    }`}
  >
    <img
      className="rm-brand__mark"
      src="/favicon.svg"
      alt={markOnly ? label : ""}
      width="32"
      height="32"
      draggable="false"
    />
    {!markOnly && (
      <span className="rm-brand__word">
        Resu<span className="rm-brand__accent">Mate</span>
      </span>
    )}
  </span>
);

export default Brand;
