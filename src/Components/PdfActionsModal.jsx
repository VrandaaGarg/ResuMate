// src/Components/PdfActionsModal.jsx
import { useState } from "react";
import { HiDocumentText, HiSquare3Stack3D } from "react-icons/hi2";
import toast from "react-hot-toast";

import Dialog from "./Dialog/Dialog";
import ResumeActionFields from "./Dialog/ResumeActionFields";
import useResumeAction from "./Dialog/useResumeAction";
import ResumeCreationLoader from "./Loaders/ResumeCreationLoader";
import ATSCheckingLoader from "./Loaders/ATSCheckingLoader";
import JobMatchingLoader from "./Loaders/JobMatchingLoader";

const PdfActionsModal = ({ isOpen, onClose, selectedResume }) => {
  const [selectedOption, setSelectedOption] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  // Keep the file name on screen while the dialog animates out.
  const [shownResume, setShownResume] = useState(selectedResume);
  if (selectedResume && selectedResume !== shownResume) {
    setShownResume(selectedResume);
  }

  const resetState = () => {
    setSelectedOption("");
    setJobDescription("");
  };

  const { running, run, hasSavedResume, submitLabel } = useResumeAction({
    onDone: () => {
      resetState();
      onClose();
    },
  });

  const handleProcess = () => {
    if (!selectedResume) {
      toast.error("No resume selected");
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
      fileId: selectedResume.id,
      ownerId: selectedResume.userId,
      jobDescription,
      file: selectedResume,
    });
  };

  const handleClose = () => {
    if (running) return;
    resetState();
    onClose();
  };

  return (
    <>
      <Dialog
        open={isOpen}
        onClose={handleClose}
        busy={Boolean(running)}
        title="Use this resume"
        description="Pick one action to run on the file below."
        icon={<HiSquare3Stack3D size={18} />}
        onSubmit={handleProcess}
        footer={
          <>
            <button
              type="button"
              className="ws-btn ws-ghost"
              onClick={handleClose}
              disabled={Boolean(running)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="ws-btn ws-primary"
              disabled={Boolean(running) || !selectedOption}
            >
              {running ? "Working…" : submitLabel(selectedOption)}
            </button>
          </>
        }
      >
        <div className="rm-stack">
          {shownResume && (
            <div className="rm-file">
              <span className="rm-file__icon" aria-hidden="true">
                <HiDocumentText size={18} />
              </span>
              <span className="rm-file__text">
                <span className="rm-file__meta">Selected file</span>
                <span className="rm-file__name" title={shownResume.fileName}>
                  {shownResume.fileName}
                </span>
              </span>
            </div>
          )}

          <ResumeActionFields
            value={selectedOption}
            onChange={setSelectedOption}
            jobDescription={jobDescription}
            onJobDescriptionChange={setJobDescription}
            hasSavedResume={hasSavedResume}
            disabled={Boolean(running)}
          />
        </div>
      </Dialog>

      <ResumeCreationLoader isVisible={running === "createResume"} />
      <ATSCheckingLoader isVisible={running === "checkATS"} />
      <JobMatchingLoader isVisible={running === "jobMatching"} />
    </>
  );
};

export default PdfActionsModal;
