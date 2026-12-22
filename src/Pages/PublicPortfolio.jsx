import { useEffect, useRef, useState } from "react";
import { useMatch, useParams } from "react-router-dom";
import { HiMiniArrowPath } from "react-icons/hi2";
import Canvas from "../Components/Portfolio/Canvas";
import { useCanvasTheme } from "../hooks/useCanvasTheme";
import { loadPublicPortfolio } from "../db/portfolio";
import { projectEntries } from "../utils/portfolioProjects";
import { isHidden } from "../utils/visibility";
import "./publicPortfolio.css";

const RESERVED = new Set(["home", "archive"]);
// Never produced by projectEntries, so it always resolves to the "project not found" page.
const MISSING_SLUG = "#missing";

// Only what the site renders leaves the loader result; anything else on the record is dropped here.
const toSite = (data) =>
  data && typeof data === "object" && data.content && typeof data.content === "object"
    ? { content: data.content, design: data.design, templateId: data.templateId }
    : null;

function titleFor(status, content, view) {
  if (status === "ready") {
    const home = [content?.name, content?.professionalTitle].filter(Boolean).join(" — ") || "Portfolio";
    if (view === "home") return home;
    const owner = content?.name || "Portfolio";
    if (view === "archive") return `Projects — ${owner}`;
    const list = Array.isArray(content?.projects) ? content.projects.filter((p) => !isHidden(p)) : [];
    const project = projectEntries(list).find((p) => p.slug === view);
    return `${project ? project.title : "Project not found"} — ${owner}`;
  }
  if (status === "missing") return "Portfolio not found";
  if (status === "error") return "Portfolio unavailable";
  return "Loading portfolio…";
}

// Fine-line empty plate echoing the Canvas hero construction lines.
function Plate() {
  return (
    <svg className="pp-plate" viewBox="0 0 120 96" aria-hidden="true" focusable="false">
      <path className="pp-plate__crop" d="M0 10V0h10M110 0h10v10M120 86v10h-10M10 96H0V86" />
      <path className="pp-plate__frame" d="M14 14h92v68H14z" />
      <path className="pp-plate__line" d="M14 82 106 14" />
      <circle className="pp-plate__pin" cx="60" cy="48" r="2.5" />
    </svg>
  );
}

export default function PublicPortfolio() {
  const { username: param = "", projectSlug = "" } = useParams();
  const username = param.trim();
  const inProjects = Boolean(useMatch("/u/:username/project/*"));
  // "home"/"archive" as a slug are page names, not projects: treat them as an unknown project.
  const slug = RESERVED.has(projectSlug) ? MISSING_SLUG : projectSlug;
  const view = slug ? slug : inProjects ? "archive" : "home";
  const { dark, toggleTheme } = useCanvasTheme();
  // Retries count per username, so a new address always starts fresh.
  const [retry, setRetry] = useState({ user: username, n: 0 });
  const attempt = retry.user === username ? retry.n : 0;
  const [result, setResult] = useState(null);
  const key = `${username}\n${attempt}`;
  const mainRef = useRef(null);
  const headingRef = useRef(null);

  useEffect(() => {
    if (!username) return undefined;
    let live = true;
    Promise.resolve()
      .then(() => loadPublicPortfolio(username))
      .then(
        (data) => {
          const site = toSite(data);
          if (live) setResult({ key, status: site ? "ready" : "missing", site });
        },
        () => {
          if (live) setResult({ key, status: "error", site: null });
        },
      );
    return () => {
      live = false;
    };
  }, [username, key]);

  // A result for a previous username or attempt is never shown.
  const current = result?.key === key ? result : null;
  const status = !username ? "missing" : current ? current.status : "loading";
  const site = status === "ready" ? current.site : null;
  const title = titleFor(status, site?.content, view);

  useEffect(() => {
    const previous = document.title;
    return () => {
      document.title = previous;
    };
  }, []);

  useEffect(() => {
    document.title = title;
  }, [title]);

  // Let arrow/space keys scroll the site straight away, without stealing focus from anything the visitor chose.
  useEffect(() => {
    if (status !== "ready") return;
    const active = document.activeElement;
    if (!active || active === document.body) mainRef.current?.focus({ preventScroll: true });
  }, [status, key]);

  // After a retry the button unmounts; move focus to the new message so it is not lost.
  useEffect(() => {
    if (attempt && (status === "error" || status === "missing")) headingRef.current?.focus();
  }, [status, attempt]);

  return (
    <main
      key={username}
      ref={mainRef}
      className="pp-scroll"
      data-portfolio-scroll
      data-theme={dark ? "dark" : "light"}
      data-status={status}
      tabIndex={-1}
    >
      {status === "ready" && (
        <Canvas
          content={site.content}
          design={site.design}
          templateId={site.templateId}
          dark={dark}
          toggleTheme={toggleTheme}
          view={view}
          username={username}
        />
      )}

      {status === "loading" && (
        <div className="pp-state pp-state--loading" role="status" aria-live="polite">
          <span className="pp-visually-hidden">Loading portfolio…</span>
          <div className="pp-skel" aria-hidden="true">
            <span className="pp-skel__mark" />
            <span className="pp-skel__line pp-skel__line--name" />
            <span className="pp-skel__line pp-skel__line--role" />
            <span className="pp-skel__line" />
            <span className="pp-skel__line pp-skel__line--short" />
          </div>
        </div>
      )}

      {(status === "missing" || status === "error") && (
        <section className="pp-state" aria-labelledby="pp-state-title">
          <Plate />
          {username && (
            <p className="pp-state__path" translate="no">
              /u/{username}
            </p>
          )}
          <h1 className="pp-state__title" id="pp-state-title" ref={headingRef} tabIndex={-1}>
            {status === "missing" ? "This portfolio isn’t available" : "We couldn’t load this portfolio"}
          </h1>
          {status === "missing" ? (
            <p className="pp-state__text">The address may be mistyped, or its owner hasn’t published it.</p>
          ) : (
            <>
              <p className="pp-state__text" role="alert">
                Check your connection, then try again.
              </p>
              <button type="button" className="pp-retry" onClick={() => setRetry({ user: username, n: attempt + 1 })}>
                <HiMiniArrowPath aria-hidden="true" />
                Try again
              </button>
            </>
          )}
        </section>
      )}
    </main>
  );
}
