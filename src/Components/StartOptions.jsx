import { Link } from "react-router-dom";
import { HiMiniChevronRight, HiMiniDocumentArrowUp, HiMiniGlobeAlt, HiMiniPencilSquare } from "react-icons/hi2";

function Choice({ icon, title, hint }) {
  const Icon = icon;
  return (
    <>
      <span className="start-icon" aria-hidden="true">
        <Icon />
      </span>
      <span className="start-text">
        <span className="start-title">{title}</span>
        <span className="start-hint">{hint}</span>
      </span>
      <HiMiniChevronRight className="start-chev" aria-hidden="true" />
    </>
  );
}

/** First-visit shell: one heading, short guidance, the body, an optional note and a decorative example (desktop only). */
export function StartPanel({ id, title, lede, art, footer, children, headingAs = "h2", className = "", busy }) {
  const Heading = headingAs;
  return (
    <section
      className={`ws-panel start ${className}`.trim()}
      aria-labelledby={id}
      aria-busy={busy || undefined}
      data-art={art ? "" : undefined}
    >
      <div className="start-main">
        <Heading className="start-heading" id={id}>
          {title}
        </Heading>
        {lede && <p className="start-lede">{lede}</p>}
        {children}
        {footer}
      </div>
      {art && (
        <div className="start-art" aria-hidden="true">
          {art}
        </div>
      )}
    </section>
  );
}

/** The three ways in, shared by the empty Overview, Portfolio and Résumé pages. */
export default function StartOptions({ id = "start-title", onUpload, onImport, importRef, forPortfolio = false, ...panel }) {
  const website = <Choice icon={HiMiniGlobeAlt} title="Use my portfolio website" hint="Review your site’s content before saving." />;
  return (
    <StartPanel
      id={id}
      title={
        <>
          Start with your <em>details</em>
        </>
      }
      lede="Use the same details for your résumé and portfolio."
      {...panel}
    >
      <ul className="start-options">
        <li>
          <button type="button" className="start-option" onClick={onUpload} aria-haspopup="dialog">
            <Choice icon={HiMiniDocumentArrowUp} title="Upload a document" hint="PDF, DOC, DOCX or TXT · Up to 10 MB" />
          </button>
        </li>
        <li>
          {onImport ? (
            <button ref={importRef} type="button" className="start-option" onClick={onImport} aria-haspopup="dialog">
              {website}
            </button>
          ) : (
            <Link to="/portfolio" state={{ openImport: true }} className="start-option">
              {website}
            </Link>
          )}
        </li>
        <li>
          <Link to="/resume-form" state={forPortfolio ? { next: "/portfolio" } : undefined} className="start-option">
            <Choice icon={HiMiniPencilSquare} title="Enter details manually" hint="Follow the guided résumé form." />
          </Link>
        </li>
      </ul>
    </StartPanel>
  );
}
