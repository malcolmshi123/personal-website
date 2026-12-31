import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, Vector3 } from "three";
import { groundFarEdge, hillHeight, layoutFor } from "../src/scene/hill.ts";

const phone = layoutFor(390, 800);
const laptop = layoutFor(1440, 800);

test("phones and wide screens get their own layout, split at the site's 760px breakpoint", () => {
    assert.notEqual(phone, laptop);
    assert.equal(layoutFor(760, 800), phone);
    assert.equal(layoutFor(761, 800), laptop);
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

function screenPoint(layout, width, height, point) {
    const view = layout.cameraFor(width / height);
    const camera = new PerspectiveCamera(38, width / height, 0.1, 80);
    camera.position.set(...view.position);
    camera.lookAt(...view.target);
    camera.updateMatrixWorld();
    const projected = new Vector3(...point).project(camera);
    return { x: (projected.x + 1) / 2, y: (1 - projected.y) / 2 };
}

test("the trees on the left stay under the description on laptops", () => {
    for (const [width, height, descriptionBottom] of [[1280, 650, 277], [1024, 700, 277], [1440, 810, 302]]) {
        for (const [x, z, size] of laptop.trees.filter(([treeX]) => treeX < 0)) {
            const treetop = hillHeight(laptop, x, z) - 0.05 + 1.5 * size;
            const top = screenPoint(laptop, width, height, [x, treetop, z]).y * height;
            assert.ok(top > descriptionBottom + 4, `tree at ${x} reaches ${Math.round(top)}px on ${width}x${height}`);
        }
    }
});

test("short screens drop the trees the text would cover and keep everything else", () => {
    const sideways = layoutFor(844, 390);
    const smallPhone = layoutFor(320, 568);

    assert.ok(laptop.trees.some(([x]) => x < 0));
    assert.deepEqual(sideways.trees, laptop.trees.filter(([x]) => x > 0));
    assert.deepEqual(smallPhone.trees, []);
    assert.equal(sideways.sites, laptop.sites);
    assert.equal(smallPhone.sites, phone.sites);
});

test("the sun and moon are past the far edge of the ground, so they set behind the horizon and not into the grass", () => {
    for (const layout of [laptop, phone]) {
        assert.ok(layout.sun[2] < groundFarEdge);
    }
});
