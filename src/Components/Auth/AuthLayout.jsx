// Shell for the public auth pages. Centered column by default; pass `aside` for the sign-up split.
import { useEffect, useRef } from "react";
import "./auth.css";

// The one italic teal phrase in a heading, with the landing's brush stroke beneath it.
export const Accent = ({ children }) => (
  <em className="au-accent">
    {children}
    <svg aria-hidden="true" focusable="false" viewBox="0 0 300 18" fill="currentColor">
      <path d="M2 14Q104 -9 291 9Q306 12 293 13Q134 3 7 17Q0 18 2 14Z" />
    </svg>
  </em>
);

export const AuthLayout = ({ title, subtitle, children, footer, aside }) => (
  <div className={`au-page ${aside ? "au-page--split" : "au-page--center"}`}>
    <section className="au-main" aria-labelledby="au-title">
      <div className="au-main__inner">
        {title && (
          <header className="au-heading">
            <h1 id="au-title" className="au-title">{title}</h1>
            {subtitle && <p className="au-subtitle">{subtitle}</p>}
          </header>
        )}
        {children}
        {footer && <div className="au-footer">{footer}</div>}
      </div>
    </section>
    {aside}
  </div>
);

// Outcome screen (sent, updated, broken link). Heading takes focus so screen readers hear the change.
export const AuthStatus = ({ icon: Icon, tone = "success", title, children, actions }) => {
  const headingRef = useRef(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, [title]);

  return (
    <div className={`au-status au-status--${tone}`}>
      {Icon && (
        <span className="au-status__icon" aria-hidden="true">
          <Icon />
        </span>
      )}
      <h1 id="au-title" ref={headingRef} tabIndex={-1} className="au-title au-title--status">{title}</h1>
      <div className="au-status__body">{children}</div>
      {actions && <div className="au-status__actions">{actions}</div>}
    </div>
  );
};
