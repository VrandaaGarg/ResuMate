// src/Components/ResumeUploadModal.jsx
import { useId, useRef, useState } from "react";
import { HiCheck, HiCloudArrowUp, HiDocumentText } from "react-icons/hi2";
import toast from "react-hot-toast";

import { deleteFile, uploadFile, validateResumeFile } from "../services/fileStorage";
import { saveUploadedFile } from "../db/database";
import Dialog from "./Dialog/Dialog";
import ResumeActionFields from "./Dialog/ResumeActionFields";
import useResumeAction from "./Dialog/useResumeAction";
import PageLoader from "./Loaders/PageLoader";
import ResumeCreationLoader from "./Loaders/ResumeCreationLoader";
import ATSCheckingLoader from "./Loaders/ATSCheckingLoader";
import JobMatchingLoader from "./Loaders/JobMatchingLoader";

const ResumeUploadModal = ({ isOpen, onClose, onCreated }) => {
  const inputId = useId();
  const uploadingRef = useRef(false);
  const [uploadedFile, setUploadedFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [selectedOption, setSelectedOption] = useState("");
  const [jobDescription, setJobDescription] = useState("");

  const resetState = () => {
    setUploadedFile(null);
    setSelectedOption("");
    setJobDescription("");
    setDragActive(false);
  };

  const { running, run, hasSavedResume, submitLabel } = useResumeAction({
    onDone: () => {
      resetState();
      onClose();
    },
    onCreated,
  });

  const busy = isUploading || Boolean(running);

  const handleFileUpload = async (files) => {
    const file = files?.[0];
    if (!file || uploadingRef.current) return;

    const validation = validateResumeFile(file);
    if (!validation.isValid) {
      validation.errors.forEach((error) => toast.error(error));
      return;
    }

    uploadingRef.current = true;
    setIsUploading(true);

    try {
      // Upload privately to Cloudinary
      const uploadResult = await uploadFile(file);

      // Save metadata to Firestore. If that fails, remove the file so it isn't left unlisted.
      try {
        await saveUploadedFile(uploadResult);
      } catch (saveError) {
        await deleteFile(uploadResult.fileId).catch(() => {});
        throw saveError;
      }

      setUploadedFile(uploadResult);
      // Without a saved résumé there is nothing to replace, and creating one is the likely goal.
      setSelectedOption(hasSavedResume ? "" : "createResume");
      setJobDescription("");
      toast.success("Resume uploaded successfully!");
    } catch (error) {
      console.error("Upload error:", error);

      let errorMessage = "Failed to upload resume. Please try again.";
      if (error.message.includes("size")) {
        errorMessage =
          "File is too large. Please upload a file smaller than 10MB.";
      } else if (error.message.includes("type")) {
        errorMessage =
          "Invalid file type. Please upload PDF, DOC, DOCX, or TXT files.";
      }

      toast.error(errorMessage);
    } finally {
      uploadingRef.current = false;
      setIsUploading(false);
    }
  };

  const handleDrag = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (busy) return;
    if (event.type === "dragenter" || event.type === "dragover") {
      setDragActive(true);
    } else if (event.type === "dragleave" && !event.currentTarget.contains(event.relatedTarget)) {
      setDragActive(false);
    }
  };

  const handleDrop = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setDragActive(false);
    if (!busy && event.dataTransfer.files?.[0]) {
      handleFileUpload(event.dataTransfer.files);
    }
  };

  const handleInputChange = (event) => {
    event.preventDefault();
    if (event.target.files?.[0]) {
      handleFileUpload(event.target.files);
    }
    // Allow choosing the same file again later.
    event.target.value = "";
  };

  const handleDone = () => {
    if (!uploadedFile) {
      toast.error("Please upload a resume first");
      return;
    }
    if (!selectedOption) {
      toast.error("Please select an option");
      return;
    }
    if (selectedOption === "jobMatching" && !jobDescription.trim()) {
      toast.error("Please paste the job description");
      return;
    }

    run({
      action: selectedOption,
      fileId: uploadedFile.fileId,
      ownerId: uploadedFile.userId,
      jobDescription,
      file: uploadedFile,
    });
  };

  const handleClose = () => {
    if (busy) return;
    resetState();
    onClose();
  };

  const fileInput = (
    <input
      id={inputId}
      type="file"
      className="rm-sr"
      onChange={handleInputChange}
      accept=".pdf,.doc,.docx,.txt"
      disabled={busy}
    />
  );

  return (
    <>
      <Dialog
        open={isOpen}
        onClose={handleClose}
        busy={busy}
        title="Upload a résumé"
        description={uploadedFile ? "Choose what to do with this file." : "Add a file, then choose what to do with it."}
        icon={<HiCloudArrowUp size={18} />}
        onSubmit={handleDone}
        footer={
          <>
            <button type="button" className="ws-btn ws-ghost" onClick={handleClose} disabled={busy}>
              Cancel
            </button>
            <button
              type="submit"
              className="ws-btn ws-primary"
              disabled={busy || !uploadedFile || !selectedOption}
            >
              {running ? "Working…" : submitLabel(selectedOption)}
            </button>
          </>
        }
      >
        <div className="rm-stack">
          {isUploading ? (
            <div className="rm-drop is-busy">
              <PageLoader compact label="Uploading your resume…" />
            </div>
          ) : uploadedFile ? (
            <div
              className={`rm-file${dragActive ? " is-drag" : ""}`}
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
            >
              <span className="rm-file__icon" aria-hidden="true">
                <HiDocumentText size={18} />
              </span>
              <span className="rm-file__text">
                <span className="rm-file__name" title={uploadedFile.fileName}>
                  {uploadedFile.fileName}
                </span>
                <span className="rm-file__meta rm-file__meta--ok">
                  <HiCheck size={14} aria-hidden="true" /> Uploaded
                </span>
              </span>
              {fileInput}
              <label htmlFor={inputId} className="ws-btn ws-ghost">
                Upload another<span className="rm-sr"> file</span>
              </label>
            </div>
          ) : (
            <label
              htmlFor={inputId}
              className={`rm-drop${dragActive ? " is-drag" : ""}`}
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
            >
              {fileInput}
              <span className="rm-drop__icon" aria-hidden="true">
                <HiCloudArrowUp size={20} />
              </span>
              <span className="rm-drop__title">
                {dragActive ? "Release to upload" : "Drop your résumé here"}
              </span>
              <span className="rm-drop__sub">
                or <span className="rm-drop__link">browse files</span>
              </span>
              <span className="rm-drop__meta">PDF, DOC, DOCX or TXT · up to 10 MB</span>
            </label>
          )}

          {uploadedFile && (
            <ResumeActionFields
              value={selectedOption}
              onChange={setSelectedOption}
              jobDescription={jobDescription}
              onJobDescriptionChange={setJobDescription}
              hasSavedResume={hasSavedResume}
              disabled={busy}
            />
          )}
        </div>
      </Dialog>

      <ResumeCreationLoader isVisible={running === "createResume"} />
      <ATSCheckingLoader isVisible={running === "checkATS"} />
      <JobMatchingLoader isVisible={running === "jobMatching"} />
    </>
  );
};

export default ResumeUploadModal;
