import assert from "node:assert/strict";
import test from "node:test";
import { fitFrame } from "../src/scene/frame.ts";

function framed(frame, y) {
    return y * frame.scale - frame.offsetY;
}

test("a scene that already fits is left exactly as it was", () => {
    assert.deepEqual(fitFrame({ top: 100, bottom: 700 }, { width: 1440, top: 86, bottom: 740 }), { scale: 1, offsetX: 0, offsetY: 0 });
});

test("a scene that starts too high moves down without shrinking when there's room", () => {
    const frame = fitFrame({ top: 200, bottom: 600 }, { width: 390, top: 276, bottom: 774 });

    assert.equal(frame.scale, 1);
    assert.equal(framed(frame, 200), 276);
});

test("a scene that's too tall shrinks to fill its room and stays centered", () => {
    const room = { width: 360, top: 276, bottom: 570 };
    const frame = fitFrame({ top: 168, bottom: 583 }, room);

    assert.ok(frame.scale < 1);
    assert.ok(Math.abs(framed(frame, 168) - room.top) < 0.001);
    assert.ok(Math.abs(framed(frame, 583) - room.bottom) < 0.001);
    assert.ok(Math.abs(180 * frame.scale - frame.offsetX - 180) < 0.001);
});
