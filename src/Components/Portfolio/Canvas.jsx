import { useEffect, useId, useRef, useState } from "react";
import { FaGithub, FaLinkedin } from "react-icons/fa6";
import { HiMiniArrowUp, HiMiniArrowUpRight, HiMiniGlobeAlt, HiMiniMoon, HiMiniSun } from "react-icons/hi2";
import "@fontsource-variable/geist/index.css";
import { portfolioDesign, portfolioTemplate } from "../../utils/portfolioDesign";
import "./Canvas.css";
import "./templates.css";

// Content arrives pre-sanitized from utils/portfolio.js (trimmed strings, validated links, arrays).
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const SECTION_META = {
  projects: { nav: "Work", title: "Selected work" },
  experience: { nav: "Experience", title: "Experience" },
  skills: { nav: "Skills", title: "Skills" },
  education: { nav: "Education", title: "Education" },
  recognition: { nav: "Recognition", title: "Recognition" },
};

const arr = (v) => (Array.isArray(v) ? v : []);
// Hostname only, for readable labels; hrefs stay intact.
const host = (url) => {
  try {
    return url ? new URL(url).hostname.replace(/^www\./i, "") : "";
  } catch {
    return "";
  }
};
const monthLabel = (m) => MONTHS[Number(m) - 1] || m;
const join = (parts, sep) => parts.filter(Boolean).join(sep);
const pad = (n) => String(n).padStart(2, "0");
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

// A twisted ribbon of fine lines: offsets flip sign across the curve, so every line crosses at the centre.
const RIBBON = Array.from({ length: 26 }, (_, i) => {
  const u = i / 25 - 0.5;
  const f = (n) => n.toFixed(1);
  return `M-20 ${f(318 + 84 * u)}C150 ${f(372 + 150 * u)} 300 ${f(36 - 150 * u)} 500 ${f(96 - 84 * u)}`;
});

function Ribbon() {
  return (
    <svg className="cv-ribbon" viewBox="0 0 480 400" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
      <g className="cv-ribbon__grid">
        <path d="M0 100H480M0 204H480M0 300H480" />
        <path d="M240 0V400" strokeDasharray="2 6" />
        <path d="M0 12V0H12M468 0H480V12M480 388V400H468M12 400H0V388" className="cv-ribbon__crop" />
      </g>
      <g className="cv-ribbon__lines">
        {RIBBON.map((d, i) => (
          <path key={i} d={d} className={i === 0 || i === RIBBON.length - 1 ? "is-edge" : undefined} />
        ))}
      </g>
      <circle className="cv-ribbon__pin" cx="240" cy="204" r="3.5" />
    </svg>
  );
}

// Multi-line plain text becomes a list; a single block stays a paragraph.
function Prose({ value, className = "" }) {
  if (!value) return null;
  const lines = value
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length > 1) {
    return (
      <ul className={`cv-prose cv-prose--list ${className}`}>
        {lines.map((l, i) => (
          <li key={i}>{l.replace(/^[-•*–]\s*/, "")}</li>
        ))}
      </ul>
    );
  }
  return <p className={`cv-prose ${className}`}>{value}</p>;
}

function ExtLink({ href, label, icon: Icon, children, className = "cv-link" }) {
  if (!href) return null;
  return (
    <a className={className} href={href} target="_blank" rel="noopener noreferrer" aria-label={`${label} (opens in new tab)`}>
      {Icon && <Icon className="cv-link__icon" aria-hidden="true" />}
      <span className="cv-link__text">{children}</span>
      <HiMiniArrowUpRight className="cv-link__arrow" aria-hidden="true" />
    </a>
  );
}

function Section({ id, num, title, children }) {
  return (
    <section className="cv-section" aria-labelledby={`${id}-h`} id={id}>
      <h2 className="cv-section__title" id={`${id}-h`} tabIndex={-1}>
        <span className="cv-section__num" aria-hidden="true">
          {num}
        </span>
        <span className="cv-section__label">{title}</span>
      </h2>
      <div className="cv-section__body">{children}</div>
    </section>
  );
}

function Timeline({ items, render }) {
  return (
    <ol className="cv-timeline">
      {items.map((item, i) => {
        const { when, body } = render(item);
        return (
          <li className="cv-entry" key={i}>
            <p className="cv-entry__when">{when}</p>
            <div className="cv-entry__main">{body}</div>
          </li>
        );
      })}
    </ol>
  );
}

function Ledger({ title, items }) {
  return (
    <div className="cv-recog__group">
      <h3 className="cv-recog__heading">{title}</h3>
      <ul className="cv-ledger">
        {items.map((x, i) => (
          <li key={i}>
            <div>
              {x.name && <p className="cv-ledger__name">{x.name}</p>}
              <Prose value={x.desc} className="cv-ledger__desc" />
            </div>
            {x.when && <p className="cv-ledger__when">{x.when}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}

// Theme comes from useCanvasTheme (src/hooks/useCanvasTheme.js), called once by the page.
export default function Canvas({ content, design, templateId, dark = false, toggleTheme }) {
  const c = content || {};
  const look = resolveDesign(design, templateId);
  const tpl = look.template;
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const sid = (k) => `cv-${uid}-${k}`;
  const topId = sid("top");

  const [imgFailed, setImgFailed] = useState(false);
  const [lastImg, setLastImg] = useState(c.imgUrl);
  if (lastImg !== c.imgUrl) {
    setLastImg(c.imgUrl);
    setImgFailed(false);
  }

  const name = c.name || "";
  const role = c.professionalTitle || "";
  const mono = initials(name);
  const showImg = Boolean(c.imgUrl) && !imgFailed;

  const contact = c.contact || {};
  const contacts = [
    { key: "linkedin", label: "LinkedIn", icon: FaLinkedin, href: contact.linkedin },
    { key: "github", label: "GitHub", icon: FaGithub, href: contact.github },
    { key: "web", label: host(contact.websiteURL) || "Website", icon: HiMiniGlobeAlt, href: contact.websiteURL },
  ].filter((x) => x.href);

  const projects = arr(c.projects);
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
  const navKey = sections.map((s) => s.key).join("|");

  const pageRef = useRef(null);
  const barRef = useRef(null);
  const navRef = useRef(null);
  const heroRef = useRef(null);
  const [fade, setFade] = useState({ start: false, end: false });
  const [active, setActive] = useState("");
  const [heroFits, setHeroFits] = useState(false);

  // Fade nav edges only while links overflow in that direction.
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return undefined;
    const update = () => {
      const start = nav.scrollLeft > 1;
      const end = nav.scrollWidth - nav.clientWidth - nav.scrollLeft > 1;
      setFade((f) => (f.start === start && f.end === end ? f : { start, end }));
    };
    update();
    nav.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(nav);
    if (nav.firstElementChild) ro.observe(nav.firstElementChild);
    return () => {
      nav.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, [navKey, tpl]);

  // Track the section under the sticky bar within the preview scroller (works under scale transforms).
  useEffect(() => {
    const scroller = pageRef.current?.closest("[data-portfolio-scroll]");
    const keys = navKey ? navKey.split("|") : [];
    if (!scroller || !keys.length) return undefined;
    let frame = 0;
    const measure = () => {
      frame = 0;
      // Not laid out yet; the ResizeObserver re-runs this once the scroller has a size.
      if (!scroller.clientHeight) return;
      const top = scroller.scrollTop;
      if (top < 2) {
        setActive("");
        return;
      }
      const sRect = scroller.getBoundingClientRect();
      const barH = barRef.current?.getBoundingClientRect().height || 0;
      const line = sRect.top + barH + (sRect.height - barH) * 0.3;
      let next = "";
      for (const k of keys) {
        const el = document.getElementById(`cv-${uid}-${k}`);
        if (el && el.getBoundingClientRect().top <= line) next = k;
      }
      const atEnd = top + scroller.clientHeight >= scroller.scrollHeight - 2;
      setActive(atEnd ? keys[keys.length - 1] : next);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    schedule();
    scroller.addEventListener("scroll", schedule, { passive: true });
    const ro = new ResizeObserver(schedule);
    ro.observe(scroller);
    if (pageRef.current) ro.observe(pageRef.current);
    return () => {
      cancelAnimationFrame(frame);
      scroller.removeEventListener("scroll", schedule);
      ro.disconnect();
    };
  }, [navKey, uid, tpl]);

  // Axis pins its profile column only when it fits below the bar; a taller profile scrolls so nothing is clipped.
  // Layout px (offsetHeight/clientHeight) keep this independent of the preview's scale transform.
  useEffect(() => {
    const hero = heroRef.current;
    if (tpl !== "axis" || !hero) return undefined;
    const scroller = pageRef.current?.closest("[data-portfolio-scroll]");
    let frame = 0;
    const measure = () => {
      frame = 0;
      const view = scroller ? scroller.clientHeight : window.innerHeight;
      const room = view - (barRef.current?.offsetHeight || 0) - 56;
      setHeroFits(room > 0 && hero.offsetHeight <= room);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    schedule();
    const ro = new ResizeObserver(schedule);
    ro.observe(hero);
    if (scroller) ro.observe(scroller);
    else window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      window.removeEventListener("resize", schedule);
    };
  }, [tpl]);

  // Keep the active link visible in the horizontally scrolling mobile nav (nav only, never the page).
  // Rect-based so it is independent of offsetParent and of the preview's scale transform.
  useEffect(() => {
    const nav = navRef.current;
    if (!nav || nav.scrollWidth <= nav.clientWidth) return;
    const behavior = reduceMotion() ? "auto" : "smooth";
    const link = active && nav.querySelector(`[data-key="${active}"]`);
    if (!link) {
      nav.scrollTo({ left: 0, behavior });
      return;
    }
    const nRect = nav.getBoundingClientRect();
    const scale = nav.offsetWidth ? nRect.width / nav.offsetWidth || 1 : 1;
    const lRect = link.getBoundingClientRect();
    const offset = (lRect.left - nRect.left) / scale + nav.scrollLeft;
    const left = offset - (nav.clientWidth - lRect.width / scale) / 2;
    nav.scrollTo({ left: Math.max(0, left), behavior });
  }, [active]);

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

  // Only Canvas promotes a lead tile; the other templates stack work evenly.
  const leadWork = tpl === "canvas" && projects.length % 2 === 1;

  const renderBody = (key) => {
    switch (key) {
      case "projects":
        return (
          <ul className="cv-work">
            {projects.map((p, i) => {
              const pname = p.name || `Project ${i + 1}`;
              const site = host(p.demo);
              return (
                <li className={`cv-project${i === 0 && leadWork ? " cv-project--lead" : ""}`} key={i}>
                  <span className="cv-project__index" aria-hidden="true">
                    {pad(i + 1)}
                  </span>
                  {site && <p className="cv-project__host">{site}</p>}
                  {p.name && <h3 className="cv-project__name">{p.name}</h3>}
                  <Prose value={p.description} className="cv-project__desc" />
                  {(p.demo || p.github) && (
                    <div className="cv-project__links">
                      <ExtLink href={p.demo} label={`Visit site for ${pname}`}>
                        Visit site
                      </ExtLink>
                      <ExtLink href={p.github} label={`Source code for ${pname}`} icon={FaGithub}>
                        Source
                      </ExtLink>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        );
      case "experience":
        return (
          <Timeline
            items={experience}
            render={(e) => ({
              when: e.years,
              body: (
                <>
                  {(e.role || e.company) && (
                    <h3 className="cv-entry__title">
                      {e.role}
                      {e.role && e.company && <span className="cv-entry__sep" aria-hidden="true"> · </span>}
                      {e.role && e.company && <span className="cv-visually-hidden"> at </span>}
                      {e.company && <span className="cv-entry__org">{e.company}</span>}
                    </h3>
                  )}
                  <Prose value={e.description} />
                  {e.technologies && (
                    <ul className="cv-tags" aria-label="Technologies">
                      {e.technologies
                        .split(/\s*[,·|•]\s*/)
                        .filter(Boolean)
                        .map((t, j) => (
                          <li key={j}>{t}</li>
                        ))}
                    </ul>
                  )}
                </>
              ),
            })}
          />
        );
      case "skills":
        return (
          <dl className="cv-skills">
            {skills.map((s, i) => (
              <div className="cv-skills__group" key={i}>
                {s.domain && <dt>{s.domain}</dt>}
                <dd>{s.languages.join(", ")}</dd>
              </div>
            ))}
          </dl>
        );
      case "education":
        return (
          <Timeline
            items={education}
            render={(e) => {
              const degree = join([e.degree, e.specialization], ", ");
              const place = join([e.college || e.school, e.location], " · ");
              return {
                when: join([e.startYear, e.endYear], " – "),
                body: (
                  <>
                    {degree && <h3 className="cv-entry__title">{degree}</h3>}
                    {place && <p className={degree ? "cv-entry__meta" : "cv-entry__title"}>{place}</p>}
                    {e.school && e.college && <p className="cv-entry__meta">{e.school}</p>}
                  </>
                ),
              };
            }}
          />
        );
      case "recognition":
        return (
          <div className="cv-recog">
            {achievements.length > 0 && (
              <Ledger
                title="Awards & achievements"
                items={achievements.map((a) => ({
                  name: a.title,
                  desc: a.description,
                  when: join([monthLabel(a.month), a.year], " "),
                }))}
              />
            )}
            {certifications.length > 0 && (
              <Ledger title="Certifications" items={certifications.map((x) => ({ name: x.name, desc: x.issuer, when: x.year }))} />
            )}
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div
      className="cv-canvas"
      data-theme={dark ? "dark" : "light"}
      data-template={tpl}
      data-palette={look.palette}
      data-font={look.font}
      data-spacing={look.spacing}
    >
      <article className="cv-page" id={topId} ref={pageRef} aria-label={name ? `${name} — portfolio` : "Portfolio"}>
        <header className="cv-bar" ref={barRef}>
          {name && (
            <a className="cv-brand" href={`#${topId}`} onClick={(e) => jump(e, topId)} aria-label={`${mono} ${name}, back to top`}>
              <span className="cv-brand__mark" aria-hidden="true">
                {mono}
              </span>{" "}
              <span className="cv-brand__name">{name}</span>
            </a>
          )}
          {sections.length > 1 && (
            <nav
              className="cv-nav"
              data-fade-start={fade.start || undefined}
              data-fade-end={fade.end || undefined}
              ref={navRef}
              aria-label="Portfolio sections"
            >
              <ul>
                {sections.map((s) => (
                  <li key={s.key}>
                    <a
                      href={`#${sid(s.key)}`}
                      data-key={s.key}
                      aria-current={active === s.key ? "location" : undefined}
                      onClick={(e) => jump(e, sid(s.key))}
                    >
                      <span className="cv-nav__num" aria-hidden="true">
                        {s.num}
                      </span>
                      {s.nav}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          )}
          {toggleTheme && (
            <button
              type="button"
              className="cv-theme"
              onClick={toggleTheme}
              aria-pressed={dark}
              aria-label="Dark theme"
              title={dark ? "Switch to light theme" : "Switch to dark theme"}
            >
              <HiMiniSun className="cv-theme__sun" aria-hidden="true" />
              <HiMiniMoon className="cv-theme__moon" aria-hidden="true" />
            </button>
          )}
        </header>

        <div className="cv-body">
          <header
            className={`cv-hero${showImg ? " cv-hero--photo" : ""}`}
            ref={heroRef}
            data-fits={tpl === "axis" && heroFits ? "" : undefined}
          >
            <div className="cv-hero__art">
              {showImg ? (
                <img
                  className="cv-hero__photo"
                  src={c.imgUrl}
                  alt={name ? `Portrait of ${name}` : "Portrait"}
                  decoding="async"
                  onError={() => setImgFailed(true)}
                />
              ) : (
                <>
                  <Ribbon />
                  {mono && (
                    <span className="cv-seal" aria-hidden="true">
                      {mono}
                    </span>
                  )}
                </>
              )}
            </div>
            <div className="cv-hero__text">
              {name && (
                <h1 className="cv-hero__name" tabIndex={-1}>
                  {name}
                </h1>
              )}
              {role && <p className="cv-hero__role">{role}</p>}
              {c.description && <p className="cv-hero__lede">{c.description}</p>}
              {contacts.length > 0 && (
                <ul className="cv-hero__links" aria-label="Profiles">
                  {contacts.map((l) => (
                    <li key={l.key}>
                      <ExtLink href={l.href} label={l.label} icon={l.icon} className="cv-social">
                        {l.label}
                      </ExtLink>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </header>

          <div className="cv-rail">
            {sections.map((s) => (
              <Section key={s.key} id={sid(s.key)} num={s.num} title={s.title}>
                {renderBody(s.key)}
              </Section>
            ))}
          </div>
        </div>

        <footer className="cv-foot">
          {name && <p className="cv-foot__name">{name}</p>}
          {sections.length > 0 && (
            <a className="cv-foot__top" href={`#${topId}`} onClick={(e) => jump(e, topId)}>
              Back to top
              <HiMiniArrowUp aria-hidden="true" />
            </a>
          )}
        </footer>
      </article>
    </div>
  );
}
