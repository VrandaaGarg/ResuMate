import { useEffect, useMemo } from "react";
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
import { contrastColor, photoSource, sectionLabels } from "../../utils/portrait.js";
import PortraitPhoto from "./PortraitPhoto.jsx";
import { SECTION_REGIONS } from "./sectionRegions.js";
import { ContactList, Section } from "./PortraitSections.jsx";
import { hasData, mix, readableOn, sectionData, str, validHex } from "./portraitHelpers.js";
import { COLLECTION_TEMPLATES, ensureCollectionFonts, renderCollectionPage } from "./PortraitCollection.jsx";
import { CONTRAST_TEMPLATES, renderContrastPage } from "./ContrastLayouts.jsx";
import { RIBBON_TEMPLATES, renderRibbonPage } from "./RibbonLayouts.jsx";
import { designStyles } from "./designStyles.js";
import "./PortraitDocument.css";
import "./PortraitLayouts.css";
import "./PortraitCollection.css";
import "./ContrastLayouts.css";
import "./RibbonLayouts.css";
import "./DesignOverrides.css";

const withRenderer = (layouts, renderPage) =>
  Object.fromEntries(Object.entries(layouts).map(([id, config]) => [id, { ...config, renderPage }]));

const TEMPLATES = {
  classic: {
    fallbackAccent: "#273445",
    labels: { contact: null, description: "Profile" },
    contact: "dots",
    skills: "table",
    metaOn: "title",
  },
  sidebar: {
    fallbackAccent: "#34435E",
    labels: { description: "Profile" },
    contact: "icons",
    skills: "chips",
    metaOn: "sub",
  },
  standard: {
    fallbackAccent: "#0F766E",
    labels: { contact: null, description: "Summary", skills: "Technical Skills" },
    contact: "inline",
    skills: "table",
    metaOn: "title",
  },
  azure: {
    fallbackAccent: "#507DB1",
    labels: { description: "About Me" },
    icons: {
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
    },
    contact: "icons",
    skills: "bullets",
    metaOn: "sub",
  },
  executive: {
    fallbackAccent: "#064DA3",
    labels: { contact: null, description: "Profile", experience: "Work Experience", skills: "Expertise" },
    icons: {
      description: FaUser,
      experience: FaBriefcase,
      projects: FaFolderOpen,
      achievements: FaTrophy,
      references: FaBookOpen,
      activities: FaPeopleGroup,
    },
    contact: "badges",
    skills: "stack",
    metaOn: "below",
    experienceTitle: "company",
    datesColumn: true,
  },
  editorial: {
    fallbackAccent: "#242424",
    labels: { description: "Professional Summary", experience: "Work Experience" },
    contact: "plain",
    skills: "slash",
    metaOn: "sub",
  },
  evergreen: {
    fallbackAccent: "#204E34",
    labels: {
      description: null,
      contact: "Contact Information",
      skills: "Key Skills",
      experience: "Professional Experience",
      activities: "Extracurricular Activities",
    },
    contact: "icons",
    skills: "bullets",
    metaOn: "title",
  },
  prestige: {
    fallbackAccent: "#20264D",
    labels: { contact: null, description: "Professional Summary", experience: "Relevant Experience" },
    contact: "plain",
    skills: "bullets",
    metaOn: "below",
  },
  essential: {
    fallbackAccent: "#147CC1",
    labels: { description: null, experience: "Work Experience", education: "Education and Qualifications" },
    contact: "inline",
    skills: "table",
    metaOn: "title",
  },
  amber: {
    fallbackAccent: "#F1A51A",
    layout: true,
    labels: { description: null, experience: "Work & Experience" },
    contact: "icons",
    skills: "grid",
    languages: "badges",
    educationIcons: true,
    metaOn: "pipe",
  },
  slate: {
    fallbackAccent: "#2B313B",
    layout: true,
    labels: { contact: null, description: "Summary", experience: "Professional Experience" },
    contact: "boxed",
    skills: "list",
    languages: "stack",
    metaOn: "sub",
  },
  linen: {
    fallbackAccent: "#535353",
    layout: true,
    labels: { description: "Profile", experience: "Work Experience" },
    contact: "icons",
    skills: "list",
    languages: "stack",
    metaOn: "sub",
  },
  tide: {
    fallbackAccent: "#0BACC0",
    layout: true,
    labels: { description: "Profile", experience: "Work Experience" },
    contact: "inline",
    skills: "tags",
    languages: "stack",
    metaOn: "pipe",
  },
  prism: {
    fallbackAccent: "#365DC8",
    layout: true,
    labels: { description: "About Me", skills: "Pro Skills" },
    contact: "badges",
    skills: "grid",
    languages: "stack",
    metaOn: "chip",
    datesColumn: true,
  },
  facet: {
    fallbackAccent: "#474747",
    layout: true,
    labels: { description: "Profile", experience: "Work Experience" },
    contact: "icons",
    skills: "list",
    languages: "stack",
    metaOn: "sub",
  },
  folio: {
    fallbackAccent: "#242424",
    layout: true,
    labels: { description: "Professional Summary", experience: "Work Experience" },
    contact: "icons",
    skills: "list",
    languages: "stack",
    metaOn: "below",
    experienceTitle: "company",
  },
  ...withRenderer(COLLECTION_TEMPLATES, renderCollectionPage),
  ...withRenderer(CONTRAST_TEMPLATES, renderContrastPage),
  ...withRenderer(RIBBON_TEMPLATES, renderRibbonPage),
};

/*
 * Decorations are aria-hidden SVG in normal flow (or absolute), so they never become pagination rails.
 * PagedResume paints the bottom tide wave itself, on the last sheet, and hides the in-flow copy.
 */
export const TideWave = ({ edge }) => (
  <svg className={`pd-wave pd-wave--${edge}`} viewBox="0 0 794 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
    {edge === "top" ? (
      <>
        <path className="pd-wave__back" d="M0 0H794V74C724 102 650 98 570 70C478 38 388 34 296 62C204 90 104 96 0 62Z" />
        <path className="pd-wave__front" d="M0 0H794V46C718 76 640 72 560 46C470 16 380 10 288 38C198 66 102 74 0 40Z" />
      </>
    ) : (
      <>
        <path className="pd-wave__back" d="M0 100H794V30C712 4 628 10 544 38C456 66 368 72 276 44C188 18 96 12 0 40Z" />
        <path className="pd-wave__front" d="M0 100H794V56C716 30 636 34 554 60C466 88 376 92 286 66C198 42 102 38 0 64Z" />
      </>
    )}
  </svg>
);

const PrismShapes = () => (
  <div className="pd-prism-deco" aria-hidden="true">
    <svg viewBox="0 0 794 212" preserveAspectRatio="none" focusable="false">
      <rect className="pd-prism-deco__paper" x="0" y="0" width="286" height="118" />
      <path className="pd-prism-deco__main" d="M0 0H300L190 118H0Z" />
      <path className="pd-prism-deco__fold" d="M300 0H342L232 118H190Z" />
      <path className="pd-prism-deco__ink" d="M0 0H152L134 18H0Z" />
      <path className="pd-prism-deco__main" d="M794 58V168H762Z" />
      <path className="pd-prism-deco__ink" d="M794 34V92H774Z" />
    </svg>
  </div>
);

const FONT_CHOICES = ["default", "serif", "sans", "mono"];
const MM_TO_PX = 96 / 25.4;

const PortraitDocument = ({ templateId, resume, settings, profileUrl, onPhotoLoadingChange }) => {
  const id = Object.hasOwn(TEMPLATES, templateId) ? templateId : "essential";
  const base = TEMPLATES[id];
  const data = useMemo(() => sectionData(resume), [resume]);

  useEffect(() => {
    if (Object.hasOwn(COLLECTION_TEMPLATES, id)) ensureCollectionFonts();
  }, [id]);

  const tpl = useMemo(() => ({ ...base, labels: { ...sectionLabels, ...base.labels } }), [base]);

  const regions = useMemo(() => {
    const hidden = new Set(settings.hiddenSections);
    const order = [...settings.sectionOrder, ...Object.keys(sectionLabels)];
    return Object.fromEntries(
      Object.entries(SECTION_REGIONS[id] ?? {}).map(([region, keys]) => [
        region,
        [...new Set(order)].filter((key) => keys.includes(key) && !hidden.has(key) && hasData(data[key])),
      ]),
    );
  }, [id, data, settings.sectionOrder, settings.hiddenSections]);

  const accent = validHex(settings.accentColor, base.fallbackAccent);
  const design = designStyles(settings, id);
  const name = str(resume?.name);
  const title = str(resume?.professionalTitle);
  const showPhoto = settings.photoMode !== "hidden";
  const src = showPhoto ? photoSource(settings, resume, profileUrl) : "";

  // Name/heading sizes are independent of body size; CSS multiplies --fs by these ratios.
  const rootVars = {
    "--pd-margin-x": settings.marginX * MM_TO_PX,
    "--pd-margin-y": settings.marginY * MM_TO_PX,
  };

  const vars = {
    "--fs": settings.fontSize,
    "--pd-name-scale": settings.nameSize / settings.fontSize,
    "--pd-heading-scale": settings.headingSize / settings.fontSize,
    "--sp": settings.spacing,
    "--align": settings.alignment,
    "--photo": showPhoto ? settings.photoSize : 0,
    "--accent": accent,
    "--accent-ink": readableOn(accent, "#ffffff"),
    "--on-accent": contrastColor(accent),
    "--tint": mix(accent, "#f3f4f6", 0.9),
    "--tint-ink": readableOn(accent, mix(accent, "#f3f4f6", 0.9)),
    "--wash": mix(accent, "#ffffff", 0.35),
    "--soft": mix(accent, "#ffffff", 0.42),
    "--on-soft": contrastColor(mix(accent, "#ffffff", 0.42)),
    "--glow-a": mix(accent, "#ffffff", 0.82),
    "--glow-b": mix(accent, "#ffffff", 0.55),
    "--glow-ink": readableOn(accent, mix(accent, "#ffffff", 0.82)),
    ...design.style,
  };

  const photo = showPhoto ? (
    <PortraitPhoto
      src={src}
      name={name}
      settings={settings}
      accent={accent}
      className="pd-portrait"
      onLoadingChange={onPhotoLoadingChange}
    />
  ) : null;

  const identity = (name || title) && (
    <div className="pd-identity">
      {name && <h1 className="pd-name">{name}</h1>}
      {title && <p className="pd-title">{title}</p>}
    </div>
  );

  const render = (region) =>
    (regions[region] || []).map((key) => <Section key={key} id={key} data={data[key]} tpl={tpl} />);

  const headerContact = regions.header?.includes("contact") ? (
    <section className="pd-head__contact" aria-label={tpl.labels.contact || "Contact"}>
      <ContactList items={data.contact} variant={tpl.contact} />
    </section>
  ) : null;

  const columns = () => (
    <div className="pd-cols">
      <div className="pd-col pd-col--left">{render("left")}</div>
      <div className="pd-col pd-col--right">{render("right")}</div>
    </div>
  );

  let page;
  if (base.renderPage) {
    page = base.renderPage(id, { photo, identity, headerContact, render, name, title, settings });
  } else if (id === "amber") {
    const intro = render("top");
    page = (
      <>
        <div className="pd-amber-tab" aria-hidden="true" />
        <header className="pd-head">
          <div className="pd-head__main">
            {identity}
            {intro.length > 0 && <div className="pd-intro">{intro}</div>}
          </div>
          {photo}
        </header>
        {columns()}
      </>
    );
  } else if (id === "slate") {
    page = (
      <>
        <header className="pd-head">
          <div className="pd-band">
            {photo}
            {identity}
          </div>
        </header>
        {columns()}
      </>
    );
  } else if (id === "linen" || id === "facet") {
    page = (
      <>
        <header className="pd-head">
          {photo}
          {identity}
        </header>
        {columns()}
      </>
    );
  } else if (id === "tide") {
    const footer = render("footer");
    page = (
      <>
        <header className="pd-head">
          <div className="pd-tide-band">
            {identity}
            {photo}
          </div>
          <TideWave edge="top" />
        </header>
        {columns()}
        <footer className={`pd-foot${footer.length ? "" : " pd-foot--bare"}`}>
          {footer.length > 0 && <div className="pd-foot__body">{footer}</div>}
          <TideWave edge="bottom" />
        </footer>
      </>
    );
  } else if (id === "prism") {
    page = (
      <>
        <PrismShapes />
        <aside className="pd-col pd-col--left">
          <div className="pd-side__head">{photo}</div>
          {render("left")}
        </aside>
        <main className="pd-col pd-col--right">
          {identity && <header className="pd-main__head">{identity}</header>}
          {render("right")}
        </main>
      </>
    );
  } else if (id === "folio") {
    const intro = render("top");
    page = (
      <>
        <header className="pd-head">
          {identity}
          {photo}
        </header>
        {intro.length > 0 && <div className="pd-intro">{intro}</div>}
        {columns()}
      </>
    );
  } else if (id === "azure" || id === "evergreen" || id === "sidebar") {
    page = (
      <>
        <div className="pd-rail-print" aria-hidden="true" />
        <aside className="pd-side">
          {id === "azure" && <div className="pd-corner" aria-hidden="true" />}
          {id === "azure" ? (
            <header className="pd-side__head">
              {photo}
              {identity}
            </header>
          ) : (
            photo && <div className="pd-side__head">{photo}</div>
          )}
          {render("side")}
        </aside>
        <main className="pd-main">
          {id !== "azure" && identity && <header className="pd-main__head">{identity}</header>}
          {render("main")}
        </main>
      </>
    );
  } else if (id === "executive") {
    page = (
      <>
        <header className="pd-band">
          <div className="pd-band__photo">{photo}</div>
          {identity}
        </header>
        <div className="pd-cols">
          <aside className="pd-side">{render("side")}</aside>
          <main className="pd-main">{render("main")}</main>
        </div>
      </>
    );
  } else if (id === "editorial" || id === "prestige") {
    const intro = render("top");
    page = (
      <>
        <header className="pd-head">
          {id === "editorial" && photo}
          {identity}
          {headerContact}
        </header>
        {(intro.length > 0 || (id === "prestige" && photo)) && (
          <div className="pd-intro">
            <div className="pd-intro__text">{intro}</div>
            {id === "prestige" && photo}
          </div>
        )}
        <div className="pd-cols">
          <div className="pd-col pd-col--left">{render("left")}</div>
          <div className="pd-col pd-col--right">{render("right")}</div>
        </div>
      </>
    );
  } else {
    page = (
      <>
        <header className="pd-head">
          <div className="pd-head__main">
            {identity}
            {headerContact}
          </div>
          {photo}
        </header>
        <main className="pd-main">{render("main")}</main>
      </>
    );
  }

  return (
    <div className="pd-root" data-template={id} style={rootVars}>
      <div
        className={`pd-page pd-tpl-${id}${base.layout ? " pd-lx" : ""}${photo ? " pd-has-photo" : ""}`}
        data-align={settings.alignment}
        data-font={FONT_CHOICES.includes(settings.fontFamily) ? settings.fontFamily : "default"}
        {...design.attributes}
        style={vars}
      >
        {page}
      </div>
    </div>
  );
};

export default PortraitDocument;
