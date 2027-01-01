import {
    Color,
    Group,
    Mesh,
    MeshBasicMaterial,
    MeshLambertMaterial,
    QuadraticBezierCurve3,
    ShapeGeometry,
    TextureLoader,
    TubeGeometry,
    Vector3,
    type Camera,
    type Texture,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { photoSource, seenPhotos, shuffled, tastedPhotos, type GalleryPhoto } from "@/content/photos";
import { createDealer } from "@/lib/photo-layout";
import { cutWoodColor, paperColor, woodColor } from "./palette";
import { createSlab, roundedOutline } from "./shapes";

export type PhotoSpot = { x: number; y: number; width: number; height: number; angle: number };

export type GalleryCards = {
    group: Group;
    photos: GalleryPhoto[];
    setLift(index: number, amount: number): void;
    setTaken(index: number, taken: boolean): void;
    findSpot(index: number, camera: Camera, width: number, height: number): PhotoSpot;
    dispose(): void;
};

const cardHeight = 0.97;
const photoShape = 5 / 7;
const cardWidth = cardHeight * photoShape;
const cardCorner = cardWidth * 0.06;
const backing = 0.02;

const postHeight = 1.3;
const halfLine = 0.95;
const line = new QuadraticBezierCurve3(new Vector3(-halfLine, 1.21, 0.02), new Vector3(0, 0.95, 0.02), new Vector3(halfLine, 1.21, 0.02));
const hangingCards = [{ x: -0.58, tilt: 0.08, size: 0.72 }, { x: 0, tilt: 0.02, size: 0.82 }, { x: 0.58, tilt: -0.07, size: 0.72 }];
const lift = { growth: 0.1, forward: 0.12 };

function cropToCard(texture: Texture, width: number, height: number) {
    const shape = width / height;
    const across = Math.min(1, photoShape / shape);
    const down = Math.min(1, shape / photoShape);
    texture.repeat.set(across, down);
    texture.offset.set((1 - across) / 2, (1 - down) / 2);
}

const photoTint = new Color(0.94, 0.94, 0.94);

function createPhotoMaterial(): MeshBasicMaterial {
    const material = new MeshBasicMaterial({ color: photoTint });
    material.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", "diffuseColor *= texture2D(map, vMapUv, -1.0);");
    };
    return material;
}

function createPhotoShape(): ShapeGeometry {
    const geometry = new ShapeGeometry(roundedOutline(cardWidth, cardHeight, cardCorner), 8);
    const { position, uv } = geometry.attributes;

    for (let index = 0; index < position.count; index += 1) {
        uv.setXY(index, position.getX(index) / cardWidth + 0.5, position.getY(index) / cardHeight + 0.5);
    }

    return geometry;
}

function createCard() {
    const paper = new Mesh(
        createSlab(cardWidth - backing * 2, cardHeight - backing * 2, 0.03, cardCorner),
        new MeshLambertMaterial({ color: paperColor, emissive: paperColor, emissiveIntensity: 0.2 }),
    );
    paper.castShadow = true;
    const photo = new Mesh(createPhotoShape(), createPhotoMaterial());
    photo.position.z = 0.017;
    photo.visible = false;
    return { group: new Group().add(paper, photo), photo };
}

function createWood(size: readonly [number, number, number], color: Color, radius: number): Mesh {
    const wood = new Mesh(new RoundedBoxGeometry(...size, 4, radius), new MeshLambertMaterial({ color }));
    wood.castShadow = true;
    return wood;
}

function createClothesline(): Group {
    const posts = [-halfLine, halfLine].map((x) => {
        const post = createWood([0.08, postHeight, 0.08], woodColor, 0.035);
        post.position.set(x, postHeight / 2, 0);
        return post;
    });
    const rope = new Mesh(new TubeGeometry(line, 32, 0.011, 8), new MeshLambertMaterial({ color: woodColor }));
    rope.castShadow = true;
    return new Group().add(...posts, rope);
}

export function createGalleryCards(onLoad: () => void): GalleryCards {
    const loader = new TextureLoader();
    const deal = createDealer([{ label: "tasted", photos: tastedPhotos }, { label: "seen", photos: seenPhotos }], shuffled);
    const cards = hangingCards.map(({ x, tilt, size }) => {
        const { group, photo } = createCard();
        group.scale.setScalar(size);
        group.position.set(0, 0.03 - cardHeight * size / 2, 0.03);
        const peg = createWood([0.045, 0.14, 0.05], cutWoodColor, 0.018);
        peg.position.z = 0.06;

        const hanging = new Group().add(group, peg);
        hanging.position.copy(line.getPoint((x + halfLine) / (halfLine * 2)));
        hanging.rotation.z = tilt;
        return { hanging, card: group, photo, tilt };
    });
    const photos = cards.map(() => deal(0).photo);
    let disposed = false;

    for (const [index, { photo }] of cards.entries()) {
        loader.load(photoSource(photos[index], 320), (texture) => {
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
        group: new Group().add(createClothesline(), ...cards.map((card) => card.hanging)),
        photos,
        setLift(index, amount) {
            const { hanging, tilt } = cards[index];
            hanging.rotation.z = tilt * (1 - amount);
            hanging.scale.setScalar(1 + lift.growth * amount);
            hanging.position.z = line.v0.z + lift.forward * amount;
        },
        setTaken(index, taken) {
            cards[index].card.visible = !taken;
        },
        findSpot(index, camera, width, height) {
            const { photo } = cards[index];
            photo.updateWorldMatrix(true, false);
            const [topLeft, topRight, bottomLeft, bottomRight] = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([right, up]) => {
                const corner = photo.localToWorld(new Vector3(right * cardWidth / 2, up * cardHeight / 2, 0)).project(camera);
                return { x: (corner.x + 1) / 2 * width, y: (1 - corner.y) / 2 * height };
            });
            return {
                x: (topLeft.x + bottomRight.x) / 2,
                y: (topLeft.y + bottomRight.y) / 2,
                width: Math.hypot(topRight.x - topLeft.x, topRight.y - topLeft.y),
                height: Math.hypot(bottomLeft.x - topLeft.x, bottomLeft.y - topLeft.y),
                angle: Math.atan2(topRight.y - topLeft.y, topRight.x - topLeft.x),
            };
        },
        dispose() {
            disposed = true;
            cards.forEach(({ photo }) => photo.material.map?.dispose());
        },
    };
}
