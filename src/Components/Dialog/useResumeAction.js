// Shared runner for the "what to do with this file" actions used by the upload and file-actions dialogs.
import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";

import { auth } from "../../firebase";
import { createResume } from "../../db/database";
import {
  parseResumeFromUpload,
  checkATSFromUpload,
  matchJDFromFile,
} from "../../utils/ai";
import { toResumeFormat } from "../../utils/resumeImport";
import { useResumeData } from "../../Contexts/ResumeDataContext";

const SUBMIT_LABELS = {
  createResume: "Create resume",
  checkATS: "Check ATS score",
  jobMatching: "Analyze job fit",
};

// onCreated replaces the usual move to the designer once a résumé is saved.
const useResumeAction = ({ onDone, onCreated }) => {
  const navigate = useNavigate();
  const { resume, setResume } = useResumeData();
  const [running, setRunning] = useState(null);
  const lockRef = useRef(false);
  const mountedRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const hasSavedResume = Boolean(resume);

  const submitLabel = (action) => {
    if (action === "createResume" && hasSavedResume) return "Replace saved resume";
    return SUBMIT_LABELS[action] || "Continue";
  };

  const release = () => {
    lockRef.current = false;
    if (mountedRef.current) setRunning(null);
  };

  const run = async ({ action, fileId, ownerId, jobDescription, file }) => {
    if (lockRef.current || !SUBMIT_LABELS[action]) return;

    const initiatingUid = auth.currentUser?.uid;
    if (!initiatingUid) {
      toast.error("Please sign in to continue.");
      return;
    }
    // Older file metadata may lack userId; it's only usable by the signed-in account that lists it.
    if (ownerId && ownerId !== initiatingUid) {
      toast.error("This file belongs to a different account.");
      return;
    }

    const sameAccount = () => auth.currentUser?.uid === initiatingUid;
    const isCurrent = () => mountedRef.current && sameAccount();
    const source = { fileName: file?.fileName ?? "", userId: initiatingUid };

    lockRef.current = true;
    setRunning(action);

    try {
      if (action === "createResume") {
        const parsedData = await parseResumeFromUpload(fileId);
        if (!isCurrent()) return release();

        const transformedData = toResumeFormat(parsedData);
        if (!transformedData.name || transformedData.name.trim() === "") {
          transformedData.name = "User";
        }
        await createResume(transformedData, { expectedUid: initiatingUid });
        // Saved already: keep the context in step if it's still the same account.
        if (sameAccount()) setResume(transformedData);
        if (!isCurrent()) return release();

        release();
        toast.success("Resume created successfully!");
        onDone();
        if (onCreated) onCreated();
        else navigate("/resume");
      } else if (action === "checkATS") {
        const atsData = await checkATSFromUpload(fileId);
        if (!isCurrent()) return release();

        release();
        toast.success(`ATS Score: ${atsData.atsScore}/100`);
        onDone();
        navigate("/ats-checker", {
          state: { atsResult: atsData, uploadedFile: source },
        });
      } else {
        const jobFitResult = await matchJDFromFile(fileId, jobDescription, "concise");
        if (!isCurrent()) return release();

        release();
        toast.success("Job fit analysis complete!");
        onDone();
        navigate("/job-fit-analyzer", {
          state: { aiResult: jobFitResult, jobDescription, uploadedFile: source },
        });
      }
    } catch (error) {
      console.error("Processing error:", error);
      const stale = !isCurrent();
      release();
      if (!stale) toast.error("Failed to process resume. Please try again.");
    }
  };

  return { running, run, hasSavedResume, submitLabel };
};

export default useResumeAction;
