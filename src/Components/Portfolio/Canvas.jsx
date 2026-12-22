import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaGithub, FaLinkedin } from "react-icons/fa6";
import { HiMiniGlobeAlt } from "react-icons/hi2";
import "@fontsource-variable/geist/index.css";
import "@fontsource-variable/geist-mono/index.css";
import "@fontsource-variable/fraunces/index.css";
import { portfolioDesign, portfolioTemplate } from "../../utils/portfolioDesign";
import { PortfolioFooter, PortfolioHeader } from "./SiteChrome";
import { Education, Experience, Intro, Recognition, Section, Skills, Work } from "./PortfolioBody";
import { handle, pad, roleMeta, workMeta } from "./portfolioFormat";
import { ProjectLink, ProjectPage } from "./ProjectPages";
import { projectEntries, projectPath } from "../../utils/portfolioProjects";
import { endThemeSwap, softenThemeSwap } from "../../utils/themeSwap";
import { isHidden } from "../../utils/visibility";
import "./Canvas.css";
import "./templates.css";
import "./templates/canvas.css";
import "./templates/folio.css";
import "./templates/axis.css";
import "./templates/cove.css";
import "./templates/loom.css";
import "./templates/relay.css";
import "./projectPages.css";

// Content arrives pre-sanitized from utils/portfolio.js (trimmed strings, validated links, arrays).
const SECTION_META = {
  projects: { nav: "Work", title: "Selected work" },
  experience: { nav: "Experience", title: "Experience" },
  skills: { nav: "Skills", title: "Skills" },
  education: { nav: "Education", title: "Education" },
  recognition: { nav: "Recognition", title: "Recognition" },
};
const ROMAN = ["I", "II", "III", "IV", "V", "VI"];
// The header links to pages, never to sections; sections are reached by scrolling.
const NAV = [
  { key: "home", nav: "Home", num: "01" },
  { key: "archive", nav: "Projects", num: "02" },
];

const arr = (v) => (Array.isArray(v) ? v : []);
const reduceMotion = () => Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

// Shared normalizers keep editor, saved drafts and the public site on identical defaults.
// "default" palette/font resolve to the template's own, so CSS only ever sees concrete values.
function resolveDesign(design, templateId) {
  const base = portfolioTemplate(templateId);
  const d = portfolioDesign(design);
  const hidden = new Set(d.hidden);
  return {
    template: base.id,
    order: d.order.filter((k) => !hidden.has(k)),
    palette: d.palette === "default" ? base.palette : d.palette,
    font: d.font === "default" ? base.font : d.font,
    spacing: d.spacing,
  };
}

const initials = (name) => {
  const words = name.split(/\s+/).filter(Boolean);
  if (!words.length) return "";
  const first = Array.from(words[0])[0];
  const last = words.length > 1 ? Array.from(words[words.length - 1])[0] : "";
  return (first + last).toUpperCase();
};

// Theme comes from useCanvasTheme (src/hooks/useCanvasTheme.js), called once by the page.
export default function Canvas({ content, design, templateId, dark = false, toggleTheme, view = "home", username = "", onView }) {
  const c = content || {};
  const look = resolveDesign(design, templateId);
  const tpl = look.template;
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const sid = (k) => `cv-${uid}-${k}`;
  const topId = sid("top");
  const isHome = view === "home";
  const navigate = useNavigate();

  const [imgFailed, setImgFailed] = useState(false);
  const [lastImg, setLastImg] = useState(c.imgUrl);
  if (lastImg !== c.imgUrl) {
    setLastImg(c.imgUrl);
    setImgFailed(false);
  }

  const name = c.name || "";
  const mono = initials(name);
  const photo = c.imgUrl && !imgFailed ? c.imgUrl : "";

  const contact = c.contact || {};
  const contacts = [
    { key: "linkedin", label: "LinkedIn", icon: FaLinkedin, href: contact.linkedin },
    { key: "github", label: "GitHub", icon: FaGithub, href: contact.github },
    { key: "web", label: "Website", icon: HiMiniGlobeAlt, href: contact.websiteURL },
  ]
    .filter((x) => x.href)
    .map((x) => ({ ...x, display: handle(x.href) }));

  const projects = look.order.includes("projects") ? projectEntries(arr(c.projects).filter((p) => !isHidden(p))) : [];
  const experience = arr(c.experience);
  const education = arr(c.education);
  const skills = arr(c.skills);
  const achievements = arr(c.achievements);
  const certifications = arr(c.certifications);
  const filled = {
    projects: projects.length > 0,
    experience: experience.length > 0,
    skills: skills.length > 0,
    education: education.length > 0,
    recognition: achievements.length > 0 || certifications.length > 0,
  };

  // Keys are stable per section, so reordering moves DOM nodes instead of remounting them.
  const sections = look.order.filter((k) => filled[k]).map((k, i) => ({ key: k, num: pad(i + 1), ...SECTION_META[k] }));
  // Without projects the homepage has nowhere else to go, so it needs no menu.
  const nav = isHome && !filled.projects ? [] : NAV.map((s) => (username ? { ...s, href: projectPath(username, s.key) } : s));

  const pageRef = useRef(null);
  const barRef = useRef(null);
  const introRef = useRef(null);
  const [introFits, setIntroFits] = useState(false);
  // Whether focus last sat inside this page; a clicked link that unmounts on navigation leaves focus on <body>.
  const focusInside = useRef(false);
  const lastView = useRef(view);

  // Axis pins its identity column only when it fits below the bar; a taller one scrolls so nothing is clipped.
  // Layout px (offsetHeight/clientHeight) keep this independent of the preview's scale transform.
  useEffect(() => {
    const intro = introRef.current;
    if (tpl !== "axis" || !isHome || !intro) return undefined;
    const scroller = pageRef.current?.closest("[data-portfolio-scroll]");
    let frame = 0;
    const measure = () => {
      frame = 0;
      const view = scroller ? scroller.clientHeight : window.innerHeight;
      const room = view - (barRef.current?.offsetHeight || 0) - 56;
      setIntroFits(room > 0 && intro.offsetHeight <= room);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    schedule();
    const ro = new ResizeObserver(schedule);
    ro.observe(intro);
    if (scroller) ro.observe(scroller);
    else window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      window.removeEventListener("resize", schedule);
    };
  }, [tpl, isHome]);

  // New page: start at the top, and move focus to its heading only if focus was already in this page.
  // Never pulls focus from the editor or from the other (inline/fullscreen) preview.
  useLayoutEffect(() => {
    if (lastView.current === view) return;
    lastView.current = view;
    const page = pageRef.current;
    if (!page) return;
    const scroller = page.closest("[data-portfolio-scroll]");
    if (scroller) scroller.scrollTop = 0;
    else window.scrollTo(0, 0);
    const now = document.activeElement;
    const owns = page.contains(now) || ((!now || now === document.body || now === scroller) && focusInside.current);
    const h1 = owns ? page.querySelector("h1") : null;
    if (!h1) return;
    if (!h1.hasAttribute("tabindex")) h1.setAttribute("tabindex", "-1");
    h1.focus({ preventScroll: true });
  }, [view]);

  const canvasRef = useRef(null);
  const veilRef = useRef(null);
  // A template change or unmount mid-fade must not leave transitions paused.
  useLayoutEffect(() => endThemeSwap, [tpl]);
  const softSwap = () => {
    softenThemeSwap(canvasRef.current, veilRef.current);
    toggleTheme();
  };
  const onTheme = toggleTheme && softSwap;

  // In-template navigation: scrolls only the nearest preview scroller, never the document or URL/router.
  const jump = (e, id) => {
    e.preventDefault();
    const el = document.getElementById(id);
    if (!el) return;
    const scroller = el.closest("[data-portfolio-scroll]");
    if (scroller) {
      const sRect = scroller.getBoundingClientRect();
      // scroller's own scale (if an ancestor is transformed) converts screen px → scrollTop px
      const sScale = scroller.offsetHeight ? sRect.height / scroller.offsetHeight || 1 : 1;
      const page = pageRef.current;
      const cScale = page && page.offsetHeight ? page.getBoundingClientRect().height / page.offsetHeight || 1 : 1;
      const isTop = id === topId;
      const barH = !isTop && barRef.current ? barRef.current.getBoundingClientRect().height : 0;
      const gap = isTop ? 0 : 8 * cScale;
      const delta = (el.getBoundingClientRect().top - sRect.top - scroller.clientTop * sScale - barH - gap) / sScale;
      const max = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
      scroller.scrollTo({ top: Math.min(max, Math.max(0, scroller.scrollTop + delta)), behavior: reduceMotion() ? "auto" : "smooth" });
    }
    (el.querySelector("h2, h1") || el).focus?.({ preventScroll: true });
  };

  // Header-only: "Home"/"Projects" route between pages; every other target scrolls as before.
  const navJump = (e, id) => {
    const key = id === sid("home") ? "home" : id === sid("archive") ? "archive" : "";
    if (!key) return jump(e, id);
    // Real public addresses: leave modified clicks (new tab/window) to the browser, even for the current page.
    if (username && !onView && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || (e.button ?? 0) !== 0)) return;
    if (key === view) return jump(e, topId);
    e.preventDefault();
    if (onView) onView(key);
    else if (username) navigate(projectPath(username, key));
  };

  const renderBody = (key) => {
    switch (key) {
      case "projects":
        return (
          <>
            <Work projects={projects.slice(0, portfolioTemplate(tpl).featured)} template={tpl} username={username} onView={onView} />
            <ProjectLink className="cv-all-projects" view="archive" username={username} onView={onView}>
              All projects →
            </ProjectLink>
          </>
        );
      case "experience":
        return <Experience items={experience} />;
      case "skills":
        return <Skills groups={skills} />;
      case "education":
        return <Education items={education} />;
      case "recognition":
        return <Recognition achievements={achievements} certifications={certifications} />;
      default:
        return null;
    }
  };
  const metaFor = (key) => (key === "projects" ? workMeta(projects.length) : key === "experience" ? roleMeta(experience.length) : "");

  return (
    <div
      className="cv-canvas"
      ref={canvasRef}
      data-theme={dark ? "dark" : "light"}
      data-template={tpl}
      data-palette={look.palette}
      data-font={look.font}
      data-template-font={design?.font === "sans" || design?.font === "serif" ? undefined : ""}
      data-spacing={look.spacing}
    >
      <article
        className="cv-page"
        id={topId}
        ref={pageRef}
        aria-label={name ? `${name} — portfolio` : "Portfolio"}
        onFocus={() => {
          focusInside.current = true;
        }}
        onBlur={(e) => {
          if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) focusInside.current = false;
        }}
      >
        <PortfolioHeader
          name={name}
          mono={mono}
          photo={photo}
          template={tpl}
          items={nav}
          active={isHome || view === "archive" ? view : ""}
          sid={sid}
          jump={navJump}
          barRef={barRef}
          dark={dark}
          toggleTheme={onTheme}
        />

        {isHome ? (
          <div className="cv-body" data-sections={sections.length || undefined}>
            <Intro
              template={tpl}
              name={name}
              mono={mono}
              role={c.professionalTitle || ""}
              lede={c.description || ""}
              photo={photo}
              onPhotoError={() => setImgFailed(true)}
              contacts={contacts}
              introRef={introRef}
              fits={tpl === "axis" && introFits}
            />
            {sections.length > 0 && (
              <div className="cv-stream">
                {sections.map((s, i) => (
                  <Section key={s.key} id={sid(s.key)} kind={s.key} num={tpl === "folio" ? ROMAN[i] : s.num} title={s.title} meta={metaFor(s.key)}>
                    {renderBody(s.key)}
                  </Section>
                ))}
              </div>
            )}
          </div>
        ) : (
          <ProjectPage projects={projects} template={tpl} view={view} username={username} onView={onView} />
        )}

        <PortfolioFooter name={name} mono={mono} template={tpl} contacts={contacts} sid={sid} jump={jump} />
      </article>
      <span className="cv-veil" ref={veilRef} aria-hidden="true" />
    </div>
  );
}
