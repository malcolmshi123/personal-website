"use client";

import { useEffect, useRef, useState } from "react";
import { photoSource, photoSourceSet, seenPhotos, shuffled, tastedPhotos, type GalleryPhoto } from "@/content/photos";

const piles = [
    { label: "tasted", photos: tastedPhotos },
    { label: "seen", photos: seenPhotos },
].filter((pile) => pile.photos.length > 0);

const stackSizes = "(max-width: 760px) 60vw, 380px";

const slotCount = 4;
const tossMs = 300;

type Card = { key: number; photo: GalleryPhoto; label: string; slot: number };

function dealer() {
    const shuffledPiles = piles.map(() => [] as GalleryPhoto[]);
    let dealt = 0;
    return (slot: number): Card => {
        const pileIndex = dealt % piles.length;
        if (shuffledPiles[pileIndex].length === 0) {
            shuffledPiles[pileIndex] = shuffled(piles[pileIndex].photos);
        }
        dealt += 1;
        return { key: dealt, photo: shuffledPiles[pileIndex].pop()!, label: piles[pileIndex].label, slot };
    };
}

export default function PhotoStack() {
    const deal = useRef<ReturnType<typeof dealer> | null>(null);
    const [cards, setCards] = useState<Card[]>([]);
    const [hasTurned, setHasTurned] = useState(false);

    useEffect(() => {
        deal.current = dealer();
        const dealNext = deal.current;
        setCards(Array.from({ length: slotCount }, (_, slot) => dealNext(slot)));
    }, []);

    if (piles.length === 0) {
        return null;
    }

    const front = cards.find((card) => card.slot === 0);

    function toss() {
        if (!deal.current) {
            return;
        }
        const tossed = front?.key;
        const incoming = deal.current(slotCount - 1);
        setCards((current) => [
            ...current.filter((card) => card.slot >= 0).map((card) => ({ ...card, slot: card.slot - 1 })),
            incoming,
        ]);
        setHasTurned(true);
        window.setTimeout(() => setCards((current) => current.filter((card) => card.key !== tossed)), tossMs);
    }

    return (
        <figure className="photo-stack">
            <button type="button" className="photo-stack-button" aria-label="Show another photo" onClick={toss}>
                {cards.length === 0 && <span className="photo-stack-card" data-slot="0" aria-hidden="true" />}
                {cards.map((card) => (
                    <span
                        key={card.key}
                        className="photo-stack-card"
                        data-slot={card.slot >= 0 ? card.slot : undefined}
                        data-leaving={card.slot < 0 || undefined}
                        aria-hidden={card.slot !== 0 || undefined}
                        style={{ backgroundColor: card.photo.color }}
                    >
                        <img
                            src={photoSource(card.photo, 640)}
                            srcSet={photoSourceSet(card.photo)}
                            sizes={stackSizes}
                            alt={card.slot === 0 ? card.photo.caption : ""}
                            width={card.photo.width}
                            height={card.photo.height}
                        />
                    </span>
                ))}
            </button>
            <figcaption className="photo-stack-caption" aria-live="polite">
                <span className="photo-stack-label">{front?.label ?? piles[0].label}</span>
                {front && <span className="photo-stack-name"> · {front.photo.caption}</span>}
                {!hasTurned && <span className="photo-stack-hint"> · tap for another</span>}
            </figcaption>
        </figure>
    );
}
