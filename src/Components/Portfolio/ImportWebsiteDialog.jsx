// src/Components/Portfolio/ImportWebsiteDialog.jsx
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  HiMiniArrowLeft,
  HiMiniArrowUturnLeft,
  HiMiniCheckCircle,
  HiMiniChevronDown,
  HiMiniDocumentText,
  HiMiniExclamationTriangle,
  HiMiniEye,
  HiMiniEyeSlash,
  HiMiniGlobeAlt,
  HiMiniInformationCircle,
  HiMiniLink,
  HiMiniLockClosed,
  HiMiniMinus,
  HiMiniTrash,
  HiMiniXMark,
} from "react-icons/hi2";
import ImportLoader from "./ImportLoader";
import "./ImportWebsiteDialog.css";

const URL_MAX = 2048;
const TEXT_MAX = 40000;
const TEXT_MIN = 80;
const TABS = [
  { id: "url", label: "Website link", icon: HiMiniLink },
  { id: "text", label: "Paste text", icon: HiMiniDocumentText },
];

const fmt = (n) => n.toLocaleString("en-US");

function urlError(value) {
  const url = value.trim();
  if (!url) return "Enter your website address.";
  if (/\s/.test(url)) return "Remove the spaces from the address.";
  if (url.length > URL_MAX) return `Use an address of ${fmt(URL_MAX)} characters or fewer.`;
  return "";
}

function textError(value) {
  const length = value.trim().length;
  if (!length) return "Paste the text from your website.";
  if (length < TEXT_MIN) return `Paste at least ${TEXT_MIN} characters so there’s enough to read (${length} so far).`;
  if (value.length > TEXT_MAX) return `Shorten the text to ${fmt(TEXT_MAX)} characters or fewer (${fmt(value.length)} now).`;
  return "";
}

// "https://www.ana.dev/about" → "ana.dev"; falls back to what was typed.
function hostOf(value) {
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(value) ? value : `https://${value}`);
    return url.hostname.replace(/^www\./, "") || value;
  } catch {
    return value;
  }
}

function pathOf(value) {
  try {
    const url = new URL(value);
    const path = url.pathname === "/" ? "/" : url.pathname.replace(/\/$/, "");
    return decodeURI(path) + url.search;
  } catch {
    return value;
  }
}

const plural = (n, one, many) => `${fmt(n)} ${n === 1 ? one : many}`;
const HINT = "This usually takes under a minute.";

// Status copy from the real progress signal only; without one it falls back to a single general line.
function readingCopy(stage, host, pages) {
  const where = host || "your text";
  if (stage === "preparing") return { lead: `Getting ready to read ${where}`, sub: HINT };
  if (stage === "reading") {
    if (!host) return { lead: "Reading your text", sub: HINT };
    return { lead: `Reading ${host}`, sub: pages > 0 ? `${plural(pages, "page", "pages")} read so far` : HINT };
  }
  if (stage === "organizing") {
    let sub = "From your pasted text";
    if (host) sub = pages > 0 ? `From ${plural(pages, "page", "pages")} on ${host}` : `From ${host}`;
    return { lead: "Organising what we found", sub };
  }
  return { lead: `Reading ${where} and organising what we find`, sub: HINT };
}

// Saving stage for the button and its live status. Counts appear only once an image has actually finished.
function savingCopy({ savingStage, imageProgress }) {
  if (savingStage === "resume") return "Saving résumé…";
  if (savingStage === "images") {
    const total = imageProgress?.total ?? 0;
    const completed = Math.min(imageProgress?.completed ?? 0, total);
    if (!total) return "Copying images…";
    if (!completed) return `Copying ${plural(total, "image", "images")}…`;
    return `Processed ${fmt(completed)} of ${fmt(total)} images…`;
  }
  if (savingStage === "portfolio") return "Adding to portfolio…";
  return "Adding…";
}

/** Native modal: read a personal site (or pasted text), review what was found, then add it. Mounted only while open. */
export default function ImportWebsiteDialog({ importer, dirty, onClose, onViewPortfolio }) {
  const ref = useRef(null);
  const focusRef = useRef(null);
  const intent = useRef("close");
  const id = useId();
  const { step, result, done } = importer;
  const locked = step === "reading" || importer.applying;

  // Source form lives here so typed values survive a failed read.
  const [tab, setTab] = useState("url");
  const [url, setUrl] = useState("");
  const [text, setText] = useState("");
  const [allowed, setAllowed] = useState(false);
  const [tried, setTried] = useState(false);
  const [sentHost, setSentHost] = useState("");

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  useEffect(() => {
    focusRef.current?.focus();
  }, [step]);

  const close = () => {
    if (locked) return;
    intent.current = "close";
    ref.current?.close();
  };
  const view = () => {
    intent.current = "view";
    ref.current?.close();
  };

  const titleId = `${id}-title`;
  const descId = `${id}-desc`;

  let title = "Import from your website";
  let desc = "Bring in your work from a site you already have. You review everything before it’s added.";
  let tone = "idle";
  let Mark = HiMiniGlobeAlt;
  if (step === "reading") {
    title = sentHost ? "Reading your website" : "Reading your text";
    desc = "Nothing is saved until you review it.";
    if (!sentHost) Mark = HiMiniDocumentText;
  } else if (step === "review" && result) {
    title = "Review what we found";
    desc = result.site ? `From ${result.site}.` : "From your pasted text.";
  } else if (step === "done") {
    title = "Import complete";
    desc = "Your content has been added.";
    tone = "done";
    Mark = HiMiniCheckCircle;
  }

  const stage = importer.progress?.stage;
  const reading = readingCopy(stage, sentHost, importer.progress?.pageCount ?? 0);

  // The one live status. Page counts update visibly but aren't announced, to keep it calm.
  let announce = "";
  if (step === "reading") announce = stage === "organizing" ? `${reading.lead}. ${reading.sub}` : reading.lead;
  if (step === "review" && result) announce = `Found ${result.sections.length} sections. Review them before adding.`;
  if (step === "done") announce = "Import complete.";

  return (
    <dialog
      ref={ref}
      className="pf-imp"
      data-step={step}
      aria-labelledby={titleId}
      aria-describedby={descId}
      data-busy={locked || undefined}
      onCancel={(e) => {
        if (step === "reading") {
          e.preventDefault();
          importer.cancel();
        } else if (locked) {
          e.preventDefault();
        }
      }}
      onClose={() => {
        importer.reset();
        if (intent.current === "view") onViewPortfolio();
        else onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="pf-imp-panel" data-step={step}>
        <header className="pf-imp-head">
          <span className="pf-imp-mark" data-tone={tone}>
            <Mark aria-hidden="true" />
          </span>
          <div className="pf-imp-head-copy">
            <h2
              className="pf-imp-title"
              id={titleId}
              tabIndex={-1}
              ref={step === "review" ? focusRef : undefined}
            >
              {title}
            </h2>
            {/* Review: the source sits under the title, with the page paths one click away. */}
            {step === "review" && result?.pages?.length > 0 ? (
              <details className="pf-imp-pages">
                <summary id={descId}>
                  <HiMiniChevronDown aria-hidden="true" className="pf-imp-pages-chev" />
                  From {plural(result.pages.length, "page", "pages")} on {result.site || "your site"}
                </summary>
                <ul aria-label="Pages read">
                  {result.pages.map((page) => (
                    <li key={page} title={page}>
                      {pathOf(page)}
                    </li>
                  ))}
                </ul>
              </details>
            ) : (
              <p className="pf-imp-desc" id={descId}>
                {desc}
              </p>
            )}
          </div>
          <button type="button" className="pf-imp-x" onClick={close} disabled={locked} aria-label="Close">
            <HiMiniXMark aria-hidden="true" />
          </button>
        </header>

        {step === "source" && (
          <SourceStep
            id={id}
            importer={importer}
            focusRef={focusRef}
            tab={tab}
            setTab={setTab}
            url={url}
            setUrl={setUrl}
            text={text}
            setText={setText}
            allowed={allowed}
            setAllowed={setAllowed}
            tried={tried}
            setTried={setTried}
            onSend={(host) => setSentHost(host)}
            onCancel={close}
          />
        )}

        {step === "reading" && (
          <div className="pf-imp-step">
            <div className="pf-imp-body pf-imp-reading" data-stage={stage || undefined}>
              <ImportLoader
                kind={sentHost ? "url" : "text"}
                stage={stage}
                pages={importer.progress?.pageCount ?? 0}
              />
              <div className="pf-imp-reading-text">
                <p className="pf-imp-reading-lead">{reading.lead}</p>
                {reading.sub && <p className="pf-imp-reading-sub">{reading.sub}</p>}
              </div>
            </div>
            <div className="pf-imp-foot">
              <button type="button" className="ws-btn pf-imp-cancel" onClick={() => importer.cancel()} ref={focusRef}>
                Cancel
              </button>
            </div>
          </div>
        )}

        {step === "review" && result && (
          <ReviewStep
            id={id}
            importer={importer}
            result={result}
            dirty={dirty}
            onBack={() => importer.back()}
          />
        )}

        {step === "done" && (
          <DoneStep
            done={done || { portfolio: "", resume: false }}
            dirty={dirty}
            focusRef={focusRef}
            onView={view}
            onClose={close}
          />
        )}

        <p className="sr-only" role="status" aria-live="polite">
          {announce}
        </p>
      </div>
    </dialog>
  );
}

function Problem({ id, text, children, boxRef }) {
  return (
    <div className="pf-imp-problem" id={id} role="alert" ref={boxRef}>
      <HiMiniExclamationTriangle aria-hidden="true" />
      <div className="pf-imp-problem-copy">
        <p>{text}</p>
        {children}
      </div>
    </div>
  );
}

/* ───────── Step 1: source ───────── */

function SourceStep({
  id,
  importer,
  focusRef,
  tab,
  setTab,
  url,
  setUrl,
  text,
  setText,
  allowed,
  setAllowed,
  tried,
  setTried,
  onSend,
  onCancel,
}) {
  const tabRefs = useRef({});
  const fieldRef = useRef(null);
  const permRef = useRef(null);
  const isUrl = tab === "url";
  const fieldError = tried ? (isUrl ? urlError(url) : textError(text)) : "";
  const permError = tried && !allowed ? "Confirm this is your website, or that you have permission to use it." : "";
  const index = TABS.findIndex((t) => t.id === tab);

  const fieldId = `${id}-field`;
  const hintId = `${id}-field-hint`;
  const errorId = `${id}-field-error`;
  const permErrorId = `${id}-perm-error`;
  const problemId = `${id}-problem`;
  const privacyId = `${id}-privacy`;

  const setField = (node) => {
    fieldRef.current = node;
    focusRef.current = node;
  };

  const pickTab = (next, focus = false) => {
    setTab(next);
    setTried(false);
    if (focus) tabRefs.current[next]?.focus();
  };

  const onTabKey = (e) => {
    const keys = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: TABS.length - 1 };
    if (!(e.key in keys)) return;
    e.preventDefault();
    const next = TABS[(keys[e.key] + TABS.length) % TABS.length].id;
    pickTab(next, true);
  };

  const submit = (e) => {
    e.preventDefault();
    setTried(true);
    if (isUrl ? urlError(url) : textError(text)) {
      fieldRef.current?.focus();
      return;
    }
    if (!allowed) {
      permRef.current?.focus();
      return;
    }
    onSend(isUrl ? hostOf(url.trim()) : "");
    void importer.read(isUrl ? { url: url.trim() } : { text: text.trim() });
  };

  const switchToText = () => {
    pickTab("text");
    requestAnimationFrame(() => fieldRef.current?.focus());
  };

  const describedBy = [fieldError ? errorId : hintId, importer.error ? problemId : ""].filter(Boolean).join(" ");

  return (
    <form className="pf-imp-step" onSubmit={submit} noValidate>
      <div className="pf-imp-body">
        <div className="pf-imp-tabs" role="tablist" aria-label="Import from" style={{ "--pf-imp-i": index }}>
          {TABS.map((t) => {
            const Icon = t.icon;
            const selected = t.id === tab;
            return (
              <button
                key={t.id}
                ref={(node) => {
                  tabRefs.current[t.id] = node;
                }}
                type="button"
                role="tab"
                id={`${id}-tab-${t.id}`}
                className="pf-imp-tab"
                aria-selected={selected}
                aria-controls={`${id}-panel`}
                tabIndex={selected ? 0 : -1}
                onClick={() => pickTab(t.id)}
                onKeyDown={onTabKey}
              >
                <Icon aria-hidden="true" />
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="pf-imp-tabpanel" role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${tab}`}>
          <div className="pf-imp-field">
            <label className="pf-imp-label" htmlFor={fieldId}>
              {isUrl ? "Website address" : "Text from your website"}
            </label>
            {isUrl ? (
              <input
                key="url"
                ref={setField}
                id={fieldId}
                className="pf-imp-input"
                type="url"
                inputMode="url"
                autoComplete="url"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="yourname.com"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                aria-invalid={Boolean(fieldError) || undefined}
                aria-describedby={describedBy}
              />
            ) : (
              <textarea
                key="text"
                ref={setField}
                id={fieldId}
                className="pf-imp-input pf-imp-textarea"
                rows={7}
                placeholder="Copy the text from your home, about and projects pages, then paste it here."
                value={text}
                onChange={(e) => setText(e.target.value)}
                aria-invalid={Boolean(fieldError) || undefined}
                aria-describedby={describedBy}
              />
            )}
            {fieldError ? (
              <p className="pf-imp-error" id={errorId}>
                {fieldError}
              </p>
            ) : (
              <p className="pf-imp-hint" id={hintId}>
                {isUrl ? (
                  "Your homepage works best. A few linked pages on the same site may be read too."
                ) : (
                  <>
                    <span>At least {TEXT_MIN} characters.</span>
                    <span className="pf-imp-count-text" data-over={text.length > TEXT_MAX || undefined}>
                      {fmt(text.length)} / {fmt(TEXT_MAX)}
                    </span>
                  </>
                )}
              </p>
            )}
          </div>
        </div>

        <div className="pf-imp-consent" data-invalid={permError ? true : undefined}>
          <input
            ref={permRef}
            id={`${id}-perm`}
            className="pf-imp-check"
            type="checkbox"
            checked={allowed}
            onChange={(e) => setAllowed(e.target.checked)}
            aria-invalid={Boolean(permError) || undefined}
            aria-describedby={permError ? permErrorId : undefined}
            required
          />
          <label htmlFor={`${id}-perm`}>This is my website, or I have permission to use its content.</label>
        </div>
        {permError && (
          <p className="pf-imp-error pf-imp-error-tight" id={permErrorId}>
            {permError}
          </p>
        )}

        {importer.error && (
          <Problem id={problemId} text={importer.error}>
            {importer.suggestText && isUrl && (
              <button type="button" className="pf-imp-textlink" onClick={switchToText}>
                Paste text instead
              </button>
            )}
          </Problem>
        )}

        <p className="pf-imp-privacy" id={privacyId}>
          <HiMiniLockClosed aria-hidden="true" />
          <span>
            The page text is read by Exa and organised by AI. Nothing is saved until you confirm.
          </span>
        </p>
      </div>

      <div className="pf-imp-foot">
        <button type="button" className="ws-btn ws-ghost" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="ws-btn ws-primary pf-imp-submit" aria-describedby={privacyId}>
          {isUrl ? <HiMiniGlobeAlt aria-hidden="true" /> : <HiMiniDocumentText aria-hidden="true" />}
          {isUrl ? "Read website" : "Read text"}
        </button>
      </div>
    </form>
  );
}

/* ───────── Step 3: review ───────── */

const TARGET_NAME = { portfolio: "Portfolio", resume: "Résumé" };
const TARGET_IN = { portfolio: "in portfolio", resume: "in résumé" };

const without = (set, value) => {
  const next = new Set(set);
  next.delete(value);
  return next;
};
const withValue = (set, value) => new Set(set).add(value);

/** Visibility switch. The column header names the target, so the switch itself carries only state. */
function VisToggle({ target, on, mixed, locked, disabled, label, describedBy, onClick, small }) {
  const pressed = mixed ? "mixed" : on;
  let Icon = on ? HiMiniEye : HiMiniEyeSlash;
  if (mixed) Icon = HiMiniMinus;
  if (locked) Icon = HiMiniLockClosed;
  return (
    <button
      type="button"
      className={`pf-imp-vis${small ? " pf-imp-vis--sec" : ""}`}
      data-target={target}
      data-locked={locked || undefined}
      aria-pressed={pressed}
      aria-label={label}
      aria-describedby={describedBy}
      title={locked ? "Always shown here" : undefined}
      disabled={locked || disabled}
      onClick={onClick}
    >
      <span className="pf-imp-vis-track" aria-hidden="true">
        <span className="pf-imp-vis-knob">
          <Icon />
        </span>
      </span>
    </button>
  );
}

/** Long descriptions start as two lines with an optional expansion. */
function ItemText({ id, text }) {
  const [open, setOpen] = useState(false);
  const long = text.length > 180 || text.split("\n").length > 3;
  return (
    <>
      <p className="pf-imp-detail-text" id={id} data-clamp={(long && !open) || undefined}>
        {text}
      </p>
      {long && (
        <button
          type="button"
          className="pf-imp-more"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? "Show less" : "Show more"}
        </button>
      )}
    </>
  );
}

function ReviewStep({ id, importer, result, dirty, onBack }) {
  const { hasPortfolio, hasResume, applying } = importer;
  const sections = result.sections || [];
  const formRef = useRef(null);
  const nameRef = useRef(null);
  const targetRef = useRef(null);
  const problemRef = useRef(null);

  const [toPortfolio, setToPortfolio] = useState(true);
  const [toResume, setToResume] = useState(!hasResume);
  const [name, setName] = useState("");
  const [tried, setTried] = useState(false);
  const [openKeys, setOpenKeys] = useState(() => new Set());
  const [removed, setRemoved] = useState(() => new Set());
  // Item images: removed by the user, or failed to load (treated as no image).
  const [imgRemoved, setImgRemoved] = useState(() => new Set());
  const [imgFailed, setImgFailed] = useState(() => new Set());
  // Ids hidden per target. Existing hidden copies and one-of-a-kind replacements start hidden.
  const [hidden, setHiddenIds] = useState(() => ({
    portfolio: new Set(importer.portfolioHidden || []),
    resume: new Set([...importer.resumeHidden, ...importer.resumeReplaces]),
  }));

  // If the résumé changed in another tab, earlier consent no longer applies: replacements and hidden résumé items
  // switch off again. Layout effect, so the reset lands before the user can see or submit the old choices.
  const { resumeHidden, resumeReplaces, resumeRevision } = importer;
  const startedOff = useRef({ resumeHidden, resumeReplaces, resumeRevision });
  useLayoutEffect(() => {
    const before = startedOff.current;
    if (
      before.resumeRevision === resumeRevision &&
      before.resumeHidden === resumeHidden &&
      before.resumeReplaces === resumeReplaces
    ) {
      return;
    }
    startedOff.current = { resumeHidden, resumeReplaces, resumeRevision };
    // A new conflict: every current replacement (even one agreed to before) and hidden item goes back off.
    // Otherwise only newly hidden or replacing items do; compared separately, since agreeing to show a hidden
    // item isn't agreeing to replace a different one.
    const off =
      before.resumeRevision !== resumeRevision
        ? [...resumeHidden, ...resumeReplaces]
        : [
            ...resumeHidden.filter((itemId) => !before.resumeHidden.includes(itemId)),
            ...resumeReplaces.filter((itemId) => !before.resumeReplaces.includes(itemId)),
          ];
    if (off.length) setHiddenIds((prev) => ({ ...prev, resume: new Set([...prev.resume, ...off]) }));
  }, [resumeHidden, resumeReplaces, resumeRevision]);

  const matches = {
    portfolio: new Set(importer.portfolioMatches || []),
    resume: new Set(importer.resumeMatches || []),
  };
  const replaces = new Set(importer.resumeReplaces || []);

  // Résumé already saved and the portfolio step failed: the retry is portfolio-only.
  const retry = Boolean(importer.resumeSaved);
  const portfolioOn = retry || toPortfolio;
  const resumeOn = !retry && toResume;
  const targets = [portfolioOn && "portfolio", resumeOn && "resume"].filter(Boolean);

  const allItems = sections.flatMap((s) => s.items || []);
  const hasMatch = (item, t) => matches[t].has(item.id) || (t === "resume" && replaces.has(item.id));
  // The name has nothing to fall back on without a match, so it's always shown there.
  const locked = (item, t) => Boolean(item.required) && !hasMatch(item, t);
  const isOn = (item, t) => locked(item, t) || !hidden[t].has(item.id);
  const canTrash = (item) => !item.required || targets.every((t) => !item[t] || hasMatch(item, t));

  const keepsOwnImage = (item) => (importer.portfolioImages || []).includes(item.id);
  // Whether this item's image would be copied into the portfolio.
  const imageGoesIn = (item) =>
    Boolean(item.image) &&
    portfolioOn &&
    item.portfolio &&
    !removed.has(item.id) &&
    !imgRemoved.has(item.id) &&
    !imgFailed.has(item.id) &&
    !keepsOwnImage(item) &&
    !(hasMatch(item, "portfolio") && !isOn(item, "portfolio"));
  const imagesIn = allItems.filter(imageGoesIn).length;

  // Plain, explicit state per cell. Replacing only happens for a different degree; it's named where it happens.
  const noun = (section) => (section === "education" ? "degree" : "entry");
  const replacing = (item) => resumeOn && Boolean(item.resume) && replaces.has(item.id);
  const statusOf = (item, t, section) => {
    if (locked(item, t)) return { label: "Always visible", tone: "on" };
    const match = hasMatch(item, t);
    if (t === "resume" && replacing(item)) {
      return isOn(item, t)
        ? { label: `Replace ${noun(section)}`, tone: "replace" }
        : { label: `Keep current ${noun(section)}`, tone: "off" };
    }
    if (isOn(item, t)) return match ? { label: "Update existing", tone: "update" } : { label: "Visible", tone: "on" };
    return match ? { label: "Keep existing", tone: "off" } : { label: "Hidden", tone: "off" };
  };

  const setVisible = (t, ids, on) =>
    setHiddenIds((prev) => {
      const next = new Set(prev[t]);
      for (const itemId of ids) {
        if (on) next.delete(itemId);
        else next.add(itemId);
      }
      return { ...prev, [t]: next };
    });

  const focusLater = (key) =>
    requestAnimationFrame(() =>
      formRef.current?.querySelector(`[data-imp="${CSS.escape(key)}"]`)?.focus()
    );
  const remove = (item) => {
    setRemoved((prev) => withValue(prev, item.id));
    focusLater(`undo-${item.id}`);
  };
  const undo = (item) => {
    setRemoved((prev) => without(prev, item.id));
    focusLater(`trash-${item.id}`);
  };

  const needName = !result.name?.trim();
  const noTarget = targets.length === 0;
  const emptyTargets = targets.filter((t) => {
    const applicable = allItems.filter((item) => item[t]);
    return applicable.length > 0 ? applicable.every((item) => removed.has(item.id)) : t === "portfolio";
  });
  const targetError = noTarget
    ? "Choose at least one place to add this."
    : emptyTargets.length
      ? emptyTargets
          .map((t) =>
            allItems.some((item) => item[t])
              ? `Every item for your ${t === "resume" ? "résumé" : "portfolio"} is removed. Undo a removal, or clear ${TARGET_NAME[t]}.`
              : `Nothing found here can go to your portfolio. Clear Portfolio to continue.`
          )
          .join(" ")
      : "";
  const nameError = tried && needName && !name.trim() ? "Enter your name." : "";

  useEffect(() => {
    if (!importer.error) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    problemRef.current?.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
  }, [importer.error]);

  const submit = async (e) => {
    e.preventDefault();
    if (applying) return;
    setTried(true);
    if (targetError || !sections.length) return targetRef.current?.focus();
    if (needName && !name.trim()) return nameRef.current?.focus();
    const hiddenFor = (t) =>
      targets.includes(t)
        ? allItems.filter((item) => item[t] && !removed.has(item.id) && !isOn(item, t)).map((item) => item.id)
        : [];
    await importer.apply({
      portfolio: portfolioOn,
      resume: resumeOn,
      hiddenInPortfolio: hiddenFor("portfolio"),
      hiddenInResume: hiddenFor("resume"),
      removed: [...removed],
      removedImages: allItems
        .filter((item) => item.image && (imgRemoved.has(item.id) || imgFailed.has(item.id)))
        .map((item) => item.id),
      name: (result.name || name).trim(),
    });
  };

  const missing = result.missingLinks || [];

  let action = "Add to both";
  if (portfolioOn && !resumeOn) action = hasPortfolio ? "Add to portfolio" : "Create portfolio draft";
  if (!portfolioOn && resumeOn) action = hasResume ? "Add to résumé" : "Create résumé";
  if (retry) action = "Retry portfolio";

  const saving = applying ? savingCopy(importer) : "";

  const problemId = `${id}-apply-problem`;
  const targetErrId = `${id}-target-error`;
  const nameErrId = `${id}-name-error`;
  const explainId = `${id}-explain`;

  return (
    <form ref={formRef} className="pf-imp-step" onSubmit={submit} noValidate data-busy={applying || undefined}>
      <div className="pf-imp-body">
        {needName && (
          <div className="pf-imp-field">
            <label className="pf-imp-label" htmlFor={`${id}-name`}>
              Your name <span className="pf-imp-req">(required)</span>
            </label>
            <input
              ref={nameRef}
              id={`${id}-name`}
              className="pf-imp-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              maxLength={120}
              disabled={applying}
              required
              aria-invalid={Boolean(nameError) || undefined}
              aria-describedby={nameError ? nameErrId : undefined}
            />
            {nameError ? (
              <p className="pf-imp-error" id={nameErrId}>
                {nameError}
              </p>
            ) : (
              <p className="pf-imp-hint">We couldn’t find it on the site.</p>
            )}
          </div>
        )}

        <fieldset className="pf-imp-group" aria-describedby={targetError ? targetErrId : undefined}>
          <legend className="pf-imp-legend">Add to</legend>
          <div className="pf-imp-targets">
            <label className="pf-imp-target">
              <input
                ref={targetRef}
                type="checkbox"
                className="pf-imp-check"
                checked={portfolioOn}
                onChange={(e) => setToPortfolio(e.target.checked)}
                disabled={retry || applying}
              />
              <span className="pf-imp-target-copy">
                <span className="pf-imp-target-title">Portfolio</span>
                <span className="pf-imp-target-desc">
                  {hasPortfolio ? "As unsaved edits" : "New private draft"}
                </span>
              </span>
            </label>
            <label className="pf-imp-target">
              <input
                type="checkbox"
                className="pf-imp-check"
                checked={retry || toResume}
                onChange={(e) => setToResume(e.target.checked)}
                disabled={retry || applying}
              />
              <span className="pf-imp-target-copy">
                <span className="pf-imp-target-title">Résumé</span>
                <span className="pf-imp-target-desc">
                  {retry ? "Already saved" : hasResume ? "Saves right away" : "Creates your résumé"}
                </span>
              </span>
            </label>
          </div>
          {targetError && (
            <p className="pf-imp-error" id={targetErrId}>
              {targetError}
            </p>
          )}
        </fieldset>

        <section className="pf-imp-group" aria-labelledby={`${id}-found-title`} aria-describedby={explainId}>
          <h3 className="pf-imp-legend" id={`${id}-found-title`}>
            What we found
            <span className="pf-imp-legend-meta">
              {allItems.length - removed.size} {allItems.length - removed.size === 1 ? "item" : "items"}
            </span>
          </h3>
          <p className="pf-imp-explain" id={explainId}>
            Hidden items are saved but not shown.
          </p>
          {sections.length ? (
            <div className="pf-imp-table" data-cols={targets.length}>
              {targets.length > 0 && (
                <div className="pf-imp-colhead pf-imp-row" aria-hidden="true">
                  <span className="pf-imp-colhead-item">Detail</span>
                  {targets.map((t, i) => (
                    <span key={t} className="pf-imp-colhead-t" style={{ gridColumn: i + 2 }}>
                      <HiMiniEye />
                      {TARGET_NAME[t]}
                    </span>
                  ))}
                </div>
              )}
              <ul className="pf-imp-sections">
                {sections.map((s) => {
                  const items = s.items || [];
                  const open = openKeys.has(s.key);
                  const listId = `${id}-sec-${s.key}`;
                  const live = items.filter((item) => !removed.has(item.id));
                  const removedCount = items.length - live.length;
                  const bulks = targets.map((t) => {
                    // Bulk "show" leaves one-of-a-kind replacements alone; they're chosen one by one.
                    const pool = live.filter((item) => item[t] && !locked(item, t));
                    const bulk = t === "resume" ? pool.filter((item) => !replaces.has(item.id)) : pool;
                    const shown = bulk.filter((item) => isOn(item, t)).length;
                    return { t, pool, bulk, shown, all: bulk.length > 0 && shown === bulk.length };
                  });
                  const hasBulk = bulks.some((b) => b.bulk.length > 0);
                  return (
                    <li key={s.key} className="pf-imp-sec" data-open={open || undefined}>
                      <div className="pf-imp-sec-head pf-imp-row">
                        <button
                          type="button"
                          className="pf-imp-sec-toggle"
                          aria-expanded={open}
                          aria-controls={listId}
                          onClick={() =>
                            setOpenKeys((prev) => (prev.has(s.key) ? without(prev, s.key) : withValue(prev, s.key)))
                          }
                        >
                          <HiMiniChevronDown aria-hidden="true" className="pf-imp-sec-chev" />
                          <span className="pf-imp-sec-label">{s.label}</span>
                          <span className="pf-imp-count">
                            {items.length}
                            <span className="sr-only"> {items.length === 1 ? "item" : "items"}</span>
                          </span>
                          {removedCount > 0 && <span className="pf-imp-sec-note">{removedCount} removed</span>}
                          {live.some(replacing) && (
                            <span className="pf-imp-sec-note" data-tone="replace">
                              Different {noun(s.key)} on résumé
                            </span>
                          )}
                        </button>
                        {hasBulk && (
                          <span className="pf-imp-sec-cap" aria-hidden="true">
                            All in section
                          </span>
                        )}
                        {bulks.map(({ t, pool, bulk, shown, all }, i) =>
                          bulk.length ? (
                            <span key={t} className="pf-imp-sec-vis" style={{ gridColumn: i + 2 }}>
                              <VisToggle
                                small
                                target={t}
                                on={all}
                                mixed={shown > 0 && !all}
                                disabled={applying}
                                label={`Show all ${s.label} ${TARGET_IN[t]}`}
                                onClick={() =>
                                  all
                                    ? setVisible(t, pool.map((item) => item.id), false)
                                    : setVisible(t, bulk.map((item) => item.id), true)
                                }
                              />
                            </span>
                          ) : null
                        )}
                      </div>

                      <ul className="pf-imp-items" id={listId} hidden={!open}>
                        {items.map((item, index) => {
                          const title = item.title?.trim() || s.label;
                          const meta = (item.meta || []).filter(Boolean);
                          const rowId = `${listId}-${index}`;
                          if (removed.has(item.id)) {
                            return (
                              <li key={item.id} className="pf-imp-item" data-removed>
                                <div className="pf-imp-removed">
                                  <p className="pf-imp-item-title">
                                    <s>{title}</s>
                                  </p>
                                  <p className="pf-imp-removed-note">Removed. Won’t be saved.</p>
                                </div>
                                <button
                                  type="button"
                                  className="pf-imp-undo"
                                  data-imp={`undo-${item.id}`}
                                  onClick={() => undo(item)}
                                  disabled={applying}
                                  aria-label={`Undo removing ${title}`}
                                >
                                  <HiMiniArrowUturnLeft aria-hidden="true" />
                                  Undo
                                </button>
                              </li>
                            );
                          }
                          const here = targets.filter((t) => item[t]);
                          return (
                            <li key={item.id} className="pf-imp-item pf-imp-row">
                              <div className="pf-imp-item-main">
                                <p className="pf-imp-item-title">{title}</p>
                                {meta.length > 0 && (
                                  <p className="pf-imp-detail-meta">
                                    {meta.map((bit, m) => (
                                      <span key={m}>{bit}</span>
                                    ))}
                                  </p>
                                )}
                                {item.text && <ItemText id={`${rowId}-text`} text={item.text} />}
                                {replacing(item) && (
                                  <p className="pf-imp-replace" id={`${rowId}-replace`} data-on={isOn(item, "resume") || undefined}>
                                    <HiMiniExclamationTriangle aria-hidden="true" />
                                    <span>
                                      {isOn(item, "resume")
                                        ? `This will replace the ${noun(s.key)} on your résumé.`
                                        : `Your résumé has a different ${noun(s.key)}. It stays unless you switch Résumé on here.`}
                                    </span>
                                  </p>
                                )}
                                {!here.length && (
                                  <p className="pf-imp-vis-state pf-imp-only">
                                    {retry ? "Already saved to your résumé." : "Résumé only. Select Résumé above to include it."}
                                  </p>
                                )}
                                {item.image && portfolioOn && item.portfolio && !imgFailed.has(item.id) && (
                                  keepsOwnImage(item) ? (
                                    <p className="pf-imp-img-note">Keeps your current image</p>
                                  ) : hasMatch(item, "portfolio") && !isOn(item, "portfolio") ? null : (
                                    <div
                                      className="pf-imp-img"
                                      data-kind={s.key === "projects" ? "cover" : "document"}
                                      data-off={imgRemoved.has(item.id) || undefined}
                                    >
                                      <span className="pf-imp-img-box">
                                        <img
                                          src={item.image}
                                          alt=""
                                          loading="lazy"
                                          decoding="async"
                                          referrerPolicy="no-referrer"
                                          onError={() => setImgFailed((prev) => withValue(prev, item.id))}
                                        />
                                      </span>
                                      <span className="pf-imp-img-copy">
                                        <span className="pf-imp-img-state">
                                          {imgRemoved.has(item.id) ? "Image left out" : "Image included"}
                                        </span>
                                        <button
                                          type="button"
                                          className="pf-imp-img-btn"
                                          disabled={applying}
                                          aria-label={`${imgRemoved.has(item.id) ? "Keep" : "Remove"} image for ${title}`}
                                          onClick={() =>
                                            setImgRemoved((prev) =>
                                              prev.has(item.id) ? without(prev, item.id) : withValue(prev, item.id)
                                            )
                                          }
                                        >
                                          {imgRemoved.has(item.id) ? "Keep image" : "Remove image"}
                                        </button>
                                      </span>
                                    </div>
                                  )
                                )}
                              </div>
                              {targets.map((t, i) => {
                                if (!item[t]) {
                                  return (
                                    <span key={t} className="pf-imp-na" style={{ gridColumn: i + 2 }}>
                                      <span aria-hidden="true">–</span>
                                      <span className="sr-only">Not used in your {t === "resume" ? "résumé" : "portfolio"}</span>
                                    </span>
                                  );
                                }
                                const status = statusOf(item, t, s.key);
                                const statusId = `${rowId}-${t}`;
                                return (
                                  <span key={t} className="pf-imp-vis-cell" style={{ gridColumn: i + 2 }}>
                                    <VisToggle
                                      target={t}
                                      on={isOn(item, t)}
                                      locked={locked(item, t)}
                                      disabled={applying}
                                      label={`Show ${title} ${TARGET_IN[t]}`}
                                      describedBy={
                                        t === "resume" && replacing(item) ? `${statusId} ${rowId}-replace` : statusId
                                      }
                                      onClick={() => setVisible(t, [item.id], !isOn(item, t))}
                                    />
                                    <span className="pf-imp-vis-state" id={statusId} data-tone={status.tone}>
                                      {status.label}
                                    </span>
                                  </span>
                                );
                              })}
                              {here.length > 0 && canTrash(item) && (
                                <button
                                  type="button"
                                  className="pf-imp-trash"
                                  data-imp={`trash-${item.id}`}
                                  onClick={() => remove(item)}
                                  disabled={applying}
                                  aria-label={`Remove ${title}`}
                                  title="Remove"
                                >
                                  <HiMiniTrash aria-hidden="true" />
                                </button>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            <p className="pf-imp-empty">
              We didn’t find portfolio content here. Go back to try another page, or paste the text instead.
            </p>
          )}
        </section>

        {missing.length > 0 && (
          <p className="pf-imp-note">
            <HiMiniInformationCircle aria-hidden="true" />
            <span>
              We couldn’t find: {missing.join(", ")}. You can add {missing.length === 1 ? "it" : "them"} in the editor.
            </span>
          </p>
        )}

        <p className="pf-imp-ai">
          {retry && "Your résumé is already saved, so this retries the portfolio only. "}
          Your other details stay as they are and nothing is published.
          {imagesIn > 0 && " Images you keep are copied to ResuMate."}
          {dirty && portfolioOn && hasPortfolio && " Your unsaved edits are kept."} AI can make mistakes, so check the
          details.
        </p>

        {/* Last in the body, right above the actions, and scrolled into view when it appears. */}
        {importer.error && <Problem id={problemId} text={importer.error} boxRef={problemRef} />}
      </div>

      <div className="pf-imp-foot">
        {/* Always mounted so screen readers announce each stage; the visible copy lives in the button. */}
        <p className="pf-imp-foot-status sr-only" role="status" aria-atomic="true">
          {saving}
        </p>
        <button type="button" className="ws-btn ws-ghost pf-imp-back" onClick={onBack} disabled={applying}>
          <HiMiniArrowLeft aria-hidden="true" />
          Back
        </button>
        <span className="pf-imp-spacer" />
        <button
          type="submit"
          className="ws-btn ws-primary pf-imp-submit pf-imp-apply"
          aria-disabled={applying || undefined}
          aria-describedby={importer.error ? problemId : undefined}
        >
          {applying && <span className="pf-imp-spin" aria-hidden="true" />}
          {saving || action}
        </button>
      </div>
    </form>
  );
}

/* ───────── Step 4: done ───────── */

function DoneStep({ done, dirty, focusRef, onView, onClose }) {
  const edited = done.portfolio === "edited";
  const created = done.portfolio === "created";
  // Leaving with unsaved portfolio edits would skip the unsaved-changes guard, so no résumé link then.
  const resumeOnly = !done.portfolio && done.resume && !dirty;

  return (
    <div className="pf-imp-step">
      <div className="pf-imp-body">
        <ul className="pf-imp-results">
          {edited && (
            <li className="pf-imp-result">
              <HiMiniCheckCircle aria-hidden="true" />
              <span>
                <strong>Portfolio updated.</strong> Review the changes in the preview, then save.
              </span>
            </li>
          )}
          {created && (
            <li className="pf-imp-result">
              <HiMiniCheckCircle aria-hidden="true" />
              <span>
                <strong>Portfolio created.</strong> Your private draft is ready.
              </span>
            </li>
          )}
          {done.resume && (
            <li className="pf-imp-result">
              <HiMiniCheckCircle aria-hidden="true" />
              <span>
                <strong>Your résumé was saved.</strong>
                {created && (
                  <>
                    {" "}
                    <Link to="/resume" className="pf-imp-textlink" onClick={onClose}>
                      Open résumé
                    </Link>
                  </>
                )}
              </span>
            </li>
          )}
        </ul>
        {done.imagesFailed > 0 && (
          <p className="pf-imp-note">
            <HiMiniInformationCircle aria-hidden="true" />
            <span>
              {done.imagesFailed === 1 ? "1 image couldn’t be copied." : `${done.imagesFailed} images couldn’t be copied.`} You can
              upload {done.imagesFailed === 1 ? "it" : "them"} in the editor.
            </span>
          </p>
        )}
        {edited && <p className="pf-imp-ai">Nothing is published until you save and publish.</p>}
      </div>
      <div className="pf-imp-foot">
        <button
          type="button"
          className="ws-btn ws-ghost"
          onClick={onClose}
          ref={!done.portfolio && !resumeOnly ? focusRef : undefined}
        >
          Close
        </button>
        {done.portfolio ? (
          <button type="button" className="ws-btn ws-primary pf-imp-view" onClick={onView} ref={focusRef}>
            {edited ? "View changes" : "View portfolio"}
          </button>
        ) : (
          resumeOnly && (
            <Link to="/resume" className="ws-btn ws-primary pf-imp-view" onClick={onClose} ref={focusRef}>
              Open résumé
            </Link>
          )
        )}
      </div>
    </div>
  );
}
