import assert from "node:assert/strict";
import test from "node:test";
import { fitFrame } from "../src/scene/frame.ts";

function framed(frame, x, y) {
    return { x: x * frame.scale - frame.offsetX, y: y * frame.scale - frame.offsetY };
}

function assertClose(actual, expected) {
    assert.ok(Math.abs(actual - expected) < 0.001, `${actual} is not ${expected}`);
}

test("a scene that already fits is left exactly as it was", () => {
    const scene = { left: 190, right: 1240, top: 100, bottom: 700 };
    const room = { left: 0, right: 1440, top: 86, bottom: 740 };

    assert.deepEqual(fitFrame(scene, room, 1440), { scale: 1, offsetX: 0, offsetY: 0 });
});

test("a scene that starts too high moves down without shrinking when there's room", () => {
    const frame = fitFrame({ left: 15, right: 379, top: 200, bottom: 600 }, { left: 0, right: 390, top: 276, bottom: 774 }, 390);

    assert.equal(frame.scale, 1);
    assertClose(framed(frame, 0, 200).y, 276);
});

test("a scene that's too tall shrinks to fill its room and stays centered", () => {
    const room = { left: 0, right: 360, top: 276, bottom: 570 };
    const frame = fitFrame({ left: 29, right: 334, top: 168, bottom: 583 }, room, 360);

    assert.ok(frame.scale < 1);
    assertClose(framed(frame, 180, 168).x, 180);
    assertClose(framed(frame, 180, 168).y, room.top);
    assertClose(framed(frame, 180, 583).y, room.bottom);
});

test("a scene beside the text is centered in what's left and never reaches the text", () => {
    const scene = { left: 136, right: 703, top: 48, bottom: 354 };
    const room = { left: 312, right: 844, top: 76, bottom: 326 };
    const frame = fitFrame(scene, room, 844);

    assertClose(framed(frame, 422, 0).x, (room.left + room.right) / 2);
    assert.ok(framed(frame, scene.left, 0).x >= room.left);
    assert.ok(framed(frame, scene.right, 0).x <= room.right);
});

test("a lopsided scene slides over instead of running out of its room", () => {
    const scene = { left: 150, right: 720, top: 48, bottom: 354 };
    const room = { left: 318, right: 667, top: 76, bottom: 300 };
    const frame = fitFrame(scene, room, 667);

    assert.ok(framed(frame, scene.left, 0).x >= room.left - 0.001);
    assert.ok(framed(frame, scene.right, 0).x <= room.right + 0.001);
});
