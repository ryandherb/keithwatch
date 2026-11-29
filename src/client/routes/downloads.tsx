import { cancelDownload, deleteDownload } from "@/features/downloads/api/downloads";
import { ProgressRing, queueDownloads } from "@/features/downloads/components/DownloadButton";
import { useDownloads } from "@/features/downloads/useDownloads";
import { playerUrl } from "@/features/watch/urls";
import type { DownloadedShow, DownloadJob } from "@shared/types";
import { AlertCircle, Download, HardDrive, LoaderCircle, Play, RotateCw, Trash2, X } from "lucide-react";
import { Link } from "react-router";

const showUrl = (show: { query: string; index: number; title: string; mode: string }, ep?: string) => {
    const url = new URL(playerUrl(show.query, show.index, show.title), location.origin);
    url.searchParams.set("mode", show.mode);
    if (ep != null) url.searchParams.set("ep", ep);
    return url.pathname + url.search;
};

function formatSize(bytes: number) {
    if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
    if (bytes >= 1024 ** 2) return `${Math.round(bytes / 1024 ** 2)} MB`;
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function report(err: unknown) {
    alert(err instanceof Error ? err.message : String(err));
}

function JobRow({ job, refresh }: { job: DownloadJob; refresh: () => Promise<void> }) {
    const active = job.status === "queued" || job.status === "downloading";
    const detail =
        job.status === "queued"
            ? "Queued"
            : job.status === "downloading"
              ? [
                    job.percent != null ? `${job.percent.toFixed(1)}%` : job.elapsed ? `${job.elapsed} saved` : "Starting…",
                    job.speed,
                    job.eta && `${job.eta} left`,
                ]
                    .filter(Boolean)
                    .join(" · ")
              : job.status === "failed"
                ? (job.error ?? "Failed")
                : "Cancelled";

    return (
        <li className="download-row" data-status={job.status}>
            <div className="download-row__icon">
                {job.status === "downloading" ? (
                    <ProgressRing percent={job.percent} size={22} />
                ) : job.status === "failed" ? (
                    <AlertCircle size={20} aria-hidden="true" />
                ) : (
                    <Download size={20} aria-hidden="true" />
                )}
            </div>
            <div className="download-row__body">
                <p className="download-row__title">
                    {job.title} <span className="download-row__ep">Episode {job.episode}</span>
                    <span className="download-row__mode">{job.mode}</span>
                </p>
                <p className="download-row__detail">{detail}</p>
                {job.status === "downloading" && (
                    <div className="progress-bar" data-indeterminate={job.percent == null || undefined}>
                        <div className="progress-bar__value" style={{ width: `${job.percent ?? 30}%` }} />
                    </div>
                )}
            </div>
            <div className="download-row__actions">
                {job.status === "failed" || job.status === "cancelled" ? (
                    <button
                        className="button"
                        onClick={() =>
                            queueDownloads({ query: job.query, index: job.index, title: job.title, mode: job.mode }, [
                                job.episode,
                            ]).catch(report)
                        }
                    >
                        <RotateCw size={16} aria-hidden="true" />
                        Retry
                    </button>
                ) : null}
                <button
                    className="button"
                    title={active ? "Cancel download" : "Dismiss"}
                    onClick={() => cancelDownload(job.id).then(refresh).catch(report)}
                >
                    <X size={16} aria-hidden="true" />
                    {active ? "Cancel" : "Dismiss"}
                </button>
            </div>
        </li>
    );
}

function ShowDownloads({ show, refresh }: { show: DownloadedShow; refresh: () => Promise<void> }) {
    const total = show.episodes.reduce((sum, e) => sum + e.size, 0);

    const remove = (id: string, ep: string) => {
        if (!confirm(`Delete ${show.title} episode ${ep} from disk?`)) return;
        deleteDownload(id).then(refresh).catch(report);
    };

    return (
        <section className="download-show">
            <header className="download-show__header">
                <h3>
                    <Link to={showUrl(show)}>{show.title}</Link>
                    <span className="download-row__mode">{show.mode}</span>
                </h3>
                <span className="download-show__meta">
                    {show.episodes.length} episode{show.episodes.length === 1 ? "" : "s"} · {formatSize(total)}
                </span>
            </header>
            <ul className="download-episodes">
                {show.episodes.map((ep) => (
                    <li key={ep.id} className="download-episode">
                        <Link className="download-episode__play" to={showUrl(show, ep.episode)} title="Play">
                            <Play size={14} aria-hidden="true" />
                            Episode {ep.episode}
                        </Link>
                        <span className="download-episode__size">{formatSize(ep.size)}</span>
                        <button
                            className="download-episode__delete"
                            title={`Delete episode ${ep.episode}`}
                            aria-label={`Delete episode ${ep.episode}`}
                            onClick={() => remove(ep.id, ep.episode)}
                        >
                            <Trash2 size={14} aria-hidden="true" />
                        </button>
                    </li>
                ))}
            </ul>
        </section>
    );
}

export default function DownloadsPage() {
    const { data, loaded, refresh } = useDownloads();
    const jobs = data?.jobs ?? [];
    const library = data?.library ?? [];

    return (
        <>
            <header className="page-header">
                <h1>Downloads</h1>
            </header>

            {!loaded ? (
                <p className="status-text">
                    <LoaderCircle className="spinner" size={16} aria-hidden="true" />
                    Loading downloads…
                </p>
            ) : (
                <>
                    {jobs.length > 0 && (
                        <section className="section">
                            <h2 className="section__title section__title--row">
                                <Download size={18} aria-hidden="true" />
                                In progress
                                <span className="count-badge">{jobs.length}</span>
                            </h2>
                            <ul className="download-list">
                                {jobs.map((job) => (
                                    <JobRow key={job.id} job={job} refresh={refresh} />
                                ))}
                            </ul>
                        </section>
                    )}

                    <section className="section">
                        <h2 className="section__title section__title--row">
                            <HardDrive size={18} aria-hidden="true" />
                            Downloaded
                            <span className="count-badge">{library.reduce((n, s) => n + s.episodes.length, 0)}</span>
                        </h2>
                        {library.length === 0 ? (
                            <div className="empty-state">
                                <HardDrive size={28} aria-hidden="true" />
                                <p className="empty-state__title">No downloads yet</p>
                                <p className="empty-state__hint">
                                    Use the download buttons in the player to save episodes for offline viewing.
                                </p>
                                <Link className="button" to="/">Find something to watch</Link>
                            </div>
                        ) : (
                            library.map((show) => (
                                <ShowDownloads key={`${show.title}/${show.mode}`} show={show} refresh={refresh} />
                            ))
                        )}
                    </section>
                </>
            )}
        </>
    );
}
