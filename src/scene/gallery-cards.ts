import { Color, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, ShapeGeometry, TextureLoader, type Texture } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { photoSource, seenPhotos, shuffled, tastedPhotos } from "@/content/photos";
import { createDealer } from "@/lib/photo-layout";
import { easeOut, moveToward } from "./motion";
import { paperColor, woodColor } from "./palette";
import { createSlab, roundedOutline } from "./shapes";

export type GalleryCards = {
    group: Group;
    advance(elapsedMs: number): boolean;
    setPaused(paused: boolean): void;
    dispose(): void;
};

const cardHeight = 0.97;
const photoShape = 5 / 7;
const cardWidth = cardHeight * photoShape;
const cardCorner = cardWidth * 0.06;
const backing = 0.02;
const showMs = 5000;
const fadeMs = 900;
const places = [[0, 0, 0], [0.46, 0, -0.07], [-0.46, 0, -0.07]] as const;

function cropToCard(texture: Texture, width: number, height: number) {
    const shape = width / height;
    const across = Math.min(1, photoShape / shape);
    const down = Math.min(1, shape / photoShape);
    texture.repeat.set(across, down);
    texture.offset.set((1 - across) / 2, (1 - down) / 2);
}

const frontTint = new Color(0.94, 0.94, 0.94);
const backTint = new Color(0.78, 0.78, 0.78);

function createPhotoShape(): ShapeGeometry {
    const geometry = new ShapeGeometry(roundedOutline(cardWidth, cardHeight, cardCorner), 8);
    const { position, uv } = geometry.attributes;

    for (let index = 0; index < position.count; index += 1) {
        uv.setXY(index, position.getX(index) / cardWidth + 0.5, position.getY(index) / cardHeight + 0.5);
    }

    return geometry;
}

function createPhoto(depth: number, tint: Color): Mesh<ShapeGeometry, MeshBasicMaterial> {
    const photo = new Mesh(createPhotoShape(), new MeshBasicMaterial({ color: tint, transparent: true }));
    photo.position.z = depth;
    photo.visible = false;
    return photo;
}

function createCard(tint: Color) {
    const paper = new Mesh(
        createSlab(cardWidth - backing * 2, cardHeight - backing * 2, 0.03, cardCorner),
        new MeshLambertMaterial({ color: paperColor, emissive: paperColor, emissiveIntensity: 0.2 }),
    );
    paper.castShadow = true;
    const current = createPhoto(0.017, tint);
    const next = createPhoto(0.02, tint);
    return { group: new Group().add(paper, current, next), current, next };
}

export function createGalleryCards(onChange: () => void): GalleryCards {
    const loader = new TextureLoader();
    const deal = createDealer([{ label: "tasted", photos: tastedPhotos }, { label: "seen", photos: seenPhotos }], shuffled);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const cards = places.map(([x, y, z]) => {
        const card = createCard(z === 0 ? frontTint : backTint);
        card.group.position.set(x, y + 0.6, z);
        card.group.rotation.x = -0.12;
        return card;
    });
    const stand = new Mesh(new RoundedBoxGeometry(1.66, 0.09, 0.24, 4, 0.04), new MeshLambertMaterial({ color: woodColor }));
    stand.position.set(0, 0.08, 0.04);
    stand.castShadow = true;

    let fade = 1;
    let paused = false;
    let disposed = false;
    let timer = 0;

    function waitForNext() {
        timer = window.setTimeout(showNext, showMs);
    }

    async function showNext() {
        const isFirst = !cards[0].current.visible;

        if (!isFirst && (paused || document.hidden || reducedMotion.matches)) {
            waitForNext();
            return;
        }

        const results = await Promise.allSettled(cards.map(() => loader.loadAsync(photoSource(deal(0).photo, 320))));
        const textures = results.flatMap((result) => (result.status === "fulfilled" ? [result.value] : []));

        if (disposed || textures.length < cards.length) {
            textures.forEach((texture) => texture.dispose());
            if (!disposed) {
                waitForNext();
            }
            return;
        }

        cards.forEach(({ next }, index) => {
            cropToCard(textures[index], textures[index].image.width, textures[index].image.height);
            next.material.map = textures[index];
            next.material.opacity = 0;
            next.material.needsUpdate = true;
            next.visible = true;
        });
        fade = 0;
        onChange();
    }

    function finishFade() {
        for (const { current, next } of cards) {
            current.material.map?.dispose();
            current.material.map = next.material.map;
            current.material.needsUpdate = true;
            current.visible = true;
            next.material.map = null;
            next.visible = false;
        }
        waitForNext();
    }

    showNext();

    return {
        group: new Group().add(stand, ...cards.map((card) => card.group)),
        advance(elapsedMs) {
            if (fade === 1) {
                return true;
            }

            fade = moveToward(fade, 1, elapsedMs, reducedMotion.matches ? 0 : fadeMs);
            cards.forEach(({ next }) => {
                next.material.opacity = easeOut(fade);
            });

            if (fade === 1) {
                finishFade();
            }
            return fade === 1;
        },
        setPaused(nextPaused) {
            paused = nextPaused;
        },
        dispose() {
            disposed = true;
            window.clearTimeout(timer);
            for (const { current, next } of cards) {
                current.material.map?.dispose();
                next.material.map?.dispose();
            }
        },
    };
}
