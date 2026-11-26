// Shown after the homepage deck's caption until the first new card: a fingertip swiping on touch screens, and a
// cursor clicking with a mouse (CSS shows one). It's decorative: the deck's button already says what it does, so
// screen readers skip it. The motion lives in styles/photo-stack.css.
export default function DeckHint({ className }: { className: string }) {
    return (
        <svg className={`deck-hint ${className}`} viewBox="0 0 20 20" aria-hidden="true" focusable="false">
            <g className="deck-hint-touch">
                <path className="deck-hint-arrow" d="M7 10H2M4.5 7.5 2 10l2.5 2.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                <circle className="deck-hint-finger" cx="14.5" cy="10" r="3.2" fill="currentColor" />
            </g>
            <g className="deck-hint-pointer">
                <path className="deck-hint-rays" d="M8 4.5V2M4.5 8H2M5.4 5.4 3.6 3.6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                <path className="deck-hint-cursor" d="M8 8 18.5 12.3 14.2 13.9 12.6 18.2Z" fill="currentColor" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
            </g>
        </svg>
    );
}
