import { contrastColor } from "../../utils/portrait.js";
import { contrast, mix, readableOn } from "./portraitHelpers.js";
import { StackedName } from "./PortraitSections.jsx";

/*
 * Ember, vector and carbon: light paper beside a fixed charcoal region. Every region is a flat .pd-col (direct
 * child of .pd-page) so PagedResume can continue the dark column as a rail. Styles live in ContrastLayouts.css.
 */

export const CONTRAST_TEMPLATES = {
  ember: {
    fallbackAccent: "#FF9F00",
    layout: true,
    labels: { description: "About Me", contact: "Contact Me" },
    contact: "boxed",
    skills: "list",
    metaOn: "below",
  },
  vector: {
    fallbackAccent: "#E58121",
    layout: true,
    labels: { description: "About Me" },
    contact: "plain",
    skills: "list",
    metaOn: "below",
  },
  carbon: {
    fallbackAccent: "#FFC400",
    layout: true,
    labels: { description: "Profile", certifications: "Certifications" },
    contact: "icons",
    skills: "list",
    languages: "stack",
    metaOn: "title",
  },
};

// Every dark region uses this charcoal, the surface designStyles checks custom heading/divider colours against.
const DARK = "#202124";

// Lightens a colour until it reads on a dark surface.
function readableOnDark(hex, min) {
  let color = hex;
  for (let step = 1; step <= 10 && contrast(color, DARK) < min; step += 1) color = mix(hex, "#ffffff", step * 0.1);
  return color;
}

// The designs set white on the accent; mid accents that can't hold 4.5:1 with white take black or white by luminance.
const inkOnAccent = (accent) => (contrast("#ffffff", accent) >= 4.5 ? "#ffffff" : contrastColor(accent));

// Tilted egg traced from the reference: broad at the top right, tapering toward the bottom left.
const emberBlob = (
  <svg className="pd-ember-blob" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
    <path d="M67 0C86 0 100 14 100 33C100 60 72 100 43 100C18 100 0 80 0 53C0 28 32 0 67 0Z" />
  </svg>
);

/** Returns the page body for a contrast template. `parts` comes from PortraitDocument. */
export function renderContrastPage(id, { photo, identity, render, name, title, settings }) {
  const accent = settings.accentColor;

  switch (id) {
    case "ember":
      return (
        <>
          <div className="pd-col pd-col--left">
            {(photo || identity) && (
              <header className="pd-head">
                {photo && (
                  <div className="pd-ember-stage">
                    {emberBlob}
                    {photo}
                  </div>
                )}
                {identity}
              </header>
            )}
            {render("left")}
          </div>
          <aside className="pd-col pd-col--right">{render("right")}</aside>
        </>
      );
    case "vector": {
      // Headings are display size (24px at the default 13px heading size), so large-text contrast applies.
      const large = settings.headingSize * 1.85 >= 24;
      const colors = {
        "--vector-h-light": readableOn(accent, "#ffffff", large ? 3 : 4.5),
        "--vector-h-dark": readableOnDark(accent, large ? 3 : 4.5),
        "--vector-band-ink": inkOnAccent(accent),
      };
      return (
        <>
          <header className={`pd-head pd-vector-head pd-vector-head--${settings.photoShape}`} style={colors}>
            {photo && <div className="pd-vector-frame">{photo}</div>}
            <div className="pd-vector-band">
              <span className="pd-vector-band__shade" aria-hidden="true" />
              {name || title ? (
                <div className="pd-identity">
                  {name && <StackedName name={name} />}
                  {title && <p className="pd-title">{title}</p>}
                </div>
              ) : (
                <span aria-hidden="true" />
              )}
            </div>
          </header>
          <div className="pd-col pd-col--left" style={colors}>
            {render("left")}
          </div>
          <aside className="pd-col pd-col--right" style={colors}>
            {render("right")}
          </aside>
        </>
      );
    }
    case "carbon":
      return (
        <>
          <div className="pd-carbon-photo">{photo}</div>
          <header className="pd-head">{name && <StackedName name={name} />}</header>
          <div className="pd-carbon-ribbon" style={{ "--ribbon-ink": inkOnAccent(accent) }}>
            {title ? <p className="pd-title">{title}</p> : <span aria-hidden="true" />}
          </div>
          <aside className="pd-col pd-col--left">{render("left")}</aside>
          <main className="pd-col pd-col--right">{render("right")}</main>
        </>
      );
    default:
      return null;
  }
}
