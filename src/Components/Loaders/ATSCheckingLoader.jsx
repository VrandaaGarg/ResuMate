// src/Components/Loaders/ATSCheckingLoader.jsx
import TaskLoader from "./TaskLoader";

const ATSCheckingLoader = ({ isVisible }) => (
  <TaskLoader
    isVisible={isVisible}
    title="Checking ATS compatibility"
    detail="Reviewing structure, keywords and formatting the way applicant tracking systems read them."
  />
);

export default ATSCheckingLoader;
