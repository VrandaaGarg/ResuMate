// src/Components/Loaders/TaskLoader.jsx
// Shared blocking state for long AI tasks: one calm animation, no fake steps or percentages.
import Dialog from "../Dialog/Dialog";
import PenDocument from "./PenDocument";

const TaskLoader = ({ isVisible, title, detail }) => (
  <Dialog open={Boolean(isVisible)} busy size="sm" ariaLabel={title}>
    <div className="rm-task" role="status" aria-live="polite">
      <PenDocument />
      <h2 className="rm-task__title">{title}</h2>
      <p className="rm-task__detail">{detail}</p>
      <p className="rm-task__note">This can take a little while. Please keep this tab open.</p>
    </div>
  </Dialog>
);

export default TaskLoader;
