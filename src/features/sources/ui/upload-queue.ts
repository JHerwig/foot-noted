export type FileUploadResult =
  | { status: "uploaded" }
  | { status: "failed"; message: string }
  | { status: "quota-exceeded"; message: string };

export type UploadFailure = { fileName: string; message: string };

export type UploadBatchReport = {
  failures: UploadFailure[];
  // Set when the quota ended the batch: this file and all after it were not uploaded.
  quota: { message: string; notUploaded: number } | null;
};

// One file after the other keeps the order of the selection and makes it deterministic which
// files still fit into the quota.
export async function uploadInOrder<T extends { name: string }>(
  files: readonly T[],
  uploadOne: (file: T) => Promise<FileUploadResult>,
  onFileDone: (finished: number) => void = () => undefined,
): Promise<UploadBatchReport> {
  const failures: UploadFailure[] = [];
  for (const [index, file] of files.entries()) {
    const result = await uploadOne(file);
    onFileDone(index + 1);
    if (result.status === "failed") failures.push({ fileName: file.name, message: result.message });
    if (result.status === "quota-exceeded") {
      return { failures, quota: { message: result.message, notUploaded: files.length - index } };
    }
  }
  return { failures, quota: null };
}

// A single file needs no name, in a larger selection every message says which file it is about.
export function reportMessages(report: UploadBatchReport, fileCount: number): string[] {
  const named = fileCount > 1;
  const messages = report.failures.map((failure) =>
    named ? `${failure.fileName}: ${failure.message}` : failure.message,
  );
  if (report.quota) {
    const { message, notUploaded } = report.quota;
    messages.push(
      named
        ? `${message} ${notUploaded} von ${fileCount} Dateien wurden nicht hochgeladen.`
        : message,
    );
  }
  return messages;
}

// A single file keeps the plain label, a selection shows how many files are through.
export function uploadingLabel(finished: number, total: number): string {
  return total > 1 ? `Wird hochgeladen … (${finished}/${total})` : "Wird hochgeladen …";
}
