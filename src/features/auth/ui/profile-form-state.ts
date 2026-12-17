export type ProfileFormState<Fields extends string> = {
  fieldErrors?: Partial<Record<Fields, string>>;
  formError?: string;
  notice?: string;
};
