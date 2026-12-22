import { useId, useState } from "react";
import { FaGithub } from "react-icons/fa6";
import { HiMiniArrowLeft } from "react-icons/hi2";
import { imageSrc } from "../../utils/portfolio";
import { ExtLink, Work } from "./PortfolioBody";
import { ProjectLink } from "./ProjectLink";
import { host, pad, workMeta } from "./portfolioFormat";

export { ProjectLink };

// Full-width project image at its natural shape; a failed load removes the figure instead of showing a broken image.
function DetailImage({ src, alt }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <figure className="cv-pp__figure">
      <img
        src={imageSrc(src, 1600)}
        srcSet={[800, 1200, 1600, 2000].map((w) => `${imageSrc(src, w)} ${w}w`).join(", ")}
        sizes="(min-width: 1240px) 1100px, 92vw"
        width={1600}
        height={1000}
        alt={alt}
        decoding="async"
        onError={() => setFailed(true)}
      />
    </figure>
  );
}

function Nav({ username, onView, archive }) {
  return (
    <nav className="cv-pp__nav" aria-label="Projects">
      <ProjectLink view="home" username={username} onView={onView} className="cv-pp__crumb">
        <HiMiniArrowLeft className="cv-pp__crumb-icon" aria-hidden="true" />
        <span>Back to portfolio</span>
      </ProjectLink>
      {archive && (
        <ProjectLink view="archive" username={username} onView={onView} className="cv-pp__crumb">
          <span>All projects</span>
        </ProjectLink>
      )}
    </nav>
  );
}

function Empty({ title, text, username, onView, showArchive }) {
  return (
    <div className="cv-pp" data-view="empty">
      <Nav username={username} onView={onView} archive={showArchive} />
      <header className="cv-pp__head">
        <h1 className="cv-pp__title" tabIndex={-1}>
          {title}
        </h1>
        <p className="cv-pp__lede">{text}</p>
      </header>
    </div>
  );
}

export function ProjectPage({ projects, template, username, onView, view }) {
  const titleId = `cv-pp-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const list = Array.isArray(projects) ? projects : [];

  if (view === "archive") {
    return (
      <div className="cv-pp" data-view="archive">
        <Nav username={username} onView={onView} />
        <header className="cv-pp__head" data-row="">
          <h1 className="cv-pp__title" tabIndex={-1}>
            All projects
          </h1>
          <p className="cv-pp__count">{workMeta(list.length)}</p>
        </header>
        {list.length ? (
          <div className="cv-pp__list">
            <Work projects={list} template={template} username={username} onView={onView} />
          </div>
        ) : (
          <p className="cv-pp__lede">No projects to show yet.</p>
        )}
      </div>
    );
  }

  const index = list.findIndex((p) => p.slug === view);
  const p = list[index];
  if (!p) {
    return (
      <Empty
        title="Project not found"
        text="This project doesn’t exist or is no longer available."
        username={username}
        onView={onView}
        showArchive={list.length > 0}
      />
    );
  }

  const title = p.title;
  const site = host(p.demo);
  const blocks = (p.description || "")
    .split(/\r?\n\s*\r?\n/)
    .map((b) => b.trim())
    .filter(Boolean);

  return (
    <div className="cv-pp" data-view="detail">
      <Nav username={username} onView={onView} archive />
      <article className="cv-pp__detail" aria-labelledby={titleId}>
        <header className="cv-pp__head">
          <p className="cv-pp__eyebrow">
            <span>
              Project {pad(index + 1)} / {pad(list.length)}
            </span>
            {site && (
              <span className="cv-pp__host" title={site}>
                {site}
              </span>
            )}
          </p>
          <h1 className="cv-pp__title" id={titleId} tabIndex={-1}>
            {title}
          </h1>
          {(p.demo || p.github) && (
            <div className="cv-pp__actions">
              <ExtLink href={p.demo} label={`Visit site for ${title}`} className="cv-link cv-pp__action">
                Visit site
              </ExtLink>
              <ExtLink href={p.github} label={`Source code for ${title}`} icon={FaGithub} className="cv-link cv-pp__action">
                Source
              </ExtLink>
            </div>
          )}
        </header>
        {(p.image || blocks.length > 0) && (
          <div className="cv-pp__main">
            {blocks.length > 0 && (
              <div className="cv-pp__desc">
                {blocks.map((b, i) => (
                  <p key={i}>{b}</p>
                ))}
              </div>
            )}
            {p.image && <DetailImage key={p.image} src={p.image} alt={`${title} preview`} />}
          </div>
        )}
        <footer className="cv-pp__foot">
          <ProjectLink view="archive" username={username} onView={onView} className="cv-pp__crumb">
            <HiMiniArrowLeft className="cv-pp__crumb-icon" aria-hidden="true" />
            <span>All projects</span>
          </ProjectLink>
        </footer>
      </article>
    </div>
  );
}
