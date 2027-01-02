import assert from "node:assert/strict";
import test from "node:test";
import { thinFrames } from "../scripts/build-site-screenshots.mjs";

function timesKept(times) {
    return thinFrames(times.map((time) => ({ time }))).map(({ time }) => time);
}

test("a recording keeps frames 40ms apart, and always its first and last", () => {
    assert.deepEqual(timesKept([0, 7, 21, 40, 55, 79, 81, 125, 130]), [0, 40, 81, 130]);
});

test("a recording with a single frame keeps it", () => {
    assert.deepEqual(timesKept([0]), [0]);
});
