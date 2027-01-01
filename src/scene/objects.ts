import { Box3, Group, Mesh, MeshLambertMaterial, Vector3, type Camera, type Object3D } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { hillHeight, type HillLayout } from "./hill";
import { woodColor } from "./palette";
import { labelGap } from "./view";

export type ObjectSpot = { x: number; y: number; width: number; height: number };

export type HillObjects = {
    group: Group;
    place(layout: HillLayout): void;
    setGrowth(index: number, growth: number): void;
    findSpots(camera: Camera, width: number, height: number): ObjectSpot[];
    dispose(): void;
};

type Size = readonly [width: number, height: number, depth: number];

function createBeam(size: Size, material: MeshLambertMaterial): Mesh {
    const beam = new Mesh(new RoundedBoxGeometry(...size, 4, 0.045), material);
    beam.castShadow = true;
    return beam;
}

function createCross(): Group {
    const wood = new MeshLambertMaterial({ color: woodColor });
    const post = createBeam([0.18, 2.2, 0.16], wood);
    const bar = createBeam([1.3, 0.18, 0.13], wood);
    post.position.y = 1.1;
    bar.position.y = 1.62;
    return new Group().add(post, bar);
}

const models = [createCross];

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

export function createObjects(): HillObjects {
    const items = models.map((createModel) => createModel());
    const group = new Group().add(...items);

    return {
        group,
        place(layout) {
            items.forEach((item, index) => {
                const [x, z] = layout.sites[index];
                item.position.set(x, hillHeight(layout, x, z) - 0.03, z);
            });
        },
        setGrowth(index, growth) {
            items[index].scale.setScalar(growth);
        },
        findSpots(camera, width, height) {
            return items.map((item, index) => {
                const base = item.position.clone().project(camera);
                const corners = findOutline(item).map((corner) => corner.project(camera));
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
