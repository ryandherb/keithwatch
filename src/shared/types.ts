/**
 * Types shared by the client and the server (API request/response shapes).
 */

/**
 * One row of an ani-cli search. ani-cli identifies results by their 1-based
 * position for a given query, so `index` + the original query is how you refer
 * to this anime in later requests (episodes, links).
 */
export interface SearchResult {
  index: number;
  title: string;
  image?: string;
}

export type TranslationMode = "sub" | "dub";

/**
 * Stream URLs for one episode. In API responses these are same-origin
 * /api/stream?url=... paths (the server adds the Referer the host requires).
 */
export interface StreamLinks {
  /** Every quality ani-cli found, best first. `quality` is the height, e.g. "1080". */
  links: { quality: string; url: string }[];
  /** The link matching the requested quality. */
  selected: string;
  /** English subtitle track (.vtt), if any. */
  subtitles: string | null;
}

export interface SearchResponse {
  query: string;
  results: SearchResult[];
}

export interface EpisodesResponse {
  episodes: string[];
}

export type LinksResponse = StreamLinks;

export interface ApiError {
  error: string;
}

export interface StatusResponse {
  aniCli: { installed: boolean; path: string | null };
  /**
   * Tools ani-cli downloads with: yt-dlp (or ffmpeg) for HLS streams, aria2c
   * for mp4. Each value is the tool's path, or null if it isn't installed.
   */
  downloaders: { ytDlp: string | null; ffmpeg: string | null; aria2c: string | null };
}

// ---------------------------------------------------------------------------
// Downloads
// ---------------------------------------------------------------------------

export type DownloadStatus = "queued" | "downloading" | "done" | "failed" | "cancelled";

/** One episode download, from queued until it finishes (or fails). */
export interface DownloadJob {
  id: string;
  query: string;
  index: number;
  title: string;
  mode: TranslationMode;
  episode: string;
  status: DownloadStatus;
  /** 0–100, when the downloader reports it. */
  percent?: number;
  speed?: string;
  eta?: string;
  /** How much video is saved so far, when no percentage is known (ffmpeg). */
  elapsed?: string;
  error?: string;
  /** ms since epoch */
  createdAt: number;
}

export interface DownloadedEpisode {
  /** Opaque id: pass to /api/downloads/files/:id. */
  id: string;
  episode: string;
  /** Bytes */
  size: number;
  /** Same-origin URL of a subtitle file saved with the episode, if any. */
  subtitles: string | null;
}

/** One show + translation mode on disk, with its downloaded episodes. */
export interface DownloadedShow {
  query: string;
  index: number;
  title: string;
  mode: TranslationMode;
  /** Sorted by episode number. */
  episodes: DownloadedEpisode[];
}

export interface DownloadsResponse {
  /** Downloads still running or queued, plus recent failures/cancellations. */
  jobs: DownloadJob[];
  library: DownloadedShow[];
}

export interface StartDownloadRequest {
  q: string;
  index: number;
  title: string;
  mode: TranslationMode;
  episodes: string[];
  quality?: string;
}

export interface StartDownloadResponse {
  jobs: DownloadJob[];
}
// ---------------------------------------------------------------------------
// Anime info (from AniList, matched by title)
// ---------------------------------------------------------------------------

/** Details about a show from AniList. ani-cli itself only knows titles. */
export interface AnimeInfo {
  /** Plain text; paragraphs separated by blank lines. */
  description: string | null;
  /** AniList's average score, 0–100. */
  score: number | null;
  genres: string[];
  /** Total episodes, when AniList knows it (null for airing shows). */
  episodes: number | null;
  /** AniList status, e.g. "FINISHED", "RELEASING". */
  status: string | null;
  seasonYear: number | null;
  /** The show's AniList page. */
  siteUrl: string;
}
