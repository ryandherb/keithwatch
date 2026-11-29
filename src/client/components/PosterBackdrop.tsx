const COLUMNS = 10;
const POSTERS_PER_COLUMN = 8;

interface PosterBackdropProps {
    /** Cover image URLs, most relevant first. */
    covers: string[];
}

/**
 * Decorative wall of cover art fixed behind the page: tilted, dimmed, drifting
 * slowly, and fading out toward the bottom. Covers repeat to fill the wall;
 * with none, nothing is drawn. Purely visual, so hidden from assistive tech.
 */
export default function PosterBackdrop({ covers }: PosterBackdropProps) {
    if (covers.length === 0) return null;

    // Each column starts at a different point in the list so neighbours differ.
    const columns = Array.from({ length: COLUMNS }, (_, col) =>
        Array.from({ length: POSTERS_PER_COLUMN }, (_, row) => covers[(col * 3 + row) % covers.length]!),
    );

    return (
        <div className="backdrop" aria-hidden="true">
            <div className="backdrop__wall">
                {columns.map((posters, col) => (
                    <div key={col} className="backdrop__column">
                        {/* Rendered twice so the drift can loop without a jump. */}
                        {[...posters, ...posters].map((src, i) => (
                            <img key={i} className="backdrop__poster" src={src} alt="" draggable={false} />
                        ))}
                    </div>
                ))}
            </div>
        </div>
    );
}
