// src/Components/Loaders/JobMatchingLoader.jsx
import TaskLoader from "./TaskLoader";

const JobMatchingLoader = ({ isVisible }) => (
  <TaskLoader
    isVisible={isVisible}
    title="Matching you to the job"
    detail="Comparing your resume with the job description you pasted."
  />
);

export default JobMatchingLoader;
