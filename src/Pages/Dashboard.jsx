// src/Pages/Dashboard.jsx
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { HiArrowDownOnSquare, HiArrowDownTray, HiArrowTopRightOnSquare, HiChartBar, HiCheck, HiChevronRight, HiClipboardDocumentCheck, HiCloudArrowUp, HiDocumentArrowDown, HiDocumentText, HiGlobeAlt, HiPencilSquare, HiPlus, HiSquares2X2, HiTrash } from "react-icons/hi2";
import toast from "react-hot-toast";
import { useResumeData } from "../Contexts/ResumeDataContext";
import { useAuth } from "../Contexts/AuthContext";
import { useAccountProfile } from "../Contexts/ProfilePhotoContext";
import { deleteUploadedResume } from "../db/database";
import { deleteFile, downloadFile, openFile } from "../services/fileStorage";
import { templates } from "../utils/portrait.js";
import { readPreference } from "../utils/workspacePreferences";
import { usePortraitSettings } from "../hooks/usePortraitSettings";
import useWorkspaceLoading from "../hooks/useWorkspaceLoading";
import TemplatePreview from "../Components/Portrait/TemplatePreview.jsx";
import PageLoader from "../Components/Loaders/PageLoader";
import ResumeUploadModal from "../Components/ResumeUploadModal";
import DeleteConfirmModal from "../Components/DeleteConfirmModal";
import PdfActionsModal from "../Components/PdfActionsModal";

const RECENT_LIMIT = 5;

const validTemplateId = (value) => {
  const id = (value || "").toLowerCase();
  return templates.some((t) => t.id === id) ? id : templates[0].id;
};

const toDate = (value) => {
  if (!value) return null;
  if (typeof value.toDate === "function") return value.toDate();
  if (typeof value.seconds === "number") return new Date(value.seconds * 1000);
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const formatDate = (value, withTime = false) => {
  const date = toDate(value);
  if (!date) return "—";
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
  });
};

const formatFileSize = (bytes) => {
  if (!bytes) return "0 KB";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${parseFloat((bytes / 1024 ** i).toFixed(i ? 1 : 0))} ${units[i]}`;
};

const hasText = (value) => Boolean(String(value ?? "").replace(/<[^>]*>/g, "").trim());
const hasItems = (value) => Array.isArray(value) && value.some((item) => item && Object.values(item).some(hasText));

// What the résumé actually contains, so the checklist reflects real data.
const contentChecks = (resume) => [
  { label: "Contact", done: Object.values(resume?.contact ?? {}).some(hasText) },
  { label: "Summary", done: hasText(resume?.description) },
  { label: "Experience", done: hasItems(resume?.experience) },
  {
    label: "Education",
    done: Array.isArray(resume?.education)
      ? hasItems(resume.education)
      : Object.values(resume?.education ?? {}).some(hasText),
  },
  { label: "Skills", done: hasItems(resume?.skills) },
  { label: "Projects", done: hasItems(resume?.projects) },
];

const sortRecent = (list) =>
  [...list].sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt)).slice(0, RECENT_LIMIT);

export default function Dashboard() {
  const location = useLocation();
  const navigate = useNavigate();
  const { resume } = useResumeData();
  const { user } = useAuth();
  const [templateId] = useState(() => validTemplateId(readPreference("selectedTemplate")));
  const portrait = usePortraitSettings(templateId);
  const template = templates.find((t) => t.id === templateId);

  const { uploads, loading: loadingResumes } = useAccountProfile();
  const uploadedResumes = sortRecent(uploads);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [deleteModal, setDeleteModal] = useState({ isOpen: false, resume: null });
  const [pdfActionsModal, setPdfActionsModal] = useState({ isOpen: false, resume: null });
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!location.state?.openUpload) return;
    setIsUploadModalOpen(true);
    navigate(location.pathname, { replace: true, state: null });
  }, [location, navigate]);

  const hasResume = Boolean(resume?.name?.trim());
  const waiting = useWorkspaceLoading(loadingResumes || (hasResume && portrait.loading));
  if (waiting) return null;
  const firstName = (user?.displayName || "").trim().split(/\s+/)[0];

  const openUpload = () => setIsUploadModalOpen(true);

  const confirmDeleteResume = async () => {
    const target = deleteModal.resume;
    if (!target) return;
    setIsDeleting(true);
    try {
      // Storage first, so a failed delete never leaves a file the user can't see.
      await deleteFile(target.id);
      await deleteUploadedResume(target.id);
      toast.success("Resume deleted");
      setDeleteModal({ isOpen: false, resume: null });
    } catch (error) {
      console.error("Error deleting resume:", error);
      toast.error("Failed to delete resume");
    } finally {
      setIsDeleting(false);
    }
  };

  const closeDeleteModal = () => {
    if (!isDeleting) setDeleteModal({ isOpen: false, resume: null });
  };

  const handleViewPdf = async (file) => {
    try {
      await openFile(file.id);
    } catch (error) {
      toast.error(error.message || "Could not open the file");
    }
  };

  const handleDownloadPdf = async (file) => {
    try {
      await downloadFile(file.id, file.fileName);
      toast.success("Download started");
    } catch (error) {
      console.error("Download error:", error);
      toast.error(error.message || "Failed to download file");
    }
  };

  const checks = contentChecks(resume);
  const doneCount = checks.filter((c) => c.done).length;

  return (
    <div className="ws-page">
      <header className="ws-header">
        <div style={{ minWidth: 0 }}>
          <h1 className="ws-title">
            {firstName ? (
              <>
                Welcome back, <span className="ws-accent">{firstName}</span>
              </>
            ) : (
              "Overview"
            )}
          </h1>
          <p className="ws-subtitle">
            {hasResume ? "Your résumé, designs and files in one place." : "Set up your résumé to get started."}
          </p>
        </div>
      </header>

      <section className="ws-panel dash-hero" aria-labelledby="dash-current">
        <div className="dash-head">
          <p className="dash-eyebrow">{hasResume ? "Current résumé" : "No résumé yet"}</p>
          <h2 className="dash-name" id="dash-current">
            {hasResume ? resume.name : "Start your résumé"}
          </h2>
          {hasResume && hasText(resume.professionalTitle) && <p className="dash-role">{resume.professionalTitle}</p>}
        </div>

        <div className="dash-actions">
          {hasResume ? (
            <>
              <Link to="/resume-form" className="ws-btn ws-primary">
                <HiPencilSquare aria-hidden="true" />
                Edit content
              </Link>
              <Link to="/resume" className="ws-btn">
                <HiDocumentArrowDown aria-hidden="true" />
                Design &amp; export
              </Link>
              <Link to="/templates" className="ws-btn ws-ghost">
                <HiSquares2X2 aria-hidden="true" />
                Change template
              </Link>
            </>
          ) : (
            <>
              <Link to="/resume-form" className="ws-btn ws-primary">
                <HiPlus aria-hidden="true" />
                Create résumé
              </Link>
              <button type="button" className="ws-btn" onClick={openUpload}>
                <HiCloudArrowUp aria-hidden="true" />
                Import a file
              </button>
              <Link to="/templates" className="ws-btn ws-ghost">
                <HiSquares2X2 aria-hidden="true" />
                Browse templates
              </Link>
            </>
          )}
        </div>

        <div className="dash-stage">
          {!hasResume && <span className="dash-sample">Sample</span>}
          <div className="dash-paper">
            <TemplatePreview
              templateId={templateId}
              resume={hasResume ? resume : undefined}
              settings={hasResume && !portrait.loading && !portrait.error ? portrait.settings : undefined}
              profileUrl={hasResume ? portrait.profileUrl : undefined}
              eager
            />
            {hasResume && (
              <Link
                to="/resume"
                className="dash-paper-link"
                aria-label={`Open the ${template?.name} design to customise and export`}
              />
            )}
          </div>
          <span className="dash-caption">
            <span className="dash-swatch" style={{ background: template?.accentColor }} aria-hidden="true" />
            {template?.name} · A4
          </span>
        </div>

        {hasResume ? (
          <div className="dash-body">
            <dl className="dash-meta">
              <div>
                <dt>Design</dt>
                <dd>{template?.name}</dd>
              </div>
              <div>
                <dt>Updated</dt>
                <dd>{formatDate(resume.updatedOn || resume.createdOn, true)}</dd>
              </div>
            </dl>

            <div>
              <div className="dash-checks-head">
                <span className="dash-checks-title">Content</span>
                <span className="dash-checks-count">
                  {doneCount} of {checks.length} sections
                </span>
              </div>
              <ul className="dash-checks">
                {checks.map((c) => (
                  <li key={c.label} className="dash-check" data-done={c.done}>
                    <span className="dash-check-dot">{c.done && <HiCheck aria-hidden="true" />}</span>
                    {c.label}
                    <span className="sr-only">{c.done ? "added" : "not added yet"}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : (
          <div className="dash-body">
            <p className="dash-lede">
              Write it here, or import an existing file and let ResuMate fill in the details. Your chosen design,{" "}
              <strong style={{ color: "var(--ws-text)" }}>{template?.name}</strong>, is ready when you are.
            </p>
            <ol className="dash-steps">
              <li>
                <span>
                  <strong>Add your details</strong> — contact, experience, education and skills.
                </span>
              </li>
              <li>
                <span>
                  <strong>Pick a design</strong> — switch templates any time without retyping.
                </span>
              </li>
              <li>
                <span>
                  <strong>Export</strong> — download a print-ready PDF.
                </span>
              </li>
            </ol>
          </div>
        )}
      </section>

      <section className="ws-panel dash-portfolio" aria-labelledby="dash-portfolio">
        <span className="dash-portfolio-art" aria-hidden="true">
          <span className="dash-portfolio-screen">
            <i />
            <i />
            <i />
          </span>
          <span className="dash-portfolio-phone" />
        </span>
        <div className="dash-portfolio-text">
          <p className="dash-eyebrow">Portfolio</p>
          <h2 className="ws-section-title" id="dash-portfolio">
            Your résumé as a web page
          </h2>
          <p className="dash-portfolio-desc">
            {hasResume
              ? "Turn it into a one-page site, customize its content and look, then publish it when you’re ready."
              : "Once your résumé is ready, turn it into a one-page site you can customize and publish."}
          </p>
        </div>
        <Link to="/portfolio" className="ws-btn dash-portfolio-action">
          <HiGlobeAlt aria-hidden="true" />
          Open portfolio
        </Link>
      </section>

      <div className="dash-grid">
        <section className="ws-panel" aria-labelledby="dash-tools">
          <div className="dash-panel-head">
            <h2 className="ws-section-title" id="dash-tools">
              Tools
            </h2>
          </div>
          <ul className="dash-list">
            <li>
              <Link to="/job-fit-analyzer" className="dash-tool">
                <span className="dash-tool-icon" aria-hidden="true">
                  <HiChartBar />
                </span>
                <span className="dash-tool-text">
                  <span className="dash-tool-title">Job fit analyzer</span>
                  <span className="dash-tool-desc">Compare your résumé with a job description.</span>
                </span>
                <HiChevronRight className="dash-tool-chev" aria-hidden="true" />
              </Link>
            </li>
            <li>
              <Link to="/ats-checker" className="dash-tool">
                <span className="dash-tool-icon" aria-hidden="true">
                  <HiClipboardDocumentCheck />
                </span>
                <span className="dash-tool-text">
                  <span className="dash-tool-title">ATS check</span>
                  <span className="dash-tool-desc">See how applicant tracking systems read it.</span>
                </span>
                <HiChevronRight className="dash-tool-chev" aria-hidden="true" />
              </Link>
            </li>
            <li>
              <button type="button" className="dash-tool" onClick={openUpload}>
                <span className="dash-tool-icon" aria-hidden="true">
                  <HiCloudArrowUp />
                </span>
                <span className="dash-tool-text">
                  <span className="dash-tool-title">Import a résumé</span>
                  <span className="dash-tool-desc">Upload a file to analyse or turn into your résumé.</span>
                </span>
                <HiChevronRight className="dash-tool-chev" aria-hidden="true" />
              </button>
            </li>
            <li>
              <Link to="/portfolio" state={{ openImport: true }} className="dash-tool">
                <span className="dash-tool-icon" aria-hidden="true">
                  <HiArrowDownOnSquare />
                </span>
                <span className="dash-tool-text">
                  <span className="dash-tool-title">Import from a website</span>
                  <span className="dash-tool-desc">Turn an existing site into your portfolio or résumé.</span>
                </span>
                <HiChevronRight className="dash-tool-chev" aria-hidden="true" />
              </Link>
            </li>
          </ul>
        </section>

        <section className="ws-panel" aria-labelledby="dash-files">
          <div className="dash-panel-head">
            <h2 className="ws-section-title" id="dash-files">
              Recent files
            </h2>
            <div className="dash-panel-tools">
              {uploadedResumes.length > 0 && (
                <Link to="/profile" className="ws-btn ws-ghost">
                  View all
                </Link>
              )}
              <button type="button" className="ws-icon-btn" onClick={openUpload} aria-label="Upload a file" title="Upload a file">
                <HiCloudArrowUp aria-hidden="true" />
              </button>
            </div>
          </div>

          {loadingResumes ? (
            <PageLoader fullScreen={false} compact label="Loading files" />
          ) : uploadedResumes.length === 0 ? (
            <div className="dash-empty">
              <span className="dash-empty-icon" aria-hidden="true">
                <HiDocumentText />
              </span>
              <p>Files you upload appear here, ready to view, analyse or import.</p>
              <button type="button" className="ws-btn" onClick={openUpload}>
                <HiCloudArrowUp aria-hidden="true" />
                Upload a file
              </button>
            </div>
          ) : (
            <ul className="dash-list">
              {uploadedResumes.map((file) => (
                <li key={file.id} className="dash-file">
                  <button
                    type="button"
                    className="dash-file-main"
                    onClick={() => setPdfActionsModal({ isOpen: true, resume: file })}
                  >
                    <span className="dash-file-icon" aria-hidden="true">
                      <HiDocumentText />
                    </span>
                    <span style={{ minWidth: 0 }}>
                      <span className="dash-file-name">{file.fileName}</span>
                      <span className="dash-file-meta">
                        {formatFileSize(file.fileSize)} · {formatDate(file.uploadedAt)}
                      </span>
                      <span className="sr-only">, open actions</span>
                    </span>
                  </button>
                  <div className="dash-file-actions">
                    <button
                      type="button"
                      className="ws-icon-btn dash-optional"
                      onClick={() => handleViewPdf(file)}
                      aria-label={`Open ${file.fileName}`}
                      title="Open"
                    >
                      <HiArrowTopRightOnSquare aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="ws-icon-btn"
                      onClick={() => handleDownloadPdf(file)}
                      aria-label={`Download ${file.fileName}`}
                      title="Download"
                    >
                      <HiArrowDownTray aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="ws-icon-btn ws-danger"
                      onClick={() => setDeleteModal({ isOpen: true, resume: file })}
                      aria-label={`Delete ${file.fileName}`}
                      title="Delete"
                    >
                      <HiTrash aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <ResumeUploadModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
      />
      <DeleteConfirmModal
        isOpen={deleteModal.isOpen}
        onClose={closeDeleteModal}
        onConfirm={confirmDeleteResume}
        fileName={deleteModal.resume?.fileName}
        isDeleting={isDeleting}
      />
      <PdfActionsModal
        isOpen={pdfActionsModal.isOpen}
        onClose={() => setPdfActionsModal({ isOpen: false, resume: null })}
        selectedResume={pdfActionsModal.resume}
      />
    </div>
  );
}
