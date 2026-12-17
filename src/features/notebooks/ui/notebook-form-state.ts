export type NotebookFormState = {
  fieldErrors?: { name?: string };
  formError?: string;
  // Set once the notebook is saved, so that the dialog can close.
  done?: boolean;
};
