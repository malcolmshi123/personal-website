import { Color, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, ShapeGeometry, TextureLoader, type Texture } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { photoSource, seenPhotos, shuffled, tastedPhotos } from "@/content/photos";
import { createDealer } from "@/lib/photo-layout";
import { paperColor, woodColor } from "./palette";
import { createSlab, roundedOutline } from "./shapes";

export type GalleryCards = {
    group: Group;
    dispose(): void;
};

const cardHeight = 0.97;
const photoShape = 5 / 7;
const cardWidth = cardHeight * photoShape;
const cardCorner = cardWidth * 0.06;
const backing = 0.02;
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

function createCard(tint: Color) {
    const paper = new Mesh(
        createSlab(cardWidth - backing * 2, cardHeight - backing * 2, 0.03, cardCorner),
        new MeshLambertMaterial({ color: paperColor, emissive: paperColor, emissiveIntensity: 0.2 }),
    );
    paper.castShadow = true;
    const photo = new Mesh(createPhotoShape(), new MeshBasicMaterial({ color: tint }));
    photo.position.z = 0.017;
    photo.visible = false;
    return { group: new Group().add(paper, photo), photo };
}

export function createGalleryCards(onLoad: () => void): GalleryCards {
    const loader = new TextureLoader();
    const deal = createDealer([{ label: "tasted", photos: tastedPhotos }, { label: "seen", photos: seenPhotos }], shuffled);
    const cards = places.map(([x, y, z]) => {
        const card = createCard(z === 0 ? frontTint : backTint);
        card.group.position.set(x, y + 0.6, z);
        card.group.rotation.x = -0.12;
        return card;
    });
    const stand = new Mesh(new RoundedBoxGeometry(1.66, 0.09, 0.24, 4, 0.04), new MeshLambertMaterial({ color: woodColor }));
    stand.position.set(0, 0.08, 0.04);
    stand.castShadow = true;
    let disposed = false;

    for (const { photo } of cards) {
        loader.load(photoSource(deal(0).photo, 320), (texture) => {
            if (disposed) {
                texture.dispose();
                return;
            }

            cropToCard(texture, texture.image.width, texture.image.height);
            photo.material.map = texture;
            photo.material.needsUpdate = true;
            photo.visible = true;
            onLoad();
        });
    }

    return {
        group: new Group().add(stand, ...cards.map((card) => card.group)),
        dispose() {
            disposed = true;
            cards.forEach(({ photo }) => photo.material.map?.dispose());
        },
    };
}
