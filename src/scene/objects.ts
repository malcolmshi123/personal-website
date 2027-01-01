import { Box3, Group, Mesh, Vector3, type Camera, type Object3D } from "three";
import { hillHeight, type HillLayout } from "./hill";
import { createModels } from "./models";
import { labelGap } from "./view";

export type ObjectSpot = { x: number; y: number; width: number; height: number };

export type HillObjects = {
    group: Group;
    place(layout: HillLayout): void;
    setGrowth(index: number, growth: number): void;
    findBounds(index: number): Box3;
    findSpots(camera: Camera, width: number, height: number): ObjectSpot[];
    dispose(): void;
};

function disposeMesh(object: Object3D) {
    if (object instanceof Mesh) {
        object.geometry.dispose();
        object.material.dispose();
    }
}

function findCorners({ min, max }: Box3): Vector3[] {
    return [min.x, max.x].flatMap((x) => [min.y, max.y].flatMap((y) => [min.z, max.z].map((z) => new Vector3(x, y, z))));
}

function findOutline(item: Object3D): Vector3[] {
    const corners: Vector3[] = [];
    item.updateWorldMatrix(true, true);
    item.traverse((part) => {
        if (part instanceof Mesh) {
            part.geometry.computeBoundingBox();
            corners.push(...findCorners(part.geometry.boundingBox).map((corner) => corner.applyMatrix4(part.matrixWorld)));
        }
    });
    return corners;
}

export function createObjects(galleryCards: Group): HillObjects {
    const items = createModels(galleryCards);
    const group = new Group().add(...items);
    let bounds: Box3[] = [];
    let outlines: Vector3[][] = [];

    return {
        group,
        place(layout) {
            items.forEach((item, index) => {
                const [x, z] = layout.sites[index];
                item.position.set(x, hillHeight(layout, x, z) - 0.03, z);
            });
            const growths = items.map((item) => item.scale.x);
            items.forEach((item) => item.scale.setScalar(1));
            bounds = items.map((item) => new Box3().setFromObject(item));
            outlines = items.map(findOutline);
            items.forEach((item, index) => item.scale.setScalar(growths[index]));
        },
        setGrowth(index, growth) {
            items[index].scale.setScalar(growth);
        },
        findBounds(index) {
            return bounds[index];
        },
        findSpots(camera, width, height) {
            return items.map((item, index) => {
                const base = item.position.clone().project(camera);
                const corners = outlines[index].map((corner) => corner.clone().project(camera));
                const xs = corners.map((corner) => (corner.x + 1) / 2 * width);
                const ys = corners.map((corner) => (1 - corner.y) / 2 * height);
                const top = Math.max(...ys) + labelGap * height;
                return {
                    x: (base.x + 1) / 2 * width,
                    y: top,
                    width: Math.max(...xs) - Math.min(...xs),
                    height: top - Math.min(...ys),
                };
            });
        },
        dispose() {
            group.traverse(disposeMesh);
        },
    };
}
