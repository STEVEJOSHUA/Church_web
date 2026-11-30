import axios from "axios";
import { API_BASE_URL, API_ENDPOINTS } from "@/utils/constants";

export type UploadPurpose =
  | "announcement"
  | "blessing_request"
  | "blessing_reply"
  | "person_avatar"
  | "baptism_certificate";

export async function uploadFile(file: File, purpose: UploadPurpose): Promise<string> {
  const token = localStorage.getItem("access_token");
  const form = new FormData();
  form.append("purpose", purpose);
  form.append("file", file);
  const res = await axios.post<{ success: boolean; data: { url: string }; message: string }>(
    `${API_BASE_URL}${API_ENDPOINTS.UPLOADS}`,
    form,
    {
      headers: {
        Authorization: token ? `Bearer ${token}` : "",
        "Content-Type": "multipart/form-data",
      },
    }
  );
  if (!res.data?.data?.url) {
    throw new Error("Upload failed");
  }
  return res.data.data.url;
}
