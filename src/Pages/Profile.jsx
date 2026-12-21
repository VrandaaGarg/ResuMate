import React, { useState, useEffect, useRef } from "react";
import { useAuth } from "../Contexts/AuthContext";
import { useAccountProfile } from "../Contexts/ProfilePhotoContext";
import useWorkspaceLoading from "../hooks/useWorkspaceLoading";
import { useNavigate } from "react-router-dom";
import { HiArrowDownTray, HiArrowRightOnRectangle, HiArrowUpTray, HiCheck, HiDocumentText, HiEye, HiPencil, HiTrash } from "react-icons/hi2";
import { FaSpinner } from "react-icons/fa6";
import showSuccessToast from "../Components/showSuccessToast";
import { deleteUploadedResume } from "../db/database";
import ResumeUploadModal from "../Components/ResumeUploadModal";
import DeleteConfirmModal from "../Components/DeleteConfirmModal";
import PageLoader from "../Components/Loaders/PageLoader";
import {
  deleteFile,
  downloadFile,
  openFile,
  replaceProfilePhoto,
} from "../services/fileStorage";
import PhotoPicker from "../Components/PhotoPicker";
import { initialsFor } from "../utils/portrait.js";
import toast from "react-hot-toast";
import "./workspace-form.css";

const sortByNewest = (resumes) =>
  [...resumes].sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));

const formatFileSize = (bytes) => {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return "";
  const units = ["bytes", "KB", "MB", "GB"];
  const i = Math.min(Math.floor(Math.log(n) / Math.log(1024)), units.length - 1);
  const value = n / Math.pow(1024, i);
  return `${i === 0 ? value : value.toFixed(value < 10 ? 1 : 0)} ${units[i]}`;
};

const formatDate = (dateString) => {
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

const Profile = () => {
  const { user, logout, updateUser } = useAuth();
  const navigate = useNavigate();
  const uid = user?.uid ?? null;
  // Latest signed-in account, so async results for a previous account are dropped.
  const uidRef = useRef(uid);
  useEffect(() => {
    uidRef.current = uid;
  }, [uid]);

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: user?.displayName || "",
    email: user?.email || "",
  });
  const { photo, uploads, loading: loadingResumes } = useAccountProfile();
  const waiting = useWorkspaceLoading(loadingResumes);
  const uploadedResumes = sortByNewest(uploads);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [deleteModal, setDeleteModal] = useState({
    isOpen: false,
    resume: null,
  });
  const [isDeleting, setIsDeleting] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const nameInputRef = useRef(null);
  const editButtonRef = useRef(null);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const startEditing = () => {
    setForm({ name: user?.displayName || "", email: user?.email || "" });
    setEditing(true);
  };

  const stopEditing = () => {
    setEditing(false);
    requestAnimationFrame(() => editButtonRef.current?.focus());
  };

  useEffect(() => {
    if (editing) nameInputRef.current?.focus();
  }, [editing]);

  useEffect(() => {
    setEditing(false);
  }, [uid]);

  if (waiting) return null;

  // Photo changes are saved right away (independent of the name form).
  const applyProfilePhoto = async (fileOrNull) => {
    const expectedUid = uidRef.current;
    if (!expectedUid) throw new Error("Please sign in to change your photo.");
    await replaceProfilePhoto(fileOrNull, expectedUid);
    if (uidRef.current !== expectedUid) return;
    showSuccessToast(fileOrNull ? "Profile photo updated!" : "Profile photo removed");
  };

  // Handle delete resume - open confirmation modal
  const handleDeleteResume = (resume) => {
    setDeleteModal({ isOpen: true, resume });
  };

  // Confirm delete resume
  const confirmDeleteResume = async () => {
    if (!deleteModal.resume) return;

    setIsDeleting(true);
    try {
      // Storage first, so a failed delete never leaves a file the user can't see.
      await deleteFile(deleteModal.resume.id);
      await deleteUploadedResume(deleteModal.resume.id);
      toast.success("Resume deleted successfully!");
      setDeleteModal({ isOpen: false, resume: null });
    } catch (error) {
      console.error("Error deleting resume:", error);
      toast.error("Failed to delete resume");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleViewResume = async (resume) => {
    try {
      await openFile(resume.id);
    } catch (error) {
      toast.error(error.message || "Could not open the file");
    }
  };

  const handleDownloadResume = async (resume) => {
    try {
      await downloadFile(resume.id, resume.fileName);
      toast.success("Download started!");
    } catch (error) {
      toast.error(error.message || "Failed to download file");
    }
  };

  // Close delete modal
  const closeDeleteModal = () => {
    if (!isDeleting) {
      setDeleteModal({ isOpen: false, resume: null });
    }
  };

  const handleSave = async () => {
    const name = form.name.trim();
    if (!name) {
      toast.error("Name cannot be empty");
      nameInputRef.current?.focus();
      return;
    }
    if (saving) return;
    const expectedUid = uidRef.current;
    setSaving(true);
    try {
      await updateUser({ displayName: name });
      if (uidRef.current !== expectedUid) return;
      stopEditing();
      showSuccessToast("Profile updated successfully!");
    } catch (error) {
      console.error("Error updating profile:", error);
      toast.error(error?.message || "Failed to update profile");
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    if (photoBusy) return;
    try {
      await logout();
      showSuccessToast("Logged out successfully!");
      navigate("/");
    } catch {
      toast.error("Couldn’t sign out. Please try again.");
    }
  };

  const avatarInitials = initialsFor(user?.displayName || user?.name || user?.email || "");
  const displayName = user?.displayName || user?.name || "";
  const nameUnchanged = form.name.trim() === (user?.displayName || "").trim();

  return (
    <div className="ws-page wf-scope">
      <header className="ws-header">
        <div>
          <h1 className="ws-title">Account</h1>
          <p className="ws-subtitle">Your profile details, photo and uploaded files.</p>
        </div>
        <button
          type="button"
          className="ws-btn"
          onClick={handleLogout}
          disabled={photoBusy}
          title={photoBusy ? "Wait for the photo to finish saving" : undefined}
        >
          <HiArrowRightOnRectangle size={16} aria-hidden="true" />
          Sign out
        </button>
      </header>

      {/* Profile details */}
      <section className="ws-panel" aria-labelledby="pf-profile-title">
        <div className="wf-section-head">
          <h2 id="pf-profile-title" className="ws-section-title">
            Profile
          </h2>
        </div>

        <div className="wf-rows">
          <div className="wf-row">
            <div>
              <p className="wf-row-label">Photo</p>
              <p className="wf-hint">Changes save right away.</p>
            </div>
            <div className="wf-row-value" style={{ display: "block" }}>
              {/* Profile photo: saved immediately, separate from the name form */}
              <PhotoPicker
                key={uid || "signed-out"}
                url={photo}
                label="Profile photo"
                hint="Square photos work best."
                disabled={!uid || loadingResumes || saving}
                onBusyChange={setPhotoBusy}
                onUpload={(file) => applyProfilePhoto(file)}
                onRemove={() => applyProfilePhoto(null)}
                fallback={
                  <span className="text-2xl font-semibold uppercase" style={{ color: "#0f766e" }}>
                    {avatarInitials}
                  </span>
                }
              />
            </div>
          </div>

          <div className="wf-row">
            <div>
              {editing ? (
                <label htmlFor="pf-name" className="wf-row-label">
                  Full name
                </label>
              ) : (
                <p className="wf-row-label">Full name</p>
              )}
              <p className="wf-hint">Shown across ResuMate.</p>
            </div>
            {editing ? (
              <form
                className="wf-row-edit"
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSave();
                }}
                onKeyDown={(e) => {
                  if (e.key === "Escape" && !saving) stopEditing();
                }}
              >
                <input
                  ref={nameInputRef}
                  id="pf-name"
                  name="name"
                  autoComplete="name"
                  className="ws-input"
                  value={form.name}
                  onChange={handleChange}
                  placeholder="Enter your full name"
                  disabled={saving}
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="submit"
                    className="ws-btn ws-primary"
                    disabled={saving || !form.name.trim() || nameUnchanged}
                    aria-busy={saving}
                  >
                    {saving ? (
                      <FaSpinner size={16} className="motion-safe:animate-spin" aria-hidden="true" />
                    ) : (
                      <HiCheck size={16} aria-hidden="true" />
                    )}
                    {saving ? "Saving…" : "Save"}
                  </button>
                  <button type="button" className="ws-btn ws-ghost" onClick={stopEditing} disabled={saving}>
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <div className="wf-row-value">
                <span className="wf-row-text" style={displayName ? undefined : { color: "#57666a" }}>
                  {displayName || "Not set"}
                </span>
                <button
                  ref={editButtonRef}
                  type="button"
                  className="ws-btn ws-ghost"
                  onClick={startEditing}
                  aria-label="Edit full name"
                >
                  <HiPencil size={15} aria-hidden="true" />
                  Edit
                </button>
              </div>
            )}
          </div>

          <div className="wf-row">
            <div>
              <p className="wf-row-label">Email</p>
              <p className="wf-hint">Used to sign in. It can't be changed.</p>
            </div>
            <div className="wf-row-value">
              <span className="wf-row-text">{user?.email || "—"}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Uploaded files */}
      <section className="ws-panel" aria-labelledby="pf-files-title">
        <div className="wf-section-head">
          <div>
            <h2 id="pf-files-title" className="ws-section-title">
              Uploaded resumes
            </h2>
            <p className="wf-hint" style={{ marginTop: 2 }}>
              {loadingResumes
                ? "Loading your files…"
                : uploadedResumes.length === 1
                ? "1 file"
                : `${uploadedResumes.length} files`}
            </p>
          </div>
          <button
            type="button"
            className="ws-btn"
            onClick={() => setIsUploadModalOpen(true)}
            disabled={!uid}
          >
            <HiArrowUpTray size={16} aria-hidden="true" />
            Upload
          </button>
        </div>

        {loadingResumes ? (
          <div className="wf-loader">
            <PageLoader fullScreen={false} label="Loading your files" compact />
          </div>
        ) : uploadedResumes.length === 0 ? (
          <div className="wf-empty-state">
            <HiDocumentText size={22} aria-hidden="true" />
            <p className="wf-empty-title">No uploaded resumes yet</p>
            <p>Upload a PDF or Word file to check it or turn it into an editable resume.</p>
          </div>
        ) : (
          <ul className="wf-files">
            {uploadedResumes.map((resume) => (
              <ProfileResumeItem
                key={resume.id}
                resume={resume}
                onView={handleViewResume}
                onDownload={handleDownloadResume}
                onDelete={handleDeleteResume}
              />
            ))}
          </ul>
        )}
      </section>

      {/* Upload Modal */}
      <ResumeUploadModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
      />

      {/* Delete Confirmation Modal */}
      <DeleteConfirmModal
        isOpen={deleteModal.isOpen}
        onClose={closeDeleteModal}
        onConfirm={confirmDeleteResume}
        fileName={deleteModal.resume?.fileName}
        isDeleting={isDeleting}
      />
    </div>
  );
};

const ProfileResumeItem = ({ resume, onView, onDownload, onDelete }) => {
  const name = resume.fileName || "Untitled file";
  const meta = [formatFileSize(resume.fileSize), formatDate(resume.uploadedAt)].filter(Boolean).join(" · ");
  return (
    <li className="wf-file">
      <span className="wf-file-icon" aria-hidden="true">
        <HiDocumentText size={17} />
      </span>
      <div className="wf-file-main">
        <p className="wf-file-name" title={name}>
          {name}
        </p>
        {meta && <p className="wf-file-meta">{meta}</p>}
      </div>
      <div className="wf-file-actions">
        <button
          type="button"
          className="ws-icon-btn"
          onClick={() => onView(resume)}
          aria-label={`Open ${name}`}
          title="Open"
        >
          <HiEye size={16} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="ws-icon-btn"
          onClick={() => onDownload(resume)}
          aria-label={`Download ${name}`}
          title="Download"
        >
          <HiArrowDownTray size={16} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="ws-icon-btn wf-remove"
          onClick={() => onDelete(resume)}
          aria-label={`Delete ${name}`}
          title="Delete"
        >
          <HiTrash size={16} aria-hidden="true" />
        </button>
      </div>
    </li>
  );
};

export default Profile;
