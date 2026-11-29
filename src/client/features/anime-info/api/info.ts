/**
 * Show details (description, score, genres...) from AniList. ani-cli only
 * gives us titles, so we match the title the same way the cover art does
 * (see fetchCoverImages in search.ts): first SEARCH_MATCH hit wins.
 */
import type { AnimeInfo } from "@shared/types";
import { cleanTitle } from "@/features/search/api/search";

const ANILIST_URL = "https://graphql.anilist.co";

// `Page { media }` rather than `Media(search:)`: a miss returns an empty list
// instead of a 404.
const QUERY = `query($s: String) {
  Page(perPage: 1) {
    media(search: $s, type: ANIME, sort: SEARCH_MATCH) {
      description(asHtml: false)
      averageScore
      genres
      episodes
      status
      seasonYear
      siteUrl
    }
  }
}`;

interface AniListMedia {
  description: string | null;
  averageScore: number | null;
  genres: string[] | null;
  episodes: number | null;
  status: string | null;
  seasonYear: number | null;
  siteUrl: string;
}

interface AniListResponse {
  data?: { Page: { media: AniListMedia[] } | null };
  errors?: { message: string }[];
}

/** Session cache, keyed by cleaned title. `null` = AniList has no match. */
const infoCache = new Map<string, AnimeInfo | null>();

/** Looks up a show by its ani-cli title. Resolves to null when AniList has no match. */
export async function fetchAnimeInfo(title: string, signal?: AbortSignal): Promise<AnimeInfo | null> {
  const search = cleanTitle(title);
  if (!search) return null;
  const cached = infoCache.get(search);
  if (cached !== undefined) return cached;

  const res = await fetch(ANILIST_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query: QUERY, variables: { s: search } }),
    signal,
  });
  if (!res.ok) throw new Error(`AniList request failed (HTTP ${res.status})`);

  const body = (await res.json()) as AniListResponse;
  if (!body.data) throw new Error(body.errors?.[0]?.message ?? "AniList returned no data");

  const media = body.data.Page?.media[0];
  const info: AnimeInfo | null = media
    ? {
        description: cleanDescription(media.description),
        score: media.averageScore,
        genres: media.genres ?? [],
        episodes: media.episodes,
        status: media.status,
        seasonYear: media.seasonYear,
        siteUrl: media.siteUrl,
      }
    : null;
  infoCache.set(search, info);
  return info;
}

/**
 * AniList descriptions still contain some HTML (<br>, <i>, entities) even
 * with asHtml: false, and often end with a "(Source: ...)" credit.
 */
function cleanDescription(raw: string | null): string | null {
  if (!raw) return null;
  const withBreaks = raw.replace(/<br\s*\/?>/gi, "\n");
  const text = new DOMParser().parseFromString(withBreaks, "text/html").body.textContent ?? "";
  const cleaned = text
    .replace(/\(Source:[^)]*\)/gi, "")
    .replace(/\[Written by [^\]]*\]/gi, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return cleaned || null;
}
