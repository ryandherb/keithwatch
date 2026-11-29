/**
 * Download manager: queues episode downloads, runs them through
 * `aniCli.downloadEpisode`, and keeps the downloads folder in order.
 *
 * Layout on disk (KEITHWATCH_DOWNLOAD_DIR, default ~/Videos/keithwatch):
 *
 *   <Show title>/<sub|dub>/meta.json          { query, index, title, mode }
 *   <Show title>/<sub|dub>/Episode 3.mp4
 *   <Show title>/<sub|dub>/Episode 3.vtt      (subtitles, when there are any)
 *   .partial/<job id>/                        ani-cli downloads here first
 *
 * Each download goes into its own staging folder and is moved into place when
 * it finishes. ani-cli's file name doesn't matter, and a cancelled or failed
 * download is cleaned up by deleting one folder.
 *
 * Jobs live in memory only. Finished episodes are found by scanning the
 * folder, so they survive a restart. A download that was running when the
 * server stopped is lost (its staging folder is removed on startup).
 */
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import type {
  DownloadedEpisode,
  DownloadedShow,
  DownloadJob,
  StartDownloadRequest,
  TranslationMode,
} from "@shared/types";
import * as aniCli from "./ani-cli";

export const DOWNLOAD_DIR = process.env.KEITHWATCH_DOWNLOAD_DIR ?? join(homedir(), "Videos", "keithwatch");
const PARTIAL_DIR = join(DOWNLOAD_DIR, ".partial");
/** Each ani-cli/yt-dlp download already opens 16 connections, so 1 at a time by default. */
const MAX_CONCURRENT = Math.max(1, Number(process.env.KEITHWATCH_MAX_DOWNLOADS) || 1);
/** Failed/cancelled jobs stay listed this long so the user sees what happened. */
const FINISHED_JOB_TTL_MS = 60 * 60 * 1000;

interface Job extends DownloadJob {
  quality?: string;
  controller: AbortController;
  finishedAt?: number;
}

const jobs = new Map<string, Job>();

// Leftovers from downloads that were running when the server last stopped.
const ready = rm(PARTIAL_DIR, { recursive: true, force: true }).catch((err) =>
  console.warn("downloads: couldn't clear old partial downloads:", err),
);

// Downloads run in their own process group (see spawnLines), so they would
// outlive the server. Stop them when it exits or `bun --hot` reloads this file.
function abortAll() {
  for (const job of jobs.values()) job.controller.abort();
}
for (const sig of ["SIGINT", "SIGTERM"] as const) {
  process.once(sig, () => {
    abortAll();
    process.exit(sig === "SIGINT" ? 130 : 143);
  });
}
import.meta.hot?.dispose(abortAll);

// ---------------------------------------------------------------------------
// Jobs
// ---------------------------------------------------------------------------

/**
 * Queues the requested episodes. An episode already queued, downloading or on
 * disk is skipped; one that failed before is retried.
 */
export async function enqueue(req: StartDownloadRequest): Promise<DownloadJob[]> {
  const title = req.title.trim() || req.q;
  if (!Array.isArray(req.episodes) || req.episodes.length === 0) {
    throw new aniCli.AniCliError("No episodes to download", 400);
  }
  const library = await listLibrary();
  const onDisk = new Set(
    library
      .filter((show) => show.title === title && show.mode === req.mode)
      .flatMap((show) => show.episodes.map((e) => e.episode)),
  );

  const added: DownloadJob[] = [];
  for (const episode of req.episodes) {
    if (onDisk.has(episode)) continue;
    const existing = findJob(title, req.mode, episode);
    if (existing && (existing.status === "queued" || existing.status === "downloading")) continue;
    if (existing) jobs.delete(existing.id);

    const job: Job = {
      id: crypto.randomUUID(),
      query: req.q,
      index: req.index,
      title,
      mode: req.mode,
      episode,
      quality: req.quality,
      status: "queued",
      createdAt: Date.now(),
      controller: new AbortController(),
    };
    jobs.set(job.id, job);
    added.push(toPublic(job));
  }
  pump();
  return added;
}

/** Jobs to show: queued and running ones, plus recent failures and cancellations. */
export function listJobs(): DownloadJob[] {
  const now = Date.now();
  for (const job of jobs.values()) {
    if (job.finishedAt && now - job.finishedAt > FINISHED_JOB_TTL_MS) jobs.delete(job.id);
  }
  return [...jobs.values()].map(toPublic);
}

/** Cancels a queued or running job, or dismisses a finished one. */
export function cancel(id: string): boolean {
  const job = jobs.get(id);
  if (!job) return false;
  if (job.status === "queued" || job.status === "downloading") {
    job.controller.abort();
    if (job.status === "queued") finish(job, "cancelled");
  } else {
    jobs.delete(id);
  }
  return true;
}

function findJob(title: string, mode: TranslationMode, episode: string): Job | undefined {
  for (const job of jobs.values()) {
    if (job.title === title && job.mode === mode && job.episode === episode) return job;
  }
}

function toPublic({ controller, finishedAt, quality, ...job }: Job): DownloadJob {
  return job;
}

function finish(job: Job, status: "done" | "failed" | "cancelled", error?: string) {
  job.status = status;
  job.error = error;
  job.finishedAt = Date.now();
  // A finished episode shows up in the library instead.
  if (status === "done") jobs.delete(job.id);
}

/** Starts queued jobs, oldest first, up to MAX_CONCURRENT at once. */
function pump() {
  const all = [...jobs.values()];
  let running = all.filter((j) => j.status === "downloading").length;
  for (const job of all) {
    if (running >= MAX_CONCURRENT) break;
    if (job.status !== "queued") continue;
    running++;
    job.status = "downloading";
    runJob(job).finally(pump);
  }
}

async function runJob(job: Job) {
  await ready;
  const staging = join(PARTIAL_DIR, job.id);
  const { signal } = job.controller;
  try {
    const result = await aniCli.downloadEpisode(job.query, job.index, job.episode, {
      mode: job.mode,
      quality: job.quality,
      dir: staging,
      signal,
      onProgress: (progress) => Object.assign(job, progress),
    });

    let subtitles = result.subtitles[0] ?? null;
    if (!subtitles) subtitles = await fetchSubtitles(job, staging, signal);
    signal.throwIfAborted();

    const showDir = await ensureShowDir(job);
    const base = join(showDir, `Episode ${job.episode}`);
    await rename(result.video, `${base}${extname(result.video)}`);
    if (subtitles) await rename(subtitles, `${base}${extname(subtitles)}`);
    finish(job, "done");
  } catch (err) {
    if (signal.aborted) {
      finish(job, "cancelled");
    } else {
      console.error(`download of ${job.title} episode ${job.episode} failed:`, err);
      finish(job, "failed", err instanceof Error ? err.message : String(err));
    }
  } finally {
    await rm(staging, { recursive: true, force: true }).catch(() => {});
  }
}

/**
 * ani-cli's download may not include subtitles. If the stream has an English
 * track, save it next to the video. Best effort: a failure here doesn't fail
 * the download.
 */
async function fetchSubtitles(job: Job, dir: string, signal: AbortSignal): Promise<string | null> {
  try {
    const links = await aniCli.streamLinks(job.query, job.index, job.episode, { mode: job.mode, signal });
    if (!links.subtitles) return null;
    const res = await fetch(links.subtitles, {
      headers: links.referer ? { Referer: links.referer } : {},
      signal,
    });
    if (!res.ok) return null;
    const ext = extname(new URL(links.subtitles).pathname) || ".vtt";
    const path = join(dir, `subtitles${ext}`);
    await Bun.write(path, res);
    return path;
  } catch (err) {
    if (!signal.aborted) {
      const reason = err instanceof Error ? err.message : String(err);
      console.warn(`No subtitles for ${job.title} episode ${job.episode}: ${reason}`);
    }
    return null;
  }
}

// ---------------------------------------------------------------------------
// Library (what's on disk)
// ---------------------------------------------------------------------------

interface ShowMeta {
  query: string;
  index: number;
  title: string;
  mode: TranslationMode;
}

interface FileEntry {
  video: string;
  subtitles: string | null;
}

/** Paths of the files behind each DownloadedEpisode id, from the last scan. */
let fileIndex = new Map<string, FileEntry>();

const VIDEO_FILE = /^Episode (\d+(?:\.\d+)?)\.(mp4|mkv)$/;
const SUBTITLE_EXTS = [".vtt", ".srt", ".ass"];

async function ensureShowDir(job: Job): Promise<string> {
  const dir = join(DOWNLOAD_DIR, safeName(job.title), job.mode);
  await mkdir(dir, { recursive: true });
  const meta: ShowMeta = { query: job.query, index: job.index, title: job.title, mode: job.mode };
  await writeFile(join(dir, "meta.json"), JSON.stringify(meta, null, 2));
  return dir;
}

/** Scans the downloads folder. Folders without a valid meta.json are skipped. */
export async function listLibrary(): Promise<DownloadedShow[]> {
  await ready;
  const shows: DownloadedShow[] = [];
  const index = new Map<string, FileEntry>();

  for (const showName of await readdirSafe(DOWNLOAD_DIR)) {
    if (showName.startsWith(".")) continue;
    for (const mode of ["sub", "dub"] as const) {
      const dir = join(DOWNLOAD_DIR, showName, mode);
      const meta = await readMeta(dir);
      if (!meta) continue;

      const files = await readdirSafe(dir);
      const episodes: DownloadedEpisode[] = [];
      for (const file of files) {
        const match = VIDEO_FILE.exec(file);
        if (!match) continue;
        const episode = match[1]!;
        const subsFile = SUBTITLE_EXTS.map((ext) => `Episode ${episode}${ext}`).find((f) => files.includes(f));
        const id = Buffer.from(`${showName}/${mode}/${episode}`).toString("base64url");
        const size = (await stat(join(dir, file)).catch(() => null))?.size ?? 0;
        index.set(id, { video: join(dir, file), subtitles: subsFile ? join(dir, subsFile) : null });
        episodes.push({
          id,
          episode,
          size,
          subtitles: subsFile ? `/api/downloads/subtitles/${id}` : null,
        });
      }
      if (episodes.length === 0) continue;
      episodes.sort((a, b) => Number(a.episode) - Number(b.episode));
      shows.push({ ...meta, mode, episodes });
    }
  }

  fileIndex = index;
  return shows.sort((a, b) => a.title.localeCompare(b.title));
}

/** Files for a DownloadedEpisode id. Ids only ever come from a scan, never become paths. */
export async function lookupFile(id: string): Promise<FileEntry | null> {
  if (!fileIndex.has(id)) await listLibrary();
  return fileIndex.get(id) ?? null;
}

/** Deletes a downloaded episode (and its subtitles). */
export async function deleteFile(id: string): Promise<boolean> {
  const entry = await lookupFile(id);
  if (!entry) return false;
  await rm(entry.video, { force: true });
  if (entry.subtitles) await rm(entry.subtitles, { force: true });
  fileIndex.delete(id);
  return true;
}

async function readMeta(dir: string): Promise<ShowMeta | null> {
  try {
    const meta = JSON.parse(await readFile(join(dir, "meta.json"), "utf8")) as ShowMeta;
    return typeof meta.query === "string" && typeof meta.title === "string" ? meta : null;
  } catch {
    return null;
  }
}

async function readdirSafe(dir: string): Promise<string[]> {
  return readdir(dir).catch(() => []);
}

/** A show title as a folder name: no path separators or characters Windows rejects. */
function safeName(title: string): string {
  const name = title
    .replace(/[/\\:*?"<>|\x00-\x1f]/g, "_")
    .replace(/^[.\s]+|[.\s]+$/g, "")
    .slice(0, 150);
  return name || "Untitled";
}

function extname(path: string): string {
  const match = /\.[A-Za-z0-9]+$/.exec(path);
  return match ? match[0].toLowerCase() : "";
}
