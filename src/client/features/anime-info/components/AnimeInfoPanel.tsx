import { useEffect, useRef, useState } from "react";
import { ExternalLink, Star } from "lucide-react";
import type { AnimeInfo } from "@shared/types";

const STATUS_LABELS: Record<string, string> = {
    FINISHED: "Finished",
    RELEASING: "Airing",
    NOT_YET_RELEASED: "Upcoming",
    CANCELLED: "Cancelled",
    HIATUS: "On hiatus",
};

/** Score, genres, year/status and description for the show being watched. */
export function AnimeInfoPanel({ info }: { info: AnimeInfo }) {
    const [expanded, setExpanded] = useState(false);
    /** Whether the clamped description is cut off, i.e. "More" would show anything. */
    const [overflows, setOverflows] = useState(false);
    const descriptionRef = useRef<HTMLParagraphElement>(null);

    useEffect(() => {
        setExpanded(false);
    }, [info]);

    useEffect(() => {
        const el = descriptionRef.current;
        if (!el || expanded) return;
        const check = () => setOverflows(el.scrollHeight > el.clientHeight + 1);
        check();
        const observer = new ResizeObserver(check);
        observer.observe(el);
        return () => observer.disconnect();
    }, [info, expanded]);

    const facts = [
        info.seasonYear,
        info.status ? (STATUS_LABELS[info.status] ?? info.status) : null,
        info.episodes ? `${info.episodes} ${info.episodes === 1 ? "ep" : "eps"}` : null,
    ].filter((fact) => fact != null);

    return (
        <section className="anime-info" aria-label="About this show">
            <div className="anime-info__meta">
                {info.score != null && (
                    <span className="anime-info__score" title="AniList average score">
                        <Star size={14} fill="currentColor" aria-hidden="true" />
                        {info.score}%
                    </span>
                )}
                {facts.length > 0 && <span className="anime-info__facts">{facts.join(" · ")}</span>}
                <a className="anime-info__link" href={info.siteUrl} target="_blank" rel="noreferrer">
                    AniList
                    <ExternalLink size={12} aria-hidden="true" />
                </a>
            </div>

            {info.genres.length > 0 && (
                <ul className="anime-info__genres">
                    {info.genres.map((genre) => (
                        <li key={genre} className="anime-info__genre">
                            {genre}
                        </li>
                    ))}
                </ul>
            )}

            {info.description && (
                <>
                    <p
                        ref={descriptionRef}
                        className="anime-info__description"
                        data-expanded={expanded ? "true" : undefined}
                    >
                        {info.description}
                    </p>
                    {(overflows || expanded) && (
                        <button className="anime-info__toggle" onClick={() => setExpanded((e) => !e)}>
                            {expanded ? "Less" : "More"}
                        </button>
                    )}
                </>
            )}
        </section>
    );
}
