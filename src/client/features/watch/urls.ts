import type { WatchHistory } from "@/lib/db";

/**
 * Player URL for a show. ani-cli identifies a show by (query, index), so the
 * player needs the original search query, not the title; the title is only
 * for display. With no `ep`, the player resumes from watch history.
 */
export const playerUrl = (query: string, index: number, title: string) =>
    `/player?${new URLSearchParams({ q: query, i: String(index), t: title })}`;

/** Search results page for a query. */
export const searchUrl = (query: string) => `/search?${new URLSearchParams({ q: query })}`;

/**
 * Where a saved show opens. Shows played since query/index started being saved
 * reopen the player, which resumes the saved episode. Older entries (or ones
 * only favorited from a search) fall back to searching the title.
 */
export const entryUrl = (entry: WatchHistory) =>
    entry.query != null && entry.index != null
        ? playerUrl(entry.query, entry.index, entry.title)
        : searchUrl(entry.title);
