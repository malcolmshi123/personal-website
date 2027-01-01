import assert from "node:assert/strict";
import test from "node:test";
import { shrinkToCard } from "../src/lib/photo-growth.ts";

const card = { x: 300, y: 400, width: 50, height: 70, angle: 0.08 };

function visibleSize(frame) {
    const { transform, clipPath } = shrinkToCard(card, frame);
    const scale = Number(transform.match(/scale\(([\d.]+)\)/)[1]);
    const [cropY, cropX] = clipPath.match(/inset\(([\d.]+)px ([\d.]+)px/).slice(1).map(Number);
    return { width: (frame.width - cropX * 2) * scale, height: (frame.height - cropY * 2) * scale };
}

test("a photo of any shape starts out exactly as big as its card", () => {
    for (const frame of [{ left: 100, top: 50, width: 900, height: 600 }, { left: 500, top: 40, width: 400, height: 700 }, { left: 0, top: 0, width: 600, height: 600 }]) {
        const size = visibleSize(frame);

        assert.ok(Math.abs(size.width - card.width) < 0.001, `${size.width}`);
        assert.ok(Math.abs(size.height - card.height) < 0.001, `${size.height}`);
    }
});

test("a photo starts out in the middle of its card, at the card's angle", () => {
    const { transform } = shrinkToCard(card, { left: 100, top: 50, width: 900, height: 600 });

    assert.match(transform, /^translate\(-250px, 50px\) rotate\(0\.08rad\)/);
});
