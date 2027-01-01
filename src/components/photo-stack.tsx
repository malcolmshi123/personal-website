"use client";

import { useEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import DeckHint from "@/components/deck-hint";
import { photoSource, photoSourceSet, seenPhotos, shuffled, tastedPhotos, type GalleryPhoto } from "@/content/photos";
import { createDealer, swipeDirection, tossFrontCard, type DealtCard, type SwipeDirection } from "@/lib/photo-layout";

const piles = [
    { label: "tasted", photos: tastedPhotos },
    { label: "seen", photos: seenPhotos },
].filter((pile) => pile.photos.length > 0);

const stackSizes = "(max-width: 760px) 55vw, 216px";

const slotCount = 4;
const tossMs = 300;

type Card = DealtCard<GalleryPhoto>;
type Drag = { pointerId: number; startX: number; lastX: number; lastTime: number; speed: number };

export default function PhotoStack() {
    const deal = useRef<((slot: number) => Card) | null>(null);
    const frontCard = useRef<HTMLSpanElement>(null);
    const drag = useRef<Drag | null>(null);
    const justSwiped = useRef(false);
    const [cards, setCards] = useState<Card[]>([]);
    const [hasTurned, setHasTurned] = useState(false);
    const [leftTossKey, setLeftTossKey] = useState<number | null>(null);

    useEffect(() => {
        deal.current = createDealer(piles, shuffled);
        const dealNext = deal.current;
        setCards(Array.from({ length: slotCount }, (_, slot) => dealNext(slot)));
    }, []);

    if (piles.length === 0) {
        return null;
    }

    const front = cards.find((card) => card.slot === 0);
    const hint = !hasTurned && <DeckHint className="photo-stack-hint" />;

    function toss(direction: SwipeDirection) {
        if (!deal.current) {
            return;
        }
        const tossed = front?.key;
        const incoming = deal.current(slotCount - 1);
        setCards((current) => tossFrontCard(current, incoming));
        setLeftTossKey(direction === "left" ? tossed ?? null : null);
        setHasTurned(true);
        window.setTimeout(() => setCards((current) => current.filter((card) => card.key !== tossed)), tossMs);
    }

    function moveFrontCard(offsetX: number | null) {
        const card = frontCard.current;
        if (!card) {
            return;
        }
        card.style.transition = offsetX === null ? "" : "none";
        card.style.transform = offsetX === null ? "" : `translateX(${offsetX}px) rotate(${offsetX / 40}deg)`;
    }

    function handlePointerDown(event: PointerEvent<HTMLButtonElement>) {
        if (event.button !== 0) {
            return;
        }
        event.currentTarget.setPointerCapture(event.pointerId);
        justSwiped.current = false;
        drag.current = { pointerId: event.pointerId, startX: event.clientX, lastX: event.clientX, lastTime: event.timeStamp, speed: 0 };
    }

    function handlePointerMove(event: PointerEvent<HTMLButtonElement>) {
        const current = drag.current;
        if (current?.pointerId !== event.pointerId) {
            return;
        }
        const elapsed = event.timeStamp - current.lastTime;
        if (elapsed > 0) {
            current.speed = (event.clientX - current.lastX) / elapsed;
        }
        current.lastX = event.clientX;
        current.lastTime = event.timeStamp;
        moveFrontCard(event.clientX - current.startX);
    }

    function handlePointerUp(event: PointerEvent<HTMLButtonElement>) {
        const current = drag.current;
        if (current?.pointerId !== event.pointerId) {
            return;
        }
        drag.current = null;
        const direction = swipeDirection(event.clientX - current.startX, current.speed);
        justSwiped.current = direction !== null;
        moveFrontCard(null);
        if (direction) {
            toss(direction);
        }
    }

    function handlePointerCancel() {
        drag.current = null;
        moveFrontCard(null);
    }

    function handleClick(event: MouseEvent<HTMLButtonElement>) {
        if (justSwiped.current && event.detail !== 0) {
            justSwiped.current = false;
            return;
        }
        toss("right");
    }

    return (
        <figure className="photo-stack">
            <button
                type="button"
                className="photo-stack-button"
                aria-label="Show another photo"
                onClick={handleClick}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerCancel}
            >
                {cards.length === 0 && <span className="photo-stack-card" data-slot="0" aria-hidden="true" />}
                {cards.map((card) => (
                    <span
                        key={card.key}
                        ref={card.slot === 0 ? frontCard : undefined}
                        className="photo-stack-card"
                        data-slot={card.slot >= 0 ? card.slot : undefined}
                        data-leaving={card.slot < 0 ? (card.key === leftTossKey ? "left" : "right") : undefined}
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
                            loading="lazy"
                            draggable={false}
                        />
                    </span>
                ))}
            </button>
            <figcaption className="photo-stack-caption" aria-live="polite">
                <span className="photo-stack-label">{front?.label ?? piles[0].label}</span>
                {front ? <PhotoName caption={front.photo.caption} hint={hint} /> : hint}
            </figcaption>
        </figure>
    );
}

function PhotoName({ caption, hint }: { caption: string; hint: ReactNode }) {
    const lastSpace = caption.lastIndexOf(" ");
    return (
        <span className="photo-stack-name">
            {" · "}{caption.slice(0, lastSpace + 1)}
            <span className="photo-stack-name-end">{caption.slice(lastSpace + 1)}{hint}</span>
        </span>
    );
}
