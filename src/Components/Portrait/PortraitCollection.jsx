import {
  FaBookOpen,
  FaBriefcase,
  FaCertificate,
  FaFolderOpen,
  FaGraduationCap,
  FaHeart,
  FaLanguage,
  FaPeopleGroup,
  FaPhone,
  FaPuzzlePiece,
  FaTrophy,
  FaUser,
} from "react-icons/fa6";
import { StackedName } from "./PortraitSections.jsx";

/*
 * Mocha, dusk, gild, press, axis, mist and parchment. Structure only: every region is a flat .pd-col / .pd-main
 * (direct child or grandchild of .pd-page) so PagedResume can continue opaque columns as rails. Styles live in
 * PortraitCollection.css.
 */

const AXIS_ICONS = {
  contact: FaPhone,
  description: FaUser,
  skills: FaPuzzlePiece,
  languages: FaLanguage,
  certifications: FaCertificate,
  interests: FaHeart,
  education: FaGraduationCap,
  experience: FaBriefcase,
  projects: FaFolderOpen,
  achievements: FaTrophy,
  references: FaBookOpen,
  activities: FaPeopleGroup,
};

export const COLLECTION_TEMPLATES = {
  mocha: {
    fallbackAccent: "#281F1C",
    layout: true,
    labels: { contact: null, description: "About Me", experience: "Work Experience", languages: "Language" },
    contact: "icons",
    skills: "list",
    languages: "stack",
    metaOn: "below",
    experienceTitle: "company",
  },
  dusk: {
    fallbackAccent: "#2B313D",
    layout: true,
    labels: { contact: null, experience: "Professional Experience" },
    contact: "boxed",
    skills: "list",
    metaOn: "sub",
  },
  gild: {
    fallbackAccent: "#303D4E",
    layout: true,
    labels: { description: null, skills: "Expertise" },
    contact: "badges",
    skills: "list",
    languages: "stack",
    metaOn: "title",
  },
  press: {
    fallbackAccent: "#273341",
    layout: true,
    labels: { contact: "Contacts", description: "Profile", experience: "Professional Experience" },
    contact: "badges",
    skills: "list",
    languages: "stack",
    metaOn: "sub",
  },
  axis: {
    fallbackAccent: "#293747",
    layout: true,
    labels: { description: "Professional Profile" },
    icons: AXIS_ICONS,
    contact: "icons",
    skills: "list",
    languages: "stack",
    metaOn: "title",
  },
  mist: {
    fallbackAccent: "#627F8C",
    layout: true,
    labels: { contact: null, description: "Professional Summary", experience: "Work Experience" },
    contact: "plain",
    skills: "columns",
    languages: "stack",
    metaOn: "below",
  },
  parchment: {
    fallbackAccent: "#292820",
    layout: true,
    labels: {
      contact: null,
      description: "Professional Overview",
      skills: "Professional and Technical Skills",
      experience: "Professional Experience",
      certifications: "Certifications",
    },
    contact: "plain",
    skills: "columns",
    languages: "stack",
    metaOn: "title",
    experienceTitle: "company",
  },
};

const FONT_HREF =
  "https://fonts.googleapis.com/css2?family=Cinzel:wght@500;600&family=Jost:wght@300;400;500;600&family=League+Spartan:wght@500;600;700&family=Oswald:wght@500;600;700&display=swap";

/** Display faces used only by this collection; loaded once, on first use. */
export function ensureCollectionFonts() {
  if (typeof document === "undefined" || document.querySelector("link[data-pd-collection-fonts]")) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = FONT_HREF;
  link.dataset.pdCollectionFonts = "";
  document.head.appendChild(link);
}

const cols = (render) => (
  <div className="pd-cols">
    <div className="pd-col pd-col--left">{render("left")}</div>
    <div className="pd-col pd-col--right">{render("right")}</div>
  </div>
);

/** Returns the page body for a collection template. `parts` comes from PortraitDocument. */
export function renderCollectionPage(id, { photo, identity, headerContact, render, name, title }) {
  switch (id) {
    case "mocha":
      return (
        <>
          <aside className="pd-col pd-col--left">
            {photo && <div className="pd-side__head">{photo}</div>}
            {render("left")}
          </aside>
          <main className="pd-col pd-col--right">
            {identity ? <header className="pd-main__head">{identity}</header> : <div className="pd-main__head" aria-hidden="true" />}
            {render("right")}
          </main>
        </>
      );
    case "dusk":
      return (
        <>
          <header className="pd-head">
            <div className="pd-band">
              {photo}
              {identity}
            </div>
          </header>
          {cols(render)}
        </>
      );
    case "gild":
      return (
        <>
          <header className="pd-head">
            <span className="pd-gild-band pd-gild-band--top" aria-hidden="true" />
            <span className="pd-gild-band pd-gild-band--bottom" aria-hidden="true" />
            {photo}
            {identity}
          </header>
          {cols(render)}
        </>
      );
    case "press":
      return (
        <>
          <header className="pd-head">
            {photo}
            {(name || title) && (
              <div className="pd-identity">
                {name && <StackedName name={name} />}
                {title && <p className="pd-title">{title}</p>}
              </div>
            )}
          </header>
          {cols(render)}
        </>
      );
    case "axis":
      return (
        <>
          <header className="pd-head">
            {photo}
            {identity}
          </header>
          {cols(render)}
        </>
      );
    case "mist":
    case "parchment": {
      const left = render("left");
      const right = render("right");
      return (
        <>
          <header className="pd-head">
            {photo}
            {identity}
            {headerContact}
          </header>
          <main className="pd-main">{render("main")}</main>
          {(left.length > 0 || right.length > 0) && (
            <div className={`pd-cols${left.length && right.length ? "" : " pd-cols--single"}`}>
              {left.length > 0 && <div className="pd-col pd-col--left">{left}</div>}
              {right.length > 0 && <div className="pd-col pd-col--right">{right}</div>}
            </div>
          )}
        </>
      );
    }
    default:
      return null;
  }
}
