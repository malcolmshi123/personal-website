import assert from "node:assert/strict";
import test from "node:test";
import { easeOut, moveToward } from "../src/scene/motion.ts";

test("moveToward steps by elapsed time in both directions and stops at the target", () => {
    assert.equal(moveToward(0, 1, 50, 200), 0.25);
    assert.equal(moveToward(1, 0, 50, 200), 0.75);
    assert.equal(moveToward(0.9, 1, 500, 200), 1);
    assert.equal(moveToward(0.1, 0, 500, 200), 0);
    assert.equal(moveToward(1, 1, 50, 200), 1);
});

test("moveToward finishes at once with no duration and never runs backward on an early frame", () => {
    assert.equal(moveToward(0, 1, 0, 0), 1);
    assert.equal(moveToward(0.5, 1, -4, 200), 0.5);
});

test("easeOut starts at 0, ends at 1, and does most of its moving early", () => {
    assert.equal(easeOut(0), 0);
    assert.equal(easeOut(1), 1);
    assert.ok(easeOut(0.5) > 0.8);
});
