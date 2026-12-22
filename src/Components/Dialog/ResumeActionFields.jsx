// src/Components/Dialog/ResumeActionFields.jsx
// Single-choice action list (+ job description when matching) shared by the file dialogs.
import { useId } from "react";
import { HiBriefcase, HiClipboardDocumentCheck, HiExclamationTriangle, HiPencilSquare } from "react-icons/hi2";

const OPTIONS = [
  {
    value: "createResume",
    icon: HiPencilSquare,
    title: "Create resume",
    desc: "Turn this file into an editable resume.",
  },
  {
    value: "checkATS",
    icon: HiClipboardDocumentCheck,
    title: "Check ATS score",
    desc: "See how applicant tracking systems read it.",
  },
  {
    value: "jobMatching",
    icon: HiBriefcase,
    title: "Match to a job",
    desc: "Compare it with a job description you paste.",
  },
];

const ResumeActionFields = ({
  value,
  onChange,
  jobDescription,
  onJobDescriptionChange,
  disabled = false,
  hasSavedResume = false,
}) => {
  const id = useId();
  const jdId = `${id}-jd`;
  const replaceId = `${id}-replace`;

  return (
    <>
      <fieldset className="rm-choices" disabled={disabled}>
        <legend className="ws-label">What would you like to do?</legend>
        {OPTIONS.map(({ value: optionValue, icon, title, desc }) => {
          const Icon = icon;
          const replaces = optionValue === "createResume" && hasSavedResume;
          return (
            <label key={optionValue} className="rm-choice">
              <input
                type="radio"
                className="rm-sr"
                name={`${id}-action`}
                value={optionValue}
                checked={value === optionValue}
                onChange={() => onChange(optionValue)}
                aria-describedby={replaces && value === optionValue ? replaceId : undefined}
              />
              <span className="rm-choice__mark" aria-hidden="true" />
              <span className="rm-choice__icon" aria-hidden="true">
                <Icon size={16} />
              </span>
              <span>
                <span className="rm-choice__title">{title}</span>
                <span className="rm-choice__desc">
                  {replaces ? "Replaces your saved resume with this file's content." : desc}
                </span>
              </span>
            </label>
          );
        })}
      </fieldset>

      {value === "createResume" && hasSavedResume && (
        <p id={replaceId} className="rm-warn" role="note">
          <HiExclamationTriangle size={16} aria-hidden="true" />
          <span>
            <strong>Your saved resume will be replaced.</strong> Its content in the resume
            builder is overwritten with details from this file. Your photo and uploaded files
            stay as they are.
          </span>
        </p>
      )}

      {value === "jobMatching" && (
        <div className="rm-field">
          <label htmlFor={jdId} className="ws-label">
            Job description
          </label>
          <textarea
            id={jdId}
            className="ws-input"
            rows={5}
            value={jobDescription}
            onChange={(event) => onJobDescriptionChange(event.target.value)}
            placeholder="Paste the job posting here…"
            aria-describedby={`${jdId}-hint`}
            disabled={disabled}
          />
          <p id={`${jdId}-hint`} className="rm-field__hint">
            Include the responsibilities and requirements for the most useful match.
          </p>
        </div>
      )}
    </>
  );
};

export default ResumeActionFields;
