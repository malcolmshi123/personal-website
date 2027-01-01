import assert from "node:assert/strict";
import test from "node:test";
import { createSharpness } from "../src/scene/frame-rate.ts";

function glide(sharpness, frames) {
    frames.forEach((elapsed) => sharpness.note(elapsed));
    sharpness.finishGlide();
}

test("a device that keeps up always draws the hill at full sharpness", () => {
    const sharpness = createSharpness();

    for (let count = 0; count < 50; count += 1) {
        glide(sharpness, [150, 70, ...Array.from({ length: 41 }, () => 16.7)]);
    }

    assert.equal(sharpness.ratioFor(3), 2);
});

test("a device that falls behind draws fewer pixels from the next glide on", () => {
    const sharpness = createSharpness();
    Array.from({ length: 15 }, () => 60).forEach((elapsed) => sharpness.note(elapsed));
    assert.equal(sharpness.ratioFor(3), 2);

    sharpness.finishGlide();
    assert.equal(sharpness.ratioFor(3), 1.25);
    glide(sharpness, Array.from({ length: 54 }, () => 16.7));
    assert.equal(sharpness.ratioFor(3), 1.25);
});

test("it never draws more pixels than the screen has", () => {
    const sharpness = createSharpness();
    assert.equal(sharpness.ratioFor(1), 1);

    glide(sharpness, [60, 60, 60]);
    assert.equal(sharpness.ratioFor(1), 1);
});
