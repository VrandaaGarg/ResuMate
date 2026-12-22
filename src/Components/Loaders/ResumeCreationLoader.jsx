// src/Components/Loaders/ResumeCreationLoader.jsx
import TaskLoader from "./TaskLoader";

const ResumeCreationLoader = ({ isVisible }) => (
  <TaskLoader
    isVisible={isVisible}
    title="Building your resume"
    detail="Reading your file and arranging its details into an editable resume."
  />
);

export default ResumeCreationLoader;
