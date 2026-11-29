/**
 * Loading indicator: a full faint ring with a brighter arc going round it.
 * The wrapping span is what rotates, since browsers animate HTML boxes more smoothly than SVG elements.
 */
export function Spinner({ size = 16 }: { size?: number }) {
    return (
        <span className="spinner" style={{ width: size, height: size }} aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <circle cx="12" cy="12" r="10" opacity="0.25" />
                <path d="M12 2a10 10 0 0 1 10 10" strokeLinecap="round" />
            </svg>
        </span>
    );
}
