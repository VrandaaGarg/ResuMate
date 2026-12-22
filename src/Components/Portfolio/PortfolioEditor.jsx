import { useEffect, useId, useRef, useState } from "react";
import {
  HiArrowDown, HiArrowUp, HiChevronDown, HiDocumentText, HiEye, HiEyeSlash, HiPlus, HiSwatch, HiTrash,
} from "react-icons/hi2";
import { PORTFOLIO_TEMPLATES, SECTION_LABELS, portfolioDesign, portfolioTemplate } from "../../utils/portfolioDesign.js";
import "./PortfolioEditor.css";

const SECTION_LISTS = {
  projects: ["projects"], experience: ["experience"], skills: ["skills"],
  education: ["education"], recognition: ["achievements", "certifications"],
};

// [key, label, kind?, placeholder?]; kind: "area" | "url" | "list" | "half"
const LISTS = {
  projects: {
    noun: "project", heading: "Projects", title: (i) => i.name,
    empty: { name: "", description: "", demo: "", github: "" },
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
    empty: { title: "", description: "", month: "", year: "" },
    fields: [["title", "Title"], ["description", "Description", "area"], ["month", "Month", "half"], ["year", "Year", "half"]],
  },
  certifications: {
    noun: "certification", heading: "Certifications", title: (i) => i.name,
    empty: { name: "", issuer: "", year: "" },
    fields: [["name", "Name"], ["issuer", "Issuer"], ["year", "Year", "half"]],
  },
};

const LINKS = [["linkedin", "LinkedIn", "https://linkedin.com/in/…"], ["github", "GitHub", "https://github.com/…"], ["websiteURL", "Website", "https://"]];
const PALETTES = [["oxblood", "Oxblood"], ["forest", "Forest"], ["graphite", "Graphite"]];
const FONTS = [["default", "Template"], ["sans", "Sans"], ["serif", "Serif"]];
const SPACINGS = [["compact", "Compact"], ["standard", "Standard"], ["airy", "Airy"]];

const sectionLabel = (key) => SECTION_LABELS[key];
const move = (list, from, to) => {
  const next = [...list];
  next.splice(to, 0, next.splice(from, 1)[0]);
  return next;
};

function Field({ id, label, value, onChange, kind, placeholder }) {
  const Tag = kind === "area" ? "textarea" : "input";
  const props = kind === "area" ? { rows: 3 } : { type: kind === "url" ? "url" : "text", inputMode: kind === "url" ? "url" : undefined };
  return (
    <div className={`pe-field${kind === "half" ? " pe-field--half" : ""}`}>
      <label htmlFor={id}>{label}</label>
      <Tag id={id} className="pe-input" value={value ?? ""} placeholder={placeholder ?? undefined} spellCheck={kind !== "url"}
        autoComplete="off" onChange={(event) => onChange(event.target.value)} {...props} />
    </div>
  );
}

function Disclosure({ id, title, meta, open, onToggle, actions, children, level = "panel", toggleRef }) {
  return (
    <div className={`pe-disc pe-disc--${level}`} data-open={open || undefined}>
      <div className="pe-disc-head">
        <button type="button" className="pe-disc-toggle" aria-expanded={open} aria-controls={open ? `${id}-body` : undefined} onClick={onToggle} data-pe={toggleRef}>
          <HiChevronDown className="pe-chev" aria-hidden="true" />
          <span className="pe-disc-title">{title}</span>
          {meta && <span className="pe-disc-meta">{meta}</span>}
        </button>
        {actions && <div className="pe-disc-actions">{actions}</div>}
      </div>
      {open && <div id={`${id}-body`} className="pe-disc-body">{children}</div>}
    </div>
  );
}

function IconButton({ label, icon, onClick, disabled, danger, focusKey, pressed }) {
  const Icon = icon;
  return (
    <button type="button" className={`pe-icon${danger ? " pe-icon--danger" : ""}`} aria-label={label} title={label}
      aria-pressed={pressed} onClick={onClick} disabled={disabled} data-pe={focusKey}>
      <Icon aria-hidden="true" />
    </button>
  );
}

function ItemList({ uid, listKey, items, setItems, open, setOpen, focus }) {
  const cfg = LISTS[listKey];
  const name = (item, index) => cfg.title(item)?.trim() || `Untitled ${cfg.noun} ${index + 1}`;
  const keyOf = (index) => `${listKey}:${index}`;
  const update = (index, field, value) => setItems(items.map((item, i) => (i === index ? { ...item, [field]: value } : item)));

  const reorder = (from, to) => {
    setItems(move(items, from, to));
    setOpen((prev) => ({ ...prev, [keyOf(from)]: prev[keyOf(to)], [keyOf(to)]: prev[keyOf(from)] }));
    focus(`${listKey}-${to}-${to < from ? "up" : "down"}`, `${listKey}-${to}-${to < from ? "down" : "up"}`);
  };
  const remove = (index) => {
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
        return (
          <Disclosure key={index} id={id} level="item" title={label} open={!!open[keyOf(index)]} toggleRef={`${listKey}-${index}-toggle`}
            onToggle={() => setOpen((prev) => ({ ...prev, [keyOf(index)]: !prev[keyOf(index)] }))}
            actions={<>
              <IconButton label={`Move ${label} up`} icon={HiArrowUp} disabled={index === 0} focusKey={`${listKey}-${index}-up`} onClick={() => reorder(index, index - 1)} />
              <IconButton label={`Move ${label} down`} icon={HiArrowDown} disabled={index === items.length - 1} focusKey={`${listKey}-${index}-down`} onClick={() => reorder(index, index + 1)} />
              <IconButton label={`Remove ${label}`} icon={HiTrash} danger onClick={() => remove(index)} />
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

function TemplateArt({ id }) {
  const bars = (n, cls = "") => Array.from({ length: n }, (_, i) => <i key={i} className={cls} />);
  if (id === "folio") return (
    <span className="pe-art pe-art--folio" aria-hidden="true">
      <b className="pe-art-serif">Aa</b><i className="pe-art-center" />
      <span className="pe-art-stack">{bars(3)}</span>
    </span>
  );
  if (id === "axis") return (
    <span className="pe-art pe-art--axis" aria-hidden="true">
      <span className="pe-art-side"><b /><i /><i /></span>
      <span className="pe-art-rail">{bars(4)}</span>
    </span>
  );
  return (
    <span className="pe-art pe-art--canvas" aria-hidden="true">
      <span className="pe-art-split"><span><i /><i /><i /></span><b /></span>
      <span className="pe-art-rows">{bars(2)}</span>
    </span>
  );
}

export default function PortfolioEditor({ draft, onChange, disabled = false }) {
  const uid = useId().replace(/:/g, "");
  const rootRef = useRef(null);
  const pendingFocus = useRef(null);
  const [tab, setTab] = useState("content");
  const [open, setOpen] = useState({ profile: true });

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
  const { order, hidden, showPhoto, palette, font, spacing } = portfolioDesign(design);

  const focus = (...targets) => { pendingFocus.current = targets; };
  const setContent = (patch) => onChange({ ...draft, content: { ...content, ...patch } });
  const setDesign = (patch) => onChange({ ...draft, design: { ...design, ...patch } });
  const toggle = (key) => setOpen((prev) => ({ ...prev, [key]: !prev[key] }));
  const listOf = (key) => (Array.isArray(content[key]) ? content[key] : []);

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

  const tabs = [["content", "Content", HiDocumentText], ["design", "Design", HiSwatch]];

  return (
    <div className="pe" ref={rootRef}>
      <div className="pe-tabs" role="tablist" aria-label="Portfolio editor">
        {tabs.map(([key, label, icon]) => { const Icon = icon; return (
          <button key={key} type="button" role="tab" id={`${uid}-tab-${key}`} aria-selected={tab === key} aria-controls={tab === key ? `${uid}-panel-${key}` : undefined}
            tabIndex={tab === key ? 0 : -1} className="pe-tab" onClick={() => setTab(key)} onKeyDown={onTabKey}>
            <Icon aria-hidden="true" /> {label}
          </button>
        ); })}
      </div>

      <div role="tabpanel" id={`${uid}-panel-${tab}`} aria-labelledby={`${uid}-tab-${tab}`} className="pe-panel">
        <fieldset className="pe-scope" disabled={disabled}>
          {tab === "content" ? (
            <>
              <Disclosure id={`${uid}-profile`} title="Profile" meta={content.name?.trim() || undefined} open={!!open.profile} onToggle={() => toggle("profile")}>
                <div className="pe-grid">
                  {content.imgUrl && (
                    <label className="pe-photo">
                      <img src={content.imgUrl} alt="" />
                      <span className="pe-photo-copy">
                        <span className="pe-photo-title">Portrait</span>
                        <span className="pe-check">
                          <input type="checkbox" checked={showPhoto} onChange={(event) => setDesign({ showPhoto: event.target.checked })} />
                          Show on portfolio
                        </span>
                      </span>
                    </label>
                  )}
                  <Field id={`${uid}-name`} label="Name" value={content.name} onChange={(name) => setContent({ name })} />
                  <Field id={`${uid}-title`} label="Professional title" value={content.professionalTitle} onChange={(professionalTitle) => setContent({ professionalTitle })} />
                  <Field id={`${uid}-description`} label="Introduction" kind="area" value={content.description} onChange={(description) => setContent({ description })} />
                </div>
                <fieldset className="pe-sub">
                  <legend className="pe-label">Links</legend>
                  <div className="pe-grid">
                    {LINKS.map(([key, label, placeholder]) => (
                      <Field key={key} id={`${uid}-link-${key}`} label={label} kind="url" placeholder={placeholder} value={content.contact?.[key]}
                        onChange={(value) => setContent({ contact: { ...content.contact, [key]: value } })} />
                    ))}
                  </div>
                </fieldset>
              </Disclosure>

              <Disclosure id={`${uid}-sections`} title="Sections" meta={hidden.length ? `${hidden.length} hidden` : "All shown"} open={!!open.sections} onToggle={() => toggle("sections")}>
                <p className="pe-note">Order and visibility. Hidden sections keep their content.</p>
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
                return (
                  <Disclosure key={key} id={`${uid}-sec-${key}`} title={sectionLabel(key)} open={!!open[key]} onToggle={() => toggle(key)}
                    meta={<>{count}{hidden.includes(key) && <span className="pe-badge">Hidden</span>}</>}>
                    {lists.map((list) => (
                      <div key={list} className="pe-sublist">
                        {lists.length > 1 && <p className="pe-label">{LISTS[list].heading}</p>}
                        <ItemList uid={uid} listKey={list} items={listOf(list)} setItems={(items) => setContent({ [list]: items })}
                          open={open} setOpen={setOpen} focus={focus} />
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
                options={[["default", "Template"], ...PALETTES].map(([value, label]) => ({
                  value, label, visual: <span className={`pe-swatch pe-swatch--${value === "default" ? template.palette : value}`} aria-hidden="true"><i /><i /></span>,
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
