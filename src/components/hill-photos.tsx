"use client";

import { useMemo, useState, type PointerEvent, type RefObject } from "react";
import PhotoViewer, { type OpenedPhoto } from "@/components/photo-viewer";
import { photoSource, type GalleryPhoto } from "@/content/photos";
import type { HillScene } from "@/scene/hill-scene";

type HillPhotosProps = {
    photos: GalleryPhoto[];
    sceneRef: RefObject<HillScene | null>;
    buttonRefs: RefObject<(HTMLButtonElement | null)[]>;
    onHover: (event: PointerEvent, index: number, hovered: boolean) => void;
    onGrow: (index: number, grown: boolean) => void;
};

function preload(photo: GalleryPhoto) {
    new Image().src = photoSource(photo, 640);
}

export default function HillPhotos({ photos, sceneRef, buttonRefs, onHover, onGrow }: HillPhotosProps) {
    const [opened, setOpened] = useState<(OpenedPhoto & { index: number }) | null>(null);
    const index = opened?.index ?? 0;
    const card = useMemo(() => ({
        findSpot: () => sceneRef.current?.findPhotoSpot(index) ?? null,
        setTaken: (taken: boolean) => sceneRef.current?.setPhotoTaken(index, taken),
    }), [index, sceneRef]);

    return (
        <>
            <section className="hill-photos" aria-label="Photos on the clothesline">
                {photos.map((photo, place) => (
                    <button
                        key={photo.id}
                        ref={(button) => {
                            buttonRefs.current[place] = button;
                        }}
                        className="hill-photo"
                        type="button"
                        aria-label={`Enlarge ${photo.caption}`}
                        onClick={() => setOpened({ photo, index: place, count: (opened?.count ?? 0) + 1 })}
                        onPointerEnter={(event) => {
                            preload(photo);
                            onHover(event, place, true);
                        }}
                        onPointerLeave={(event) => onHover(event, place, false)}
                        onFocus={(event) => {
                            preload(photo);
                            if (event.currentTarget.matches(":focus-visible")) {
                                onGrow(place, true);
                            }
                        }}
                        onBlur={() => onGrow(place, false)}
                    />
                ))}
            </section>
            <PhotoViewer opened={opened} card={card} />
        </>
    );
}
