import React, { useId, useState } from "react";
import { HiChevronDown, HiEye, HiEyeSlash, HiGlobeAlt, HiHeart, HiPlus, HiStar, HiTrash, HiUserGroup } from "react-icons/hi2";
import { FaMedal } from "react-icons/fa6";
import { hasText, isHidden, setHidden } from "../utils/visibility";
import "../Pages/workspace-form.css";

const PROFICIENCY = ["Native", "Fluent", "Professional", "Intermediate", "Basic"];

const LIST_SECTIONS = {
  certifications: {
    title: "Certifications and courses",
    icon: FaMedal,
    noun: "certification",
    emptyText: "No certifications or courses yet.",
    empty: { name: "", issuer: "", year: "" },
    fields: [
      { key: "name", label: "Certification", placeholder: "e.g., AWS Solutions Architect", wide: true },
      { key: "issuer", label: "Issuer", placeholder: "e.g., Amazon Web Services" },
      { key: "year", label: "Year", placeholder: "e.g., 2024", inputMode: "numeric" },
    ],
  },
  languages: {
    title: "Languages",
    icon: HiGlobeAlt,
    noun: "language",
    empty: { name: "", proficiency: "" },
    fields: [
      { key: "name", label: "Language", placeholder: "e.g., Spanish" },
      { key: "proficiency", label: "Proficiency", select: PROFICIENCY },
    ],
  },
  references: {
    title: "References",
    icon: HiUserGroup,
    noun: "reference",
    empty: { name: "", role: "", contact: "" },
    fields: [
      { key: "name", label: "Name", placeholder: "e.g., Priya Sharma" },
      { key: "role", label: "Role", placeholder: "e.g., Engineering manager, Acme" },
      { key: "contact", label: "Contact", placeholder: "Email or phone", wide: true },
    ],
  },
};

const TEXT_SECTIONS = {
  interests: {
    title: "Interests",
    icon: HiHeart,
    placeholder: "e.g., Open-source, trail running, film photography",
  },
  activities: {
    title: "Activities",
    icon: HiStar,
    placeholder: "e.g., Volunteer mentor at Code Club (2022–present)\nCaptain, college debate team",
  },
};

const ORDER = ["certifications", "languages", "references", "interests", "activities"];

const hasContent = (key, value) =>
  Array.isArray(value)
    ? value.some((item) => hasText(item || {}))
    : typeof value === "string" && value.trim() !== "";

const rowLabel = (row, fallback) => {
  const name = typeof row?.name === "string" ? row.name.trim() : "";
  return name || fallback;
};

/**
 * Optional resume extras as collapsible sections.
 * value: { certifications, languages, references, interests, activities }; onChange(field, nextValue).
 */
const AdditionalDetails = ({ value = {}, onChange, disabled = false }) => {
  const baseId = useId();
  const [open, setOpen] = useState(() => {
    const filled = ORDER.filter((key) => hasContent(key, value[key]));
    return new Set(filled.length ? filled : ["certifications"]);
  });

  // Custom levels from older records stay selectable even after switching to a standard one.
  const [customLevels] = useState(() =>
    (Array.isArray(value.languages) ? value.languages : [])
      .map((row) => (typeof row?.proficiency === "string" ? row.proficiency.trim() : ""))
      .filter((level) => level && !PROFICIENCY.includes(level))
  );
  const optionsFor = (standard, current) => {
    const extra = [...customLevels, current].filter((level) => level && !standard.includes(level));
    return [...standard, ...new Set(extra)];
  };

  const toggle = (key) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const listOf = (key) => (Array.isArray(value[key]) ? value[key] : []);

  const updateRow = (key, index, field, fieldValue) =>
    onChange(
      key,
      listOf(key).map((row, i) => (i === index ? { ...row, [field]: fieldValue } : row))
    );

  const addRow = (key) => {
    const nextIndex = listOf(key).length;
    onChange(key, [...listOf(key), { ...LIST_SECTIONS[key].empty }]);
    setOpen((prev) => new Set(prev).add(key));
    const firstField = LIST_SECTIONS[key].fields[0].key;
    requestAnimationFrame(() => document.getElementById(`${baseId}-${key}-${nextIndex}-${firstField}`)?.focus());
  };

  const removeRow = (key, index) => onChange(key, listOf(key).filter((_, i) => i !== index));
  const toggleRow = (key, index) =>
    onChange(key, listOf(key).map((row, i) => (i === index ? setHidden(row, !isHidden(row)) : row)));

  const renderList = (key) => {
    const cfg = LIST_SECTIONS[key];
    const rows = listOf(key);
    return (
      <>
        {rows.length === 0 && (
          <p className="wf-empty" style={{ marginTop: 12 }}>
            {cfg.emptyText || `No ${cfg.noun}s yet.`} Leave it empty to skip this section.
          </p>
        )}
        {rows.length > 0 && (
          <div className="wf-entries" style={{ paddingTop: 12 }}>
            {rows.map((row, index) => {
              const label = rowLabel(row, `New ${cfg.noun}`);
              const hidden = isHidden(row);
              const named = rowLabel(row, `${cfg.noun} ${index + 1}`);
              return (
                <fieldset key={index} className="wf-entry" style={{ margin: 0, minWidth: 0 }}>
                  <legend className="sr-only">
                    {cfg.title}, entry {index + 1}
                  </legend>
                  <div className="wf-entry-head" data-hidden={hidden || undefined}>
                    <span className="wf-entry-index" aria-hidden="true">
                      {index + 1}
                    </span>
                    <p className="wf-entry-title" data-empty={!rowLabel(row, "")} aria-hidden="true">
                      {label}
                    </p>
                    {hidden && <span className="wf-hidden-badge">Hidden</span>}
                    <button
                      type="button"
                      className="ws-icon-btn wf-eye"
                      onClick={() => toggleRow(key, index)}
                      disabled={disabled}
                      aria-pressed={!hidden}
                      aria-label={`Show ${named} on résumé`}
                      title={hidden ? "Hidden on résumé. Select to show." : "Shown on résumé. Select to hide."}
                    >
                      {hidden ? <HiEyeSlash size={15} aria-hidden="true" /> : <HiEye size={15} aria-hidden="true" />}
                    </button>
                    <button
                      type="button"
                      className="ws-icon-btn wf-remove"
                      onClick={() => removeRow(key, index)}
                      disabled={disabled}
                      aria-label={`Remove ${cfg.noun} ${index + 1}`}
                      title={`Remove ${cfg.noun}`}
                    >
                      <HiTrash size={15} aria-hidden="true" />
                    </button>
                  </div>
                  <div className="wf-grid">
                    {cfg.fields.map((field) => {
                      const id = `${baseId}-${key}-${index}-${field.key}`;
                      const current = row?.[field.key] ?? "";
                      return (
                        <div key={field.key} className={`wf-field${field.wide ? " wf-span-2" : ""}`}>
                          <label htmlFor={id} className="ws-label">
                            {field.label}
                          </label>
                          {field.select ? (
                            <select
                              id={id}
                              value={current}
                              disabled={disabled}
                              onChange={(e) => updateRow(key, index, field.key, e.target.value)}
                              className="ws-input"
                            >
                              <option value="">Select level</option>
                              {optionsFor(field.select, current).map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <input
                              id={id}
                              type="text"
                              value={current}
                              disabled={disabled}
                              inputMode={field.inputMode}
                              placeholder={field.placeholder}
                              onChange={(e) => updateRow(key, index, field.key, e.target.value)}
                              className="ws-input"
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </fieldset>
              );
            })}
          </div>
        )}
        <button type="button" className="wf-add" onClick={() => addRow(key)} disabled={disabled}>
          <HiPlus size={16} aria-hidden="true" /> Add {cfg.noun}
        </button>
      </>
    );
  };

  const renderText = (key) => {
    const cfg = TEXT_SECTIONS[key];
    const id = `${baseId}-${key}`;
    const hintId = `${id}-hint`;
    return (
      <div className="wf-field" style={{ paddingTop: 12 }}>
        <label htmlFor={id} className="sr-only">
          {cfg.title}
        </label>
        <textarea
          id={id}
          rows={4}
          value={typeof value[key] === "string" ? value[key] : ""}
          disabled={disabled}
          placeholder={cfg.placeholder}
          aria-describedby={hintId}
          onChange={(e) => onChange(key, e.target.value)}
          className="ws-input"
          style={{ resize: "vertical", lineHeight: 1.55 }}
        />
        <p id={hintId} className="wf-hint">
          One item per line works best.
        </p>
      </div>
    );
  };

  return (
    <div className="wf-scope">
      <p className="wf-intro">Everything here is optional. Empty sections are left off your resume.</p>
      <div className="wf-disclosures">
        {ORDER.map((key) => {
          const cfg = LIST_SECTIONS[key] || TEXT_SECTIONS[key];
          const Icon = cfg.icon;
          const isOpen = open.has(key);
          const panelId = `${baseId}-${key}-panel`;
          const btnId = `${baseId}-${key}-btn`;
          const filledRows = Array.isArray(value[key])
            ? listOf(key).filter((row) => hasContent(key, [row])).length
            : null;
          const filled = hasContent(key, value[key]);
          return (
            <section key={key} className="wf-disclosure">
              <h3>
                <button
                  id={btnId}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => toggle(key)}
                  className="wf-disclosure-btn"
                >
                  <Icon size={16} className="wf-disclosure-icon" aria-hidden="true" />
                  <span className="wf-disclosure-title">{cfg.title}</span>
                  {filled && (
                    <span className="wf-count">{filledRows !== null ? `${filledRows} added` : "Added"}</span>
                  )}
                  <HiChevronDown size={16} className="wf-chevron" aria-hidden="true" />
                </button>
              </h3>
              {/* Grid rows animate 0fr ↔ 1fr; closed content is inert so it can't be focused or read. */}
              <div
                id={panelId}
                role="region"
                aria-labelledby={btnId}
                inert={!isOpen}
                data-open={isOpen}
                className="wf-disclosure-panel"
              >
                <div className="wf-disclosure-clip">
                  <div className="wf-disclosure-inner">
                    {LIST_SECTIONS[key] ? renderList(key) : renderText(key)}
                  </div>
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};

export default AdditionalDetails;
