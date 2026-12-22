import { useState } from "react";
import { FaGithub } from "react-icons/fa6";
import { HiMiniArrowRight, HiMiniArrowUpRight } from "react-icons/hi2";
import { imageSrc } from "../../utils/portfolio";
import { FolioRule, PanoramaArt, PixelMark } from "./PortfolioArt";
import { ProjectLink } from "./ProjectLink";
import { host, join, monthLabel, pad } from "./portfolioFormat";
import CoveScene from "./templates/CoveScene";
import LoomArt from "./templates/LoomArt";
import RelayRain from "./templates/RelayRain";
import RelayCover from "./templates/RelayCover";
import RelayWork from "./templates/RelayWork";

// One markup for every template; each template's stylesheet composes it differently (Cove/Loom add intro art; Relay has its own intro and wraps Work).
const LONG_TEXT = 520;
// Only real list markers (a dash/asterisk followed by a space, or a bullet), so "-20%" keeps its minus.
const LIST_MARK = /^(?:[-–*]\s+|•\s*)/;
// Templates whose project cards sit in an even grid: a mixed set gives imageless cards a matching art slot.
const SLOT_TEMPLATES = new Set(["canvas", "relay", "cove"]);

// Cuts at a sentence end in the original string (offsets, not rejoined text), so nothing repeats or goes missing.
function splitLong(text) {
  if (text.length <= LONG_TEXT) return [text, ""];
  let cut = 0;
  for (const m of text.matchAll(/[.!?](?=\s)/g)) {
    const end = m.index + 1;
    if (cut && end > 300) break;
    cut = end;
  }
  const tail = cut ? text.slice(cut).trim() : "";
  return tail ? [text.slice(0, cut), tail] : [text, ""];
}

function More({ count, children }) {
  return (
    <details className="cv-more">
      <summary>
        <span className="cv-more__plus" aria-hidden="true" />
        <span className="cv-more__show">{count ? `${count} more ${count === 1 ? "point" : "points"}` : "Read more"}</span>
        <span className="cv-more__hide">Show less</span>
      </summary>
      {children}
    </details>
  );
}

// Multi-line text becomes a list; long lists and very long paragraphs fold behind a native disclosure.
export function Points({ value, keep = 3, className = "" }) {
  if (!value) return null;
  const raw = value
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const lines = raw.length > 1 ? raw.map((l) => l.replace(LIST_MARK, "")).filter(Boolean) : raw;
  if (lines.length > 1) {
    const shown = lines.length > keep + 1 ? lines.slice(0, keep) : lines;
    const rest = lines.slice(shown.length);
    const list = (items) => (
      <ul className="cv-points__list">
        {items.map((l, i) => (
          <li key={i}>{l}</li>
        ))}
      </ul>
    );
    return (
      <div className={`cv-points ${className}`}>
        {list(shown)}
        {rest.length > 0 && <More count={rest.length}>{list(rest)}</More>}
      </div>
    );
  }
  const [head, tail] = splitLong(lines[0] || value.trim());
  return (
    <div className={`cv-points ${className}`}>
      <p className="cv-points__text">{head}</p>
      {tail && (
        <More>
          <p className="cv-points__text">{tail}</p>
        </More>
      )}
    </div>
  );
}

export function ExtLink({ href, label, icon: Icon, children, className = "cv-link" }) {
  if (!href) return null;
  return (
    <a className={className} href={href} target="_blank" rel="noopener noreferrer" aria-label={`${label} (opens in new tab)`}>
      {Icon && <Icon className="cv-link__icon" aria-hidden="true" />}
      <span className="cv-link__text">{children}</span>
      <HiMiniArrowUpRight className="cv-link__arrow" aria-hidden="true" />
    </a>
  );
}

// A failed image keeps its slot (same shape, so lazy failures never shift jump targets) and shows the
// template's mark instead. Keyed by URL at the call site so a new URL tries again.
// With no src it is the art slot an imageless card gets in a mixed even grid.
function Cover({ src, alt, template, seed }) {
  const [failed, setFailed] = useState(false);
  if (failed || !src) {
    return (
      <figure className="cv-cover cv-cover--fallback" data-missing={src ? undefined : ""} aria-hidden="true">
        {template === "canvas" ? <PanoramaArt seed={seed} /> : template === "axis" ? <PixelMark seed={seed} /> : <FolioRule />}
      </figure>
    );
  }
  const img = {
    src: imageSrc(src, 1200),
    srcSet: [480, 800, 1200, 1600].map((w) => `${imageSrc(src, w)} ${w}w`).join(", "),
    sizes: "(min-width: 1100px) 760px, (min-width: 640px) 70vw, 100vw",
    width: 1600,
    height: 1000,
    alt,
    onError: () => setFailed(true),
  };
  // Relay: grayscale cover whose color reveals in square blocks on card hover/focus/touch.
  if (template === "relay") return <RelayCover {...img} />;
  return (
    <figure className="cv-cover">
      <img {...img} loading="lazy" decoding="async" />
    </figure>
  );
}

// A failed certificate image keeps a quiet document slot so rows don't reflow.
function Thumb({ src, name }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span className="cv-thumb cv-thumb--fallback" aria-hidden="true">
        <span />
      </span>
    );
  }
  return (
    <a className="cv-thumb" href={src} target="_blank" rel="noopener noreferrer" aria-label={`View image for ${name} (opens in new tab)`}>
      <img src={imageSrc(src, 320)} alt="" width={80} height={60} loading="lazy" decoding="async" onError={() => setFailed(true)} />
    </a>
  );
}

function Art({ template, seed }) {
  if (template === "axis") return <PixelMark seed={seed} />;
  if (template === "canvas") return <PanoramaArt seed={seed} />;
  return null;
}

function ProfileLinks({ contacts }) {
  if (!contacts.length) return null;
  return (
    <ul className="cv-intro__links" aria-label="Profiles">
      {contacts.map((l) => (
        <li key={l.key}>
          <ExtLink href={l.href} label={l.label} icon={l.icon} className="cv-profile">
            <span className="cv-profile__label">{l.label}</span>
            <span className="cv-profile__handle">{l.display}</span>
          </ExtLink>
        </li>
      ))}
    </ul>
  );
}

function Portrait({ src, name, onError }) {
  return (
    <figure className="cv-portrait">
      <img src={src} alt={name ? `Portrait of ${name}` : "Portrait"} decoding="async" onError={onError} />
    </figure>
  );
}

// Relay: a profile card (portrait or the header's initials beside name and role), then a titled About block.
function RelayIntro({ name, mono, role, lede, photo, onPhotoError, contacts, introRef }) {
  const hasArt = Boolean(photo || mono);
  return (
    <header className="cv-intro" ref={introRef} data-art={hasArt ? "" : undefined}>
      <RelayRain />
      <div className="rl-identity">
        {hasArt && (
          <div className="cv-intro__art">
            {photo ? (
              <Portrait src={photo} name={name} onError={onPhotoError} />
            ) : (
              <span className="rl-initials" aria-hidden="true">
                {mono}
              </span>
            )}
          </div>
        )}
        <div className="rl-identity__text">
          {name && (
            <h1 className="cv-intro__name" tabIndex={-1}>
              {name}
            </h1>
          )}
          {role && <p className="cv-intro__role">{role}</p>}
        </div>
      </div>
      {lede && (
        <div className="rl-about">
          <h2 className="rl-about__title">About</h2>
          <p className="cv-intro__lede">{lede}</p>
        </div>
      )}
      <ProfileLinks contacts={contacts} />
    </header>
  );
}

export function Intro(props) {
  if (props.template === "relay") return <RelayIntro {...props} />;
  return <TemplateIntro {...props} />;
}

function TemplateIntro({ template, name, role, lede, photo, onPhotoError, contacts, introRef, fits }) {
  const words = name.split(/\s+/).filter(Boolean);
  const stop = !/[.!?]$/.test(name);
  // The stop rides on the last word, so it counts toward that word's width.
  const longest = Math.max(4, ...words.map((w, i) => Array.from(w).length + (stop && i === words.length - 1 ? 1 : 0)));
  const art = photo ? (
    <Portrait src={photo} name={name} onError={onPhotoError} />
  ) : template === "canvas" || template === "axis" ? (
    <Art template={template} seed={name} />
  ) : null;
  return (
    <header
      className="cv-intro"
      ref={introRef}
      data-photo={photo ? "" : undefined}
      data-art={art ? "" : undefined}
      data-fits={fits ? "" : undefined}
      style={{ "--cv-name-len": longest, "--cv-name-words": words.length }}
    >
      {/* Template scenery is independent of the portrait. */}
      {template === "cove" && <CoveScene />}
      {template === "loom" && <LoomArt seed={name} />}
      {name && (
        <h1 className="cv-intro__name" tabIndex={-1} data-words={words.length > 3 ? "many" : undefined}>
          {words.map((w, i) => (
            <span className="cv-intro__word" key={i}>
              {w}
              {i < words.length - 1
                ? " "
                : stop && (
                    <span className="cv-intro__stop" aria-hidden="true">
                      .
                    </span>
                  )}
            </span>
          ))}
        </h1>
      )}
      {role && <p className="cv-intro__role">{role}</p>}
      {art && <div className="cv-intro__art">{art}</div>}
      {template === "folio" && (
        <div className="cv-intro__rule">
          <FolioRule />
        </div>
      )}
      {lede && (
        <p className="cv-intro__lede" data-drop={template === "folio" && lede.length > 180 && /^\p{L}/u.test(lede) ? "" : undefined}>
          {lede}
        </p>
      )}
      <ProfileLinks contacts={contacts} />
    </header>
  );
}

export function Section({ id, kind, num, title, meta, children }) {
  return (
    <section className="cv-sec" data-kind={kind} aria-labelledby={`${id}-h`} id={id}>
      <div className="cv-sec__head">
        <h2 className="cv-sec__title" id={`${id}-h`} tabIndex={-1}>
          <span className="cv-sec__num" aria-hidden="true">
            {num}
          </span>
          <span className="cv-sec__label">{title}</span>
        </h2>
        {meta && <p className="cv-sec__meta">{meta}</p>}
      </div>
      <div className="cv-sec__body">{children}</div>
    </section>
  );
}

// One plain line of text for the card; the full description lives on the project page.
function teaser(value) {
  if (!value) return "";
  const raw = value
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const lines = raw.length > 1 ? raw.map((l) => l.replace(LIST_MARK, "")).filter(Boolean) : raw;
  return lines.reduce((acc, l) => (acc ? `${acc}${/[.!?:;…]$/.test(acc) ? " " : " · "}${l}` : l), "");
}

export function Work({ projects, template, username, onView }) {
  const slots = SLOT_TEMPLATES.has(template) && projects.some((p) => p.image) && projects.some((p) => !p.image);
  const list = (
    <ol className="cv-work" data-count={projects.length > 1 ? "many" : "one"}>
      {projects.map((p, i) => {
        const pname = p.title;
        const site = host(p.demo);
        const text = teaser(p.description);
        return (
          <li className="cv-work__item" key={`${p.slug}-${i}`}>
            {(p.image || slots) && <Cover key={p.image || "slot"} src={p.image} alt={`${pname} preview`} template={template} seed={`${p.slug}${i}`} />}
            <div className="cv-work__text">
              <p className="cv-work__meta">
                <span className="cv-work__idx" aria-hidden="true">
                  {pad(i + 1)}
                </span>
                {site && (
                  <span className="cv-work__host" title={site}>
                    {site}
                  </span>
                )}
              </p>
              <h3 className="cv-work__name">
                <ProjectLink view={p.slug} username={username} onView={onView} className="cv-work__title">
                  {pname}
                </ProjectLink>
              </h3>
              {text && (
                <div className="cv-points cv-work__desc">
                  <p className="cv-points__text cv-work__teaser">{text}</p>
                </div>
              )}
              <div className="cv-work__links">
                <ProjectLink view={p.slug} username={username} onView={onView} className="cv-link cv-work__details" aria-label={`Details: ${pname}`}>
                  <span className="cv-link__text">Details</span>
                  <HiMiniArrowRight className="cv-link__arrow" aria-hidden="true" />
                </ProjectLink>
                <ExtLink href={p.demo} label={`Visit site for ${pname}`}>
                  Visit site
                </ExtLink>
                <ExtLink href={p.github} label={`Source code for ${pname}`} icon={FaGithub}>
                  Source
                </ExtLink>
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
  return template === "relay" ? <RelayWork projects={projects}>{list}</RelayWork> : list;
}

function Line({ items }) {
  return (
    <ol className="cv-line">
      {items.map((x, i) => (
        <li className="cv-line__item" key={i} data-now={x.now ? "" : undefined}>
          {x.when && <p className="cv-line__when">{x.when}</p>}
          <div className="cv-line__head">
            {x.title && <h3 className="cv-line__title">{x.title}</h3>}
            {x.org && <p className="cv-line__org">{x.org}</p>}
            {x.extra && <p className="cv-line__extra">{x.extra}</p>}
          </div>
          {(x.desc || x.tags?.length > 0) && (
            <div className="cv-line__detail">
              <Points value={x.desc} keep={4} />
              {x.tags?.length > 0 && (
                <ul className="cv-tags" aria-label="Technologies">
                  {x.tags.map((t, j) => (
                    <li key={j}>{t}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}

const CURRENT_ROLE = /\b(present|current|now|today|ongoing)\b/i;

export function Experience({ items }) {
  return (
    <Line
      items={items.map((e) => ({
        when: e.years,
        // Company stands in as the heading when no role is given.
        title: e.role || e.company,
        org: e.role ? e.company : "",
        now: CURRENT_ROLE.test(String(e.years ?? "")),
        desc: e.description,
        tags: e.technologies ? e.technologies.split(/\s*[,·|•]\s*/).filter(Boolean) : [],
      }))}
    />
  );
}

export function Education({ items }) {
  return (
    <Line
      items={items.map((e) => {
        const degree = join([e.degree, e.specialization], ", ");
        const place = join([e.college || e.school, e.location], " · ");
        return {
          when: join([e.startYear, e.endYear], " – "),
          title: degree || place,
          org: degree ? place : "",
          extra: e.school && e.college ? e.school : "",
        };
      })}
    />
  );
}

export function Skills({ groups }) {
  return (
    <div className="cv-skills">
      {groups.map((s, i) => (
        <div className="cv-skills__group" key={i}>
          {s.domain && <h3 className="cv-skills__domain">{s.domain}</h3>}
          <ul className="cv-skills__list">
            {s.languages.map((l, j) => (
              <li key={j}>{l}</li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function Ledger({ title, items }) {
  return (
    <div className="cv-recog__group">
      <h3 className="cv-recog__title">{title}</h3>
      <ul className="cv-ledger">
        {items.map((x, i) => (
          <li className="cv-ledger__item" key={i}>
            {x.image && <Thumb key={x.image} src={x.image} name={x.name || title} />}
            <div className="cv-ledger__body">
              <div className="cv-ledger__row">
                {x.name && <p className="cv-ledger__name">{x.name}</p>}
                <span className="cv-ledger__leader" aria-hidden="true" />
                {x.when && <p className="cv-ledger__when">{x.when}</p>}
              </div>
              <Points value={x.desc} keep={2} className="cv-ledger__desc" />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Recognition({ achievements, certifications }) {
  return (
    <div className="cv-recog" data-groups={achievements.length && certifications.length ? "2" : "1"}>
      {achievements.length > 0 && (
        <Ledger
          title="Awards & achievements"
          items={achievements.map((a) => ({ image: a.image, name: a.title, desc: a.description, when: join([monthLabel(a.month), a.year], " ") }))}
        />
      )}
      {certifications.length > 0 && (
        <Ledger title="Certifications" items={certifications.map((x) => ({ image: x.image, name: x.name, desc: x.issuer, when: x.year }))} />
      )}
    </div>
  );
}
