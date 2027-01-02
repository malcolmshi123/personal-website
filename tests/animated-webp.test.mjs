import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { joinWebpFrames } from "../scripts/animated-webp.mjs";

const size = { width: 31, height: 17 };

function still(background) {
    return sharp({ create: { ...size, channels: 3, background } }).webp().toBuffer();
}

test("joined frames keep their size, order and timing, and loop forever", async () => {
    const images = await Promise.all(["#ff0000", "#0000ff"].map(still));
    const joined = joinWebpFrames([{ image: images[0], delay: 900 }, { image: images[1], delay: 40 }], size);
    const details = await sharp(joined, { animated: true }).metadata();
    assert.equal(details.pages, 2);
    assert.equal(details.width, size.width);
    assert.equal(details.pageHeight, size.height);
    assert.deepEqual(details.delay, [900, 40]);
    assert.equal(details.loop, 0);

    const [red, , blue] = await sharp(joined, { page: 1 }).raw().toBuffer();
    assert.ok(blue > 200 && red < 50);
});
