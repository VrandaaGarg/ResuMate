import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { HiArrowLeft, HiArrowTrendingUp, HiChartBar, HiCheck, HiCheckCircle, HiDocumentText, HiExclamationCircle, HiExclamationTriangle, HiPencilSquare, HiPlus, HiXMark } from "react-icons/hi2";
import { useAuth } from "../Contexts/AuthContext";
import { useResumeData } from "../Contexts/ResumeDataContext";
import { matchJD } from "../utils/ai";
import showErrorToast from "../Components/showErrorToast";
import PageLoader from "../Components/Loaders/PageLoader";
import {
  BlockTitle,
  NumberedList,
  ScoreSummary,
  SegmentTabs,
  SourceStrip,
  StatePanel,
  StatStrip,
} from "../Components/Assessment/AssessmentParts";
import {
  FIT_BANDS,
  asList,
  clampScore,
  countWords,
  getBand,
  ownsUpload,
  plural,
  readJson,
  scopedKey,
  toSource,
  writeJson,
} from "../Components/Assessment/assessmentUtils";

const STYLES = [
  { value: "concise", label: "Concise", hint: "Short, focused points" },
  { value: "elaborative", label: "Detailed", hint: "Fuller explanation per point" },
];

const TIPS = [
  "Paste the complete posting, including requirements and responsibilities.",
  "Update your resume with your latest experience before running.",
  "More detail in the job description gives a more precise analysis.",
];

const REPORT_TABS = [
  { value: "summary", label: "Summary" },
  { value: "full", label: "Full report" },
];

// Remount per account so one user's report and job description never carry into another session.
export default function JobFitAnalyzer() {
  const { user } = useAuth();
  const uid = user?.uid ?? null;
  return <JobFit key={uid ?? "signed-out"} uid={uid} />;
}

function JobFit({ uid }) {
  const { resume } = useResumeData();
  const location = useLocation();
  const navigate = useNavigate();
  const jobDescKey = scopedKey("jobDesc", uid);
  const resultKey = scopedKey("jobFitResult", uid);
  const sourceKey = scopedKey("jobFitSource", uid);
  const routeOwned = ownsUpload(location.state, uid) && Boolean(location.state.aiResult);

  const [jobDesc, setJobDesc] = useState(() => {
    if (routeOwned && typeof location.state.jobDescription === "string") return location.state.jobDescription;
    const saved = readJson(jobDescKey);
    return typeof saved === "string" ? saved : "";
  });
  const [style, setStyle] = useState("concise");
  const [status, setStatus] = useState("idle"); // idle | loading | error
  const [editing, setEditing] = useState(false);
  const [showFullReport, setShowFullReport] = useState(false);
  const [aiResult, setAiResult] = useState(() => (routeOwned ? location.state.aiResult : readJson(resultKey)));
  const [uploadedFile, setUploadedFile] = useState(() =>
    toSource(routeOwned ? location.state.uploadedFile : readJson(sourceKey))
  );

  // Consume an upload result once, then drop the router state so a refresh cannot replay it.
  useEffect(() => {
    const incoming = location.state;
    if (!incoming?.aiResult) return;
    if (ownsUpload(incoming, uid)) {
      setAiResult(incoming.aiResult);
      setUploadedFile(toSource(incoming.uploadedFile));
      // The upload compared against this job, so re-runs must start from it, not an older saved one.
      if (typeof incoming.jobDescription === "string") setJobDesc(incoming.jobDescription);
      setEditing(false);
      setShowFullReport(false);
      setStatus("idle");
    }
    navigate(location.pathname, { replace: true, state: null });
  }, [location.state, location.pathname, navigate, uid]);

  useEffect(() => {
    writeJson(jobDescKey, jobDesc || null);
  }, [jobDescKey, jobDesc]);

  useEffect(() => {
    writeJson(resultKey, aiResult);
  }, [resultKey, aiResult]);

  useEffect(() => {
    writeJson(sourceKey, uploadedFile);
  }, [sourceKey, uploadedFile]);

  const hasResume = Boolean(resume?.name);

  const handleAskAI = async () => {
    if (!jobDesc.trim()) {
      showErrorToast("Please paste the job description first.");
      return;
    }
    if (!hasResume) {
      showErrorToast("Please create or upload your resume first.");
      return;
    }

    const relevantResume = {
      name: resume.name,
      description: resume.description,
      skills: resume.skills,
      projects: resume.projects,
      experience: resume.experience,
      achievements: resume.achievements,
      education: resume.education,
      contact: resume.contact,
    };

    setStatus("loading");
    try {
      const result = await matchJD({ style, jobDescription: jobDesc, resume: relevantResume });
      setAiResult(result);
      setUploadedFile(null);
      setEditing(false);
      setShowFullReport(false);
      setStatus("idle");
    } catch (error) {
      console.error("AI Analysis Error:", error);
      showErrorToast("Failed to analyze. Please try again.");
      setStatus("error");
    }
  };

  const handleAskAgain = () => {
    setAiResult(null);
    setJobDesc("");
    setUploadedFile(null);
    setEditing(false);
    setShowFullReport(false);
    setStatus("idle");
  };

  const showInput = status === "idle" && (!aiResult || editing);
  const showReport = status === "idle" && aiResult && !editing;

  return (
    <div className="ws-page as-root">
      <header className="ws-header">
        <div>
          <h1 className="ws-title">Job fit analysis</h1>
          <p className="ws-subtitle">How well your resume matches a specific job description.</p>
        </div>
        {showReport && (
          <div className="as-actions">
            <button type="button" className="ws-btn" onClick={() => setEditing(true)}>
              <HiPencilSquare size={15} aria-hidden="true" />
              {uploadedFile ? "Analyze saved resume" : "Edit and re-run"}
            </button>
            <button type="button" className="ws-btn ws-primary" onClick={handleAskAgain}>
              <HiPlus size={15} aria-hidden="true" />
              New analysis
            </button>
          </div>
        )}
      </header>

      {status === "loading" && (
        <section className="ws-panel" aria-label="Job fit analysis in progress">
          <PageLoader fullScreen={false} label="Checking…" />
        </section>
      )}

      {status === "error" && (
        <StatePanel
          error
          title="The analysis could not be completed"
          actions={
            <>
              <button type="button" className="ws-btn ws-primary" onClick={handleAskAI}>
                Try again
              </button>
              <button type="button" className="ws-btn ws-ghost" onClick={() => setStatus("idle")}>
                Back to job description
              </button>
            </>
          }
        >
          <p>The analysis service did not respond. Your job description is saved, so you can retry right away.</p>
        </StatePanel>
      )}

      {showInput && (
        <InputPanel
          resume={resume}
          hasResume={hasResume}
          jobDesc={jobDesc}
          setJobDesc={setJobDesc}
          style={style}
          setStyle={setStyle}
          onSubmit={handleAskAI}
          onBack={aiResult ? () => setEditing(false) : null}
        />
      )}

      {showReport && (
        <Report
          result={aiResult}
          uploadedFile={uploadedFile}
          showFullReport={showFullReport}
          setShowFullReport={setShowFullReport}
        />
      )}
    </div>
  );
}

function InputPanel({ resume, hasResume, jobDesc, setJobDesc, style, setStyle, onSubmit, onBack }) {
  const canSubmit = hasResume && jobDesc.trim().length > 0;

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit();
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && canSubmit) {
      e.preventDefault();
      onSubmit();
    }
  };

  return (
    <section className="ws-panel as-intro as-enter" aria-labelledby="fit-input-title">
      <form className="as-panel-body as-stack" onSubmit={handleSubmit} noValidate>
        <h2 id="fit-input-title" className="ws-section-title as-flat">
          Job description
        </h2>

        <div className="as-field">
          <label htmlFor="fit-jd" className="ws-label">
            Paste the full job posting
          </label>
          <textarea
            id="fit-jd"
            className="ws-input"
            rows={10}
            value={jobDesc}
            onChange={(e) => setJobDesc(e.target.value)}
            onKeyDown={handleKeyDown}
            aria-describedby="fit-jd-meta"
            placeholder={"We are looking for a React developer with experience in:\n- React and modern JavaScript\n- State management (Redux or Context)\n- REST APIs and GraphQL"}
          />
          <div id="fit-jd-meta" className="as-field-foot">
            <span>
              {plural(countWords(jobDesc), "word")} · {plural(jobDesc.length, "character")}
            </span>
            <span>Ctrl or ⌘ + Enter to analyze</span>
          </div>
        </div>

        <fieldset className="as-choice">
          <legend className="ws-label">Feedback style</legend>
          <div className="as-choice-row">
            {STYLES.map((s) => (
              <label className="as-option" key={s.value}>
                <input
                  type="radio"
                  name="fit-style"
                  value={s.value}
                  checked={style === s.value}
                  onChange={() => setStyle(s.value)}
                />
                <span>
                  <b>{s.label}</b>
                  <span>{s.hint}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="as-actions">
          <button type="submit" className="ws-btn ws-primary" disabled={!canSubmit}>
            <HiChartBar size={15} aria-hidden="true" />
            Analyze fit
          </button>
          {onBack && (
            <button type="button" className="ws-btn ws-ghost" onClick={onBack}>
              <HiArrowLeft size={15} aria-hidden="true" />
              Back to report
            </button>
          )}
          {!onBack && jobDesc && (
            <button type="button" className="ws-btn ws-ghost" onClick={() => setJobDesc("")}>
              <HiXMark size={15} aria-hidden="true" />
              Clear
            </button>
          )}
        </div>
      </form>

      <aside className="as-aside as-stack" aria-label="Analysis details">
        <div>
          <p className="as-eyebrow">Compared against</p>
          {hasResume ? (
            <div className="as-resume-line">
              <HiDocumentText size={16} aria-hidden="true" />
              <div className="as-min0">
                <strong>{resume.name}</strong>
                {resume.professionalTitle && <div className="as-muted">{resume.professionalTitle}</div>}
              </div>
            </div>
          ) : (
            <div className="as-stack">
              <div className="as-resume-line is-missing" role="note">
                <HiExclamationTriangle size={16} aria-hidden="true" />
                <span>No resume yet. Complete your resume details to run an analysis.</span>
              </div>
              <Link to="/resume-form" className="ws-btn">
                <HiDocumentText size={15} aria-hidden="true" />
                Create resume
              </Link>
            </div>
          )}
        </div>
        <div>
          <p className="as-eyebrow">For better results</p>
          <NumberedList items={TIPS} plain />
        </div>
      </aside>
    </section>
  );
}

function Report({ result, uploadedFile, showFullReport, setShowFullReport }) {
  const score = clampScore(result.score);
  const band = getBand(score, FIT_BANDS);
  const strengths = asList(result.strengths);
  const weaknesses = asList(result.weaknesses);
  const suggestions = asList(result.suggestionsToAlignBetter);
  const notes = asList(result.notes);
  const gap = result.skillGapAnalysis;
  const matched = asList(gap?.matchedSkills);
  const missing = asList(gap?.missingSkills);
  const actions = asList(gap?.recommendations);
  const skillTotal = matched.length + missing.length;
  const view = showFullReport ? "full" : "summary";

  return (
    <>
      <section className="ws-panel as-enter" aria-labelledby="fit-score-title">
        <h2 id="fit-score-title" className="as-sr-only">
          Match score
        </h2>
        {uploadedFile && <SourceStrip fileName={uploadedFile.fileName} />}
        <ScoreSummary score={score} bands={FIT_BANDS} label="Match score">
          {skillTotal > 0 && <SkillCoverage matched={matched.length} missing={missing.length} />}
        </ScoreSummary>
        <StatStrip
          items={[
            { label: "Strengths", value: strengths.length },
            { label: "Gaps", value: weaknesses.length },
            { label: "Suggested edits", value: suggestions.length },
            { label: "Priority actions", value: actions.length },
          ]}
        />
      </section>

      <section className="ws-panel as-enter" aria-labelledby="fit-report-title">
        <div className="as-panel-head">
          <h2 id="fit-report-title" className="ws-section-title">
            Report
          </h2>
          <SegmentTabs
            idBase="fit-report"
            label="Report detail"
            tabs={REPORT_TABS}
            value={view}
            onChange={(v) => setShowFullReport(v === "full")}
          />
        </div>

        <div
          id="fit-report-panel"
          role="tabpanel"
          aria-labelledby={`fit-report-tab-${view}`}
          tabIndex={0}
          key={view}
          className="as-enter"
        >
          {view === "summary" ? (
            <div className="as-section as-stack">
              <p className="as-callout">
                Your match score is <strong>{score}/100</strong>, rated{" "}
                <strong className={`as-tone-${band.tone}`}>{band.label.toLowerCase()}</strong>. {band.text}
              </p>
              <div className="as-grid-2">
                <PreviewList
                  icon={HiCheckCircle}
                  tone="high"
                  listTone="teal"
                  title="Top strengths"
                  items={strengths}
                  onMore={() => setShowFullReport(true)}
                />
                <PreviewList
                  icon={HiExclamationCircle}
                  tone="low"
                  listTone="low"
                  title="Key gaps"
                  items={weaknesses}
                  onMore={() => setShowFullReport(true)}
                />
              </div>
            </div>
          ) : (
            <>
              <article className="as-section" aria-labelledby="fit-h-assess">
                <div className="as-section-head">
                  <h3 id="fit-h-assess">Strengths and gaps</h3>
                </div>
                <div className="as-grid-2">
                  <div>
                    <BlockTitle icon={HiCheckCircle} tone="high" count={strengths.length}>
                      Strengths
                    </BlockTitle>
                    <NumberedList items={strengths} tone="teal" empty="No strengths listed." />
                  </div>
                  <div>
                    <BlockTitle icon={HiExclamationCircle} tone="low" count={weaknesses.length}>
                      Areas to improve
                    </BlockTitle>
                    <NumberedList items={weaknesses} tone="low" empty="No gaps listed." />
                  </div>
                </div>
              </article>

              {suggestions.length > 0 && (
                <article className="as-section" aria-labelledby="fit-h-edits">
                  <div className="as-section-head">
                    <h3 id="fit-h-edits">Suggested resume edits</h3>
                    <span className="as-panel-meta">{plural(suggestions.length, "edit")}</span>
                  </div>
                  <NumberedList items={suggestions} tone="teal" />
                </article>
              )}

              {gap && (
                <article className="as-section" aria-labelledby="fit-h-skills">
                  <div className="as-section-head">
                    <h3 id="fit-h-skills">Skill gap analysis</h3>
                    {skillTotal > 0 && (
                      <span className="as-panel-meta">
                        {matched.length} of {skillTotal} job skills evidenced
                      </span>
                    )}
                  </div>
                  <div className="as-grid-2">
                    <div>
                      <BlockTitle icon={HiCheck} tone="high" count={matched.length}>
                        Matched skills
                      </BlockTitle>
                      <Chips items={matched} tone="teal" empty="No explicitly matched skills found." />
                    </div>
                    <div>
                      <BlockTitle icon={HiXMark} tone="low" count={missing.length}>
                        Missing skills
                      </BlockTitle>
                      <Chips items={missing} tone="low" empty="No critical skills missing." />
                    </div>
                  </div>
                  {actions.length > 0 && (
                    <div className="as-subblock">
                      <BlockTitle icon={HiArrowTrendingUp} tone="high" count={actions.length}>
                        Priority actions
                      </BlockTitle>
                      <NumberedList items={actions} tone="teal" />
                    </div>
                  )}
                </article>
              )}

              {notes.length > 0 && (
                <article className="as-section" aria-labelledby="fit-h-notes">
                  <div className="as-section-head">
                    <h3 id="fit-h-notes">Additional insights</h3>
                  </div>
                  <NumberedList items={notes} plain />
                </article>
              )}
            </>
          )}
        </div>
      </section>
    </>
  );
}

function SkillCoverage({ matched, missing }) {
  const total = matched + missing;
  const pct = Math.round((matched / total) * 100);
  return (
    <div className="as-coverage">
      <p className="as-eyebrow">Skill coverage</p>
      <p className="as-small as-flat">
        <strong>{matched}</strong> of <strong>{total}</strong> skills the job asks for are evidenced in your resume ({pct}%).
      </p>
      <div className="as-ratio-track" aria-hidden="true">
        {matched > 0 && <span className="as-key-teal" style={{ width: `${(matched / total) * 100}%` }} />}
        {missing > 0 && <span className="as-key-low" style={{ width: `${(missing / total) * 100}%` }} />}
      </div>
      <ul className="as-legend">
        <li>
          <span className="as-key as-key-teal" aria-hidden="true" />
          Matched {matched}
        </li>
        <li>
          <span className="as-key as-key-low" aria-hidden="true" />
          Missing {missing}
        </li>
      </ul>
    </div>
  );
}

function PreviewList({ icon, tone, listTone, title, items, onMore }) {
  const shown = items.slice(0, 2);
  const rest = items.length - shown.length;
  return (
    <div>
      <BlockTitle icon={icon} tone={tone} count={items.length}>
        {title}
      </BlockTitle>
      <NumberedList items={shown} tone={listTone} empty="None listed." />
      {rest > 0 && (
        <button type="button" className="as-link-btn as-more" onClick={onMore}>
          {plural(rest, "more item")} in the full report
        </button>
      )}
    </div>
  );
}

function Chips({ items, tone, empty }) {
  if (!items.length) return <p className="as-empty-line">{empty}</p>;
  const Icon = tone === "teal" ? HiCheck : HiXMark;
  return (
    <ul className="as-chips">
      {items.map((item, i) => (
        <li key={`${i}-${item}`} className={`as-chip as-chip-${tone}`}>
          <Icon size={12} aria-hidden="true" />
          {item}
        </li>
      ))}
    </ul>
  );
}
