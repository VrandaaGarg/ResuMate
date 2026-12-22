import React, { useState, useEffect, useRef } from "react";
import toast from "react-hot-toast";
import { useLocation, useNavigate } from "react-router-dom";
import { HiArrowLeft, HiArrowRight, HiBolt, HiCheck, HiEye, HiEyeSlash, HiPlus, HiTrash, HiXMark } from "react-icons/hi2";
import { FaSpinner } from "react-icons/fa6";
import { useResumeData } from "../Contexts/ResumeDataContext";
import { useAuth } from "../Contexts/AuthContext";
import RichTextInput from "../Components/RichTextInput";
import PhotoPicker from "../Components/PhotoPicker";
import AdditionalDetails from "../Components/AdditionalDetails";
import showSuccessToast from "../Components/showSuccessToast";
import { auth } from "../firebase";
import { createResume } from "../db/database";
import { enhance } from "../utils/ai";
import { fieldHidden, hasText, isHidden, setHidden, toggleField } from "../utils/visibility";
import { cleanupUnusedPhoto, uploadResumeImage } from "../services/fileStorage";
import "./workspace-form.css";

const STEPS = [
  {
    label: "Personal info",
    desc: "Your name, headline and a short summary. Only your name is required.",
  },
  {
    label: "Education",
    desc: "Your most recent degree, plus school results if you want to show them.",
  },
  { label: "Skills", desc: "Group related skills, such as frontend, tools or spoken languages." },
  { label: "Projects", desc: "Things you have built. Links are optional." },
  { label: "Experience", desc: "Jobs, internships and freelance work, most recent first." },
  { label: "Achievements", desc: "Awards, rankings and other recognition." },
  { label: "Contact", desc: "How recruiters can reach you. Add only what you want on your resume." },
  { label: "Extras", desc: "Certifications, languages, references, interests and activities." },
];

const EXTRA_LISTS = ["certifications", "languages", "references"];
const EXTRA_TEXTS = ["interests", "activities"];

const createDefaultResume = () => ({
  name: "",
  professionalTitle: "",
  description: "",
  imgUrl: "",
  education: {
    college: "",
    degree: "",
    specialization: "",
    location: "",
    startYear: "",
    endYear: "",
    cgpa: "",
    school: "",
    tenth: "",
    twelfth: "",
  },
  skills: [{ domain: "", languages: [""] }],
  projects: [{ name: "", description: "", github: "", demo: "" }],
  experience: [
    {
      company: "",
      role: "",
      technologies: "",
      years: "",
      description: "",
    },
  ],
  achievements: [{ title: "", description: "", year: "", month: "" }],
  contact: {
    phone: "",
    email: "",
    github: "",
    linkedin: "",
    location: "",
    websiteURL: "",
  },
  certifications: [],
  languages: [],
  references: [],
  interests: "",
  activities: "",
});

const asString = (v) => (typeof v === "string" ? v : v == null ? "" : String(v));

// Fills gaps in older records without dropping any fields they already have (incl. hiddenFields and row `hidden`).
const normalizeResume = (data) => {
  const base = createDefaultResume();
  if (!data || typeof data !== "object") return base;
  const arrayOr = (value, fallback) => (Array.isArray(value) ? value : fallback);
  return {
    ...base,
    ...data,
    ...(Array.isArray(data.hiddenFields) ? { hiddenFields: [...data.hiddenFields] } : {}),
    name: asString(data.name),
    professionalTitle: asString(data.professionalTitle),
    description: asString(data.description),
    imgUrl: asString(data.imgUrl),
    education: { ...base.education, ...(data.education || {}) },
    contact: { ...base.contact, ...(data.contact || {}) },
    skills: arrayOr(data.skills, base.skills).map((s) => ({
      ...s,
      domain: asString(s?.domain),
      languages: Array.isArray(s?.languages) ? s.languages : [""],
    })),
    projects: arrayOr(data.projects, base.projects),
    experience: arrayOr(data.experience, base.experience),
    achievements: arrayOr(data.achievements, base.achievements),
    certifications: arrayOr(data.certifications, []),
    languages: arrayOr(data.languages, []),
    references: arrayOr(data.references, []),
    interests: asString(data.interests),
    activities: asString(data.activities),
  };
};

// Drops fully empty rows from the optional extras so templates can skip empty sections.
const prepareForSave = (data) => {
  const out = { ...data, professionalTitle: asString(data.professionalTitle).trim() };
  for (const key of EXTRA_LISTS) {
    out[key] = (data[key] || []).filter((row) => hasText(row));
  }
  for (const key of EXTRA_TEXTS) out[key] = asString(data[key]).trim();
  return out;
};

const setIn = (obj, [key, ...rest], value) => ({
  ...obj,
  [key]: rest.length ? setIn(obj?.[key] ?? {}, rest, value) : value,
});

const emptyItem = (section) =>
  section === "projects"
    ? { name: "", description: "", github: "", demo: "" }
    : section === "experience"
    ? { company: "", role: "", technologies: "", years: "", description: "" }
    : { title: "", description: "", year: "", month: "" };

const plainText = (html) =>
  asString(html)
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .trim();

const anyText = (values) => values.some((v) => plainText(v));

// Whether a step has any details yet; drives the check marks in the step list.
const stepFilled = (index, d) => {
  switch (index) {
    case 0:
      return Boolean(d.name.trim());
    case 1:
      return hasText(d.education || {});
    case 2:
      return d.skills.some((s) => anyText([s?.domain, ...(s?.languages || [])]));
    case 3:
      return d.projects.some((p) => anyText([p?.name, p?.description]));
    case 4:
      return d.experience.some((e) => anyText([e?.company, e?.role, e?.description]));
    case 5:
      return d.achievements.some((a) => anyText([a?.title, a?.description]));
    case 6:
      return hasText(d.contact || {});
    case 7:
      return (
        EXTRA_LISTS.some((k) => (d[k] || []).some((row) => hasText(row))) ||
        EXTRA_TEXTS.some((k) => plainText(d[k]))
      );
    default:
      return false;
  }
};

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/* ---------- Presentational pieces (module level so inputs keep focus) ---------- */

// Show/hide on the résumé. `eye` = { hidden, onToggle }; the content stays saved either way.
const EyeToggle = ({ label, eye, small }) => (
  <button
    type="button"
    className={`ws-icon-btn wf-eye${small ? " wf-eye-sm" : ""}`}
    aria-pressed={!eye.hidden}
    aria-label={`Show ${label} on résumé`}
    title={eye.hidden ? "Hidden on résumé. Select to show." : "Shown on résumé. Select to hide."}
    onClick={eye.onToggle}
  >
    {eye.hidden ? <HiEyeSlash aria-hidden="true" /> : <HiEye aria-hidden="true" />}
  </button>
);

const HiddenBadge = () => <span className="wf-hidden-badge">Hidden</span>;

const Field = ({ id, label, optional, required, hint, error, action, span, eye, children }) => (
  <div className={`wf-field${span ? " wf-span-2" : ""}`} data-hidden={eye?.hidden || undefined}>
    <div className="wf-label-row">
      <label htmlFor={id} id={`${id}-label`} className="ws-label">
        {label}
        {required && (
          <span className="wf-req" aria-hidden="true">
            *
          </span>
        )}
        {optional && <span className="wf-optional">Optional</span>}
        {eye?.hidden && <HiddenBadge />}
      </label>
      {action}
      {eye && <EyeToggle label={label} eye={eye} small />}
    </div>
    {children}
    {error ? (
      <p id={`${id}-error`} className="wf-error" role="alert">
        {error}
      </p>
    ) : (
      hint && (
        <p id={`${id}-hint`} className="wf-hint">
          {hint}
        </p>
      )
    )}
  </div>
);

const TextField = ({
  id,
  value,
  onChange,
  placeholder,
  type = "text",
  inputMode,
  autoComplete,
  inputRef,
  onKeyDown,
  required,
  error,
  hint,
  ...fieldProps
}) => (
  <Field id={id} required={required} error={error} hint={hint} {...fieldProps}>
    <input
      ref={inputRef}
      id={id}
      type={type}
      inputMode={inputMode}
      autoComplete={autoComplete}
      className="ws-input"
      placeholder={placeholder}
      value={asString(value)}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={onKeyDown}
      required={required}
      aria-required={required || undefined}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
    />
  </Field>
);

const EntryHead = ({ index, title, fallback, onRemove, removeLabel, canRemove = true, disabled, eye }) => (
  <div className="wf-entry-head" data-hidden={eye?.hidden || undefined}>
    <span className="wf-entry-index" aria-hidden="true">
      {index + 1}
    </span>
    <h3 className="wf-entry-title" data-empty={!title}>
      {title || fallback}
    </h3>
    {eye?.hidden && <HiddenBadge />}
    {eye && <EyeToggle label={title || `${fallback.replace(/^Untitled /, "")} ${index + 1}`} eye={eye} />}
    {canRemove && (
      <button
        type="button"
        className="ws-icon-btn wf-remove"
        onClick={onRemove}
        disabled={disabled}
        aria-label={removeLabel}
        title={removeLabel}
      >
        <HiTrash size={15} aria-hidden="true" />
      </button>
    )}
  </div>
);

const RichField = ({
  id,
  label,
  value,
  onChange,
  placeholder,
  fieldKey,
  aiLoadingField,
  suggestion,
  onEnhance,
  onApply,
  onDiscard,
  hint,
  eye,
}) => {
  const loading = aiLoadingField === fieldKey;
  const empty = !plainText(value);
  const hintId = hint ? `${id}-hint` : undefined;
  return (
    <div className="wf-field wf-span-2" data-hidden={eye?.hidden || undefined}>
      <div className="wf-label-row">
        <span id={`${id}-label`} className="ws-label">
          {label}
          {eye?.hidden && <HiddenBadge />}
        </span>
        {eye && <span className="wf-label-spacer" />}
        {eye && <EyeToggle label={label} eye={eye} small />}
        <button
          type="button"
          className="ws-btn ws-ghost wf-btn-sm"
          onClick={() => onEnhance(fieldKey)}
          disabled={empty || Boolean(aiLoadingField)}
          aria-busy={loading || undefined}
          title={empty ? "Write something first, then let AI polish it" : "Suggest a stronger rewrite"}
        >
          {loading ? (
            <FaSpinner size={14} className="wf-spin" aria-hidden="true" />
          ) : (
            <HiBolt size={14} aria-hidden="true" />
          )}
          {loading ? "Improving…" : "Improve with AI"}
        </button>
      </div>
      <RichTextInput
        id={id}
        labelledBy={`${id}-label`}
        describedBy={hintId}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
      />
      {hint && (
        <p id={hintId} className="wf-hint">
          {hint}
        </p>
      )}
      <div aria-live="polite">
        {suggestion && (
          <div className="wf-suggest" role="region" aria-label={`Suggested rewrite for ${label.toLowerCase()}`}>
            <p className="wf-suggest-head">
              <HiBolt size={14} aria-hidden="true" />
              Suggested rewrite
              <span>Review it before you use it.</span>
            </p>
            {/* enhance() returns sanitized HTML. */}
            <div className="wf-suggest-body resume-content" dangerouslySetInnerHTML={{ __html: suggestion }} />
            <div className="wf-suggest-actions">
              <button type="button" className="ws-btn ws-primary wf-btn-sm" onClick={onApply}>
                <HiCheck size={14} aria-hidden="true" />
                Use this
              </button>
              <button type="button" className="ws-btn ws-ghost wf-btn-sm" onClick={onDiscard}>
                <HiXMark size={14} aria-hidden="true" />
                Discard
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const ResumeFormInner = ({ uid }) => {
  const navigate = useNavigate();
  const location = useLocation();
  // The full record, hidden details included; the context's `resume` is the visible-only version.
  const { fullResume: resume, setResume } = useResumeData();

  const [aiLoadingField, setAiLoadingField] = useState(null);
  const [aiSuggestions, setAiSuggestions] = useState({});
  const [step, setStep] = useState(0);
  const [formData, setFormData] = useState(() => normalizeResume(resume));
  const [nameError, setNameError] = useState("");
  const [pendingFocus, setPendingFocus] = useState(null);

  // A chosen photo stays local until the résumé is saved, so nothing is replaced early.
  const [pendingPhoto, setPendingPhoto] = useState(null); // { file, preview }
  const [photoBusy, setPhotoBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const savedPhotoRef = useRef(asString(resume?.imgUrl));
  // Uploaded but not yet saved; cleaned up once a save points elsewhere or the form is left.
  const unsavedUploads = useRef(new Set());
  const mountedRef = useRef(false);

  const panelRef = useRef(null);
  const headingRef = useRef(null);
  const stepListRef = useRef(null);
  const nameRef = useRef(null);
  const stepChangedByUser = useRef(false);

  useEffect(() => () => pendingPhoto && URL.revokeObjectURL(pendingPhoto.preview), [pendingPhoto]);

  useEffect(() => {
    mountedRef.current = true;
    const uploads = unsavedUploads.current;
    return () => {
      mountedRef.current = false;
      // While a save is running its photo may be about to be stored; the save cleans up instead.
      if (savingRef.current) return;
      for (const url of uploads) cleanupUnusedPhoto(url, uid);
      uploads.clear();
    };
  }, [uid]);

  // Move focus to the new section heading and keep the current step visible in the list.
  useEffect(() => {
    const list = stepListRef.current;
    const current = list?.querySelector('[aria-current="step"]');
    if (list && current && list.scrollWidth > list.clientWidth) {
      list.scrollTo({
        left: current.offsetLeft - list.clientWidth / 2 + current.offsetWidth / 2,
        behavior: prefersReducedMotion() ? "auto" : "smooth",
      });
    }
    if (!stepChangedByUser.current) return;
    stepChangedByUser.current = false;
    if (step === 0 && nameError) return;
    headingRef.current?.focus({ preventScroll: true });
    const top = panelRef.current?.getBoundingClientRect().top ?? 0;
    if (top < 56) {
      panelRef.current?.scrollIntoView({
        block: "start",
        behavior: prefersReducedMotion() ? "auto" : "smooth",
      });
    }
  }, [step, nameError]);

  useEffect(() => {
    if (!pendingFocus) return;
    document.getElementById(pendingFocus)?.focus();
    setPendingFocus(null);
  }, [pendingFocus, formData]);

  const getNestedValue = (obj, path) => {
    return path
      .split(/[.[\]]/)
      .filter(Boolean)
      .reduce((acc, key) => acc?.[key], obj);
  };

  const handleEnhanceField = async (fieldKey) => {
    const value = getNestedValue(formData, fieldKey);
    if (!value || aiLoadingField) return;

    setAiLoadingField(fieldKey);
    try {
      const result = await enhance(value);
      if (!result) {
        toast.error("AI suggestions aren't available right now. Try again in a moment.");
        return;
      }
      setAiSuggestions((prev) => ({ ...prev, [fieldKey]: result }));
    } catch (error) {
      toast.error(error?.message || "AI enhancement failed");
    } finally {
      setAiLoadingField(null);
    }
  };

  const dismissSuggestion = (fieldKey) =>
    setAiSuggestions((prev) => ({ ...prev, [fieldKey]: "" }));

  const handlePhotoSelected = async (file) => {
    setPendingPhoto({ file, preview: URL.createObjectURL(file) });
  };

  const handlePhotoRemoved = async () => {
    setPendingPhoto(null);
    setFormData((prev) => ({ ...prev, imgUrl: "" }));
  };

  // The draft stays local; the shared résumé only changes after "Build resume" saves it.
  const handleChange = (e, path) => {
    const { value } = e.target;
    setFormData((prev) => setIn(prev, path.split("."), value));
  };

  const setField = (path) => (value) => {
    if (path === "name" && value.trim()) setNameError("");
    handleChange({ target: { value } }, path);
  };

  const addItem = (section, domainIndex = null) => {
    setFormData((prev) => {
      if (section === "skills") {
        if (domainIndex !== null) {
          return {
            ...prev,
            skills: prev.skills.map((s, i) =>
              i === domainIndex ? { ...s, languages: [...s.languages, ""] } : s
            ),
          };
        }
        return { ...prev, skills: [...prev.skills, { domain: "", languages: [""] }] };
      }
      return { ...prev, [section]: [...prev[section], emptyItem(section)] };
    });
  };

  const handleSkillChange = (domainIndex, langIndex, value) => {
    setFormData((prev) => ({
      ...prev,
      skills: prev.skills.map((s, i) =>
        i === domainIndex
          ? { ...s, languages: s.languages.map((l, j) => (j === langIndex ? value : l)) }
          : s
      ),
    }));
  };

  const handleDomainChange = (index, value) => {
    setFormData((prev) => ({
      ...prev,
      skills: prev.skills.map((s, i) => (i === index ? { ...s, domain: value } : s)),
    }));
  };

  const handleArrayChange = (section, index, field, value) => {
    setFormData((prev) => ({
      ...prev,
      [section]: prev[section].map((item, i) => (i === index ? { ...item, [field]: value } : item)),
    }));
  };

  const handleSingleChange = (section, field, value) => {
    setFormData((prev) => ({
      ...prev,
      [section]: { ...prev[section], [field]: value },
    }));
  };

  const handleExtraChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const removeItem = (section, index) => {
    setFormData((prev) =>
      Array.isArray(prev[section])
        ? { ...prev, [section]: prev[section].filter((_, i) => i !== index) }
        : prev
    );
    // Suggestions are keyed by index, so drop this section's ones once rows shift.
    setAiSuggestions((prev) =>
      Object.fromEntries(Object.entries(prev).filter(([key]) => !key.startsWith(`${section}[`)))
    );
  };

  const removeSkill = (domainIndex, langIndex) => {
    setFormData((prev) => {
      const skills = prev.skills
        .map((s, i) =>
          i === domainIndex ? { ...s, languages: s.languages.filter((_, j) => j !== langIndex) } : s
        )
        .filter((s, i) => i !== domainIndex || s.languages.length > 0);
      return { ...prev, skills };
    });
  };

  const fieldEye = (field) => ({
    hidden: fieldHidden(formData, field),
    onToggle: () => setFormData((prev) => ({ ...prev, hiddenFields: toggleField(prev, field) })),
  });
  const itemEye = (section, index) => ({
    hidden: isHidden(formData[section]?.[index]),
    onToggle: () =>
      setFormData((prev) => ({
        ...prev,
        [section]: prev[section].map((item, i) => (i === index ? setHidden(item, !isHidden(item)) : item)),
      })),
  });

  const addEntry = (section, focusField) => {
    addItem(section);
    setPendingFocus(`rf-${section}-${formData[section].length}-${focusField}`);
  };

  const flagMissingName = () => {
    setNameError("Enter your name to continue.");
    requestAnimationFrame(() => nameRef.current?.focus());
  };

  const goToStep = (target) => {
    if (target === step) return;
    if (target !== 0 && !formData.name.trim()) {
      if (step !== 0) {
        stepChangedByUser.current = true;
        setStep(0);
      }
      flagMissingName();
      return;
    }
    stepChangedByUser.current = true;
    setStep(Math.max(0, Math.min(target, STEPS.length - 1)));
  };

  const nextStep = () => goToStep(Math.min(step + 1, STEPS.length - 1));

  const prevStep = () => goToStep(Math.max(step - 1, 0));

  const saveResume = async () => {
    if (savingRef.current || photoBusy) return;
    if (!formData.name.trim()) {
      stepChangedByUser.current = true;
      setStep(0);
      flagMissingName();
      return toast.error("Name is required!");
    }
    const expectedUid = uid;
    if (!expectedUid) return toast.error("Please sign in to save your resume.");

    savingRef.current = true;
    setSaving(true);
    // Results only touch shared state while the same account is still signed in.
    const sameAccount = () => auth.currentUser?.uid === expectedUid;
    let saved = false;
    try {
      let imgUrl = formData.imgUrl;
      if (pendingPhoto) {
        ({ imgUrl } = await uploadResumeImage(pendingPhoto.file, "resume", expectedUid));
        // Keep the uploaded URL so a retry after a failed save doesn't upload again.
        unsavedUploads.current.add(imgUrl);
        if (mountedRef.current) {
          setFormData((prev) => ({ ...prev, imgUrl }));
          setPendingPhoto(null);
        }
      }

      const data = prepareForSave({ ...formData, imgUrl });
      await createResume(data, { expectedUid, expectedImageUrl: savedPhotoRef.current });
      saved = true;

      const stale = new Set([savedPhotoRef.current, ...unsavedUploads.current]);
      unsavedUploads.current.clear();
      savedPhotoRef.current = imgUrl;
      stale.delete(imgUrl);
      for (const url of stale) if (url) cleanupUnusedPhoto(url, expectedUid);

      if (!sameAccount()) return;
      setResume(data);
      showSuccessToast("Resume saved successfully!");
      if (mountedRef.current) navigate(location.state?.next === "/portfolio" ? "/portfolio" : "/resume");
    } catch (err) {
      console.error("Resume save error:", err?.message);
      if (!sameAccount()) return;
      const message = err?.message || "";
      const readable = /switched accounts|account changed|upload|image|file/i.test(message);
      toast.error(readable ? message : "Failed to save resume!");
    } finally {
      savingRef.current = false;
      if (mountedRef.current) {
        setSaving(false);
      } else if (!saved) {
        // The form is gone, so nobody can retry with these uploads.
        for (const url of unsavedUploads.current) cleanupUnusedPhoto(url, expectedUid);
        unsavedUploads.current.clear();
      }
    }
  };

  const richProps = (fieldKey, apply) => ({
    fieldKey,
    aiLoadingField,
    suggestion: aiSuggestions[fieldKey],
    onEnhance: handleEnhanceField,
    onApply: () => {
      apply(aiSuggestions[fieldKey]);
      dismissSuggestion(fieldKey);
    },
    onDiscard: () => dismissSuggestion(fieldKey),
  });

  const addButton = (label, onClick) => (
    <button type="button" className="wf-add" onClick={onClick}>
      <HiPlus size={16} aria-hidden="true" />
      {label}
    </button>
  );

  const renderStep = () => {
    switch (step) {
      // Personal info
      case 0:
        return (
          <div className="wf-grid">
            <TextField
              id="rf-name"
              label="Full name"
              required
              inputRef={nameRef}
              autoComplete="name"
              placeholder="e.g., Aanya Kapoor"
              value={formData.name}
              onChange={setField("name")}
              error={nameError}
            />
            <TextField
              id="rf-title"
              label="Professional title"
              optional
              autoComplete="organization-title"
              placeholder="e.g., Senior frontend engineer"
              value={formData.professionalTitle}
              onChange={setField("professionalTitle")}
              eye={fieldEye("professionalTitle")}
            />
            <RichField
              id="rf-summary"
              label="Professional summary"
              eye={fieldEye("description")}
              value={formData.description}
              onChange={setField("description")}
              placeholder="Two or three sentences on your experience, strengths and what you're looking for."
              {...richProps("description", setField("description"))}
            />
            <div className="wf-span-2 wf-divided">
              {/* Resume photo (uploaded on save; account photo is not changed) */}
              <PhotoPicker
                url={pendingPhoto?.preview || formData.imgUrl || ""}
                label="Resume photo"
                hint={
                  pendingPhoto
                    ? "New photo uploads when you build your resume."
                    : "Uploads when you build your resume. Your account photo stays the same."
                }
                disabled={saving}
                onBusyChange={setPhotoBusy}
                onUpload={handlePhotoSelected}
                onRemove={handlePhotoRemoved}
              />
            </div>
          </div>
        );

      // Education
      case 1: {
        const edu = (field) => ({
          value: formData.education[field],
          onChange: setField(`education.${field}`),
        });
        const eduHidden = isHidden(formData.education);
        return (
          <div className="wf-grid" data-hidden={eduHidden || undefined}>
            <div className="wf-span-2 wf-vis-row">
              <button
                type="button"
                className="wf-vis-toggle"
                aria-pressed={!eduHidden}
                onClick={() => setFormData((prev) => ({ ...prev, education: setHidden(prev.education, !eduHidden) }))}
              >
                {eduHidden ? <HiEyeSlash aria-hidden="true" /> : <HiEye aria-hidden="true" />}
                Show on résumé
              </button>
              <span className="wf-hint">
                {eduHidden ? "Hidden. Your education stays saved but is left off the résumé." : "Your education appears on the résumé."}
              </span>
            </div>
            <TextField id="rf-college" label="College or university" span placeholder="e.g., MIT" {...edu("college")} />
            <TextField
              id="rf-degree"
              label="Degree or program"
              placeholder="e.g., B.Tech in Computer Science"
              {...edu("degree")}
            />
            <TextField
              id="rf-specialization"
              label="Specialization"
              optional
              placeholder="e.g., Artificial Intelligence"
              {...edu("specialization")}
            />
            <TextField
              id="rf-edu-location"
              label="Location"
              placeholder="e.g., Cambridge, USA"
              {...edu("location")}
            />
            <TextField id="rf-cgpa" label="CGPA" placeholder="e.g., 9.0" inputMode="decimal" {...edu("cgpa")} />
            <TextField id="rf-start" label="Start year" placeholder="e.g., 2021" inputMode="numeric" {...edu("startYear")} />
            <TextField id="rf-end" label="End year" placeholder="e.g., 2025" inputMode="numeric" hint="Expected year is fine." {...edu("endYear")} />

            <h3 className="wf-subhead wf-span-2">School</h3>
            <TextField id="rf-school" label="School name" optional span placeholder="e.g., DPS Delhi" {...edu("school")} />
            <TextField id="rf-tenth" label="10th grade score" optional placeholder="e.g., 92%" {...edu("tenth")} />
            <TextField id="rf-twelfth" label="12th grade score" optional placeholder="e.g., 89%" {...edu("twelfth")} />
          </div>
        );
      }

      // Skills
      case 2:
        return (
          <>
            {formData.skills.length === 0 && (
              <p className="wf-empty">No skill groups yet. Leave it empty to skip this section.</p>
            )}
            <div className="wf-entries">
              {formData.skills.map((skill, domainIndex) => (
                <section key={domainIndex} className="wf-entry" aria-labelledby={`rf-skillgroup-${domainIndex}`}>
                  <span id={`rf-skillgroup-${domainIndex}`} className="sr-only">
                    Skill group {domainIndex + 1}
                  </span>
                  <EntryHead
                    index={domainIndex}
                    title={skill.domain.trim()}
                    fallback="Untitled group"
                    eye={itemEye("skills", domainIndex)}
                    onRemove={() => removeItem("skills", domainIndex)}
                    removeLabel={`Remove skill group ${domainIndex + 1}`}
                  />
                  <div className="wf-grid">
                    <TextField
                      id={`rf-skills-${domainIndex}-domain`}
                      label="Group name"
                      span
                      placeholder="e.g., Frontend, Backend, DevOps"
                      value={skill.domain}
                      onChange={(v) => handleDomainChange(domainIndex, v)}
                    />
                    <div className="wf-field wf-span-2">
                      <span className="ws-label" id={`rf-skills-${domainIndex}-label`}>
                        Skills
                      </span>
                      <div
                        className="wf-skill-grid"
                        role="group"
                        aria-labelledby={`rf-skills-${domainIndex}-label`}
                      >
                        {skill.languages.map((lang, langIndex) => (
                          <div key={langIndex} className="wf-skill">
                            <input
                              id={`rf-skill-${domainIndex}-${langIndex}`}
                              type="text"
                              className="ws-input"
                              aria-label={`Skill ${langIndex + 1}`}
                              placeholder={`Skill ${langIndex + 1}`}
                              value={asString(lang)}
                              onChange={(e) => handleSkillChange(domainIndex, langIndex, e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                                e.preventDefault();
                                addItem("skills", domainIndex);
                                setPendingFocus(`rf-skill-${domainIndex}-${skill.languages.length}`);
                              }}
                            />
                            <button
                              type="button"
                              className="wf-skill-remove"
                              onClick={() => removeSkill(domainIndex, langIndex)}
                              aria-label={`Remove ${asString(lang).trim() || `skill ${langIndex + 1}`}`}
                              title="Remove skill"
                            >
                              <HiXMark size={14} aria-hidden="true" />
                            </button>
                          </div>
                        ))}
                      </div>
                      <div className="wf-inline-actions">
                        <button
                          type="button"
                          className="ws-btn ws-ghost wf-btn-sm"
                          onClick={() => {
                            addItem("skills", domainIndex);
                            setPendingFocus(`rf-skill-${domainIndex}-${skill.languages.length}`);
                          }}
                        >
                          <HiPlus size={14} aria-hidden="true" />
                          Add skill
                        </button>
                        <span className="wf-hint">Tip: press Enter to add another.</span>
                      </div>
                    </div>
                  </div>
                </section>
              ))}
            </div>
            {addButton("Add skill group", () => {
              addItem("skills");
              setPendingFocus(`rf-skills-${formData.skills.length}-domain`);
            })}
          </>
        );

      // Projects
      case 3:
        return (
          <>
            {formData.projects.length === 0 && (
              <p className="wf-empty">No projects yet. Leave it empty to skip this section.</p>
            )}
            <div className="wf-entries">
              {formData.projects.map((project, index) => (
                <section key={index} className="wf-entry" aria-label={`Project ${index + 1}`}>
                  <EntryHead
                    index={index}
                    title={asString(project.name).trim()}
                    fallback="Untitled project"
                    eye={itemEye("projects", index)}
                    onRemove={() => removeItem("projects", index)}
                    removeLabel={`Remove project ${index + 1}`}
                  />
                  <div className="wf-grid">
                    <TextField
                      id={`rf-projects-${index}-name`}
                      label="Project name"
                      span
                      placeholder="e.g., Portfolio website"
                      value={project.name}
                      onChange={(v) => handleArrayChange("projects", index, "name", v)}
                    />
                    <RichField
                      id={`rf-projects-${index}-description`}
                      label="Description"
                      value={project.description}
                      onChange={(html) => handleArrayChange("projects", index, "description", html)}
                      placeholder="What it does, your role and the result."
                      {...richProps(`projects[${index}].description`, (html) =>
                        handleArrayChange("projects", index, "description", html)
                      )}
                    />
                    <TextField
                      id={`rf-projects-${index}-github`}
                      label="Repository link"
                      optional
                      inputMode="url"
                      placeholder="https://github.com/username/repo"
                      value={project.github}
                      onChange={(v) => handleArrayChange("projects", index, "github", v)}
                    />
                    <TextField
                      id={`rf-projects-${index}-demo`}
                      label="Live demo link"
                      optional
                      inputMode="url"
                      placeholder="https://project-demo.com"
                      value={project.demo}
                      onChange={(v) => handleArrayChange("projects", index, "demo", v)}
                    />
                  </div>
                </section>
              ))}
            </div>
            {addButton("Add project", () => addEntry("projects", "name"))}
          </>
        );

      // Experience
      case 4:
        return (
          <>
            {formData.experience.length === 0 && (
              <p className="wf-empty">No experience yet. Leave it empty to skip this section.</p>
            )}
            <div className="wf-entries">
              {formData.experience.map((exp, index) => (
                <section key={index} className="wf-entry" aria-label={`Experience ${index + 1}`}>
                  <EntryHead
                    index={index}
                    title={[asString(exp.role).trim(), asString(exp.company).trim()].filter(Boolean).join(" · ")}
                    fallback="Untitled role"
                    eye={itemEye("experience", index)}
                    onRemove={() => removeItem("experience", index)}
                    removeLabel={`Remove experience ${index + 1}`}
                  />
                  <div className="wf-grid">
                    <TextField
                      id={`rf-experience-${index}-company`}
                      label="Company"
                      placeholder="e.g., Google"
                      value={exp.company}
                      onChange={(v) => handleArrayChange("experience", index, "company", v)}
                    />
                    <TextField
                      id={`rf-experience-${index}-role`}
                      label="Role"
                      placeholder="e.g., Software engineer intern"
                      value={exp.role}
                      onChange={(v) => handleArrayChange("experience", index, "role", v)}
                    />
                    <TextField
                      id={`rf-experience-${index}-years`}
                      label="Dates"
                      placeholder="e.g., 2021 – 2023"
                      value={exp.years}
                      onChange={(v) => handleArrayChange("experience", index, "years", v)}
                    />
                    <TextField
                      id={`rf-experience-${index}-technologies`}
                      label="Technologies"
                      optional
                      placeholder="e.g., React, Node.js, MongoDB"
                      value={exp.technologies}
                      onChange={(v) => handleArrayChange("experience", index, "technologies", v)}
                    />
                    <RichField
                      id={`rf-experience-${index}-description`}
                      label="Description"
                      value={exp.description}
                      onChange={(html) => handleArrayChange("experience", index, "description", html)}
                      placeholder="Key responsibilities and measurable results. Bullet points work well."
                      {...richProps(`experience[${index}].description`, (html) =>
                        handleArrayChange("experience", index, "description", html)
                      )}
                    />
                  </div>
                </section>
              ))}
            </div>
            {addButton("Add experience", () => addEntry("experience", "company"))}
          </>
        );

      // Achievements
      case 5:
        return (
          <>
            {formData.achievements.length === 0 && (
              <p className="wf-empty">No achievements yet. Leave it empty to skip this section.</p>
            )}
            <div className="wf-entries">
              {formData.achievements.map((achieve, index) => (
                <section key={index} className="wf-entry" aria-label={`Achievement ${index + 1}`}>
                  <EntryHead
                    index={index}
                    title={asString(achieve.title).trim()}
                    fallback="Untitled achievement"
                    eye={itemEye("achievements", index)}
                    onRemove={() => removeItem("achievements", index)}
                    removeLabel={`Remove achievement ${index + 1}`}
                  />
                  <div className="wf-grid">
                    <TextField
                      id={`rf-achievements-${index}-title`}
                      label="Title"
                      span
                      placeholder="e.g., Hackathon winner"
                      value={achieve.title}
                      onChange={(v) => handleArrayChange("achievements", index, "title", v)}
                    />
                    <RichField
                      id={`rf-achievements-${index}-description`}
                      label="Description"
                      value={achieve.description}
                      onChange={(html) => handleArrayChange("achievements", index, "description", html)}
                      placeholder="e.g., Placed first among 100+ teams"
                      {...richProps(`achievements[${index}].description`, (html) =>
                        handleArrayChange("achievements", index, "description", html)
                      )}
                    />
                    <TextField
                      id={`rf-achievements-${index}-month`}
                      label="Month"
                      optional
                      placeholder="e.g., March"
                      value={achieve.month}
                      onChange={(v) => handleArrayChange("achievements", index, "month", v)}
                    />
                    <TextField
                      id={`rf-achievements-${index}-year`}
                      label="Year"
                      optional
                      inputMode="numeric"
                      placeholder="e.g., 2024"
                      value={achieve.year}
                      onChange={(v) => handleArrayChange("achievements", index, "year", v)}
                    />
                  </div>
                </section>
              ))}
            </div>
            {addButton("Add achievement", () => addEntry("achievements", "title"))}
          </>
        );

      // Contact
      case 6: {
        const contact = (field) => ({
          value: formData.contact[field],
          onChange: (v) => handleSingleChange("contact", field, v),
          eye: fieldEye(field),
        });
        return (
          <div className="wf-grid">
            <TextField
              id="rf-email"
              label="Email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              {...contact("email")}
            />
            <TextField
              id="rf-phone"
              label="Phone"
              type="tel"
              autoComplete="tel"
              placeholder="e.g., +91 98765 43210"
              {...contact("phone")}
            />
            <TextField
              id="rf-location"
              label="Location"
              autoComplete="address-level2"
              placeholder="e.g., Jaipur, India"
              {...contact("location")}
            />
            <TextField
              id="rf-website"
              label="Website"
              optional
              inputMode="url"
              autoComplete="url"
              placeholder="https://yourwebsite.com"
              {...contact("websiteURL")}
            />
            <TextField
              id="rf-linkedin"
              label="LinkedIn"
              optional
              inputMode="url"
              placeholder="https://linkedin.com/in/yourname"
              {...contact("linkedin")}
            />
            <TextField
              id="rf-github"
              label="GitHub"
              optional
              inputMode="url"
              placeholder="https://github.com/yourhandle"
              {...contact("github")}
            />
          </div>
        );
      }

      // Optional extras
      case 7:
        return <AdditionalDetails value={formData} onChange={handleExtraChange} disabled={saving} />;

      default:
        return null;
    }
  };

  const isLast = step === STEPS.length - 1;
  const navLocked = saving || photoBusy;
  const filled = STEPS.map((_, i) => stepFilled(i, formData));
  const progress = ((step + 1) / STEPS.length) * 100;

  return (
    <div className="ws-page wf-scope">
      <header className="ws-header">
        <div>
          <h1 className="ws-title">Build your resume</h1>
          <p className="ws-subtitle">Work through each section. Nothing is saved until you build your resume.</p>
          <p className="wf-vis-note">
            <HiEyeSlash aria-hidden="true" />
            Hidden details stay saved but are left off your résumé and PDF.
          </p>
        </div>
      </header>

      <div className="wf-form">
        <div className="wf-layout">
          <nav className="wf-steps" aria-label="Resume sections">
            <div className="wf-progress">
              <span>
                Step {step + 1} of {STEPS.length}
              </span>
              <div
                className="wf-progress-track"
                role="progressbar"
                aria-label="Form progress"
                aria-valuemin={1}
                aria-valuemax={STEPS.length}
                aria-valuenow={step + 1}
              >
                <div className="wf-progress-fill" style={{ width: `${progress}%` }} />
              </div>
            </div>
            <ol className="wf-step-list" ref={stepListRef}>
              {STEPS.map((s, i) => {
                const current = i === step;
                const done = filled[i] && !current;
                return (
                  <li key={s.label}>
                    <button
                      type="button"
                      className="wf-step"
                      aria-current={current ? "step" : undefined}
                      data-filled={done || undefined}
                      disabled={navLocked}
                      onClick={() => goToStep(i)}
                    >
                      <span className="wf-step-badge" aria-hidden="true">
                        {done ? <HiCheck size={12} /> : i + 1}
                      </span>
                      {s.label}
                      {done && <span className="sr-only">, has details</span>}
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>

          <section className="ws-panel wf-panel" ref={panelRef} aria-labelledby="rf-step-title">
            <div className="wf-panel-head">
              <h2 id="rf-step-title" className="ws-section-title wf-panel-title" tabIndex={-1} ref={headingRef}>
                {STEPS[step].label}
              </h2>
              <p className="wf-panel-desc">{STEPS[step].desc}</p>
            </div>

            <div className="wf-panel-body">
              <div key={step} className="wf-step-enter">
                {renderStep()}
              </div>
            </div>

            <div className="wf-panel-foot">
              <button
                type="button"
                className="ws-btn ws-ghost"
                onClick={prevStep}
                disabled={step === 0 || navLocked}
              >
                <HiArrowLeft size={16} aria-hidden="true" />
                Back
              </button>

              <span className="wf-foot-meta" aria-hidden="true">
                {isLast ? "Last step" : `Up next: ${STEPS[step + 1].label}`}
              </span>

              {isLast ? (
                <button
                  type="button"
                  className="ws-btn ws-primary"
                  onClick={saveResume}
                  disabled={navLocked}
                  aria-busy={saving}
                >
                  {saving ? (
                    <FaSpinner size={16} className="motion-safe:animate-spin" aria-hidden="true" />
                  ) : (
                    <HiCheck size={16} aria-hidden="true" />
                  )}
                  {saving ? (pendingPhoto ? "Uploading photo…" : "Saving…") : "Build resume"}
                </button>
              ) : (
                <button type="button" className="ws-btn ws-primary" onClick={nextStep} disabled={photoBusy}>
                  Next
                  <HiArrowRight size={16} aria-hidden="true" />
                </button>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

// Keyed by account so switching users always starts from that user's data.
const ResumeForm = () => {
  const { user } = useAuth();
  const uid = user?.uid ?? null;
  return <ResumeFormInner key={uid ?? "signed-out"} uid={uid} />;
};

export default ResumeForm;
