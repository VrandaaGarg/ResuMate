import {
  FaEnvelope,
  FaGithub,
  FaGlobe,
  FaGraduationCap,
  FaLinkedinIn,
  FaLocationDot,
  FaPhone,
  FaSchool,
} from "react-icons/fa6";
import { anyHref, displayUrl, mailHref, splitName, splitYears, telHref, webHref } from "./portraitHelpers.js";

const CONTACT_ICONS = {
  phone: FaPhone,
  email: FaEnvelope,
  location: FaLocationDot,
  websiteURL: FaGlobe,
  linkedin: FaLinkedinIn,
  github: FaGithub,
};

const EDUCATION_ICONS = { college: FaGraduationCap, school: FaSchool };

const CONTACT_NAMES = {
  phone: "Phone",
  email: "Email",
  location: "Location",
  websiteURL: "Website",
  linkedin: "LinkedIn",
  github: "GitHub",
};

function contactLink(kind, value) {
  if (kind === "phone") return { href: telHref(value), text: value };
  if (kind === "email") return { href: mailHref(value), text: value };
  if (kind === "location") return { href: null, text: value };
  return { href: webHref(value), text: displayUrl(value) };
}

const Link = ({ href, children, className }) =>
  href ? (
    <a className={className} href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer">
      {children}
    </a>
  ) : (
    <span className={className}>{children}</span>
  );

const Rich = ({ html, className = "" }) =>
  html ? <div className={`pd-text pd-rich ${className}`} dangerouslySetInnerHTML={{ __html: html }} /> : null;

export const ContactList = ({ items, variant }) => (
  <ul className={`pd-contact pd-contact--${variant}`}>
    {items.map(({ kind, value }) => {
      const Icon = CONTACT_ICONS[kind];
      const { href, text } = contactLink(kind, value);
      return (
        <li key={kind} className="pd-contact__item">
          {variant !== "plain" && variant !== "dots" && (
            <span className="pd-contact__icon" aria-hidden="true">
              <Icon />
            </span>
          )}
          <span className="pd-sr">{CONTACT_NAMES[kind]}: </span>
          <Link href={href} className="pd-contact__value">
            {text}
          </Link>
        </li>
      );
    })}
  </ul>
);

// Name split into first name(s) and surname, so templates can stack or two-tone them.
export const StackedName = ({ name }) => {
  const [first, last] = splitName(name);
  return (
    <h1 className="pd-name">
      <span className="pd-name__first">{first}</span>
      {last && (
        <>
          {" "}
          <span className="pd-name__last">{last}</span>
        </>
      )}
    </h1>
  );
};

// "pipe" and "chip" keep the date on the title row; templates restyle it as "Title | 2020" or a leading pill.
const TITLE_META = ["title", "pipe", "chip"];

// Experience tags its role and company so the design controls can size them independently.
const Tagged = ({ kind, children }) => (kind ? <span className={`pd-entry__${kind}`}>{children}</span> : children);

const Entry = ({ title, sub, titleKind, subKind, when, datesColumn, metaOn = "title", icon: Icon, children }) => {
  const [start, end] = splitYears(when);
  const showColumn = datesColumn && when;
  const onTitle = when && !showColumn && TITLE_META.includes(metaOn);
  const classes = ["pd-entry", `pd-entry--meta-${metaOn}`, showColumn && "pd-entry--dated", Icon && "pd-entry--icon"];
  return (
    <article className={classes.filter(Boolean).join(" ")}>
      {Icon && (
        <span className="pd-entry__icon" aria-hidden="true">
          <Icon />
        </span>
      )}
      {showColumn && (
        <div className="pd-entry__when" aria-label={when}>
          <span>{start}</span>
          {end && <span aria-hidden="true">–</span>}
          {end && <span>{end}</span>}
        </div>
      )}
      <div className="pd-entry__body">
        {(title || onTitle) && (
          <div className="pd-entry__row">
            {title && (
              <h3 className="pd-entry__title">
                <Tagged kind={titleKind}>{title}</Tagged>
              </h3>
            )}
            {onTitle && <span className="pd-entry__when-inline">{when}</span>}
          </div>
        )}
        {(sub || (when && !showColumn && metaOn === "sub")) && (
          <div className="pd-entry__row pd-entry__row--sub">
            {sub && (
              <p className="pd-entry__sub">
                <Tagged kind={subKind}>{sub}</Tagged>
              </p>
            )}
            {when && !showColumn && metaOn === "sub" && <span className="pd-entry__when-inline">{when}</span>}
          </div>
        )}
        {when && !showColumn && metaOn === "below" && <p className="pd-entry__when-below">{when}</p>}
        {children}
      </div>
    </article>
  );
};

function renderBody(key, data, tpl) {
  const metaOn = tpl.metaOn;
  switch (key) {
    case "contact":
      return <ContactList items={data} variant={tpl.contact} />;
    case "description":
      return <Rich html={data} className="pd-summary" />;
    case "education":
      return (
        <div className="pd-entries">
          {data.map((e) => (
            <Entry
              key={e.key}
              title={e.title}
              sub={e.sub}
              when={e.years}
              metaOn={metaOn}
              icon={tpl.educationIcons ? EDUCATION_ICONS[e.key] : undefined}
            >
              {e.detail && <p className="pd-entry__detail">{e.detail}</p>}
            </Entry>
          ))}
        </div>
      );
    case "experience":
      return (
        <div className="pd-entries pd-entries--timeline">
          {data.map((e, i) => {
            const companyFirst = tpl.experienceTitle === "company" && e.company;
            const title = companyFirst ? e.company : e.role || e.company;
            const sub = companyFirst ? e.role : e.role ? e.company : "";
            const titleKind = companyFirst || !e.role ? "company" : "job";
            return (
              <Entry
                key={i}
                title={title}
                sub={sub}
                titleKind={titleKind}
                subKind={titleKind === "company" ? "job" : "company"}
                when={e.years}
                datesColumn={tpl.datesColumn}
                metaOn={metaOn}
              >
                {e.technologies && (
                  <p className="pd-entry__detail">
                    <span className="pd-entry__label">Tech:</span> {e.technologies}
                  </p>
                )}
                <Rich html={e.html} />
              </Entry>
            );
          })}
        </div>
      );
    case "projects":
      return (
        <div className="pd-entries">
          {data.map((p, i) => (
            <Entry key={i} title={p.name} metaOn={metaOn}>
              {(p.demo || p.github) && (
                <p className="pd-entry__links">
                  {p.demo && <Link href={p.demo}>{displayUrl(p.demo)}</Link>}
                  {p.github && <Link href={p.github}>{displayUrl(p.github)}</Link>}
                </p>
              )}
              <Rich html={p.html} />
            </Entry>
          ))}
        </div>
      );
    case "achievements":
      return (
        <div className="pd-entries">
          {data.map((a, i) => (
            <Entry key={i} title={a.title} when={a.when} metaOn="title">
              <Rich html={a.html} />
            </Entry>
          ))}
        </div>
      );
    case "certifications":
      return (
        <div className="pd-entries pd-entries--compact">
          {data.map((c, i) => (
            <Entry key={i} title={c.name || c.issuer} sub={c.name ? c.issuer : ""} when={c.year} metaOn="title" />
          ))}
        </div>
      );
    case "skills":
      if (tpl.skills === "table") {
        return (
          <dl className="pd-table">
            {data.map((s, i) => (
              <div key={i} className="pd-table__row">
                <dt>{s.domain || "Skills"}</dt>
                <dd>{s.items.join(", ")}</dd>
              </div>
            ))}
          </dl>
        );
      }
      return (
        <div className={`pd-skills pd-skills--${tpl.skills}`}>
          {data.map((s, i) => (
            <div key={i} className="pd-skills__group">
              {s.domain && <h3 className="pd-skills__domain">{s.domain}</h3>}
              {s.items.length > 0 && (
                <ul className="pd-skills__items">
                  {s.items.map((item, j) => (
                    <li key={j}>{item}</li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      );
    case "languages":
      if (tpl.languages === "stack" || tpl.languages === "badges") {
        return (
          <ul className={`pd-langs pd-langs--${tpl.languages}`}>
            {data.map((l, i) => (
              <li key={i}>
                {tpl.languages === "badges" && (
                  <span className="pd-langs__badge" aria-hidden="true">
                    {Array.from(l.name)[0].toUpperCase()}
                  </span>
                )}
                <span className="pd-langs__text">
                  <span className="pd-langs__name">{l.name}</span>
                  {l.proficiency && <span className="pd-langs__level">{l.proficiency}</span>}
                </span>
              </li>
            ))}
          </ul>
        );
      }
      return tpl.skills === "table" ? (
        <dl className="pd-table">
          {data.map((l, i) => (
            <div key={i} className="pd-table__row">
              <dt>{l.name}</dt>
              <dd>{l.proficiency}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <ul className="pd-pairs">
          {data.map((l, i) => (
            <li key={i}>
              <span className="pd-pairs__name">{l.name}</span>
              {l.proficiency && <span className="pd-pairs__level">{l.proficiency}</span>}
            </li>
          ))}
        </ul>
      );
    case "references":
      return (
        <div className="pd-refs">
          {data.map((ref, i) => (
            <div key={i} className="pd-refs__item">
              {ref.name && <h3 className="pd-refs__name">{ref.name}</h3>}
              {ref.role && <p className="pd-refs__role">{ref.role}</p>}
              {ref.contact && (
                <p className="pd-refs__contact">
                  <Link href={anyHref(ref.contact)}>{ref.contact}</Link>
                </p>
              )}
            </div>
          ))}
        </div>
      );
    case "interests":
    case "activities":
      return (
        <ul className={`pd-text pd-lines pd-lines--${key}`}>
          {data.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      );
    default:
      return null;
  }
}

export const Section = ({ id, data, tpl }) => {
  const Icon = tpl.icons?.[id];
  const label = tpl.labels[id];
  return (
    <section className={`pd-sec pd-sec--${id}`} aria-label={label}>
      {label && (
        <h2 className="pd-h">
          {Icon && (
            <span className="pd-h__icon" aria-hidden="true">
              <Icon />
            </span>
          )}
          <span className="pd-h__text">{label}</span>
        </h2>
      )}
      {renderBody(id, data, tpl)}
    </section>
  );
};
