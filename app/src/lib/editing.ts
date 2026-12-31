/** Wraps a form's setters so that any edit also clears the last error. */
export const editing =
  (clear: () => void) =>
  <T>(set: (value: T) => void) =>
  (value: T) => {
    clear();
    set(value);
  };
