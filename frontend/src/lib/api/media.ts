import { apiFetch, toQuery } from "@/lib/api/client";
import type { MediaUploadPurpose, MediaUploadResponse } from "@/lib/api/types";

export const mediaApi = {
  upload(file: File, purpose: MediaUploadPurpose = "kyc") {
    const form = new FormData();
    form.append("file", file);
    return apiFetch<MediaUploadResponse>(
      `/media/upload${toQuery({ purpose })}`,
      {
        method: "POST",
        body: form,
      },
    );
  },

  /** Public KYC selfie upload via handoffToken (no JWT). */
  uploadKycHandoff(token: string, file: File) {
    const form = new FormData();
    form.append("file", file);
    return apiFetch<MediaUploadResponse>(
      `/media/kyc-handoff/${encodeURIComponent(token)}/upload`,
      {
        method: "POST",
        auth: false,
        body: form,
      },
    );
  },
};
