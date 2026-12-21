// src/Components/Loaders/PageLoader.jsx
// Keep this dependency-free: it renders during boot and as the Suspense fallback.
// The static copy in index.html (#root) must stay visually identical.

const PageLoader = ({ fullScreen = true }) => {
  const wrapperClass = fullScreen
    ? "fixed inset-0 z-50 bg-white"
    : "min-h-[60vh] w-full";

  return (
    <div
      role="status"
      aria-live="polite"
      className={`${wrapperClass} flex flex-col items-center justify-center gap-3`}
    >
      <span
        aria-hidden="true"
        className="h-8 w-8 rounded-full border-[3px] border-sky-100 border-t-sky-600 animate-spin motion-reduce:animate-none"
      />
      <span aria-hidden="true" className="text-sm text-gray-500">
        Loading…
      </span>
      <span className="sr-only">Loading content, please wait</span>
    </div>
  );
};

export default PageLoader;
