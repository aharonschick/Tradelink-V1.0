import { supabase } from "@/lib/supabase";

export const JOB_PHOTOS_BUCKET = "job-photos";
export const MAX_JOB_PHOTOS = 8;
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

/** Returns an English error (pass through t()) or null if the file can be uploaded. */
export function photoProblem(file: File): string | null {
  if (!file.type.startsWith("image/")) return "Only image files can be uploaded.";
  if (file.size > MAX_PHOTO_BYTES) return "Each photo must be under 10 MB.";
  return null;
}

async function uploadPhoto(folder: string, file: File): Promise<{ path?: string; error?: string }> {
  if (!supabase) return { error: "Supabase is not configured." };
  const ext = (file.name.split(".").pop() || "").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const path = `${folder}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage
    .from(JOB_PHOTOS_BUCKET)
    .upload(path, file, { contentType: file.type });
  return error ? { error: error.message } : { path };
}

/** Job photos live at "<job id>/<file>"; anyone who can see the job can see them. */
export async function uploadJobPhotos(jobId: string, files: File[]) {
  const paths: string[] = [];
  let error: string | undefined;
  for (const file of files) {
    const res = await uploadPhoto(jobId, file);
    if (res.path) paths.push(res.path);
    else error = res.error;
  }
  return { paths, error };
}

/** Chat photos live at "<job id>/chat/<pro id>/<file>"; only the homeowner and that pro can see them. */
export function uploadChatPhoto(jobId: string, workerId: string, file: File) {
  return uploadPhoto(`${jobId}/chat/${workerId}`, file);
}

export async function signPhotoUrls(paths: string[]): Promise<Record<string, string>> {
  if (!supabase || paths.length === 0) return {};
  const { data } = await supabase.storage.from(JOB_PHOTOS_BUCKET).createSignedUrls(paths, 60 * 60);
  const urls: Record<string, string> = {};
  (data || []).forEach((d) => {
    if (d.path && d.signedUrl) urls[d.path] = d.signedUrl;
  });
  return urls;
}
