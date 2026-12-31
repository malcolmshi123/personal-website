import assert from "node:assert/strict";
import test from "node:test";
import { hillHeight, layoutForWidth } from "../src/scene/hill.ts";

const phone = layoutForWidth(390);
const laptop = layoutForWidth(1440);

test("phones and wide screens get their own layout, split at the site's 760px breakpoint", () => {
    assert.notEqual(phone, laptop);
    assert.equal(layoutForWidth(760), phone);
    assert.equal(layoutForWidth(761), laptop);
});

test("the ground is flat under all six objects", () => {
    for (const layout of [phone, laptop]) {
        assert.equal(layout.sites.length, 6);
        for (const [x, z] of layout.sites) {
            const center = hillHeight(layout, x, z);
            for (const [offsetX, offsetZ] of [[0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]]) {
                assert.ok(Math.abs(hillHeight(layout, x + offsetX, z + offsetZ) - center) < 0.01, `${x}, ${z}`);
            }
        }
    }
});

test("the first site, kept for the cross, is the highest", () => {
    for (const layout of [phone, laptop]) {
        const [peak, ...others] = layout.sites.map(([x, z]) => hillHeight(layout, x, z));
        assert.ok(others.every((height) => height < peak));
    }
});

test("the camera backs up on narrow windows and stays put on wide ones", () => {
    const wide = laptop.cameraFor(2.2).position;
    const narrow = laptop.cameraFor(1).position;

    assert.deepEqual(laptop.cameraFor(1.5).position, wide);
    assert.ok(narrow[2] > wide[2]);
});
