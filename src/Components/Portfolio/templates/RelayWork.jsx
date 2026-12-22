import { useState } from "react";
import { HiMiniQueueList, HiMiniSquares2X2 } from "react-icons/hi2";

const VIEWS = [
  { id: "grid", label: "Grid", icon: HiMiniSquares2X2 },
  { id: "list", label: "List", icon: HiMiniQueueList },
];

// Relay's work index: wraps the shared <Work> and adds a Grid/List layout switch (2+ projects only; one project stays a list).
export default function RelayWork({ projects, children }) {
  const [view, setView] = useState("grid");
  const many = Array.isArray(projects) && projects.length > 1;
  const current = many ? view : "list";

  return (
    <div className="rl-work" data-view={current}>
      {many && (
        <div className="rl-work__bar">
          <div className="rl-switch" role="group" aria-label="Project layout">
            {VIEWS.map((v) => {
              const Icon = v.icon;
              return (
                <button
                  key={v.id}
                  type="button"
                  className="rl-switch__btn"
                  aria-pressed={current === v.id}
                  onClick={() => setView(v.id)}
                >
                  <Icon className="rl-switch__icon" aria-hidden="true" />
                  <span>{v.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
      {children}
    </div>
  );
}
