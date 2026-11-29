/**
 * Client-side wrappers for /api/downloads. Downloads run on the server; the
 * files land in its downloads folder and are played back from there.
 */
import type {
  DownloadsResponse,
  StartDownloadRequest,
  StartDownloadResponse,
} from "@shared/types";
import { getJson, sendJson } from "@/lib/api";

export const listDownloads = (signal?: AbortSignal) => getJson<DownloadsResponse>("/api/downloads", {}, signal);

export const startDownloads = (req: StartDownloadRequest) =>
  sendJson<StartDownloadResponse>("POST", "/api/downloads", req);

/** Cancels a queued/running download, or dismisses a failed one. */
export const cancelDownload = (jobId: string) => sendJson("DELETE", `/api/downloads/jobs/${encodeURIComponent(jobId)}`);

export const deleteDownload = (fileId: string) =>
  sendJson("DELETE", `/api/downloads/files/${encodeURIComponent(fileId)}`);

/** URL the <video> can play a downloaded episode from. */
export const downloadFileUrl = (fileId: string) => `/api/downloads/files/${encodeURIComponent(fileId)}`;
