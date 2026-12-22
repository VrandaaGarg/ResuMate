import { useEffect, useId, useRef, useState } from "react";
import {
  HiArrowDown, HiArrowUp, HiArrowUpTray, HiChevronDown, HiExclamationTriangle, HiEye, HiEyeSlash, HiPhoto, HiPlus, HiTrash, HiUser,
} from "react-icons/hi2";
import { PORTFOLIO_PALETTES, PORTFOLIO_TEMPLATES, SECTION_LABELS, portfolioDesign, portfolioPalette, portfolioTemplate } from "../../utils/portfolioDesign.js";
import { fieldHidden, isHidden, setHidden, toggleField } from "../../utils/visibility.js";
import { imageSrc, portfolioContent } from "../../utils/portfolio.js";
import { useAuth } from "../../Contexts/AuthContext.jsx";
import { useProfilePhoto } from "../../Contexts/ProfilePhotoContext.js";
import "./PortfolioEditor.css";

const SECTION_LISTS = {
  projects: ["projects"], experience: ["experience"], skills: ["skills"],
  education: ["education"], recognition: ["achievements", "certifications"],
};

// [key, label, kind?, placeholder?]; kind: "area" | "url" | "list" | "half"
const LISTS = {
  projects: {
    noun: "project", heading: "Projects", title: (i) => i.name,
    image: "cover", empty: { name: "", description: "", demo: "", github: "", image: "" },
    fields: [["name", "Project name"], ["description", "Description", "area"], ["demo", "Live demo URL", "url", "https://"], ["github", "Source code URL", "url", "https://github.com/…"]],
  },
  experience: {
    noun: "role", heading: "Experience", title: (i) => [i.role, i.company].filter(Boolean).join(" · "),
    empty: { role: "", company: "", years: "", technologies: "", description: "" },
    fields: [["role", "Role"], ["company", "Company"], ["years", "Dates", null, "2022 – Present"], ["technologies", "Technologies"], ["description", "Description", "area"]],
  },
  skills: {
    noun: "skill group", heading: "Skill groups", title: (i) => i.domain,
    empty: { domain: "", languages: [] },
    fields: [["domain", "Group name", null, "Frontend"], ["languages", "Skills, separated by commas", "list", "React, TypeScript, CSS"]],
  },
  education: {
    noun: "education entry", heading: "Education", title: (i) => i.degree || i.college || i.school,
    empty: { degree: "", specialization: "", college: "", school: "", location: "", startYear: "", endYear: "" },
    fields: [["degree", "Degree"], ["specialization", "Specialization"], ["college", "College or university"], ["school", "School"], ["location", "Location"], ["startYear", "Start year", "half"], ["endYear", "End year", "half"]],
  },
  achievements: {
    noun: "award", heading: "Awards", title: (i) => i.title,
    image: "document", empty: { title: "", description: "", month: "", year: "", image: "" },
    fields: [["title", "Title"], ["description", "Description", "area"], ["month", "Month", "half"], ["year", "Year", "half"]],
  },
  certifications: {
    noun: "certification", heading: "Certifications", title: (i) => i.name,
    image: "document", empty: { name: "", issuer: "", year: "", image: "" },
    fields: [["name", "Name"], ["issuer", "Issuer"], ["year", "Year", "half"]],
  },
};

const LINKS = [["linkedin", "LinkedIn", "https://linkedin.com/in/…"], ["github", "GitHub", "https://github.com/…"], ["websiteURL", "Website", "https://"]];
const FONTS = [["default", "Template"], ["sans", "Sans"], ["serif", "Serif"]];
const SPACINGS = [["compact", "Compact"], ["standard", "Standard"], ["airy", "Airy"]];

const sectionLabel = (key) => SECTION_LABELS[key];
const move = (list, from, to) => {
  const next = [...list];
  next.splice(to, 0, next.splice(from, 1)[0]);
  return next;
};

// `eye` = { hidden, onToggle }: adds a show/hide toggle to the label row.
function Field({ id, label, value, onChange, kind, placeholder, eye }) {
  const Tag = kind === "area" ? "textarea" : "input";
  const props = kind === "area" ? { rows: 3 } : { type: kind === "url" ? "url" : "text", inputMode: kind === "url" ? "url" : undefined };
  return (
    <div className={`pe-field${kind === "half" ? " pe-field--half" : ""}`} data-hidden={eye?.hidden || undefined}>
      {eye ? (
        <div className="pe-field-head">
          <label htmlFor={id}>{label}</label>
          {eye.hidden && <span className="pe-badge">Hidden</span>}
          <IconButton small label={`Show ${label}`} pressed={!eye.hidden} icon={eye.hidden ? HiEyeSlash : HiEye} onClick={eye.onToggle} />
        </div>
      ) : (
        <label htmlFor={id}>{label}</label>
      )}
      <Tag id={id} className="pe-input" value={value ?? ""} placeholder={placeholder ?? undefined} spellCheck={kind !== "url"}
        autoComplete="off" onChange={(event) => onChange(event.target.value)} {...props} />
    </div>
  );
}

function Disclosure({ id, title, meta, open, onToggle, actions, children, level = "panel", toggleRef, hidden }) {
  return (
    <div className={`pe-disc pe-disc--${level}`} data-open={open || undefined} data-hidden={hidden || undefined}>
      <div className="pe-disc-head">
        <button type="button" className="pe-disc-toggle" aria-expanded={open} aria-controls={open ? `${id}-body` : undefined} onClick={onToggle} data-pe={toggleRef}>
          <HiChevronDown className="pe-chev" aria-hidden="true" />
          <span className="pe-disc-title">{title}</span>
          {hidden && <span className="pe-badge">Hidden</span>}
          {meta && <span className="pe-disc-meta">{meta}</span>}
        </button>
        {actions && <div className="pe-disc-actions">{actions}</div>}
      </div>
      {open && <div id={`${id}-body`} className="pe-disc-body">{children}</div>}
    </div>
  );
}

function IconButton({ label, icon, onClick, disabled, danger, focusKey, pressed, small }) {
  const Icon = icon;
  return (
    <button type="button" className={`pe-icon${danger ? " pe-icon--danger" : ""}${small ? " pe-icon--sm" : ""}`} aria-label={label} title={label}
      aria-pressed={pressed} onClick={onClick} disabled={disabled} data-pe={focusKey}>
      <Icon aria-hidden="true" />
    </button>
  );
}

const IMAGE_TYPES = "image/jpeg,image/png,image/webp";

// Portfolio-only image for an item. `state` = { busy, error } lives in the editor so it survives the item collapsing.
function ImageField({ id, label, item, kind, state, onPick, onPatch }) {
  const inputRef = useRef(null);
  const [broken, setBroken] = useState("");
  const image = item.image || "";
  const off = Boolean(item.imageHidden);
  const busy = Boolean(state?.busy);
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;

  return (
    <div className="pe-field pe-image" data-hidden={(image && off) || undefined} aria-busy={busy || undefined}>
      <div className="pe-field-head">
        <span className="pe-label" id={`${id}-label`}>Image</span>
        {image && off && <span className="pe-badge">Hidden</span>}
      </div>
      <div className="pe-image-row">
        <span className={`pe-image-thumb pe-image-thumb--${kind}`}>
          {image && broken !== image ? (
            <img src={imageSrc(image, 240)} alt="" loading="lazy" decoding="async" onError={() => setBroken(image)} />
          ) : (
            <HiPhoto aria-hidden="true" />
          )}
          {busy && <span className="pe-image-spin" aria-hidden="true" />}
        </span>
        <div className="pe-image-actions" role="group" aria-labelledby={`${id}-label`}>
          <button type="button" className="pe-image-btn" disabled={busy} onClick={() => inputRef.current?.click()}
            aria-describedby={state?.error ? errorId : hintId} aria-label={`${image ? "Replace" : "Upload"} image for ${label}`}>
            <HiArrowUpTray aria-hidden="true" />
            {busy ? "Uploading…" : image ? "Replace" : "Upload"}
          </button>
          {image && (
            <>
              <IconButton label={`Show image for ${label}`} pressed={!off} icon={off ? HiEyeSlash : HiEye} disabled={busy}
                onClick={() => onPatch((it) => { const { imageHidden: _drop, ...rest } = it; return off ? rest : { ...rest, imageHidden: true }; })} />
              <IconButton label={`Remove image for ${label}`} icon={HiTrash} danger disabled={busy}
                onClick={() => onPatch((it) => { const { imageHidden: _drop, ...rest } = it; return { ...rest, image: "" }; })} />
            </>
          )}
        </div>
      </div>
      <input ref={inputRef} type="file" accept={IMAGE_TYPES} className="pe-sr" tabIndex={-1} aria-hidden="true"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) onPick(file);
        }} />
      {state?.error ? (
        <p className="pe-image-error" id={errorId} role="alert">
          <HiExclamationTriangle aria-hidden="true" />
          <span>{state.error}</span>
        </p>
      ) : (
        <p className="pe-note" id={hintId}>JPG, PNG or WebP, up to 5 MB.{image && off ? " Hidden from your public page." : ""}</p>
      )}
      <span className="pe-sr" role="status">{busy ? "Uploading image" : ""}</span>
    </div>
  );
}

// Portrait: the portfolio's own image. The account photo is only ever applied by an explicit choice.
function PortraitField({ id, image, shown, profile, state, canUpload, onPick, onToggle, onRemove, onUseProfile }) {
  const inputRef = useRef(null);
  const [broken, setBroken] = useState("");
  const [profileBroken, setProfileBroken] = useState("");
  const busy = Boolean(state?.busy);
  const off = Boolean(image) && !shown;
  const failed = Boolean(image) && broken === image;
  const offer = profile && profile !== image && profileBroken !== profile;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const note = !image
    ? "No portrait on your portfolio."
    : failed
      ? "This image couldn’t be loaded. Replace or remove it."
      : off
        ? "Hidden from your public page."
        : canUpload ? "JPG, PNG or WebP, up to 5 MB." : "";

  return (
    <div className="pe-field pe-image pe-portrait" data-hidden={off || undefined} aria-busy={busy || undefined}>
      <div className="pe-field-head">
        <span className="pe-label" id={`${id}-label`}>Portrait</span>
        {off && <span className="pe-badge">Hidden</span>}
      </div>
      <div className="pe-image-row">
        <span className="pe-image-thumb pe-image-thumb--portrait" data-broken={failed || undefined}>
          {image && !failed ? (
            <img src={imageSrc(image, 160)} alt="" decoding="async" onError={() => setBroken(image)} />
          ) : failed ? (
            <HiExclamationTriangle aria-hidden="true" />
          ) : (
            <HiUser aria-hidden="true" />
          )}
          {busy && <span className="pe-image-spin" aria-hidden="true" />}
        </span>
        <div className="pe-image-actions" role="group" aria-labelledby={`${id}-label`}>
          {canUpload && (
            <button type="button" className="pe-image-btn" disabled={busy} onClick={() => inputRef.current?.click()}
              aria-describedby={state?.error ? errorId : note ? hintId : undefined} aria-label={`${image ? "Replace" : "Upload"} portrait`}>
              <HiArrowUpTray aria-hidden="true" />
              {busy ? "Uploading…" : image ? "Replace" : "Upload"}
            </button>
          )}
          {image && (
            <>
              <IconButton label="Show portrait on portfolio" pressed={shown} icon={shown ? HiEye : HiEyeSlash} disabled={busy} onClick={onToggle} />
              <IconButton label="Remove portrait from portfolio" icon={HiTrash} danger disabled={busy} onClick={onRemove} />
            </>
          )}
        </div>
      </div>
      {offer && (
        <button type="button" className="pe-portrait-use" disabled={busy} onClick={onUseProfile}>
          <img src={imageSrc(profile, 80)} alt="" decoding="async" onError={() => setProfileBroken(profile)} />
          <span>{image ? "Use profile photo instead" : "Use profile photo"}{shown ? "" : " (stays hidden)"}</span>
        </button>
      )}
      {canUpload && (
        <input ref={inputRef} type="file" accept={IMAGE_TYPES} className="pe-sr" tabIndex={-1} aria-hidden="true"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) onPick(file);
          }} />
      )}
      {state?.error ? (
        <p className="pe-image-error" id={errorId} role="alert">
          <HiExclamationTriangle aria-hidden="true" />
          <span>{state.error}</span>
        </p>
      ) : note && (
        <p className="pe-note" id={hintId}>{note}</p>
      )}
      <span className="pe-sr" role="status">{busy ? "Uploading portrait" : ""}</span>
    </div>
  );
}

function ItemList({ uid, listKey, items, setItems, open, setOpen, focus, images }) {
  const cfg = LISTS[listKey];
  const name = (item, index) => cfg.title(item)?.trim() || `Untitled ${cfg.noun} ${index + 1}`;
  const keyOf = (index) => `${listKey}:${index}`;
  const update = (index, field, value) => setItems(items.map((item, i) => (i === index ? { ...item, [field]: value } : item)));

  const reorder = (from, to) => {
    images?.clearErrors();
    setItems(move(items, from, to));
    setOpen((prev) => ({ ...prev, [keyOf(from)]: prev[keyOf(to)], [keyOf(to)]: prev[keyOf(from)] }));
    focus(`${listKey}-${to}-${to < from ? "up" : "down"}`, `${listKey}-${to}-${to < from ? "down" : "up"}`);
  };
  const remove = (index) => {
    images?.clearErrors();
    setItems(items.filter((_, i) => i !== index));
    setOpen((prev) => {
      const next = { ...prev };
      for (let i = index; i < items.length; i += 1) next[keyOf(i)] = prev[keyOf(i + 1)];
      return next;
    });
    focus(items.length > 1 ? `${listKey}-${Math.min(index, items.length - 2)}-toggle` : `${listKey}-add`);
  };
  const add = () => {
    setItems([...items, { ...cfg.empty }]);
    setOpen((prev) => ({ ...prev, [keyOf(items.length)]: true }));
    focus(`#${uid}-${listKey}-${items.length}-${cfg.fields[0][0]}`);
  };

  return (
    <div className="pe-list" role="group" aria-label={cfg.heading}>
      {items.length === 0 && <p className="pe-empty">No {cfg.heading.toLowerCase()} yet.</p>}
      {items.map((item, index) => {
        const label = name(item, index);
        const id = `${uid}-${listKey}-${index}`;
        const off = isHidden(item);
        return (
          <Disclosure key={index} id={id} level="item" title={label} hidden={off} open={!!open[keyOf(index)]} toggleRef={`${listKey}-${index}-toggle`}
            onToggle={() => setOpen((prev) => ({ ...prev, [keyOf(index)]: !prev[keyOf(index)] }))}
            actions={<>
              <IconButton label={`Show ${label}`} pressed={!off} icon={off ? HiEyeSlash : HiEye}
                onClick={() => setItems(items.map((it, i) => (i === index ? setHidden(it, !off) : it)))} />
              <IconButton label={`Move ${label} up`} icon={HiArrowUp} disabled={index === 0 || images?.busy} focusKey={`${listKey}-${index}-up`} onClick={() => reorder(index, index - 1)} />
              <IconButton label={`Move ${label} down`} icon={HiArrowDown} disabled={index === items.length - 1 || images?.busy} focusKey={`${listKey}-${index}-down`} onClick={() => reorder(index, index + 1)} />
              <IconButton label={`Remove ${label}`} icon={HiTrash} danger disabled={images?.busy} onClick={() => remove(index)} />
            </>}>
            <div className="pe-grid">
              {cfg.fields.map(([field, fieldLabel, kind, placeholder]) => kind === "list" ? (
                <Field key={field} id={`${id}-${field}`} label={fieldLabel} placeholder={placeholder}
                  value={Array.isArray(item[field]) ? item[field].join(",") : ""}
                  onChange={(value) => update(index, field, value === "" ? [] : value.split(","))} />
              ) : (
                <Field key={field} id={`${id}-${field}`} label={fieldLabel} kind={kind} placeholder={placeholder}
                  value={item[field]} onChange={(value) => update(index, field, value)} />
              ))}
              {cfg.image && images && (
                <ImageField id={`${id}-image`} label={label} item={item} kind={cfg.image}
                  state={images.state[`${listKey}:${index}`]}
                  onPick={(file) => images.upload(listKey, index, file)}
                  onPatch={(fn) => setItems(items.map((it, i) => (i === index ? fn(it) : it)))} />
              )}
            </div>
          </Disclosure>
        );
      })}
      <button type="button" className="pe-add" onClick={add} data-pe={`${listKey}-add`}>
        <HiPlus aria-hidden="true" /> Add {cfg.noun}
      </button>
    </div>
  );
}

function ChoiceGroup({ legend, name, value, options, onChange, className = "" }) {
  return (
    <fieldset className={`pe-choices ${className}`}>
      <legend className="pe-label">{legend}</legend>
      <div className="pe-choice-row">
        {options.map(({ value: optionValue, label, visual, hint }) => (
          <label key={optionValue} className="pe-choice">
            <input type="radio" className="pe-sr" name={name} value={optionValue} checked={value === optionValue} onChange={() => onChange(optionValue)} />
            {visual}
            <span className="pe-choice-name">{label}</span>
            {hint && <span className="pe-choice-hint">{hint}</span>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

// User palettes take their colors from PORTFOLIO_PALETTES; template-only defaults use .pe-swatch--<id>.
function Swatch({ id }) {
  const colors = portfolioPalette(id)?.swatch;
  return (
    <span className={colors ? "pe-swatch" : `pe-swatch pe-swatch--${id}`} aria-hidden="true"
      style={colors ? { "--sw-a": colors[0], "--sw-b": colors[1] } : undefined}><i /><i /></span>
  );
}

// Relay pixel-curtain column lengths (cells), left to right; max 6 rows.
const RAIN = [4, 2, 5, 3, 1, 4, 6, 2, 3, 5, 2, 4, 1, 3, 6, 4, 2, 5, 3, 2, 4, 1, 5, 3, 6, 2, 4, 3, 1, 5, 2, 4];

// Miniatures of each template's first screen (see templates/<id>.css).
function TemplateArt({ id }) {
  const bars = (n) => Array.from({ length: n }, (_, i) => <i key={i} />);
  if (id === "folio") return (
    <span className="pe-art pe-art--folio" aria-hidden="true">
      <b className="pe-art-serif">Aa</b>
      <span className="pe-art-page">
        <span className="pe-art-margin"><b /><i /></span>
        <span className="pe-art-text">{bars(4)}</span>
      </span>
    </span>
  );
  if (id === "axis") return (
    <span className="pe-art pe-art--axis" aria-hidden="true">
      <span className="pe-art-side"><b /><i /><i /></span>
      <span className="pe-art-rail">{bars(4)}</span>
    </span>
  );
  if (id === "cove") return (
    <span className="pe-art pe-art--cove" aria-hidden="true">
      <span className="pe-art-copy">
        <b className="pe-art-serif">Aa</b>
        {bars(3)}
      </span>
      <span className="pe-art-arch">
        <b className="pe-art-sun" />
        <b className="pe-art-cliff" />
        <b className="pe-art-tower" />
        <b className="pe-art-cottage" />
        <b className="pe-art-sea" />
      </span>
    </span>
  );
  if (id === "loom") return (
    <span className="pe-art pe-art--loom" aria-hidden="true">
      <svg className="pe-art-silk" viewBox="0 0 80 60" preserveAspectRatio="none">
        <path d="M-4 44C14 20 30 58 48 34S72 10 86 26" />
        <path d="M-4 50C16 28 32 62 50 40S74 18 86 34" />
        <path d="M-4 38C18 14 28 52 46 28S70 4 86 18" />
        <path d="M-4 56C20 36 36 66 54 46S76 26 86 42" />
        <path d="M-4 31C20 8 30 46 44 22S68 0 86 10" />
      </svg>
      <span className="pe-art-name">{bars(2)}</span>
      <span className="pe-art-lines">{bars(2)}</span>
    </span>
  );
  if (id === "relay") return (
    <span className="pe-art pe-art--relay" aria-hidden="true">
      <svg className="pe-art-rain" viewBox={`0 0 ${RAIN.length * 2} 12`} shapeRendering="crispEdges">
        {RAIN.map((h, x) => Array.from({ length: h }, (_, y) => (
          <rect key={`${x}-${y}`} x={x * 2 + 0.3} y={y * 2 + 0.3} width="1.4" height="1.4" opacity={0.5 * (1 - y / h)} />
        )))}
      </svg>
      <span className="pe-art-col">
        <span className="pe-art-id"><b /><span>{bars(2)}</span></span>
        <span className="pe-art-ruled"><i />{bars(1)}</span>
        <span className="pe-art-covers"><b /><b /></span>
      </span>
    </span>
  );
  return (
    <span className="pe-art pe-art--canvas" aria-hidden="true">
      <span className="pe-art-hero">
        <span className="pe-art-intro">{bars(3)}</span>
        <svg className="pe-art-hills" viewBox="0 0 40 28" preserveAspectRatio="none">
          <path d="M0 17C6 13 10 15 15 12s9-2 14 1 8 1 11-1V28H0Z" />
          <path d="M0 21c5-3 10-1 15-3s11 1 17 3 6-1 8-1V28H0Z" />
          <path d="M0 24c7-2 12 0 18-2s12 2 22 0V28H0Z" />
        </svg>
      </span>
      <span className="pe-art-covers"><b /><b /></span>
    </span>
  );
}

export default function PortfolioEditor({ draft, onChange, disabled = false, onUploadImage, onItemImage, onUploading }) {
  const uid = useId().replace(/:/g, "");
  const rootRef = useRef(null);
  const pendingFocus = useRef(null);
  const [tab, setTab] = useState("content");
  const [open, setOpen] = useState({ profile: true });
  // Per item ("list:index"): { busy, error }. Kept here so collapsing an item doesn't lose an upload in flight.
  const [imageState, setImageState] = useState({});
  const uploadingRef = useRef(onUploading);
  uploadingRef.current = onUploading;
  const uploading = Object.values(imageState).some((s) => s.busy);
  useEffect(() => {
    uploadingRef.current?.(uploading);
  }, [uploading]);

  const uploadImage = async (listKey, index, file) => {
    const key = `${listKey}:${index}`;
    const put = (next) => setImageState((prev) => ({ ...prev, [key]: next }));
    put({ busy: true, error: "" });
    try {
      const url = await onUploadImage(file);
      // Items can't be moved or removed while an image uploads, so the index is still right.
      const applied = onItemImage(listKey, index, url);
      put({ busy: false, error: applied ? "" : "This item changed while the image uploaded. Upload it again." });
    } catch (error) {
      put({ busy: false, error: error?.message || "Couldn’t upload the image. Try again." });
    }
  };
  const images = onUploadImage ? { state: imageState, upload: uploadImage, busy: uploading, clearErrors: () => setImageState({}) } : null;

  // Account photo, offered only when signed in and only if it passes the same storage check as drafts.
  const accountUid = useAuth()?.user?.uid;
  const accountPhoto = useProfilePhoto();
  const profilePhoto = accountUid && accountPhoto ? portfolioContent({ imgUrl: accountPhoto }, accountUid).imgUrl : "";

  useEffect(() => {
    const targets = pendingFocus.current;
    if (!targets) return;
    pendingFocus.current = null;
    for (const target of targets) {
      const el = target.startsWith("#") ? document.getElementById(target.slice(1)) : rootRef.current?.querySelector(`[data-pe="${target}"]`);
      if (el && !el.disabled) return el.focus();
    }
  });

  const content = draft?.content ?? {};
  const design = draft?.design ?? {};
  const template = portfolioTemplate(draft?.templateId);
  const templateId = template.id;
  const featured = Number.isFinite(template.featured) ? template.featured : 0;
  const { order, hidden, showPhoto, palette, font, spacing } = portfolioDesign(design);

  const focus = (...targets) => { pendingFocus.current = targets; };
  const setContent = (patch) => onChange({ ...draft, content: { ...content, ...patch } });
  const setDesign = (patch) => onChange({ ...draft, design: { ...design, ...patch } });
  const toggle = (key) => setOpen((prev) => ({ ...prev, [key]: !prev[key] }));
  const listOf = (key) => (Array.isArray(content[key]) ? content[key] : []);
  const eyeFor = (field) => ({
    hidden: fieldHidden(content, field),
    onToggle: () => setContent({ hiddenFields: toggleField(content, field) }),
  });

  const moveSection = (from, to) => {
    setDesign({ order: move(order, from, to) });
    focus(`section-${to}-${to < from ? "up" : "down"}`, `section-${to}-${to < from ? "down" : "up"}`);
  };
  const toggleHidden = (key) => setDesign({ hidden: hidden.includes(key) ? hidden.filter((k) => k !== key) : [...hidden, key] });

  const onTabKey = (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === "Home" ? "content" : event.key === "End" ? "design" : tab === "content" ? "design" : "content";
    setTab(next);
    document.getElementById(`${uid}-tab-${next}`)?.focus();
  };

  const tabs = [["content", "Content"], ["design", "Design"]];

  return (
    <div className="pe" ref={rootRef}>
      <div className="pe-tabs" role="tablist" aria-label="Portfolio editor">
        {tabs.map(([key, label]) => (
          <button key={key} type="button" role="tab" id={`${uid}-tab-${key}`} aria-selected={tab === key} aria-controls={tab === key ? `${uid}-panel-${key}` : undefined}
            tabIndex={tab === key ? 0 : -1} className="pe-tab" onClick={() => setTab(key)} onKeyDown={onTabKey}>
            {label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`${uid}-panel-${tab}`} aria-labelledby={`${uid}-tab-${tab}`} className="pe-panel">
        <fieldset className="pe-scope" disabled={disabled}>
          {tab === "content" ? (
            <>
              <Disclosure id={`${uid}-profile`} title="Profile" open={!!open.profile} onToggle={() => toggle("profile")}>
                <div className="pe-grid">
                  <PortraitField id={`${uid}-portrait`} image={content.imgUrl || ""} shown={showPhoto} profile={profilePhoto}
                    state={imageState["imgUrl:0"]} canUpload={Boolean(images)}
                    onPick={(file) => uploadImage("imgUrl", 0, file)}
                    onToggle={() => setDesign({ showPhoto: !showPhoto })}
                    onRemove={() => setContent({ imgUrl: "" })}
                    onUseProfile={() => setContent({ imgUrl: profilePhoto })} />

                  <Field id={`${uid}-name`} label="Name" value={content.name} onChange={(name) => setContent({ name })} />
                  <Field id={`${uid}-title`} label="Professional title" value={content.professionalTitle} onChange={(professionalTitle) => setContent({ professionalTitle })}
                    eye={eyeFor("professionalTitle")} />
                  <Field id={`${uid}-description`} label="Introduction" kind="area" value={content.description} onChange={(description) => setContent({ description })}
                    eye={eyeFor("description")} />
                </div>
                <fieldset className="pe-sub">
                  <legend className="pe-label">Links</legend>
                  <div className="pe-grid">
                    {LINKS.map(([key, label, placeholder]) => (
                      <Field key={key} id={`${uid}-link-${key}`} label={label} kind="url" placeholder={placeholder} value={content.contact?.[key]}
                        onChange={(value) => setContent({ contact: { ...content.contact, [key]: value } })} eye={eyeFor(key)} />
                    ))}
                  </div>
                </fieldset>
              </Disclosure>

              <Disclosure id={`${uid}-sections`} title="Sections" meta={hidden.length ? `${hidden.length} hidden` : "All shown"} open={!!open.sections} onToggle={() => toggle("sections")}>
                <p className="pe-note">Hidden sections keep their content but stay off your public page.</p>
                <ol className="pe-order">
                  {order.map((key, index) => {
                    const label = sectionLabel(key);
                    const shown = !hidden.includes(key);
                    return (
                      <li key={key} className="pe-order-row" data-hidden={!shown || undefined}>
                        <span className="pe-order-num" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                        <span className="pe-order-name">{label}</span>
                        <IconButton label={`Show ${label}`} pressed={shown} icon={shown ? HiEye : HiEyeSlash} onClick={() => toggleHidden(key)} />
                        <IconButton label={`Move ${label} up`} icon={HiArrowUp} disabled={index === 0} focusKey={`section-${index}-up`} onClick={() => moveSection(index, index - 1)} />
                        <IconButton label={`Move ${label} down`} icon={HiArrowDown} disabled={index === order.length - 1} focusKey={`section-${index}-down`} onClick={() => moveSection(index, index + 1)} />
                      </li>
                    );
                  })}
                </ol>
              </Disclosure>

              {order.map((key) => {
                const lists = SECTION_LISTS[key];
                const count = lists.reduce((sum, list) => sum + listOf(list).length, 0);
                const hiddenCount = lists.reduce((sum, list) => sum + listOf(list).filter(isHidden).length, 0);
                return (
                  <Disclosure key={key} id={`${uid}-sec-${key}`} title={sectionLabel(key)} open={!!open[key]} onToggle={() => toggle(key)}
                    hidden={hidden.includes(key)} meta={hiddenCount > 0 ? `${count} · ${hiddenCount} hidden` : String(count)}>
                    {key === "projects" && featured > 0 && (
                      <p className="pe-note pe-featured">
                        {featured === 1 ? "Your first visible project is" : `Your first ${featured} visible projects are`} featured on {template.name}. The rest appear under All projects.
                      </p>
                    )}
                    {lists.map((list) => (
                      <div key={list} className="pe-sublist">
                        {lists.length > 1 && <p className="pe-label">{LISTS[list].heading}</p>}
                        <ItemList uid={uid} listKey={list} items={listOf(list)} setItems={(items) => setContent({ [list]: items })}
                          open={open} setOpen={setOpen} focus={focus} images={images} />
                      </div>
                    ))}
                  </Disclosure>
                );
              })}
            </>
          ) : (
            <div className="pe-design">
              <ChoiceGroup legend="Template" name={`${uid}-template`} value={templateId} className="pe-choices--templates"
                onChange={(id) => onChange({ ...draft, templateId: id, design: { ...design, palette: "default", font: "default" } })}
                options={PORTFOLIO_TEMPLATES.map(({ id, name }) => ({ value: id, label: name, visual: <TemplateArt id={id} /> }))} />
              <ChoiceGroup legend="Palette" className="pe-choices--palette" name={`${uid}-palette`} value={palette} onChange={(palette) => setDesign({ palette })}
                options={[{ id: "default", name: "Template" }, ...PORTFOLIO_PALETTES].map(({ id, name }) => ({
                  value: id, label: name, hint: id === "default" ? template.name : undefined,
                  visual: <Swatch id={id === "default" ? template.palette : id} />,
                }))} />
              <ChoiceGroup legend="Typography" name={`${uid}-font`} value={font} onChange={(font) => setDesign({ font })}
                options={FONTS.map(([value, label]) => ({
                  value, label, visual: <span className={`pe-type pe-type--${value === "default" ? `t-${templateId}` : value}`} aria-hidden="true">Aa</span>,
                }))} />
              <ChoiceGroup legend="Spacing" name={`${uid}-spacing`} value={spacing} onChange={(spacing) => setDesign({ spacing })}
                options={SPACINGS.map(([value, label]) => ({
                  value, label, visual: <span className={`pe-space pe-space--${value}`} aria-hidden="true"><i /><i /><i /></span>,
                }))} />
            </div>
          )}
        </fieldset>
      </div>
    </div>
  );
}
