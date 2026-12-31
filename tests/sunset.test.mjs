import assert from "node:assert/strict";
import test from "node:test";
import { cssTimeToMs } from "../src/lib/theme.ts";
import { layoutForWidth } from "../src/scene/hill.ts";
import { lightAt, moonRise, sunRise } from "../src/scene/sunset.ts";

const skyHeights = [390, 1440].map((width) => layoutForWidth(width).light[1]);
const steps = Array.from({ length: 101 }, (_, index) => index / 100);

test("the sun is up by day and the moon takes the same place at night", () => {
    assert.equal(sunRise(0), -0);
    assert.equal(moonRise(1), -0);
    assert.ok(sunRise(1) < -7);
    assert.ok(moonRise(0) < -7);
});

test("the sun and the moon are never both above the horizon", () => {
    for (const skyHeight of skyHeights) {
        for (const amount of steps) {
            assert.ok(skyHeight + sunRise(amount) <= 0 || skyHeight + moonRise(amount) <= 0, `${skyHeight} at ${amount}`);
        }
    }
});

test("the light swaps from sun to moon only while it is dark, so nothing jumps", () => {
    for (const skyHeight of skyHeights) {
        const lights = steps.map((amount) => lightAt(amount, skyHeight));
        const swap = lights.findIndex((light) => light.source === "moon");

        assert.equal(lights[0].strength, 1);
        assert.equal(lights.at(-1).strength, 1);
        assert.equal(lights[swap - 1].strength, 0);
        assert.equal(lights[swap].strength, 0);
    }
});

test("the theme fade is read the same however the build spells the time", () => {
    assert.equal(cssTimeToMs("800ms ease"), 800);
    assert.equal(cssTimeToMs(" 1.5s ease"), 1500);
    assert.equal(cssTimeToMs(".8s"), 800);
    assert.equal(cssTimeToMs("0s"), 0);
});
