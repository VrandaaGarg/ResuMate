import {
  FaBookOpen,
  FaCertificate,
  FaFolderOpen,
  FaGraduationCap,
  FaHeart,
  FaLanguage,
  FaLightbulb,
  FaPeopleGroup,
  FaPhone,
  FaTrophy,
  FaUser,
  FaUserTie,
} from "react-icons/fa6";
import { contrastColor } from "../../utils/portrait.js";
import { contrast, mix, readableOn } from "./portraitHelpers.js";
import { StackedName } from "./PortraitSections.jsx";

/*
 * Saffron, harbor and crest. Every region is a flat .pd-col (direct child or grandchild of .pd-page) so PagedResume
 * can continue opaque columns as rails. Styles live in RibbonLayouts.css; colours that need a contrast check against
 * the user's accent are computed here and passed down as custom properties.
 */

const CREST_ICONS = {
  contact: FaPhone,
  description: FaUser,
  skills: FaLightbulb,
  languages: FaLanguage,
  certifications: FaCertificate,
  interests: FaHeart,
  education: FaGraduationCap,
  experience: FaUserTie,
  projects: FaFolderOpen,
  achievements: FaTrophy,
  references: FaBookOpen,
  activities: FaPeopleGroup,
};

export const RIBBON_TEMPLATES = {
  saffron: {
    fallbackAccent: "#E4C63E",
    layout: true,
    labels: {
      contact: "Contacts",
      description: "Professional Profile",
      experience: "Work Experience",
      achievements: "Awards",
      interests: "Hobbies",
    },
    contact: "badges",
    skills: "list",
    languages: "stack",
    metaOn: "chip",
  },
  harbor: {
    fallbackAccent: "#406370",
    layout: true,
    labels: { contact: "Contacts", description: "About Me" },
    contact: "badges",
    skills: "list",
    languages: "stack",
    metaOn: "below",
    datesColumn: true,
  },
  crest: {
    fallbackAccent: "#C79A3C",
    layout: true,
    labels: { description: "About Me", experience: "Work Experience", achievements: "Awards" },
    icons: CREST_ICONS,
    contact: "badges",
    skills: "list",
    languages: "stack",
    metaOn: "below",
  },
};

// Harbor's banner and badge gold; fixed, so everything placed on it is checked against it.
const HARBOR_GOLD = "#F9D690";
// Harbor's summary panel; matches .pd-rb-about in RibbonLayouts.css.
const HARBOR_SUMMARY = "#e3e4e9";

const words = (name) => name.split(/\s+/).filter(Boolean);

// Accent-coloured glyph on a badge: the accent when it reads (3:1), else darkened on light badges or plain ink on dark.
const glyphOn = (accent, badge) => {
  if (contrast(accent, badge) >= 3) return accent;
  return contrastColor(badge) === "#000000" ? readableOn(accent, badge, 3) : contrastColor(badge);
};

// Rules and badges are decorative (3:1); heading text on the rail needs 4.5:1.
function harborColors(accent) {
  const goldOnAccent = contrast(HARBOR_GOLD, accent) >= 3 ? HARBOR_GOLD : contrastColor(accent);
  return {
    "--rb-gold": HARBOR_GOLD,
    "--rb-gold-on-accent": goldOnAccent,
    "--rb-gold-text": contrast(HARBOR_GOLD, accent) >= 4.5 ? HARBOR_GOLD : contrastColor(accent),
    "--rb-summary-ink": readableOn(accent, HARBOR_SUMMARY, 4.5),
    "--rb-badge-ink": glyphOn(accent, goldOnAccent),
    "--rb-name": readableOn(accent, HARBOR_GOLD, 3),
    "--rb-niche": mix(accent, "#0f1416", 0.5),
  };
}

function monogram(name) {
  const initials = words(name).map((word) => Array.from(word)[0].toUpperCase());
  if (!initials.length) return null;
  const last = initials.length > 1 ? initials[initials.length - 1] : "";
  return (
    <span className="pd-rb-mono" aria-hidden="true">
      {initials[0]}
      {last && (
        <>
          <span className="pd-rb-mono__sep">//</span>
          {last}
        </>
      )}
    </span>
  );
}

/* Folded banner: gold pennant over the accent, with two lighter facets in the corner. */
const harborFold = (
  <svg className="pd-rb-fold" viewBox="0 0 794 134" preserveAspectRatio="none" aria-hidden="true" focusable="false">
    <rect className="pd-rb-fold__base" width="794" height="134" />
    <path className="pd-rb-fold__mid" d="M794 30L692 124L794 134Z" />
    <path className="pd-rb-fold__light" d="M794 62L650 134H794Z" />
    <path className="pd-rb-fold__gold" d="M0 0H538L694 123L672 134H0Z" />
  </svg>
);

/** Returns the page body for a ribbon template. `parts` comes from PortraitDocument. */
export function renderRibbonPage(id, { photo, identity, render, name, title, settings }) {
  const accent = settings.accentColor;

  switch (id) {
    case "saffron":
      return (
        <>
          <div className="pd-rb-band" aria-hidden="true" />
          <header className="pd-rb-mast">
            {monogram(name)}
            {identity}
          </header>
          <div className="pd-rb-cap pd-surface-accent">{photo}</div>
          <div className="pd-col pd-col--left">{render("left")}</div>
          <aside className="pd-col pd-col--right pd-surface-accent">{render("right")}</aside>
        </>
      );
    case "harbor": {
      const vars = harborColors(accent);
      const top = render("top");
      const hasTop = Boolean(photo) || top.length > 0;
      return (
        <>
          {hasTop && (
            <div className={`pd-rb-top${photo ? "" : " pd-rb-top--solo"}`} style={vars}>
              {photo && <div className="pd-rb-niche">{photo}</div>}
              <div className="pd-rb-about">{top}</div>
            </div>
          )}
          <header className={`pd-rb-banner${hasTop ? "" : " pd-rb-banner--first"}`} style={vars}>
            {harborFold}
            {identity}
          </header>
          <div className="pd-cols" style={vars}>
            <aside className="pd-col pd-col--left pd-surface-accent">{render("left")}</aside>
            <main className="pd-col pd-col--right">{render("right")}</main>
          </div>
        </>
      );
    }
    case "crest": {
      const vars = { "--rb-badge-ink": contrastColor(accent) };
      return (
        <>
          <header className="pd-rb-crown">
            {photo}
            <div className="pd-rb-plate">
              {(name || title) && (
                <div className="pd-identity">
                  {name && <StackedName name={name} />}
                  {title && <p className="pd-title">{title}</p>}
                </div>
              )}
            </div>
          </header>
          <div className="pd-cols" style={vars}>
            <aside className="pd-col pd-col--left">{render("left")}</aside>
            <main className="pd-col pd-col--right">{render("right")}</main>
          </div>
        </>
      );
    }
    default:
      return null;
  }
}
