import { useEffect, useState } from "react";
import type { WatchHistory } from "@/lib/db";

/**
 * Object URLs for the cover Blobs saved on watch history entries, keyed by
 * title. Entries without a cover are left out. The URLs are revoked when the
 * entries change or the component unmounts.
 *
 * Created in an effect rather than useMemo so StrictMode's mount/unmount/mount
 * can't revoke URLs that are still being rendered.
 */
export default function useCoverUrls(entries?: WatchHistory[]) {
    const [urls, setUrls] = useState<Map<string, string>>(() => new Map());

    useEffect(() => {
        const next = new Map<string, string>();
        for (const entry of entries ?? []) {
            if (entry.image) next.set(entry.title, URL.createObjectURL(entry.image));
        }
        setUrls(next);
        return () => next.forEach((url) => URL.revokeObjectURL(url));
    }, [entries]);

    return urls;
}
