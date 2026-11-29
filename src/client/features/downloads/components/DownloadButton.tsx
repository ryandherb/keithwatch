import type { TranslationMode } from "@shared/types";
import { AlertCircle, Check, Clock, Download, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { cancelDownload, startDownloads } from "../api/downloads";
import { refreshDownloads, type EpisodeDownloadState } from "../useDownloads";

export interface DownloadTarget {
    query: string;
    index: number;
    title: string;
    mode: TranslationMode;
}

/** Queues episodes and refreshes the shared download state. */
export async function queueDownloads(target: DownloadTarget, episodes: string[]) {
    if (episodes.length === 0) return;
    await startDownloads({ q: target.query, index: target.index, title: target.title, mode: target.mode, episodes });
    await refreshDownloads();
}

/** Circular progress; indeterminate (spinning) when the percentage is unknown. */
export function ProgressRing({ percent, size = 16 }: { percent?: number; size?: number }) {
    const r = 7;
    const circumference = 2 * Math.PI * r;
    const known = percent != null;
    return (
        <svg
            className={known ? "progress-ring" : "progress-ring progress-ring--indeterminate"}
            width={size}
            height={size}
            viewBox="0 0 18 18"
            aria-hidden="true"
        >
            <circle className="progress-ring__track" cx="9" cy="9" r={r} />
            <circle
                className="progress-ring__value"
                cx="9"
                cy="9"
                r={r}
                strokeDasharray={circumference}
                strokeDashoffset={circumference * (1 - (known ? percent : 25) / 100)}
            />
        </svg>
    );
}

interface Props {
    target: DownloadTarget;
    episode: string;
    state: EpisodeDownloadState;
    /** "icon": small corner button for the episode grid. "full": labelled button. */
    variant?: "icon" | "full";
}

/** Download / cancel / retry control for one episode. */
export function DownloadButton({ target, episode, state, variant = "icon" }: Props) {
    const [busy, setBusy] = useState(false);

    const act = (fn: () => Promise<unknown>) => async () => {
        setBusy(true);
        try {
            await fn();
        } catch (err) {
            console.warn("Download action failed:", err);
            alert(err instanceof Error ? err.message : String(err));
        } finally {
            setBusy(false);
        }
    };

    let icon: ReactNode;
    let label: string;
    let text: string;
    let onClick: (() => void) | undefined;
    let status: string;

    if (state.kind === "downloaded") {
        icon = <Check size={14} aria-hidden="true" />;
        label = `Episode ${episode} downloaded`;
        text = "Downloaded";
        status = "done";
    } else if (state.kind === "job" && (state.job.status === "queued" || state.job.status === "downloading")) {
        const { job } = state;
        const jobId = job.id;
        const percent = job.percent;
        icon =
            job.status === "queued" ? (
                <Clock size={14} aria-hidden="true" />
            ) : (
                <>
                    <ProgressRing percent={percent} />
                    {variant === "icon" && <X className="download-button__cancel" size={12} aria-hidden="true" />}
                </>
            );
        const progress = job.status === "queued" ? "queued" : percent != null ? `${Math.floor(percent)}%` : "downloading";
        label = `Episode ${episode} ${progress}. Click to cancel.`;
        text = job.status === "queued" ? "Queued" : percent != null ? `${Math.floor(percent)}%` : "Downloading…";
        onClick = act(async () => {
            await cancelDownload(jobId);
            await refreshDownloads();
        });
        status = job.status;
    } else if (state.kind === "job" && state.job.status === "failed") {
        icon = <AlertCircle size={14} aria-hidden="true" />;
        label = `Episode ${episode} failed: ${state.job.error ?? "unknown error"}. Click to retry.`;
        text = "Retry download";
        onClick = act(() => queueDownloads(target, [episode]));
        status = "failed";
    } else {
        icon = <Download size={14} aria-hidden="true" />;
        label = `Download episode ${episode}`;
        text = "Download";
        onClick = act(() => queueDownloads(target, [episode]));
        status = "none";
    }

    const className = variant === "icon" ? "download-button" : "button download-button--full";
    return (
        <button
            className={className}
            data-status={status}
            title={label}
            aria-label={label}
            disabled={busy || onClick == null}
            onClick={onClick}
        >
            {icon}
            {variant === "full" && <span>{text}</span>}
        </button>
    );
}
