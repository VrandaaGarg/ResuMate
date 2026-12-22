// src/Components/Portfolio/PublishDialog.jsx
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import {
  HiMiniArrowPath,
  HiMiniArrowTopRightOnSquare,
  HiMiniCheck,
  HiMiniCheckCircle,
  HiMiniClipboardDocument,
  HiMiniExclamationTriangle,
  HiMiniEye,
  HiMiniGlobeAlt,
  HiMiniXMark,
} from "react-icons/hi2";
import { normalizeSlug, validSlug } from "../../utils/portfolioDesign";
import "./PublishDialog.css";

const SLUG_RULE = "3–30 lowercase letters, numbers or single hyphens.";

const publicUrl = (slug) => `${window.location.origin}/u/${slug}`;

// "Ana María O’Neil" → "ana-maria-oneil"; empty when no valid username can be derived.
function suggestSlug(name) {
  const slug = String(name || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+/, "")
    .slice(0, 30)
    .replace(/-+$/, "");
  return validSlug(slug) ? slug : "";
}

// Accepts a pasted link or a stray slash: "https://host/u/ana-maria/" → "ana-maria".
const slugInput = (value) =>
  normalizeSlug(value).replace(/^.*\/u\//, "").replace(/[?#].*$/, "").replace(/\//g, "");

function slugError(slug) {
  if (!slug) return "Choose a username for your link.";
  if (slug.length < 3) return "Use at least 3 characters.";
  if (slug.length > 30) return "Use 30 characters or fewer.";
  if (/^-|-$/.test(slug)) return "Start and end with a letter or number.";
  if (slug.includes("--")) return "Use single hyphens only.";
  return `Use ${SLUG_RULE.charAt(0).toLowerCase()}${SLUG_RULE.slice(1)}`;
}

/** Native modal for first publish, updates, link sharing and unpublishing. Mounted only while open. */
export default function PublishDialog({ draft, name, dirty, busy, problem, clearProblem, onPublish, onUnpublish, onClose }) {
  const ref = useRef(null);
  const inputRef = useRef(null);
  const focusRef = useRef(null);
  const id = useId();
  const publication = draft?.publication ?? null;
  const live = Boolean(publication);
  const stale = live && (dirty || publication.revision !== draft.revision);

  const [slug, setSlug] = useState(() => publication?.slug || suggestSlug(name));
  const [touched, setTouched] = useState(false);
  const [step, setStep] = useState("main"); // main | confirm | done
  const [doneUrl, setDoneUrl] = useState("");
  const [doneKind, setDoneKind] = useState("publish");

  const locked = Boolean(busy);
  const valid = validSlug(slug);
  const showSlugError = touched && !valid && !live;

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  // Move focus to the most useful control whenever the dialog changes step.
  useEffect(() => {
    focusRef.current?.focus();
  }, [step]);

  const close = () => {
    if (locked) return;
    ref.current?.close();
  };

  const submitPublish = async (event) => {
    event.preventDefault();
    if (locked) return;
    const target = live ? publication.slug : slug;
    if (!live && !valid) {
      setTouched(true);
      inputRef.current?.focus();
      return;
    }
    const ok = await onPublish(target);
    if (ok) {
      setDoneKind(live ? "update" : "publish");
      setDoneUrl(publicUrl(target));
      setStep("done");
    }
  };

  const confirmUnpublish = async () => {
    if (locked) return;
    const ok = await onUnpublish();
    if (ok) {
      setSlug(publication?.slug || suggestSlug(name));
      setTouched(false);
      setStep("main");
    }
  };

  const titleId = `${id}-title`;
  const descId = `${id}-desc`;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const problemId = `${id}-problem`;

  let title = live ? "Manage publishing" : "Publish your portfolio";
  if (step === "confirm") title = "Unpublish your portfolio?";
  if (step === "done") title = doneKind === "update" ? "Live site updated" : "Your portfolio is live";

  return (
    <dialog
      ref={ref}
      className="pf-pub"
      aria-labelledby={titleId}
      aria-describedby={descId}
      aria-busy={locked || undefined}
      onCancel={(e) => {
        if (locked) e.preventDefault();
      }}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="pf-pub-panel" data-step={step}>
        <header className="pf-pub-head">
          <span className="pf-pub-mark" data-tone={step === "confirm" ? "danger" : live || step === "done" ? "live" : "idle"}>
            {step === "confirm" ? (
              <HiMiniExclamationTriangle aria-hidden="true" />
            ) : step === "done" ? (
              <HiMiniCheckCircle aria-hidden="true" />
            ) : (
              <HiMiniGlobeAlt aria-hidden="true" />
            )}
          </span>
          <div className="pf-pub-head-copy">
            <h2 className="pf-pub-title" id={titleId}>
              {title}
            </h2>
            <p className="pf-pub-desc" id={descId}>
              {step === "confirm"
                ? `${window.location.host}/u/${publication?.slug} stops working right away.`
                : step === "done"
                  ? "Anyone with this link can now see your portfolio."
                  : live
                    ? stale
                      ? "Your live site doesn’t include your latest changes yet."
                      : "Your live site matches your latest saved changes."
                    : "Choose a link, then make your portfolio public."}
            </p>
          </div>
          <button type="button" className="pf-pub-x" onClick={close} disabled={locked} aria-label="Close">
            <HiMiniXMark aria-hidden="true" />
          </button>
        </header>

        {step === "done" && (
          <div className="pf-pub-body">
            <LiveLink url={doneUrl} focusRef={focusRef} />
            <div className="pf-pub-foot">
              <button type="button" className="ws-btn ws-primary" onClick={close}>
                Done
              </button>
            </div>
          </div>
        )}

        {step === "confirm" && (
          <div className="pf-pub-body">
            <ul className="pf-pub-facts">
              <li>
                The username <strong>{publication?.slug}</strong> is released, so someone else can claim it.
              </li>
              <li>Your draft stays here and you can publish again any time.</li>
              {dirty && <li>Your unsaved edits are kept. Unpublishing doesn’t discard them.</li>}
            </ul>
            {problem && <Problem id={problemId} text={problem} />}
            <div className="pf-pub-foot">
              <button
                type="button"
                className="ws-btn ws-ghost"
                onClick={() => {
                  clearProblem();
                  setStep("main");
                }}
                disabled={locked}
                ref={focusRef}
              >
                Keep it live
              </button>
              <button
                type="button"
                className="ws-btn ws-danger"
                onClick={confirmUnpublish}
                disabled={locked}
                aria-describedby={problem ? problemId : undefined}
              >
                {busy === "unpublish" && <span className="pf-pub-spin" aria-hidden="true" />}
                {busy === "unpublish" ? "Unpublishing…" : "Unpublish"}
              </button>
            </div>
          </div>
        )}

        {step === "main" && (
          <form className="pf-pub-body" onSubmit={submitPublish} noValidate>
            {live && <LiveLink url={publicUrl(publication.slug)} />}

            <div className="pf-pub-field">
              <label className="pf-pub-label" htmlFor={`${id}-slug`}>
                Username
              </label>
              <div className="pf-pub-url" data-invalid={showSlugError || undefined} data-disabled={live || locked || undefined}>
                <span className="pf-pub-prefix" aria-hidden="true">
                  {/* The prefix truncates from the left (rtl); bdi keeps its slashes in reading order. */}
                  <bdi dir="ltr">{window.location.host}/u/</bdi>
                </span>
                <input
                  ref={(node) => {
                    inputRef.current = node;
                    if (!live) focusRef.current = node;
                  }}
                  id={`${id}-slug`}
                  className="pf-pub-input"
                  value={slug}
                  onChange={(e) => {
                    setSlug(slugInput(e.target.value));
                    if (problem) clearProblem();
                  }}
                  onBlur={() => setTouched(true)}
                  disabled={live || locked}
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  maxLength={200}
                  aria-invalid={showSlugError || undefined}
                  aria-describedby={`${showSlugError ? errorId : hintId}${problem ? ` ${problemId}` : ""}`}
                />
              </div>
              {showSlugError ? (
                <p className="pf-pub-error" id={errorId}>
                  {slugError(slug)}
                </p>
              ) : (
                <p className="pf-pub-hint" id={hintId}>
                  {live ? "Unpublish to change your username." : SLUG_RULE}
                </p>
              )}
            </div>

            {!live && (
              <div className="pf-pub-note">
                <HiMiniEye aria-hidden="true" />
                <p>
                  <strong>Everything visible in the preview becomes public,</strong> including your name, photo,
                  profile links, experience and projects. Nothing is shared until you publish.
                  {dirty && " Your unsaved edits are saved and published together."}
                </p>
              </div>
            )}
            {live && stale && dirty && (
              <p className="pf-pub-hint pf-pub-inline">Updating saves your unsaved edits and publishes them together.</p>
            )}

            {problem && <Problem id={problemId} text={problem} />}

            <div className="pf-pub-foot">
              {live && (
                <button
                  type="button"
                  className="ws-btn ws-ghost pf-pub-danger"
                  onClick={() => {
                    clearProblem();
                    setStep("confirm");
                  }}
                  disabled={locked}
                >
                  Unpublish…
                </button>
              )}
              <span className="pf-pub-spacer" />
              <button type="button" className="ws-btn ws-ghost" onClick={close} disabled={locked}>
                {live ? "Close" : "Cancel"}
              </button>
              {(!live || stale) && (
                <button
                  type="submit"
                  className="ws-btn ws-primary"
                  disabled={locked}
                  ref={live ? focusRef : undefined}
                >
                  {busy === "publish" || busy === "save" ? (
                    <span className="pf-pub-spin" aria-hidden="true" />
                  ) : live ? (
                    <HiMiniArrowPath aria-hidden="true" />
                  ) : (
                    <HiMiniGlobeAlt aria-hidden="true" />
                  )}
                  {busy === "publish" ? (live ? "Updating…" : "Publishing…") : live ? "Update live site" : "Publish"}
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </dialog>
  );
}

function Problem({ id, text }) {
  return (
    <p className="pf-pub-problem" id={id} role="alert">
      <HiMiniExclamationTriangle aria-hidden="true" />
      <span>{text}</span>
    </p>
  );
}

function LiveLink({ url, focusRef }) {
  const [copy, setCopy] = useState("idle"); // idle | copied | failed
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  const doCopy = async () => {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(url);
      setCopy("copied");
    } catch {
      setCopy("failed");
    }
    timer.current = setTimeout(() => setCopy("idle"), 2200);
  };

  return (
    <div className="pf-pub-live">
      <span className="pf-pub-live-dot" aria-hidden="true" />
      <a className="pf-pub-live-url" href={url} target="_blank" rel="noopener noreferrer" ref={focusRef}>
        {url.replace(/^https?:\/\//, "")}
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
      <div className="pf-pub-live-actions">
        <button type="button" className="pf-pub-chip" onClick={doCopy} data-state={copy}>
          {copy === "copied" ? <HiMiniCheck aria-hidden="true" /> : <HiMiniClipboardDocument aria-hidden="true" />}
          {copy === "copied" ? "Copied" : copy === "failed" ? "Copy failed" : "Copy"}
        </button>
        <a className="pf-pub-chip" href={url} target="_blank" rel="noopener noreferrer" aria-label="Open live site in a new tab">
          <HiMiniArrowTopRightOnSquare aria-hidden="true" />
          Open
        </a>
      </div>
      <span className="sr-only" role="status">
        {copy === "copied" ? "Link copied" : copy === "failed" ? "Couldn’t copy. Select the link and copy it." : ""}
      </span>
    </div>
  );
}
