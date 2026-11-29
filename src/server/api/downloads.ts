/**
 * HTTP handlers for downloads. The work happens in ../downloads.ts.
 *
 *   POST   /api/downloads                 body: StartDownloadRequest → StartDownloadResponse
 *   GET    /api/downloads                 → DownloadsResponse (jobs + what's on disk)
 *   DELETE /api/downloads/jobs/:id        cancel a job, or dismiss a failed one
 *   GET    /api/downloads/files/:id       the video (supports Range, so seeking works)
 *   DELETE /api/downloads/files/:id       delete a downloaded episode
 *   GET    /api/downloads/subtitles/:id   its subtitle file
 */
import type { BunRequest } from "bun";
import type { DownloadsResponse, StartDownloadRequest, StartDownloadResponse } from "@shared/types";
import { AniCliError } from "../ani-cli";
import * as downloads from "../downloads";
import { errorResponse } from "./respond";

export async function handleStartDownload(req: Request): Promise<Response> {
  try {
    const body = (await req.json().catch(() => null)) as Partial<StartDownloadRequest> | null;
    if (!body || typeof body.q !== "string" || typeof body.title !== "string" || !Array.isArray(body.episodes)) {
      throw new AniCliError("Expected { q, index, title, mode, episodes }", 400);
    }
    const jobs = await downloads.enqueue({
      q: body.q,
      index: Number(body.index),
      title: body.title,
      mode: body.mode === "dub" ? "dub" : "sub",
      episodes: body.episodes.map(String),
      quality: typeof body.quality === "string" ? body.quality : undefined,
    });
    return Response.json({ jobs } satisfies StartDownloadResponse);
  } catch (err) {
    return errorResponse(req, err);
  }
}

export async function handleListDownloads(req: Request): Promise<Response> {
  try {
    const library = await downloads.listLibrary();
    return Response.json({ jobs: downloads.listJobs(), library } satisfies DownloadsResponse);
  } catch (err) {
    return errorResponse(req, err);
  }
}

export function handleCancelDownload(req: BunRequest<"/api/downloads/jobs/:id">): Response {
  return downloads.cancel(req.params.id)
    ? new Response(null, { status: 204 })
    : Response.json({ error: "No such download" }, { status: 404 });
}

export async function handleDeleteFile(req: BunRequest<"/api/downloads/files/:id">): Promise<Response> {
  try {
    return (await downloads.deleteFile(req.params.id))
      ? new Response(null, { status: 204 })
      : Response.json({ error: "No such file" }, { status: 404 });
  } catch (err) {
    return errorResponse(req, err);
  }
}

export async function handleGetFile(req: BunRequest<"/api/downloads/files/:id">): Promise<Response> {
  const entry = await downloads.lookupFile(req.params.id);
  if (!entry) return new Response("Not found", { status: 404 });
  return serveFile(req, entry.video);
}

export async function handleGetSubtitles(req: BunRequest<"/api/downloads/subtitles/:id">): Promise<Response> {
  const entry = await downloads.lookupFile(req.params.id);
  if (!entry?.subtitles) return new Response("Not found", { status: 404 });
  return serveFile(req, entry.subtitles);
}

/** Serves a file, answering `Range: bytes=a-b` with 206 so the <video> can seek. */
async function serveFile(req: Request, path: string): Promise<Response> {
  const file = Bun.file(path);
  if (!(await file.exists())) return new Response("Not found", { status: 404 });
  const size = file.size;
  const headers = { "Accept-Ranges": "bytes", "Content-Type": file.type };

  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
  if (!range || (!range[1] && !range[2])) {
    return new Response(file, { headers });
  }

  // "bytes=-500" means the last 500 bytes.
  const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
  let end = range[1] && range[2] ? Number(range[2]) : size - 1;
  end = Math.min(end, size - 1);
  if (start > end || start >= size) {
    return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
  }
  return new Response(file.slice(start, end + 1), {
    status: 206,
    headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${size}` },
  });
}
