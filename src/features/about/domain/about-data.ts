import { z } from "zod";

const aboutDataSchema = z.object({
  commit: z.string().nullable(),
  builtOn: z.iso.date(),
  libraries: z.array(
    z.object({
      name: z.string(),
      version: z.string(),
      license: z.string().nullable(),
    }),
  ),
});

export type AboutData = z.infer<typeof aboutDataSchema>;

// Returns null for anything that is not the generated file, so the page can show its error state.
export function parseAboutData(raw: string): AboutData | null {
  try {
    const parsed = aboutDataSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
