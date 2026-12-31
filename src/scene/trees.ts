import {
    CylinderGeometry,
    Group,
    InstancedMesh,
    Matrix4,
    MeshLambertMaterial,
    Quaternion,
    SphereGeometry,
    Vector3,
} from "three";
import { hillHeight, type HillLayout } from "./hill";
import { leafColor, woodColor } from "./palette";

export type Trees = {
    group: Group;
    dispose(): void;
};

const clumps = [[0, 1, 0.5], [0.28, 0.8, 0.34], [-0.27, 0.82, 0.36]] as const;
const upright = new Quaternion();

export function createTrees(layout: HillLayout): Trees {
    const trunks = new InstancedMesh(new CylinderGeometry(0.06, 0.09, 0.7, 24), new MeshLambertMaterial({ color: woodColor }), layout.trees.length);
    const leaves = new InstancedMesh(new SphereGeometry(1, 48, 32), new MeshLambertMaterial({ color: leafColor }), layout.trees.length * clumps.length);

    function place(mesh: InstancedMesh, index: number, x: number, y: number, z: number, size: number) {
        mesh.setMatrixAt(index, new Matrix4().compose(new Vector3(x, y, z), upright, new Vector3(size, size, size)));
    }

    layout.trees.forEach(([x, z, size], tree) => {
        const base = hillHeight(layout, x, z) - 0.05;
        place(trunks, tree, x, base + 0.35 * size, z, size);
        clumps.forEach(([across, up, radius], clump) => {
            place(leaves, tree * clumps.length + clump, x + across * size, base + up * size, z, radius * size);
        });
    });

    trunks.castShadow = true;
    leaves.castShadow = true;

    return {
        group: new Group().add(trunks, leaves),
        dispose() {
            for (const mesh of [trunks, leaves]) {
                mesh.geometry.dispose();
                mesh.material.dispose();
                mesh.dispose();
            }
        },
    };
}
