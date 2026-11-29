import { useEffect, useState } from "react";
import type { AnimeInfo } from "@shared/types";
import useOnlineStatus from "@/features/status/useOnlineStatus";
import { saveAnimeInfo, useWatchHistory } from "@/lib/db";
import { fetchAnimeInfo } from "./api/info";

/**
 * AniList info for a show. Uses the copy saved on the show's watch-history
 * entry when there is one (so it works offline); otherwise fetches it and
 * saves it once the show has an entry. Null while loading, offline with
 * nothing saved, or when AniList has no match.
 */
export function useAnimeInfo(title: string | null): AnimeInfo | null {
    const entry = useWatchHistory(title ?? "");
    const isOnline = useOnlineStatus();
    const saved = entry?.info ?? null;
    const [fetched, setFetched] = useState<{ title: string; info: AnimeInfo | null } | null>(null);
    const fetchedInfo = fetched != null && fetched.title === title ? fetched.info : null;

    useEffect(() => {
        if (title == null || saved != null || !isOnline) return;
        const controller = new AbortController();
        fetchAnimeInfo(title, controller.signal)
            .then((info) => setFetched({ title, info }))
            .catch((err) => {
                // Info is extra: the player works without it.
                if (!controller.signal.aborted) console.warn("Couldn't load show info:", err);
            });
        return () => controller.abort();
    }, [title, saved != null, isOnline]);

    // Save once the show has an entry (it may only get one after the user
    // starts watching, favorites it, etc.).
    useEffect(() => {
        if (title == null || entry == null || saved != null || fetchedInfo == null) return;
        saveAnimeInfo(title, fetchedInfo).catch((err) => console.warn("Couldn't save show info:", err));
    }, [title, entry != null, saved != null, fetchedInfo]);

    return saved ?? fetchedInfo;
}
