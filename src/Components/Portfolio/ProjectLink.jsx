import { Link } from "react-router-dom";
import { projectPath } from "../../utils/portfolioProjects";

// Published sites route via projectPath; private previews have no URL, so they switch views through onView.
export function ProjectLink({ view, username, onView, children, className = "", onClick, ...props }) {
  const cls = `cv-plink ${className}`.trim();
  if (username) {
    return (
      <Link to={projectPath(username, view)} className={cls} onClick={onClick} {...props}>
        {children}
      </Link>
    );
  }
  return (
    <button
      type="button"
      className={cls}
      onClick={(e) => {
        onClick?.(e);
        if (!e.defaultPrevented) onView?.(view);
      }}
      {...props}
    >
      {children}
    </button>
  );
}
