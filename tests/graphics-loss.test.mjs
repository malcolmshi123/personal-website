import assert from "node:assert/strict";
import test from "node:test";
import { graphicsWaitMs, watchGraphicsLoss } from "../src/scene/graphics-loss.ts";

function createWatch(t) {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const canvas = new EventTarget();
    const page = Object.assign(new EventTarget(), { hidden: false });
    const calls = [];
    const stop = watchGraphicsLoss(canvas, page, { onRestore: () => calls.push("restore"), onGiveUp: () => calls.push("give up") });

    function setHidden(hidden) {
        page.hidden = hidden;
        page.dispatchEvent(new Event("visibilitychange"));
    }

    return {
        calls,
        stop,
        setHidden,
        lose: () => canvas.dispatchEvent(new Event("webglcontextlost")),
        restore: () => canvas.dispatchEvent(new Event("webglcontextrestored")),
        pass: (ms) => t.mock.timers.tick(ms),
    };
}

test("the hill is redrawn when the graphics come back in time", (t) => {
    const watch = createWatch(t);
    watch.lose();
    watch.pass(graphicsWaitMs - 1);
    watch.restore();
    watch.pass(graphicsWaitMs * 2);

    assert.deepEqual(watch.calls, ["restore"]);
});

test("the hill gives up when the graphics don't come back", (t) => {
    const watch = createWatch(t);
    watch.lose();
    watch.pass(graphicsWaitMs);

    assert.deepEqual(watch.calls, ["give up"]);
});

test("time in the background doesn't count toward giving up", (t) => {
    const watch = createWatch(t);
    watch.setHidden(true);
    watch.lose();
    watch.pass(graphicsWaitMs * 100);
    assert.deepEqual(watch.calls, []);

    watch.setHidden(false);
    watch.pass(graphicsWaitMs - 1);
    assert.deepEqual(watch.calls, []);
    watch.pass(1);
    assert.deepEqual(watch.calls, ["give up"]);
});

test("nothing happens after the scene is taken down, or when graphics were never lost", (t) => {
    const watch = createWatch(t);
    watch.setHidden(true);
    watch.setHidden(false);
    watch.pass(graphicsWaitMs * 2);
    watch.lose();
    watch.stop();
    watch.pass(graphicsWaitMs * 2);
    watch.restore();

    assert.deepEqual(watch.calls, []);
});
