import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { BoxGeometry, Group, Mesh, Vector3 } from "three";

registerHooks({
    resolve: (name, context, next) => next(/^\.\/[\w-]+$/.test(name) ? `${name}.ts` : name, context),
});
const { layoutFor } = await import("../src/scene/hill.ts");
const { createObjects } = await import("../src/scene/objects.ts");
const { applyPose, createCamera } = await import("../src/scene/pose.ts");
const { placeSun, poseForHill, toScreen } = await import("../src/scene/view.ts");

const edges = { header: 100, textBottom: 250, textRight: 300, footer: 740 };

test("shadows fall straight away from where the sun is drawn, on every kind of screen", () => {
    for (const [width, height] of [[1440, 810], [1024, 768], [1920, 1080], [390, 740], [360, 640], [844, 390], [768, 1024]]) {
        const layout = layoutFor(width, height);
        const camera = createCamera();
        applyPose(camera, poseForHill(layout, width, height, { ...edges, footer: height - 70 }), width, height);
        const sun = placeSun(camera, layout, width, height);
        const underSun = toScreen(camera, new Vector3(sun.position[0], 0, sun.position[2]), width, height);

        const reach = (camera.position.z - sun.position[2]) / -sun.light.z;
        const followed = new Vector3(camera.position.x + sun.light.x * reach, 0, camera.position.z + sun.light.z * reach);
        const end = toScreen(camera, followed, width, height);
        assert.ok(Math.abs(end.x - underSun.x) < 1, `${width}x${height} is off by ${Math.round(end.x - underSun.x)}px`);
        assert.ok(Math.abs(Math.hypot(sun.light.x, sun.light.z) - layout.light.distance) < 1e-6);
    }
});

function createClothesline() {
    const line = new Group();
    for (const [x, y, width, height] of [[-0.95, 0.65, 0.08, 1.3], [0.95, 0.65, 0.08, 1.3], [0, 0.6, 1.7, 0.8]]) {
        const part = new Mesh(new BoxGeometry(width, height, 0.08));
        part.position.set(x, y, 0);
        line.add(part);
    }
    return line;
}

test("the clothesline has room around it on phones, and nothing gets too close to the edges", () => {
    const objects = createObjects(createClothesline());
    const clothesline = 4;
    const labelWidths = [126, 92, 70, 43, 65, 70];

    for (const [width, height, footer] of [[390, 844, 759], [360, 780, 697], [390, 740, 658], [360, 640, 561]]) {
        const layout = layoutFor(width, height);
        const camera = createCamera();
        applyPose(camera, poseForHill(layout, width, height, { header: 57, textBottom: 248, textRight: 370, footer }), width, height);
        objects.place(layout);
        const boxes = objects.findSpots(camera, width, height).map(({ x, y, width: across, height: tall }, index) => ({
            object: { left: x - across / 2, right: x + across / 2, top: y - tall, bottom: y - height * 0.02 },
            label: { left: x - labelWidths[index] / 2, right: x + labelWidths[index] / 2, top: y, bottom: y + 32 },
        }));
        const line = boxes[clothesline].object;

        for (const [index, { object, label }] of boxes.entries()) {
            for (const box of index === clothesline ? [] : [object, label]) {
                const gap = Math.max(line.left - box.right, box.left - line.right, line.top - box.bottom, box.top - line.bottom);
                assert.ok(gap >= 14, `object ${index} is ${Math.round(gap)}px away on ${width}x${height}`);
            }

            for (const box of [object, label]) {
                const edge = Math.min(box.left, width - box.right);
                assert.ok(edge >= 15, `object ${index} is ${Math.round(edge)}px from the edge on ${width}x${height}`);
            }
        }
    }
});
