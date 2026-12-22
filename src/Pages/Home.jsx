import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  HiArrowRight, HiArrowUpTray, HiCheckCircle, HiChevronDown, HiChevronLeft,
  HiChevronRight, HiDocumentText, HiGlobeAlt, HiSparkles, HiSquares2X2, HiXMark,
} from "react-icons/hi2";
import { useAuth } from "../Contexts/AuthContext";
import TemplatePreview from "../Components/Portrait/TemplatePreview";
import { defaultSettings, sampleResume, templates } from "../utils/portrait";
import { writePreference } from "../utils/workspacePreferences";

const featured = ["executive", "classic", "azure"];
const trailing = ["sidebar", "amber"];
const ordered = [
  ...featured,
  ...templates.map(t => t.id).filter(id => !featured.includes(id) && !trailing.includes(id)),
  ...trailing,
];
const layouts = ordered.map(id => templates.find(t => t.id === id));
const accents = { executive: "#115951", azure: "#41678A", amber: "#CF8B38" };
const samples = Object.fromEntries(layouts.map(({ id, accentColor }) => [
  id, { ...defaultSettings(id), accentColor: accents[id] ?? accentColor },
]));
const wrap = index => (index + layouts.length) % layouts.length;

function Start({ upload = false, website = false, template }) {
  const { user } = useAuth();
  const destination = upload ? "/dashboard" : website ? "/portfolio" : template ? "/resume" : "/resume-form";
  const state = user ? { openUpload: upload, openImport: website }
    : { next: upload ? "/dashboard?upload=1" : website ? "/portfolio?import=1" : "/resume-form" };
  return (
    <Link className={`lp-btn${upload || website ? " lp-outline" : ""}`} to={user ? destination : "/signup"}
      state={state} onClick={() => {
        if (template) writePreference("selectedTemplate", template.id);
      }}>
      {upload ? <><HiArrowUpTray />Import résumé</> : website ? <><HiGlobeAlt />Use my website</> : <>
        {template ? `Use ${template.name}` : "Build my résumé"} <HiArrowRight />
      </>}
    </Link>
  );
}

function Sample({ template, eager }) {
  return <TemplatePreview templateId={template.id} resume={sampleResume} eager={eager}
    settings={samples[template.id]} className="lp-sample" />;
}

function Gallery() {
  const dialog = useRef(null);
  const body = useRef(null);
  const [index, setIndex] = useState(0);
  const [grid, setGrid] = useState(false);
  const active = layouts[index];
  const step = delta => setIndex(current => wrap(current + delta));
  const toTop = () => { if (body.current) body.current.scrollTop = 0; };
  useLayoutEffect(() => toTop(), [index, grid]);
  const preview = i => {
    setIndex(i);
    setGrid(false);
    if (!dialog.current.open) dialog.current.showModal();
    toTop();
    dialog.current.querySelector("button").focus();
  };
  const controls = (
    <div className="lp-controls">
      <button aria-label="Previous template" onClick={() => step(-1)}><HiChevronLeft /></button>
      <span aria-live="polite">{active.name} <small>{index + 1} / {layouts.length}</small></span>
      <button aria-label="Next template" onClick={() => step(1)}><HiChevronRight /></button>
    </div>
  );
  return (
    <section id="templates" aria-label="Résumé templates" onKeyDown={event => {
      if (dialog.current.open && grid) return;
      if (event.key === "ArrowLeft") step(-1);
      if (event.key === "ArrowRight") step(1);
    }}>
      <div className="lp-fan">
        {[-2, -1, 0, 1, 2].map(offset => {
          const i = wrap(index + offset);
          const template = layouts[i];
          // The demo stays outside the button so its résumé text never becomes part of the button's name.
          return (
            <div key={offset} className="lp-sheet" data-slot={offset}>
              <Sample template={template} eager />
              <button type="button" className="lp-hit" onClick={() => preview(i)}>
                <span className="sr-only">Preview {template.name}</span>
              </button>
            </div>
          );
        })}
      </div>
      <div className="lp-toolbar">
        {controls}
        <button className="lp-browse" onClick={() => {
          setGrid(true);
          dialog.current.showModal();
          toTop();
        }}><HiSquares2X2 /> All {layouts.length} templates</button>
      </div>
      <dialog ref={dialog} aria-label="Template gallery" className="lp-dialog" data-grid={grid}
        onClick={event => { if (event.target === event.currentTarget) dialog.current.close(); }}>
        <div className="lp-dialog-frame">
          <header className="lp-dialog-head">
            <button aria-label="Close gallery" onClick={() => dialog.current.close()}><HiXMark /></button>
            {grid ? <strong>All templates</strong> :
              <button onClick={() => {
                setGrid(true);
                dialog.current.querySelector("button").focus();
              }}><HiSquares2X2 /> All templates</button>}
          </header>
          {/* Only this body scrolls, so résumé cards can never slide over the header or footer. */}
          <div ref={body} className="lp-dialog-body">
            {grid ? <div className="lp-grid">
              {layouts.map((template, i) => (
                <div key={template.id}>
                  <Sample template={template} />
                  <button type="button" onClick={() => preview(i)}>{template.name}</button>
                </div>
              ))}
            </div> : <div className="lp-enlarged"><Sample template={active} eager /></div>}
          </div>
          {!grid && <div className="lp-select">{controls}<Start template={active} /></div>}
        </div>
      </dialog>
    </section>
  );
}

const steps = [
  {
    title: "Start with what you have",
    text: "Import a résumé, link your existing portfolio website, or follow the guided builder through your experience, education and skills.",
    icon: HiDocumentText, label: "Work experience",
    example: <><strong>Lead Product Designer</strong>Northline Studio · 2023 – Present<hr />Redesigned onboarding after talking to customers.</>,
  },
  {
    title: "Find the right words",
    text: "Use AI to refine a summary or turn rough notes into clear bullet points. Review each suggestion in your own voice.",
    icon: HiSparkles, label: "Writing example",
    example: <><s>Customers said the signup steps were confusing, so I rewrote the instructions.</s><hr />
      Rewrote signup instructions <mark>in response to customer feedback.</mark></>,
  },
  {
    title: "Check the fit",
    text: "Check for issues that can trip up applicant tracking systems (ATS). Compare your résumé with a job description to spot missing skills.",
    icon: HiCheckCircle, label: "Job match example",
    example: <><strong>Skills in common</strong>Prototyping · Figma · Typography<hr />
      <strong>Missing from the résumé</strong>Motion design</>,
  },
  {
    title: "Make it yours",
    text: "Tune the type, colour and section order. Choose a résumé photo independently of your account photo, or hide it. Preview the result and export a PDF.",
    icon: HiSquares2X2, label: "Design example",
    example: <><strong>Executive · Forest teal</strong>Portrait · Circle<hr />
      <strong>Maya Ellis</strong>Product Design Lead</>,
  },
];

function Tools() {
  const [current, setCurrent] = useState(1);
  const { icon: Icon, label, example } = steps[current];
  return (
    <section id="tools" className="lp-width lp-tools">
      <div>
        <h2>From draft to download.</h2>
        {steps.map(({ title, text }, i) => (
          <div className="lp-step" key={title}>
            <button aria-expanded={current === i} aria-disabled={current === i} onClick={() => setCurrent(i)}>
              <span>0{i + 1}</span>{title}<HiChevronDown />
            </button>
            {current === i && <p>{text}</p>}
          </div>
        ))}
      </div>
      <div className="lp-demo" aria-live="polite">
        <div key={current}><b><Icon /> {label}</b>{example}</div>
      </div>
    </section>
  );
}

const questions = [
  ["Can I upload my current résumé?", "Yes. Choose Import résumé and sign in or create an account. Uploading a PDF, DOC, DOCX or TXT file leaves your editable résumé intact. Choosing Create resume replaces it with the imported résumé and opens the designer."],
  ["Can I start from my existing portfolio website?", "Yes. Choose Use my website, paste the link and review what ResuMate finds. You can use it to create a résumé, a portfolio or both. Nothing is saved until you confirm, and your portfolio stays private until you publish it."],
  ["Can I change templates after writing?", "Yes. Switch layouts in Design & export without retyping your content. Check the preview to see how your sections fit."],
  ["Do I need a profile photo?", "No. Every template lets you hide the portrait, show initials, use your profile picture or choose a separate image for your résumé."],
  ["Does an ATS check guarantee an interview?", "No. The check flags potential issues. Employers use different screening criteria, so use the feedback as a guide and keep every claim accurate."],
];

const SECTIONS = ["templates", "tools", "faq"];

export default function Home() {
  // Home loads lazily, so the browser's own jump to /#faq etc. ran before these sections existed.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (!SECTIONS.includes(id)) return;
    const frame = requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "start" }));
    return () => cancelAnimationFrame(frame);
  }, []);

  return <>
    <div className="lp-hero">
      <div className="lp-intro">
        <h1>A résumé that <em>sounds like you.
          <svg aria-hidden="true" viewBox="0 0 300 18" fill="currentColor">
            <path d="M2 14Q104 -9 291 9Q306 12 293 13Q134 3 7 17Q0 18 2 14Z" />
          </svg>
        </em></h1>
        <p>Turn your experience into a tailored résumé and a portfolio site. Write it here, upload a file or link a website you already have.</p>
        <div className="lp-actions"><Start /><Start upload /><Start website /></div>
      </div>
      <Gallery />
    </div>
    <Tools />
    <section id="faq" className="lp-width lp-faq">
      <h2>Common questions</h2>
      <div>{questions.map(([question, answer]) => (
        <details key={question}>
          <summary>{question}<HiChevronDown /></summary><p>{answer}</p>
        </details>
      ))}</div>
    </section>
    <section className="lp-end">
      <h2>Ready for your next role?</h2>
      <Start />
    </section>
  </>;
}
