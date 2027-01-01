import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, Vector3 } from "three";
import { groundFarEdge, hillHeight, layoutFor } from "../src/scene/hill.ts";

const phone = layoutFor(390, 800);
const laptop = layoutFor(1440, 800);
const shortPhone = layoutFor(390, 664);

test("phones and wide screens get their own layout, split at the site's 760px breakpoint", () => {
    assert.notEqual(phone, laptop);
    assert.equal(layoutFor(760, 800), phone);
    assert.equal(layoutFor(761, 760), laptop);
});

test("the ground is flat under all six objects", () => {
    for (const layout of [phone, shortPhone, laptop, layoutFor(844, 390)]) {
        assert.equal(layout.sites.length, 6);
        for (const [index, [x, z]] of layout.sites.entries()) {
            const center = hillHeight(layout, x, z);
            const reach = index === 0 ? 0.1 : 0.4;
            for (const [offsetX, offsetZ] of [[reach, 0], [-reach, 0], [0, reach], [0, -reach]]) {
                assert.ok(Math.abs(hillHeight(layout, x + offsetX, z + offsetZ) - center) < 0.01, `${x}, ${z}`);
            }
        }
    }
});

test("the cross stands right in front of the camera, so it doesn't look like it's leaning", () => {
    for (const layout of [phone, shortPhone, laptop, layoutFor(844, 390)]) {
        assert.equal(layout.sites[0][0], layout.cameraFor(1.6).position[0]);
    }
});

test("the first site, kept for the cross, is the highest", () => {
    for (const layout of [phone, shortPhone, laptop, layoutFor(844, 390)]) {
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

test("a phone held sideways drops the trees the text would cover and keeps the same camera and light", () => {
    const sideways = layoutFor(844, 390);

    assert.ok(laptop.trees.some(([x]) => x < 0));
    assert.deepEqual(sideways.trees, laptop.trees.filter(([x]) => x > 0));
    assert.equal(sideways.cameraFor, laptop.cameraFor);
    assert.equal(sideways.light, laptop.light);
    assert.equal(layoutFor(667, 375), sideways);
    assert.equal(layoutFor(320, 568), shortPhone);
});

test("the sun lines up with the menu's right edge on laptops and phones, and never covers the portrait", () => {
    for (const [width, height, rightEdge] of [[1440, 810, 1288], [1024, 768, 972.8], [1280, 640, 1216], [1920, 1080, 1528], [390, 740, 370], [360, 640, 340]]) {
        const sun = layoutFor(width, height).sunSpot(width, height);
        assert.ok(Math.abs(sun.x + sun.radius - rightEdge) < 0.1, `${width}x${height}`);
    }

    const sun = layoutFor(360, 640).sunSpot(360, 640);
    assert.ok(sun.x - sun.radius >= 250 + 2 * 17, `starts at ${sun.x - sun.radius}`);
    assert.equal(layoutFor(768, 1024).sunSpot, undefined);
});

test("the sun is level with the portrait on laptops, and above the big tree on short ones", () => {
    for (const [width, height, portraitMiddle] of [[1920, 1050, 253.7], [1440, 810, 217.5], [1290, 800, 209.7]]) {
        const sun = layoutFor(width, height).sunSpot(width, height);
        assert.ok(Math.abs(sun.y - portraitMiddle) < 2, `${Math.round(sun.y)}px on ${width}x${height}`);
    }

    const sun = layoutFor(1280, 640).sunSpot(1280, 640);
    assert.ok(sun.y + sun.radius < 640 * 0.35);
});

test("the sun and moon are past the far edge of the ground, so they set behind the horizon and not into the grass", () => {
    for (const layout of [laptop, phone]) {
        assert.ok(layout.sun.position[2] < groundFarEdge);
    }
});
