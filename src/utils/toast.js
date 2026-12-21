import toast from "react-hot-toast";

// Thin aliases; the shared <AppToaster> renderer owns styling, ARIA and durations.
export const showSuccessToast = (message, options) => toast.success(message, options);

export const showErrorToast = (message, options) => toast.error(message, options);

// Returns the id; resolve with toast.success/error(msg, { id }) or toast.dismiss(id).
export const showLoadingToast = (message, options) => toast.loading(message, options);
