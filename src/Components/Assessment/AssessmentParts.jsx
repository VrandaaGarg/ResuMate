import { useRef } from "react";
import { HiCheck, HiCloudArrowUp, HiExclamationTriangle } from "react-icons/hi2";
import { clampScore, getBand } from "./assessmentUtils";
import "./Assessment.css";

export function ScoreSummary({ score: rawScore, bands, label, children }) {
  const score = clampScore(rawScore);
  const band = getBand(score, bands);
  const edge = score <= 4 ? " is-edge-start" : score >= 96 ? " is-edge-end" : "";

  return (
    <div className="as-summary">
      <div>
        <p className="as-eyebrow">{label}</p>
        <p className="as-score-num">
          <b>{score}</b>
          <span>/ 100</span>
        </p>
        <p className={`as-band as-tone-${band.tone}`}>{band.label}</p>
        <p className="as-band-text">{band.text}</p>
      </div>

      <div>
        <figure className="as-scale" aria-label={`${label}: ${score} out of 100, ${band.label}`}>
          <div className={`as-scale-track as-tone-${band.tone}`} aria-hidden="true">
            {bands.map((b) => (
              <span
                key={b.min}
                className={`as-scale-seg as-seg-${b.tone}${b === band ? " is-active" : ""}`}
                style={{ flexGrow: b.max - b.min + 1, flexBasis: 0 }}
              />
            ))}
            <span className="as-scale-fill" style={{ width: `${score}%` }} />
            <span className={`as-scale-marker${edge}`} style={{ left: `${score}%` }}>
              <span>{score}</span>
            </span>
          </div>
          <ol className="as-scale-legend">
            {bands.map((b) => (
              <li
                key={b.min}
                className={b === band ? "is-active" : undefined}
                style={{ flexGrow: b.max - b.min + 1, flexBasis: 0 }}
              >
                <span>
                  {b.min}–{b.max}
                </span>
                <b>{b.label}</b>
              </li>
            ))}
          </ol>
        </figure>
        {children}
      </div>
    </div>
  );
}

export function StatStrip({ items }) {
  return (
    <dl className="as-stats">
      {items.map((item) => (
        <div className="as-stat" key={item.label}>
          <dt>{item.label}</dt>
          <dd>
            {item.value}
            {item.suffix && <small>{item.suffix}</small>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function SourceStrip({ fileName, actionLabel, onAction }) {
  return (
    <div className="as-source">
      <span className="as-source-text">
        <HiCloudArrowUp size={15} aria-hidden="true" />
        <span>
          Results for uploaded file <strong>{fileName || "Untitled file"}</strong>
        </span>
      </span>
      {onAction && (
        <button type="button" className="as-link-btn" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function NumberedList({ items, tone, plain = false, empty }) {
  if (!items.length) return empty ? <p className="as-empty-line">{empty}</p> : null;
  const cls = plain ? "as-list as-list-plain" : `as-list${tone ? ` as-list-${tone}` : ""}`;
  return (
    <ol className={cls}>
      {items.map((item, i) => (
        <li key={`${i}-${String(item).slice(0, 24)}`}>{item}</li>
      ))}
    </ol>
  );
}

export function BlockTitle({ icon, tone, children, count }) {
  const Icon = icon;
  return (
    <h3 className="as-block-title">
      {Icon && <Icon size={15} aria-hidden="true" className={tone ? `as-tone-${tone}` : undefined} />}
      {children}
      {typeof count === "number" && <span className="as-count">{count}</span>}
    </h3>
  );
}

export function StatePanel({ icon = HiExclamationTriangle, title, children, actions, error = false }) {
  const Icon = icon;
  return (
    <section
      className={`ws-panel as-state as-enter${error ? " is-error" : ""}`}
      role={error ? "alert" : undefined}
    >
      <span className="as-state-icon" aria-hidden="true">
        <Icon size={17} />
      </span>
      <h2>{title}</h2>
      {children}
      {actions && <div className="as-actions">{actions}</div>}
    </section>
  );
}

// Caller renders the panel with id `${idBase}-panel`, labelled by `${idBase}-tab-${value}`.
export function SegmentTabs({ tabs, value, onChange, label, idBase }) {
  const refs = useRef([]);
  const baseId = idBase;

  const handleKey = (e, index) => {
    const last = tabs.length - 1;
    const next =
      e.key === "ArrowRight" ? (index === last ? 0 : index + 1)
      : e.key === "ArrowLeft" ? (index === 0 ? last : index - 1)
      : e.key === "Home" ? 0
      : e.key === "End" ? last
      : null;
    if (next === null) return;
    e.preventDefault();
    onChange(tabs[next].value);
    refs.current[next]?.focus();
  };

  return (
    <div className="as-tabs" role="tablist" aria-label={label}>
      {tabs.map((tab, i) => {
        const selected = tab.value === value;
        return (
          <button
            key={tab.value}
            ref={(el) => (refs.current[i] = el)}
            type="button"
            role="tab"
            id={`${baseId}-tab-${tab.value}`}
            aria-selected={selected}
            aria-controls={`${baseId}-panel`}
            tabIndex={selected ? 0 : -1}
            className="as-tab"
            onClick={() => onChange(tab.value)}
            onKeyDown={(e) => handleKey(e, i)}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

export function OkLine({ children }) {
  return (
    <span className="as-bar-ok">
      <HiCheck size={14} aria-hidden="true" />
      {children}
    </span>
  );
}
