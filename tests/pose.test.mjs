import assert from "node:assert/strict";
import test from "node:test";
import { Box3, Vector3 } from "three";
import { applyPose, createCamera, mixPoses, poseForObject } from "../src/scene/pose.ts";

const screen = { width: 1440, height: 810 };
const side = { left: 0, top: 62, right: 720, bottom: 810 };
const above = { left: 0, top: 62, right: 390, bottom: 239 };
const wide = new Box3(new Vector3(-0.8, 1, 1.4), new Vector3(0.8, 2.1, 1.7));
const tall = new Box3(new Vector3(-0.35, 2.2, -2.3), new Vector3(0.95, 4.4, -2.1));

function onScreen(pose, point, { width, height }) {
    const camera = createCamera();
    applyPose(camera, pose, width, height);
    const projected = point.clone().project(camera);
    return { x: (projected.x + 1) / 2 * width, y: (1 - projected.y) / 2 * height };
}

test("an open page's object sits in the middle of its window and fits inside it", () => {
    for (const [hillWindow, size] of [[side, screen], [above, { width: 390, height: 664 }]]) {
        for (const bounds of [wide, tall]) {
            const pose = poseForObject(bounds, hillWindow);
            const center = onScreen(pose, bounds.getCenter(new Vector3()), size);

            assert.ok(Math.abs(center.x - (hillWindow.left + hillWindow.right) / 2) < 0.5);
            assert.ok(Math.abs(center.y - (hillWindow.top + hillWindow.bottom) / 2) < 0.5);
            for (const corner of [bounds.min, bounds.max]) {
                const { x, y } = onScreen(pose, corner, size);
                assert.ok(x > hillWindow.left && x < hillWindow.right, `x ${x}`);
                assert.ok(y > hillWindow.top && y < hillWindow.bottom, `y ${y}`);
            }
        }
    }
});

test("a glide starts and ends exactly on its two views", () => {
    const from = poseForObject(wide, side);
    const to = poseForObject(tall, side);

    assert.deepEqual(mixPoses(from, to, 0), from);
    assert.deepEqual(mixPoses(from, to, 1), to);
});
