// Module-level registry so only the top-most dialog is interactive and
// the body scroll lock is released exactly when the last dialog leaves.
let stack = [];
const listeners = new Set();
let saved = null;

const syncScrollLock = () => {
  const body = document.body;
  if (stack.length && !saved) {
    const width = document.documentElement.clientWidth;
    saved = { overflow: body.style.overflow, paddingRight: body.style.paddingRight };
    body.style.overflow = "hidden";
    const released = document.documentElement.clientWidth - width;
    if (released > 0) body.style.paddingRight = `${released}px`;
  } else if (!stack.length && saved) {
    body.style.overflow = saved.overflow;
    body.style.paddingRight = saved.paddingRight;
    saved = null;
  }
};

const emit = () => listeners.forEach((listener) => listener());

export const pushDialog = (id) => {
  if (stack.includes(id)) return;
  stack = [...stack, id];
  syncScrollLock();
  emit();
};

export const removeDialog = (id) => {
  if (!stack.includes(id)) return;
  stack = stack.filter((entry) => entry !== id);
  syncScrollLock();
  emit();
};

export const subscribeDialogs = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const getDialogStack = () => stack;
