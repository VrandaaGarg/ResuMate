import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { HiArrowPath, HiCheckCircle, HiCloudArrowUp, HiDocumentText, HiExclamationCircle, HiExclamationTriangle, HiXMark } from "react-icons/hi2";
import { useAuth } from "../Contexts/AuthContext";
import { useResumeData } from "../Contexts/ResumeDataContext";
import { atsScore } from "../utils/ai";
import showErrorToast from "../Components/showErrorToast";
import PageLoader from "../Components/Loaders/PageLoader";
import {
  BlockTitle,
  NumberedList,
  OkLine,
  ScoreSummary,
  SourceStrip,
  StatePanel,
  StatStrip,
} from "../Components/Assessment/AssessmentParts";
import {
  ATS_BANDS,
  ATS_SECTION_ORDER,
  asList,
  formatSectionName,
  ownsUpload,
  plural,
  readJson,
  scopedKey,
  toSource,
  writeJson,
} from "../Components/Assessment/assessmentUtils";

const CHECKS = [
  { title: "Parseability", text: "Standard headings, complete contact details, parseable dates and simple structure." },
  { title: "Content quality", text: "Action verbs, quantified outcomes and specific technologies in each role." },
  { title: "Keyword coverage", text: "Industry-standard skill names, grouped skills and skills shown in context." },
  { title: "Consistency", text: "Tense, date formats, capitalisation and duplicated content." },
];

// Known sections first in resume order, then anything else the result contains.
const buildSections = (feedback = {}) => {
  const keys = [...ATS_SECTION_ORDER, ...Object.keys(feedback).filter((k) => !ATS_SECTION_ORDER.includes(k))];
  return keys.map((key) => {
    const missing = asList(feedback[key]?.missing);
    const suggestions = asList(feedback[key]?.suggestions);
    return { key, label: formatSectionName(key), missing, suggestions, flagged: missing.length + suggestions.length > 0 };
  });
};

// Remount per account so one user's report never carries into another session.
export default function ATSCompatibilityChecker() {
  const { user } = useAuth();
  const uid = user?.uid ?? null;
  return <ATSChecker key={uid ?? "signed-out"} uid={uid} />;
}

function ATSChecker({ uid }) {
  const { resume } = useResumeData();
  const location = useLocation();
  const navigate = useNavigate();
  const resultKey = scopedKey("atsResult", uid);
  const sourceKey = scopedKey("atsSource", uid);

  const [atsResult, setAtsResult] = useState(() =>
    ownsUpload(location.state, uid) && location.state.atsResult ? location.state.atsResult : readJson(resultKey)
  );
  const [uploadedFile, setUploadedFile] = useState(() =>
    ownsUpload(location.state, uid) && location.state.atsResult
      ? toSource(location.state.uploadedFile)
      : toSource(readJson(sourceKey))
  );
  const [status, setStatus] = useState("idle"); // idle | loading | error

  // Consume an upload result once, then drop the router state so a refresh cannot replay it.
  useEffect(() => {
    const incoming = location.state;
    if (!incoming?.atsResult) return;
    if (ownsUpload(incoming, uid)) {
      setAtsResult(incoming.atsResult);
      setUploadedFile(toSource(incoming.uploadedFile));
      setStatus("idle");
    }
    navigate(location.pathname, { replace: true, state: null });
  }, [location.state, location.pathname, navigate, uid]);

  useEffect(() => {
    writeJson(resultKey, atsResult);
  }, [resultKey, atsResult]);

  useEffect(() => {
    writeJson(sourceKey, uploadedFile);
  }, [sourceKey, uploadedFile]);

  const hasResume = Boolean(resume?.name);

  const handleCheckATS = async () => {
    if (!hasResume) {
      showErrorToast("Please create or upload your resume first.");
      return;
    }
    setStatus("loading");
    try {
      const result = await atsScore(resume);
      setAtsResult(result);
      setUploadedFile(null);
      setStatus("idle");
    } catch (error) {
      console.error("ATS Check Error:", error);
      showErrorToast("Failed to check ATS compatibility. Please try again.");
      setStatus("error");
    }
  };

  const handleReset = () => {
    setAtsResult(null);
    setUploadedFile(null);
    setStatus("idle");
  };

  const showReport = status === "idle" && atsResult;

  return (
    <div className="ws-page as-root">
      <header className="ws-header">
        <div>
          <h1 className="ws-title">ATS compatibility</h1>
          <p className="ws-subtitle">
            How reliably applicant tracking systems will parse and rank your resume.
          </p>
        </div>
        {showReport && (
          <div className="as-actions">
            <button type="button" className="ws-btn ws-ghost" onClick={handleReset}>
              <HiXMark size={15} aria-hidden="true" />
              Clear report
            </button>
            <button
              type="button"
              className="ws-btn ws-primary"
              onClick={handleCheckATS}
              disabled={!hasResume}
              title={hasResume ? undefined : "Create a resume first"}
            >
              <HiArrowPath size={15} aria-hidden="true" />
              {uploadedFile ? "Check saved resume" : "Check again"}
            </button>
          </div>
        )}
      </header>

      {status === "loading" && (
        <section className="ws-panel" aria-label="ATS check in progress">
          <PageLoader fullScreen={false} label="Checking…" />
        </section>
      )}

      {status === "error" && (
        <StatePanel
          error
          title="The check could not be completed"
          actions={
            <>
              <button type="button" className="ws-btn ws-primary" onClick={handleCheckATS}>
                <HiArrowPath size={15} aria-hidden="true" />
                Try again
              </button>
              <button type="button" className="ws-btn ws-ghost" onClick={() => setStatus("idle")}>
                {atsResult ? "Back to last report" : "Back"}
              </button>
            </>
          }
        >
          <p>The analysis service did not respond. Your resume was not changed. Try again in a moment.</p>
        </StatePanel>
      )}

      {status === "idle" && !atsResult && (
        <Intro resume={resume} hasResume={hasResume} onCheck={handleCheckATS} />
      )}

      {showReport && <Report result={atsResult} uploadedFile={uploadedFile} />}
    </div>
  );
}

function Intro({ resume, hasResume, onCheck }) {
  return (
    <section className="ws-panel as-intro as-enter" aria-labelledby="ats-intro-title">
      <div className="as-panel-body as-stack">
        <div>
          <h2 id="ats-intro-title" className="ws-section-title as-flat">
            Check your saved resume
          </h2>
          <p className="as-small as-muted as-lede">
            The check scores your resume from 0 to 100 and lists the issues and fixes for each section.
          </p>
        </div>

        {hasResume ? (
          <div className="as-resume-line">
            <HiDocumentText size={16} aria-hidden="true" />
            <div className="as-min0">
              <strong>{resume.name}</strong>
              {resume.professionalTitle && <div className="as-muted">{resume.professionalTitle}</div>}
            </div>
          </div>
        ) : (
          <div className="as-resume-line is-missing" role="note">
            <HiExclamationTriangle size={16} aria-hidden="true" />
            <span>No resume yet. Create one or upload a file from the dashboard to run a check.</span>
          </div>
        )}

        <div className="as-actions">
          {hasResume ? (
            <button type="button" className="ws-btn ws-primary" onClick={onCheck}>
              <HiCheckCircle size={15} aria-hidden="true" />
              Run ATS check
            </button>
          ) : (
            <Link to="/resume-form" className="ws-btn ws-primary">
              <HiDocumentText size={15} aria-hidden="true" />
              Create resume
            </Link>
          )}
          <Link to="/dashboard" state={{ openUpload: true }} className="ws-btn ws-ghost">
            <HiCloudArrowUp size={15} aria-hidden="true" />
            Upload a file
          </Link>
        </div>
      </div>

      <aside className="as-aside" aria-labelledby="ats-checks-title">
        <p id="ats-checks-title" className="as-eyebrow">
          What the check covers
        </p>
        <ul className="as-checks">
          {CHECKS.map((c) => (
            <li key={c.title}>
              <b>{c.title}</b>
              <span>{c.text}</span>
            </li>
          ))}
        </ul>
      </aside>
    </section>
  );
}

function Report({ result, uploadedFile }) {
  const sections = buildSections(result.sectionWiseFeedback);
  const flagged = sections.filter((s) => s.flagged);
  const tips = asList(result.generalTips);
  const issueCount = flagged.reduce((n, s) => n + s.missing.length, 0);
  const fixCount = flagged.reduce((n, s) => n + s.suggestions.length, 0);
  const maxTotal = Math.max(1, ...sections.map((s) => s.missing.length + s.suggestions.length));

  return (
    <>
      <section className="ws-panel as-enter" aria-labelledby="ats-score-title">
        <h2 id="ats-score-title" className="as-sr-only">
          Score
        </h2>
        {uploadedFile && <SourceStrip fileName={uploadedFile.fileName} />}
        <ScoreSummary score={result.atsScore} bands={ATS_BANDS} label="ATS score" />
        <StatStrip
          items={[
            { label: "Sections flagged", value: flagged.length, suffix: `of ${sections.length}` },
            { label: "Issues found", value: issueCount },
            { label: "Suggested fixes", value: fixCount },
            { label: "Resume-wide tips", value: tips.length },
          ]}
        />
      </section>

      <section className="ws-panel as-enter" aria-labelledby="ats-breakdown-title">
        <div className="as-panel-head">
          <h2 id="ats-breakdown-title" className="ws-section-title">
            Section breakdown
          </h2>
          <ul className="as-legend" aria-label="Legend">
            <li>
              <span className="as-key as-key-low" aria-hidden="true" />
              Issues
            </li>
            <li>
              <span className="as-key as-key-teal" aria-hidden="true" />
              Suggested fixes
            </li>
          </ul>
        </div>
        <div className="as-panel-body">
          <ul className="as-bars">
            {sections.map((s) => (
              <li className="as-bar-row" key={s.key}>
                <span className="as-bar-label">
                  {s.flagged ? <a href={`#ats-sec-${s.key}`}>{s.label}</a> : s.label}
                </span>
                <span className="as-bar-track" aria-hidden="true">
                  {s.missing.length > 0 && (
                    <span className="as-bar-seg as-key-low" style={{ width: `${(s.missing.length / maxTotal) * 100}%` }} />
                  )}
                  {s.suggestions.length > 0 && (
                    <span className="as-bar-seg as-key-teal" style={{ width: `${(s.suggestions.length / maxTotal) * 100}%` }} />
                  )}
                </span>
                <span className="as-bar-value">
                  {s.flagged ? (
                    <>
                      <b>{s.missing.length}</b> {s.missing.length === 1 ? "issue" : "issues"} · <b>{s.suggestions.length}</b>{" "}
                      {s.suggestions.length === 1 ? "fix" : "fixes"}
                    </>
                  ) : (
                    <OkLine>Nothing flagged</OkLine>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {flagged.length > 0 ? (
        <section className="ws-panel as-enter" aria-labelledby="ats-feedback-title">
          <div className="as-panel-head">
            <h2 id="ats-feedback-title" className="ws-section-title">
              Section feedback
            </h2>
            <span className="as-panel-meta">{plural(flagged.length, "section")} to update</span>
          </div>
          {flagged.map((s) => (
            <article className="as-section" id={`ats-sec-${s.key}`} key={s.key} aria-labelledby={`ats-h-${s.key}`}>
              <div className="as-section-head">
                <h3 id={`ats-h-${s.key}`}>{s.label}</h3>
                <span className="as-panel-meta">
                  {plural(s.missing.length, "issue")} · {plural(s.suggestions.length, "fix", "fixes")}
                </span>
              </div>
              <div className="as-grid-2">
                <div>
                  <BlockTitle icon={HiExclamationCircle} tone="low" count={s.missing.length}>
                    Issues
                  </BlockTitle>
                  <NumberedList items={s.missing} tone="low" empty="No issues listed." />
                </div>
                <div>
                  <BlockTitle icon={HiCheckCircle} tone="high" count={s.suggestions.length}>
                    Suggested fixes
                  </BlockTitle>
                  <NumberedList items={s.suggestions} tone="teal" empty="No fixes listed." />
                </div>
              </div>
            </article>
          ))}
        </section>
      ) : (
        <StatePanel icon={HiCheckCircle} title="No section-level issues">
          <p>
            Every section passed the check.
            {tips.length > 0 ? " Use the resume-wide tips below for final polish." : ""}
          </p>
        </StatePanel>
      )}

      {tips.length > 0 && (
        <section className="ws-panel as-enter" aria-labelledby="ats-tips-title">
          <div className="as-panel-head">
            <h2 id="ats-tips-title" className="ws-section-title">
              Resume-wide tips
            </h2>
            <span className="as-panel-meta">{plural(tips.length, "tip")}</span>
          </div>
          <div className="as-panel-body">
            <NumberedList items={tips} tone="teal" />
          </div>
        </section>
      )}
    </>
  );
}
