"use client";

import { useLayoutEffect, useRef, useState, type Ref } from "react";
import { photoSource, type GalleryPhoto } from "@/content/photos";
import { fullSize, shrinkToCard, type GrowthFrame } from "@/lib/photo-growth";
import type { PhotoSpot } from "@/scene/gallery-cards";

export type OpenedPhoto = { photo: GalleryPhoto; count: number };

export type PhotoCard = {
    findSpot(): PhotoSpot | null;
    setTaken(taken: boolean): void;
};

const growMs = 360;
const shrinkMs = 240;

function canMove(): boolean {
    return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function move(frame: HTMLElement, from: GrowthFrame, to: GrowthFrame, duration: number): Animation {
    const easing = getComputedStyle(document.documentElement).getPropertyValue("--ease-out");
    return frame.animate([from, to], { duration, easing, fill: "both" });
}

function ViewerPhoto({ photo, frameRef }: { photo: GalleryPhoto; frameRef: Ref<HTMLSpanElement> }) {
    const [loaded, setLoaded] = useState(false);
    const image = useRef<HTMLImageElement>(null);

    useLayoutEffect(() => {
        if (image.current?.complete) {
            setLoaded(true);
        }
    }, []);

    return (
        <span
            ref={frameRef}
            className="photo-viewer-frame"
            style={{
                backgroundColor: photo.color,
                backgroundImage: `url(${photoSource(photo, 640)}), url(${photoSource(photo, 320)})`,
                ["--photo-ratio" as string]: `${photo.width / photo.height}`,
            }}
        >
            <img
                ref={image}
                src={photoSource(photo, 1280)}
                alt={photo.caption}
                width={photo.width}
                height={photo.height}
                data-loaded={loaded || undefined}
                onLoad={() => setLoaded(true)}
            />
        </span>
    );
}

export default function PhotoViewer({ opened, card }: { opened: OpenedPhoto | null; card?: PhotoCard }) {
    const viewer = useRef<HTMLDialogElement>(null);
    const frame = useRef<HTMLSpanElement>(null);
    const growth = useRef<Animation | null>(null);
    const openCard = useRef<PhotoCard | null>(null);

    useLayoutEffect(() => {
        if (!opened || viewer.current?.open) {
            return;
        }

        viewer.current?.showModal();
        const spot = card?.findSpot();

        if (card && spot && frame.current && canMove()) {
            openCard.current = card;
            card.setTaken(true);
            growth.current = move(frame.current, shrinkToCard(spot, frame.current.getBoundingClientRect()), fullSize, growMs);
        }
    }, [opened, card]);

    useLayoutEffect(() => putBack, []);

    function putBack() {
        openCard.current?.setTaken(false);
        openCard.current = null;
        growth.current?.cancel();
        growth.current = null;
        delete viewer.current?.dataset.shrinking;
    }

    function close() {
        const dialog = viewer.current;
        const spot = openCard.current?.findSpot();

        if (!dialog || dialog.dataset.shrinking) {
            return;
        }

        if (!spot || !frame.current || !growth.current) {
            dialog.close();
            return;
        }

        const { transform, clipPath } = getComputedStyle(frame.current);
        growth.current.cancel();
        const end = shrinkToCard(spot, frame.current.getBoundingClientRect());
        growth.current = move(frame.current, { transform, clipPath }, end, shrinkMs);
        dialog.dataset.shrinking = "";
        growth.current.onfinish = () => {
            putBack();
            dialog.close();
        };
    }

    return (
        <dialog
            ref={viewer}
            className="photo-viewer"
            data-grows={card !== undefined || undefined}
            aria-label={opened?.photo.caption ?? "Photo"}
            onCancel={(event) => {
                event.preventDefault();
                close();
            }}
            onClose={putBack}
            onClick={(event) => {
                if (event.target === viewer.current) {
                    close();
                }
            }}
        >
            {opened && <ViewerPhoto key={opened.photo.id} photo={opened.photo} frameRef={frame} />}
            <div className="photo-viewer-bar">
                <p>{opened?.photo.caption}</p>
                <button type="button" onClick={close}>
                    Close
                </button>
            </div>
        </dialog>
    );
}
