/**
 * Live view of the server's downloads, shared by every component that uses
 * it: one poller runs while anything is subscribed, quickly while a download
 * is active and slowly otherwise.
 */
import type { DownloadedEpisode, DownloadJob, DownloadsResponse, TranslationMode } from "@shared/types";
import { useCallback, useSyncExternalStore } from "react";
import { listDownloads } from "./api/downloads";

const ACTIVE_POLL_MS = 1500;
const IDLE_POLL_MS = 15_000;

interface Snapshot {
  data: DownloadsResponse | null;
  /** True once the first request has finished, even if it failed. */
  loaded: boolean;
}

let snapshot: Snapshot = { data: null, loaded: false };
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;
let inFlight: Promise<void> | null = null;

function emit(next: Snapshot) {
  snapshot = next;
  for (const listener of listeners) listener();
}

/** Fetches now and reschedules the next poll. Safe to call after any change. */
export function refreshDownloads(): Promise<void> {
  inFlight ??= listDownloads()
    .then((data) => emit({ data, loaded: true }))
    .catch((err) => {
      console.warn("Couldn't load downloads:", err);
      if (!snapshot.loaded) emit({ ...snapshot, loaded: true });
    })
    .finally(() => {
      inFlight = null;
      schedule();
    });
  return inFlight;
}

function schedule() {
  clearTimeout(timer);
  if (listeners.size === 0) return;
  const active = snapshot.data?.jobs.some((j) => j.status === "queued" || j.status === "downloading");
  timer = setTimeout(refreshDownloads, active ? ACTIVE_POLL_MS : IDLE_POLL_MS);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) refreshDownloads();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) clearTimeout(timer);
  };
}

export type EpisodeDownloadState =
  | { kind: "none" }
  | { kind: "job"; job: DownloadJob }
  | { kind: "downloaded"; file: DownloadedEpisode };

export function useDownloads() {
  const { data, loaded } = useSyncExternalStore(subscribe, () => snapshot);

  /** Where one episode stands. Shows are matched by title, like the server does. */
  const stateFor = useCallback(
    (title: string, mode: TranslationMode, episode: string): EpisodeDownloadState => {
      const show = data?.library.find((s) => s.title === title && s.mode === mode);
      const file = show?.episodes.find((e) => e.episode === episode);
      if (file) return { kind: "downloaded", file };
      const job = data?.jobs.find((j) => j.title === title && j.mode === mode && j.episode === episode);
      return job ? { kind: "job", job } : { kind: "none" };
    },
    [data],
  );

  return { data, loaded, stateFor, refresh: refreshDownloads };
}
